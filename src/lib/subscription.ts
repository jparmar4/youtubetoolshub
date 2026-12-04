import "server-only";

import { db } from "@/lib/db";

/**
 * A subscription grants access until the end of the paid period, even after
 * cancellation: Razorpay fires `subscription.cancelled` when auto-renew is
 * turned off, but the user has already paid through `end_date`. Revoking
 * access the moment `status` flips would take days the user paid for.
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
