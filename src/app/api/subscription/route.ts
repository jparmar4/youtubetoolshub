import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getSubscriptionDetails } from "@/lib/subscription";

export async function GET() {
  try {
    let session = null;
    try {
      session = await auth();
    } catch {
      session = null;
    }

    const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY);

    if (!session || !session.user?.email) {
      return NextResponse.json({
        isPro: false,
        plan: null,
        status: null,
        endDate: null,
        provider: null,
        canManageBilling: false,
        stripeEnabled,
      });
    }

    const details = await getSubscriptionDetails(session.user.email);
    return NextResponse.json({
      ...details,
      stripeEnabled,
    });
  } catch (error) {
    console.error("Subscription check error:", error);
    return NextResponse.json({ error: "Failed to check subscription" }, { status: 500 });
  }
}
