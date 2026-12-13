import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import {
    RAZORPAY_PLAN_IDS,
    USD_PRO_PLANS,
    type RazorpayPlanKey,
} from "@/lib/razorpay-plans";

function getRazorpayErrorDescription(err: unknown): string {
    if (!err || typeof err !== "object") return "";
    const obj = err as { error?: { description?: string }; message?: string };
    return obj.error?.description || obj.message || "";
}

export async function POST(request: Request) {
    try {
        const originCheck = verifyOrigin(request);
        if (!originCheck.allowed) {
            return originCheck.response;
        }

        const session = await auth();
        if (!session || !session.user?.email) {
            return NextResponse.json(
                { success: false, error: "Authentication required" },
                { status: 401 }
            );
        }

        const userEmail = session.user.email.toLowerCase();
        const rateLimit = enforceRateLimit(
            `create-subscription:${userEmail}`,
            8,
            60 * 60 * 1000,
        );
        if (!rateLimit.allowed) {
            return NextResponse.json(
                { success: false, error: "Too many subscription attempts. Please try again later." },
                { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
            );
        }

        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            console.error("Razorpay keys not configured");
            return NextResponse.json(
                { success: false, error: "Payment gateway configuration error" },
                { status: 500 }
            );
        }

        const parsedBody = await request.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const { plan } = parsedBody;

        const planKey =
            typeof plan === "string" && Object.hasOwn(RAZORPAY_PLAN_IDS, plan)
                ? (plan as RazorpayPlanKey)
                : null;

        if (!planKey) {
            return NextResponse.json(
                { success: false, error: "Invalid plan selected" },
                { status: 400 }
            );
        }

        const selectedPlanId = RAZORPAY_PLAN_IDS[planKey];
        const usdPlan = USD_PRO_PLANS[planKey];

        const razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });

        // Only use Razorpay recurring Subscriptions when the configured plan is USD;
        // otherwise fall back cleanly to a USD Order ($6.00 / $59.00) so international
        // cards are always charged in USD without Indian e-mandate blocks.
        let planCurrency = "";
        try {
            const planDetails = await razorpay.plans.fetch(selectedPlanId);
            planCurrency = String(planDetails?.item?.currency || "").toUpperCase();
        } catch {
            planCurrency = "";
        }

        if (planCurrency === "USD") {
            const subscription = await razorpay.subscriptions.create({
                plan_id: selectedPlanId,
                customer_notify: 1,
                total_count: 120,
                notes: {
                    user_email: userEmail,
                    plan_type: planKey,
                    currency: "USD",
                },
            });

            return NextResponse.json({
                success: true,
                mode: "subscription",
                subscriptionId: subscription.id,
                currency: "USD",
                description: usdPlan.name,
                keyId: process.env.RAZORPAY_KEY_ID,
            });
        }

        const order = await razorpay.orders.create({
            amount: usdPlan.amountCents,
            currency: usdPlan.currency,
            receipt: `pro_${planKey}_${Date.now()}`,
            notes: {
                user_email: userEmail,
                plan_type: planKey,
                billing_mode: "usd_order",
                description: usdPlan.name,
            },
        });

        return NextResponse.json({
            success: true,
            mode: "order",
            orderId: order.id,
            amount: usdPlan.amountCents,
            currency: usdPlan.currency,
            description: usdPlan.name,
            keyId: process.env.RAZORPAY_KEY_ID,
        });

    } catch (error: unknown) {
        const desc = getRazorpayErrorDescription(error);
        console.error("Error creating USD checkout:", desc || JSON.stringify(error, null, 2));
        const isCurrencyDisabled = /currency|international/i.test(desc);
        return NextResponse.json(
            {
                success: false,
                error: isCurrencyDisabled
                    ? "USD international checkout requires International Payments enabled in Razorpay Dashboard."
                    : "Failed to initialize checkout. Please try again.",
                code: isCurrencyDisabled ? "INTERNATIONAL_NOT_ENABLED" : "CHECKOUT_INIT_FAILED",
            },
            { status: isCurrencyDisabled ? 422 : 500 }
        );
    }
}
