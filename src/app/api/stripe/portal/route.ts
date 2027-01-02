import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { getSubscriptionDetails } from "@/lib/subscription";
import { siteConfig } from "@/config/site";

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      return NextResponse.json(
        { error: "Stripe Billing Portal is not enabled on this server." },
        { status: 503 },
      );
    }

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const details = await getSubscriptionDetails(email);
    if (details.provider !== "stripe" || !details.customerId) {
      return NextResponse.json(
        {
          error:
            "Self-serve Stripe portal is available for Stripe-billed subscriptions. For Razorpay subscriptions, email support@youtubetoolshub.com.",
        },
        { status: 400 },
      );
    }

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url).replace(/\/$/, "");
    const params = new URLSearchParams();
    params.set("customer", details.customerId);
    params.set("return_url", `${baseUrl}/dashboard/settings`);

    const resp = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await resp.json().catch(() => null)) as {
      url?: string;
      error?: { message?: string };
    } | null;

    if (!resp.ok || !data?.url) {
      return NextResponse.json(
        { error: data?.error?.message || "Could not open Stripe billing portal." },
        { status: 502 },
      );
    }

    return NextResponse.json({ url: data.url });
  } catch (error) {
    console.error("Stripe portal error:", error);
    return NextResponse.json(
      { error: "Unable to open billing portal right now." },
      { status: 500 },
    );
  }
}
