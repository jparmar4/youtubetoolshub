/**
 * Single source of truth for Razorpay plan IDs and their canonical DB names.
 * Previously three routes re-declared these (with two different plan
 * vocabularies: "monthly"/"yearly" vs "pro-monthly"/"pro-yearly") and the
 * webhook guessed the plan by substring-matching an ID — both drift hazards.
 */

export const RAZORPAY_PLAN_IDS = {
  monthly: process.env.RAZORPAY_PLAN_MONTHLY_ID || "plan_RoHllplN8oKLO6",
  yearly: process.env.RAZORPAY_PLAN_YEARLY_ID || "plan_RoHnfy0vCII0Gq",
} as const;

export type RazorpayPlanKey = keyof typeof RAZORPAY_PLAN_IDS;

/** Canonical `subscriptions.plan` values written to MySQL. */
export type CanonicalPlanName = "pro-monthly" | "pro-yearly";

/** USD-only Pro catalog used for international checkout and verification */
export const USD_PRO_PLANS: Record<
  RazorpayPlanKey,
  {
    amountCents: number;
    currency: "USD";
    durationDays: number;
    canonicalPlan: CanonicalPlanName;
    name: string;
  }
> = {
  monthly: {
    amountCents: 600,
    currency: "USD",
    durationDays: 30,
    canonicalPlan: "pro-monthly",
    name: "Pro Monthly ($6.00 USD)",
  },
  yearly: {
    amountCents: 5900,
    currency: "USD",
    durationDays: 365,
    canonicalPlan: "pro-yearly",
    name: "Pro Yearly ($59.00 USD)",
  },
};

/** Map a Razorpay plan_id to its canonical DB name; null when unknown. */
export function planIdToCanonical(
  planId: string | undefined | null,
): CanonicalPlanName | null {
  if (planId === RAZORPAY_PLAN_IDS.yearly) return "pro-yearly";
  if (planId === RAZORPAY_PLAN_IDS.monthly) return "pro-monthly";
  return null;
}

export function planKeyToCanonical(planKey: unknown): CanonicalPlanName | null {
  if (planKey === "yearly") return "pro-yearly";
  if (planKey === "monthly") return "pro-monthly";
  return null;
}
