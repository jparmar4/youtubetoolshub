import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { USD_PRO_PLANS, type RazorpayPlanKey } from "@/lib/razorpay-plans";

// Initialize Razorpay lazily to avoid build-time errors
function getRazorpay() {
    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID || "",
        key_secret: process.env.RAZORPAY_KEY_SECRET || "",
    });
}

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
        if (!session?.user?.email) {
            return NextResponse.json(
                { success: false, error: "Authentication required" },
                { status: 401 },
            );
        }

        const rateLimit = enforceRateLimit(
            `create-order:${session.user.email.toLowerCase()}`,
            10,
            60 * 60 * 1000,
        );
        if (!rateLimit.allowed) {
            return NextResponse.json(
                { success: false, error: "Too many order attempts. Please try again later." },
                { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
            );
        }

        // Check if keys are configured
        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            return NextResponse.json(
                { success: false, error: "Payment gateway not configured" },
                { status: 500 }
            );
        }

        const parsedBody = await request.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const { plan } = parsedBody;

        const planKey =
            typeof plan === "string" && Object.hasOwn(USD_PRO_PLANS, plan)
                ? (plan as RazorpayPlanKey)
                : null;
        if (!planKey) {
            return NextResponse.json(
                { success: false, error: "Invalid plan selected" },
                { status: 400 },
            );
        }

        const selectedPlan = USD_PRO_PLANS[planKey];
        const razorpay = getRazorpay();
        const order = await razorpay.orders.create({
            amount: selectedPlan.amountCents, // USD cents (600 = $6.00, 5900 = $59.00)
            currency: selectedPlan.currency,
            receipt: `rcpt_${Date.now()}`,
            notes: {
                plan_type: planKey,
                billing_mode: "usd_order",
                description: selectedPlan.name,
                user_email: session.user.email.toLowerCase(),
            },
        });

        return NextResponse.json({
            success: true,
            orderId: order.id,
            amount: selectedPlan.amountCents,
            currency: selectedPlan.currency,
            name: selectedPlan.name,
            keyId: process.env.RAZORPAY_KEY_ID,
        });
    } catch (error) {
        const desc = getRazorpayErrorDescription(error);
        console.error("Error creating USD order:", desc || error);
        const isCurrencyDisabled = /currency|international/i.test(desc);
        return NextResponse.json(
            {
                success: false,
                error: isCurrencyDisabled
                    ? "USD international payments are not enabled on this Razorpay merchant account yet. Enable International Payments (USD) in Razorpay Dashboard."
                    : "Failed to create USD checkout order.",
                code: isCurrencyDisabled ? "INTERNATIONAL_NOT_ENABLED" : "ORDER_CREATE_FAILED",
            },
            { status: isCurrencyDisabled ? 422 : 500 }
        );
    }
}

// Force dynamic rendering
export const dynamic = "force-dynamic";
