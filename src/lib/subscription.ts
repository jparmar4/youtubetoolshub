import "server-only";

import { db } from "@/lib/db";

export interface SubscriptionDetails {
  isPro: boolean;
  plan: string | null;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
  provider: "stripe" | "razorpay" | null;
  customerId: string | null;
  canManageBilling: boolean;
}

/**
 * A subscription grants access until the end of the paid period, even after
 * cancellation: Razorpay or Stripe may mark a subscription cancelled when
 * auto-renew is turned off, while the user remains paid through `end_date`.
 */
export async function hasActiveSubscription(email: string): Promise<boolean> {
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail) {
    return false;
  }

  try {
    const { rows } = await db.sql`
      SELECT end_date
      FROM subscriptions
      WHERE user_email = ${normalizedEmail}
        AND status IN ('active', 'cancelled', 'halted')
        AND end_date > NOW()
      LIMIT 1
    `;
    const endDate = rows[0]?.end_date ? new Date(rows[0].end_date) : null;
    return Boolean(endDate && endDate > new Date());
  } catch (error) {
    console.error("[Subscription] Error checking subscription status (defaulting to free):", error);
    return false;
  }
}

export async function getSubscriptionDetails(email: string): Promise<SubscriptionDetails> {
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail) {
    return {
      isPro: false,
      plan: null,
      status: null,
      startDate: null,
      endDate: null,
      provider: null,
      customerId: null,
      canManageBilling: false,
    };
  }

  try {
    const [{ rows: subRows }, { rows: profileRows }] = await Promise.all([
      db.sql`
        SELECT plan, status, start_date, end_date
        FROM subscriptions
        WHERE user_email = ${normalizedEmail}
        LIMIT 1
      `,
      db.sql`
        SELECT provider, customer_id
        FROM billing_profiles
        WHERE user_email = ${normalizedEmail}
        LIMIT 1
      `,
    ]);

    const sub = subRows[0];
    const profile = profileRows[0];
    const endDateObj = sub?.end_date ? new Date(sub.end_date) : null;
    const isPro = Boolean(
      sub &&
        ["active", "cancelled", "halted"].includes(String(sub.status || "").toLowerCase()) &&
        endDateObj &&
        endDateObj > new Date(),
    );

    const provider =
      profile?.provider === "stripe"
        ? "stripe"
        : profile?.provider === "razorpay" || sub
          ? "razorpay"
          : null;
    const customerId = typeof profile?.customer_id === "string" ? profile.customer_id : null;

    return {
      isPro,
      plan: sub?.plan ? String(sub.plan) : null,
      status: sub?.status ? String(sub.status) : null,
      startDate: sub?.start_date ? new Date(sub.start_date).toISOString() : null,
      endDate: endDateObj ? endDateObj.toISOString() : null,
      provider,
      customerId,
      canManageBilling: Boolean(provider === "stripe" && customerId && process.env.STRIPE_SECRET_KEY),
    };
  } catch (error) {
    console.error("[Subscription] Error loading subscription details:", error);
    return {
      isPro: false,
      plan: null,
      status: null,
      startDate: null,
      endDate: null,
      provider: null,
      customerId: null,
      canManageBilling: false,
    };
  }
}
