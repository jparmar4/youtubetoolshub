import { NextResponse } from "next/server";
import crypto from "crypto";
import Razorpay from "razorpay";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import {
  RAZORPAY_PLAN_IDS,
  USD_PRO_PLANS,
  type RazorpayPlanKey,
} from "@/lib/razorpay-plans";

type RazorpaySubscription = {
  plan_id?: string;
  status?: string;
  current_start?: number;
  current_end?: number;
  notes?: { user_email?: string };
};

type RazorpayOrderRecord = {
  amount?: number | string;
  currency?: string;
  status?: string;
  notes?: { user_email?: string; plan_type?: string };
};

type RazorpayPaymentRecord = {
  order_id?: string;
  status?: string;
  currency?: string;
  amount?: number | string;
  created_at?: number;
};

function verifyHmacSignature(payload: string, receivedSig: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  const expected = Buffer.from(expectedSignature, "utf8");
  const received = Buffer.from(receivedSig, "utf8");
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) {
      return originCheck.response;
    }

    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }

    const userEmail = session.user.email.toLowerCase();
    const rateLimit = enforceRateLimit(
      `verify-payment:${userEmail}`,
      10,
      60 * 60 * 1000,
    );
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many verification attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json({ success: false, error: "Payment gateway not configured" }, { status: 503 });
    }

    const parsedBody = await request.json().catch(() => null);
    if (!parsedBody) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const {
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_order_id,
      razorpay_signature,
    } = parsedBody as {
      razorpay_payment_id?: string;
      razorpay_subscription_id?: string;
      razorpay_order_id?: string;
      razorpay_signature?: string;
    };

    if (!razorpay_payment_id || !razorpay_signature || (!razorpay_subscription_id && !razorpay_order_id)) {
      return NextResponse.json({ success: false, error: "Missing payment verification data" }, { status: 400 });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    // Flow A: Razorpay Order verification (USD international card checkout)
    if (razorpay_order_id) {
      if (
        !verifyHmacSignature(
          `${razorpay_order_id}|${razorpay_payment_id}`,
          razorpay_signature,
          process.env.RAZORPAY_KEY_SECRET,
        )
      ) {
        return NextResponse.json({ success: false, error: "Invalid order signature" }, { status: 400 });
      }

      const [order, payment] = await Promise.all([
        razorpay.orders.fetch(razorpay_order_id) as unknown as Promise<RazorpayOrderRecord>,
        razorpay.payments.fetch(razorpay_payment_id) as unknown as Promise<RazorpayPaymentRecord>,
      ]);

      const notesEmail = String(order.notes?.user_email ?? "").toLowerCase();
      const rawPlanKey = order.notes?.plan_type;
      const planKey =
        typeof rawPlanKey === "string" && Object.hasOwn(USD_PRO_PLANS, rawPlanKey)
          ? (rawPlanKey as RazorpayPlanKey)
          : null;

      if (!planKey || notesEmail !== userEmail) {
        return NextResponse.json({ success: false, error: "Order does not match this account" }, { status: 400 });
      }

      const usdPlan = USD_PRO_PLANS[planKey];
      const orderAmount = Number(order.amount);
      const orderCurrency = String(order.currency ?? "").toUpperCase();
      const paymentStatus = String(payment.status ?? "").toLowerCase();
      const orderStatus = String(order.status ?? "").toLowerCase();

      if (
        orderCurrency !== usdPlan.currency ||
        orderAmount !== usdPlan.amountCents ||
        payment.order_id !== razorpay_order_id ||
        (paymentStatus !== "captured" && paymentStatus !== "authorized" && orderStatus !== "paid")
      ) {
        return NextResponse.json({ success: false, error: "Order payment is not completed in USD" }, { status: 400 });
      }

      // Prevent payment_id replay from granting infinite Pro renewals.
      const { rows: existingRedemption } = await db.sql<{ payment_id: string }>`
        SELECT payment_id FROM redeemed_payments WHERE payment_id = ${razorpay_payment_id} LIMIT 1
      `;
      if (existingRedemption.length > 0) {
        return NextResponse.json({
          success: true,
          alreadyVerified: true,
          message: "Payment already verified",
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
        });
      }

      // Anchor subscription start strictly to Razorpay's immutable payment timestamp
      const createdAtSec = Number(payment.created_at);
      const startDate =
        Number.isFinite(createdAtSec) && createdAtSec > 0
          ? new Date(createdAtSec * 1000)
          : new Date();
      const endDate = new Date(startDate.getTime() + usdPlan.durationDays * 24 * 60 * 60 * 1000);

      await db.sql`
        INSERT IGNORE INTO redeemed_payments (payment_id, provider, user_email, plan)
        VALUES (${razorpay_payment_id}, 'razorpay', ${userEmail}, ${usdPlan.canonicalPlan})
      `;

      await db.sql`
        INSERT INTO subscriptions (user_email, plan, status, start_date, end_date, payment_id)
        VALUES (${userEmail}, ${usdPlan.canonicalPlan}, 'active', ${startDate}, ${endDate}, ${razorpay_payment_id})
        ON DUPLICATE KEY UPDATE
          plan = VALUES(plan),
          status = 'active',
          start_date = VALUES(start_date),
          end_date = VALUES(end_date),
          payment_id = VALUES(payment_id)
      `;

      await db.sql`
        INSERT INTO billing_profiles (user_email, provider, plan_tier, customer_id, subscription_id)
        VALUES (${userEmail}, 'razorpay', 'pro', NULL, ${razorpay_order_id})
        ON DUPLICATE KEY UPDATE
          provider = 'razorpay',
          plan_tier = 'pro',
          subscription_id = VALUES(subscription_id)
      `;

      return NextResponse.json({
        success: true,
        message: "Payment verified successfully",
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
      });
    }

    // Flow B: Razorpay recurring Subscription verification
    if (
      !razorpay_subscription_id ||
      !verifyHmacSignature(
        `${razorpay_payment_id}|${razorpay_subscription_id}`,
        razorpay_signature,
        process.env.RAZORPAY_KEY_SECRET,
      )
    ) {
      return NextResponse.json({ success: false, error: "Invalid payment signature" }, { status: 400 });
    }

    const subscription = await razorpay.subscriptions.fetch(razorpay_subscription_id) as unknown as RazorpaySubscription;
    const planType = subscription.plan_id === RAZORPAY_PLAN_IDS.yearly
      ? "yearly"
      : subscription.plan_id === RAZORPAY_PLAN_IDS.monthly
        ? "monthly"
        : null;

    const notesEmail = String(subscription.notes?.user_email ?? "").toLowerCase();
    const statusOk = ["active", "authenticated"].includes(
      String(subscription.status ?? "").toLowerCase(),
    );

    if (!planType || notesEmail !== userEmail) {
      return NextResponse.json({ success: false, error: "Subscription does not match this account" }, { status: 400 });
    }
    if (!statusOk) {
      return NextResponse.json({ success: false, error: "Subscription is not active" }, { status: 400 });
    }
    if (!subscription.current_start || !subscription.current_end) {
      return NextResponse.json({ success: false, error: "Subscription has no active billing period" }, { status: 400 });
    }

    const startDate = new Date(subscription.current_start * 1000);
    const endDate = new Date(subscription.current_end * 1000);
    const planName = planType === "yearly" ? "pro-yearly" : "pro-monthly";

    await db.sql`
      INSERT INTO subscriptions (user_email, plan, status, start_date, end_date, payment_id)
      VALUES (${userEmail}, ${planName}, 'active', ${startDate}, ${endDate}, ${razorpay_payment_id})
      ON DUPLICATE KEY UPDATE
        plan = VALUES(plan),
        status = 'active',
        start_date = VALUES(start_date),
        end_date = VALUES(end_date),
        payment_id = VALUES(payment_id)
    `;

    await db.sql`
      INSERT INTO billing_profiles (user_email, provider, plan_tier, customer_id, subscription_id)
      VALUES (${userEmail}, 'razorpay', 'pro', NULL, ${razorpay_subscription_id})
      ON DUPLICATE KEY UPDATE
        provider = 'razorpay',
        plan_tier = 'pro',
        subscription_id = VALUES(subscription_id)
    `;

    return NextResponse.json({
      success: true,
      message: "Subscription verified successfully",
      paymentId: razorpay_payment_id,
      subscriptionId: razorpay_subscription_id,
    });
  } catch (error) {
    console.error("Error verifying payment:", error);
    return NextResponse.json({ success: false, error: "Failed to verify payment" }, { status: 500 });
  }
}
