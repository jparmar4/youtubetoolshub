import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/db";

function verifyStripeSignature(
  payload: string,
  sigHeader: string,
  secret: string,
): boolean {
  const parts = sigHeader.split(",").map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  const v1Sigs = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!timestampPart || v1Sigs.length === 0) return false;

  const timestamp = Number.parseInt(timestampPart.slice(2), 10);
  if (!Number.isFinite(timestamp) || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "hex");
  return v1Sigs.some((sig) => {
    try {
      const actualBuf = Buffer.from(sig, "hex");
      return (
        actualBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(actualBuf, expectedBuf)
      );
    } catch {
      return false;
    }
  });
}

async function upsertStripeSubscription(params: {
  email: string;
  plan: string;
  status: string;
  endDate: Date;
  paymentId: string;
  customerId?: string | null;
  subscriptionId?: string | null;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail) return;

  await db.sql`
    INSERT INTO subscriptions (user_email, plan, status, start_date, end_date, payment_id)
    VALUES (${normalizedEmail}, ${params.plan}, ${params.status}, NOW(), ${params.endDate}, ${params.paymentId})
    ON DUPLICATE KEY UPDATE
      plan = VALUES(plan),
      status = VALUES(status),
      end_date = VALUES(end_date),
      payment_id = VALUES(payment_id)
  `;

  await db.sql`
    INSERT INTO billing_profiles (user_email, provider, plan_tier, customer_id, subscription_id)
    VALUES (${normalizedEmail}, 'stripe', 'pro', ${params.customerId || null}, ${params.subscriptionId || null})
    ON DUPLICATE KEY UPDATE
      provider = 'stripe',
      plan_tier = 'pro',
      customer_id = COALESCE(VALUES(customer_id), customer_id),
      subscription_id = COALESCE(VALUES(subscription_id), subscription_id)
  `;
}

export async function POST(request: Request) {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json(
        { error: "STRIPE_WEBHOOK_SECRET not configured" },
        { status: 503 },
      );
    }

    const sigHeader = request.headers.get("stripe-signature") || "";
    const rawBody = await request.text();
    if (!verifyStripeSignature(rawBody, sigHeader, webhookSecret)) {
      return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as {
      type?: string;
      data?: { object?: Record<string, unknown> };
    };
    const obj = event.data?.object || {};

    if (event.type === "checkout.session.completed") {
      const paymentStatus = String(obj.payment_status || "").toLowerCase();
      if (paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
        return NextResponse.json({ received: true, skipped: "unpaid_checkout_session" });
      }
      const metadata = (obj.metadata as Record<string, string>) || {};
      const email =
        metadata.user_email ||
        (typeof obj.customer_email === "string" ? obj.customer_email : "") ||
        (typeof obj.client_reference_id === "string" ? obj.client_reference_id : "");
      const plan = metadata.plan === "pro-yearly" ? "pro-yearly" : "pro-monthly";
      const days = plan === "pro-yearly" ? 366 : 32;
      const endDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

      if (email) {
        await upsertStripeSubscription({
          email,
          plan,
          status: "active",
          endDate,
          paymentId: String(obj.id || "stripe_checkout"),
          customerId: typeof obj.customer === "string" ? obj.customer : null,
          subscriptionId: typeof obj.subscription === "string" ? obj.subscription : null,
        });
      }
    } else if (event.type === "invoice.paid") {
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      const lines = (obj.lines as { data?: Array<{ period?: { end?: number }; price?: { recurring?: { interval?: string } } }> } | undefined)?.data;
      const periodEndSec = Number(lines?.[0]?.period?.end || 0);
      const interval = lines?.[0]?.price?.recurring?.interval;
      let email = typeof obj.customer_email === "string" ? obj.customer_email : "";
      if (!email && customerId) {
        const { rows } = await db.sql<{ user_email: string }>`
          SELECT user_email FROM billing_profiles WHERE customer_id = ${customerId} LIMIT 1
        `;
        email = rows[0]?.user_email || "";
      }
      if (email && Number.isFinite(periodEndSec) && periodEndSec > 0) {
        const plan = interval === "year" ? "pro-yearly" : "pro-monthly";
        await upsertStripeSubscription({
          email,
          plan,
          status: "active",
          endDate: new Date(periodEndSec * 1000),
          paymentId: String(obj.id || "stripe_invoice"),
          customerId,
          subscriptionId: typeof obj.subscription === "string" ? obj.subscription : null,
        });
      }
    } else if (event.type === "charge.refunded") {
      const amount = Number(obj.amount || 0);
      const amountRefunded = Number(obj.amount_refunded || 0);
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      if (customerId && amount > 0 && amountRefunded >= amount) {
        const { rows } = await db.sql<{ user_email: string }>`
          SELECT user_email FROM billing_profiles WHERE customer_id = ${customerId} LIMIT 1
        `;
        const email = rows[0]?.user_email;
        if (email) {
          await db.sql`
            UPDATE subscriptions
            SET status = 'refunded', end_date = NOW()
            WHERE user_email = ${email}
          `;
        }
      }
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const metadata = (obj.metadata as Record<string, string>) || {};
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      let email = metadata.user_email || "";

      if (!email && customerId) {
        const { rows } = await db.sql<{ user_email: string }>`
          SELECT user_email FROM billing_profiles WHERE customer_id = ${customerId} LIMIT 1
        `;
        email = rows[0]?.user_email || "";
      }

      if (email) {
        const stripeStatus = String(obj.status || "").toLowerCase();
        const isTerminated =
          event.type === "customer.subscription.deleted" ||
          stripeStatus === "unpaid" ||
          stripeStatus === "incomplete_expired";
        const mappedStatus = isTerminated
          ? "expired"
          : stripeStatus === "canceled"
            ? "cancelled"
            : stripeStatus === "active" || stripeStatus === "trialing"
              ? "active"
              : "halted";

        const itemsData = (obj.items as { data?: Array<{ current_period_end?: number; price?: { recurring?: { interval?: string } } }> } | undefined)?.data;
        const itemPeriodEnd = Number(itemsData?.[0]?.current_period_end || 0);
        const topPeriodEnd = Number(obj.current_period_end || 0);
        const periodEndSec = itemPeriodEnd > 0 ? itemPeriodEnd : topPeriodEnd;
        const endedAtSec = Number(obj.ended_at || 0);

        let endDate: Date;
        if (isTerminated) {
          endDate =
            Number.isFinite(endedAtSec) && endedAtSec > 0
              ? new Date(endedAtSec * 1000)
              : new Date();
        } else if (Number.isFinite(periodEndSec) && periodEndSec > 0) {
          endDate = new Date(periodEndSec * 1000);
        } else {
          endDate = new Date();
        }

        const interval = itemsData?.[0]?.price?.recurring?.interval;
        const plan =
          metadata.plan === "pro-yearly" || interval === "year"
            ? "pro-yearly"
            : "pro-monthly";

        await upsertStripeSubscription({
          email,
          plan,
          status: mappedStatus,
          endDate,
          paymentId: String(obj.id || "stripe_sub"),
          customerId,
          subscriptionId: typeof obj.id === "string" ? obj.id : null,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
