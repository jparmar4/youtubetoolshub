import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { USD_PRO_PLANS, type RazorpayPlanKey } from "@/lib/razorpay-plans";
import { siteConfig } from "@/config/site";

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      return NextResponse.json(
        {
          success: false,
          fallbackToRazorpay: true,
          error: "Stripe global checkout is not enabled on this server yet.",
        },
        { status: 503 },
      );
    }

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        { success: false, error: "Sign in to upgrade to Pro." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { plan?: unknown };
    const planKey: RazorpayPlanKey = body.plan === "yearly" ? "yearly" : "monthly";
    const planSpec = USD_PRO_PLANS[planKey];

    const configuredPriceId =
      planKey === "yearly"
        ? process.env.STRIPE_PRICE_YEARLY_ID
        : process.env.STRIPE_PRICE_MONTHLY_ID;

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url).replace(/\/$/, "");
    const params = new URLSearchParams();
    params.set("mode", "subscription");
    params.set("customer_email", email);
    params.set("client_reference_id", email);
    params.set("allow_promotion_codes", "true");
    params.set(
      "success_url",
      `${baseUrl}/upgrade/success?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
    );
    params.set("cancel_url", `${baseUrl}/pricing?canceled=1`);
    params.set("metadata[user_email]", email);
    params.set("metadata[plan]", planSpec.canonicalPlan);
    params.set("subscription_data[metadata][user_email]", email);
    params.set("subscription_data[metadata][plan]", planSpec.canonicalPlan);

    if (configuredPriceId) {
      params.set("line_items[0][price]", configuredPriceId);
      params.set("line_items[0][quantity]", "1");
    } else {
      params.set("line_items[0][price_data][currency]", "usd");
      params.set("line_items[0][price_data][unit_amount]", String(planSpec.amountCents));
      params.set(
        "line_items[0][price_data][recurring][interval]",
        planKey === "yearly" ? "year" : "month",
      );
      params.set(
        "line_items[0][price_data][product_data][name]",
        `YouTube Tools Hub ${planSpec.name}`,
      );
      params.set(
        "line_items[0][price_data][product_data][description]",
        "Ad-Free workspace, Priority AI Models, 15 HD thumbnails/day, never-expiring Cloud Vault, Competitor Watchlist & API keys.",
      );
      params.set("line_items[0][quantity]", "1");
    }

    const stripeResp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(12_000),
    });

    const stripeJson = (await stripeResp.json().catch(() => null)) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    } | null;

    if (!stripeResp.ok || !stripeJson?.url) {
      return NextResponse.json(
        {
          success: false,
          error: stripeJson?.error?.message || "Failed to initialize Stripe checkout.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      sessionId: stripeJson.id,
      url: stripeJson.url,
    });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    return NextResponse.json(
      { success: false, error: "Could not start Stripe checkout." },
      { status: 500 },
    );
  }
}
