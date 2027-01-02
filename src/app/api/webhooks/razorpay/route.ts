import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { planIdToCanonical, USD_PRO_PLANS, type RazorpayPlanKey } from "@/lib/razorpay-plans";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
        console.error("[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET is not configured");
        return NextResponse.json(
            { error: "Webhook secret not configured" },
            { status: 500 }
        );
    }

    const signature = req.headers.get("x-razorpay-signature");
    if (!signature) {
        return NextResponse.json(
            { error: "Missing x-razorpay-signature header" },
            { status: 400 }
        );
    }

    const rawBody = await req.text();

    const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expectedBuf = Buffer.from(expectedSignature, "utf8");
    const isMatch =
        sigBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(sigBuf, expectedBuf);

    if (!isMatch) {
        console.warn("[Razorpay Webhook] Invalid webhook signature");
        return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    try {
        const eventData = JSON.parse(rawBody);
        const event = eventData.event;
        const payload = eventData.payload;

        console.log(`[Razorpay Webhook] Received event: ${event}`);

        if (event === "subscription.charged") {
            const subscription = payload?.subscription?.entity;
            const payment = payload?.payment?.entity;

            // notes.user_email is set server-side at subscription creation and is
            // the only trustworthy owner. payment.email is whatever the payer
            // typed at checkout — never grant Pro based on it.
            const userEmail = subscription?.notes?.user_email;
            const currentEnd = subscription?.current_end; // Unix timestamp
            const planId = subscription?.plan_id;
            const paymentId = payment?.id;

            // Canonical plan vocabulary — same names verify-payment writes.
            // Unknown plan IDs (another product in the same Razorpay account,
            // or a rotation the code hasn't learned yet) are skipped instead of
            // defaulting to pro-monthly, which would silently grant Pro.
            const planName = planIdToCanonical(planId);
            if (!planName) {
                console.warn(
                    `[Razorpay Webhook] Unrecognized plan_id "${planId}" — skipping charged event`,
                );
                return NextResponse.json({ status: "ok" });
            }

            if (userEmail && currentEnd) {
                const normalizedEmail = String(userEmail).trim().toLowerCase();
                const endDate = new Date(Number(currentEnd) * 1000);

                await db.sql`
                    INSERT INTO subscriptions (user_email, plan, status, start_date, end_date, payment_id)
                    VALUES (${normalizedEmail}, ${planName}, 'active', CURRENT_TIMESTAMP, ${endDate}, ${paymentId || null})
                    ON DUPLICATE KEY UPDATE
                        plan = VALUES(plan),
                        status = 'active',
                        end_date = VALUES(end_date),
                        payment_id = COALESCE(VALUES(payment_id), subscriptions.payment_id);
                `;

                await db.sql`
                    INSERT INTO billing_profiles (user_email, provider, plan_tier, subscription_id)
                    VALUES (${normalizedEmail}, 'razorpay', 'pro', ${subscription?.id || null})
                    ON DUPLICATE KEY UPDATE
                        provider = 'razorpay',
                        plan_tier = 'pro',
                        subscription_id = COALESCE(VALUES(subscription_id), subscription_id);
                `;

                console.log(`[Razorpay Webhook] Renewed subscription for ${normalizedEmail} until ${endDate.toISOString()}`);
            }
        } else if (event === "payment.captured") {
            const payment = payload?.payment?.entity;
            const userEmail = String(payment?.notes?.user_email ?? "").trim().toLowerCase();
            const planKey = payment?.notes?.plan_type as RazorpayPlanKey | undefined;
            const billingMode = payment?.notes?.billing_mode;
            const paymentCurrency = String(payment?.currency ?? "").toUpperCase();
            const paymentAmount = Number(payment?.amount);
            const paymentId = typeof payment?.id === "string" ? payment.id : "";

            if (
                billingMode === "usd_order" &&
                userEmail &&
                paymentId &&
                planKey &&
                Object.hasOwn(USD_PRO_PLANS, planKey)
            ) {
                const usdPlan = USD_PRO_PLANS[planKey];
                if (paymentCurrency === usdPlan.currency && paymentAmount === usdPlan.amountCents) {
                    const { rows: redeemed } = await db.sql<{ payment_id: string }>`
                        SELECT payment_id FROM redeemed_payments WHERE payment_id = ${paymentId} LIMIT 1
                    `;
                    if (redeemed.length === 0) {
                        const createdAtSec = Number(payment?.created_at);
                        const startDate =
                            Number.isFinite(createdAtSec) && createdAtSec > 0
                                ? new Date(createdAtSec * 1000)
                                : new Date();
                        const endDate = new Date(
                            startDate.getTime() + usdPlan.durationDays * 24 * 60 * 60 * 1000,
                        );
                        await db.sql`
                            INSERT IGNORE INTO redeemed_payments (payment_id, provider, user_email, plan)
                            VALUES (${paymentId}, 'razorpay', ${userEmail}, ${usdPlan.canonicalPlan});
                        `;
                        await db.sql`
                            INSERT INTO subscriptions (user_email, plan, status, start_date, end_date, payment_id)
                            VALUES (${userEmail}, ${usdPlan.canonicalPlan}, 'active', ${startDate}, ${endDate}, ${paymentId})
                            ON DUPLICATE KEY UPDATE
                                plan = VALUES(plan),
                                status = 'active',
                                start_date = VALUES(start_date),
                                end_date = VALUES(end_date),
                                payment_id = COALESCE(VALUES(payment_id), subscriptions.payment_id);
                        `;
                        await db.sql`
                            INSERT INTO billing_profiles (user_email, provider, plan_tier, subscription_id)
                            VALUES (${userEmail}, 'razorpay', 'pro', ${payment?.order_id || null})
                            ON DUPLICATE KEY UPDATE
                                provider = 'razorpay',
                                plan_tier = 'pro',
                                subscription_id = COALESCE(VALUES(subscription_id), subscription_id);
                        `;
                        console.log(`[Razorpay Webhook] Activated USD order Pro for ${userEmail}`);
                    }
                }
            }
        } else if (event === "payment.refunded" || event === "refund.processed") {
            const refund = payload?.refund?.entity;
            const payment = payload?.payment?.entity;
            const paymentId = String(refund?.payment_id || payment?.id || "").trim();
            if (paymentId) {
                await db.sql`
                    UPDATE subscriptions
                    SET status = 'refunded', end_date = NOW()
                    WHERE payment_id = ${paymentId};
                `;
                console.log(`[Razorpay Webhook] Revoked refunded payment ${paymentId}`);
            }
        } else if (event === "subscription.cancelled" || event === "subscription.halted") {
            const subscription = payload?.subscription?.entity;
            const userEmail = subscription?.notes?.user_email;

            if (userEmail) {
                await db.sql`
                    UPDATE subscriptions
                    SET status = 'cancelled'
                    WHERE user_email = ${userEmail.toLowerCase()};
                `;
                console.log(`[Razorpay Webhook] Cancelled subscription for ${userEmail}`);
            }
        }

        return NextResponse.json({ status: "ok" });
    } catch (error) {
        console.error("[Razorpay Webhook] Error processing event:", error);
        return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
    }
}
