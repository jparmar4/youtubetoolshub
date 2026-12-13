import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { hasActiveSubscription } from "@/lib/subscription";
import { AI_FREE_DAILY_CREDITS, getTotalAiCreditsUsed } from "@/lib/usage";

/** Free members share 2 total AI prompt credits per rolling 24h across all AI tools */
export const AI_FREE_HOURLY_LIMIT = AI_FREE_DAILY_CREDITS;
export const AI_FREE_DAILY_LIMIT = AI_FREE_DAILY_CREDITS;
export const AI_PRO_HOURLY_LIMIT = 60;
/** Pro users keep a generous daily ceiling too (60/hr × 10h of heavy use). */
export const AI_PRO_DAILY_LIMIT = 600;
export const AI_TOOL_DAILY_FREE_LIMIT = AI_FREE_DAILY_CREDITS;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface AIAuthRateContext {
  ip: string;
  email: string;
  isPro: boolean;
}

async function getPersistedDailyAiCredits(email: string): Promise<number> {
  const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  const host = process.env.MYSQL_HOST || process.env.DB_HOST;
  const user = process.env.MYSQL_USER || process.env.DB_USER;
  const password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD;
  const database = process.env.MYSQL_DATABASE || process.env.DB_NAME;
  const dbReady =
    (connectionUrl && connectionUrl.startsWith("mysql://")) ||
    Boolean(host && user && password && database);
  if (!dbReady) return 0;

  try {
    const today = new Date().toISOString().split("T")[0];
    const { rows } = await db.sql`
      SELECT date, usage_data FROM user_usage WHERE user_email = ${email} LIMIT 1
    `;
    const record = rows[0];
    if (!record) return 0;

    const recordDate =
      record.date instanceof Date
        ? record.date.toISOString().split("T")[0]
        : String(record.date).split("T")[0];
    if (recordDate !== today) return 0;

    const parsed =
      typeof record.usage_data === "string"
        ? (JSON.parse(record.usage_data) as Record<string, number>)
        : ((record.usage_data || {}) as Record<string, number>);
    return getTotalAiCreditsUsed(parsed);
  } catch (err) {
    console.warn("[AI Rate Limit] DB credit check failed, using server window:", err);
    return 0;
  }
}

export async function checkAIGlobalRateLimit(
  headers: Headers,
): Promise<
  | { allowed: true; context: AIAuthRateContext }
  | { allowed: false; response: NextResponse }
> {
  const ip = getRequestIp(headers);
  let email: string | null = null;
  try {
    const session = await auth();
    email = session?.user?.email?.trim().toLowerCase() || null;
  } catch (err) {
    console.warn("[AI Rate Limit] Failed to read auth session:", err);
  }

  // Paid AI tools require a signed-in member account (no anonymous free AI usage)
  if (!email) {
    return {
      allowed: false,
      response: NextResponse.json(
        {
          error:
            "Please sign in to use AI-powered tools. Free members get 2 shared AI prompt credits per 24 hours.",
          code: "AUTH_REQUIRED",
          signInRequired: true,
        },
        { status: 401 },
      ),
    };
  }

  let isPro = false;
  try {
    isPro = await hasActiveSubscription(email);
  } catch (err) {
    console.error("[AI Rate Limit] Failed to check subscription, falling back to free:", err);
    isPro = false;
  }

  if (!isPro) {
    const dbTotalUsed = await getPersistedDailyAiCredits(email);
    if (dbTotalUsed >= AI_FREE_DAILY_LIMIT) {
      return {
        allowed: false,
        response: NextResponse.json(
          {
            error:
              "You have used all 2 shared AI prompt credits in your 24-hour free member limit. Upgrade to Pro for unlimited AI access.",
            code: "DAILY_LIMIT",
            upgradeRequired: true,
          },
          { status: 429 },
        ),
      };
    }
  }

  const hourlyKey = `ai-text-h:user:${email}`;
  const dailyKey = `ai-credits-24h:user:${email}`;
  const hourlyLimit = isPro ? AI_PRO_HOURLY_LIMIT : AI_FREE_HOURLY_LIMIT;
  const dailyLimit = isPro ? AI_PRO_DAILY_LIMIT : AI_FREE_DAILY_LIMIT;

  const hourly = enforceRateLimit(hourlyKey, hourlyLimit, HOUR_MS);
  if (!hourly.allowed) {
    return {
      allowed: false,
      response: NextResponse.json(
        { error: "Too many requests. Please try again later.", code: "RATE_LIMIT" },
        { status: 429, headers: { "Retry-After": String(hourly.retryAfterSeconds) } },
      ),
    };
  }

  const daily = enforceRateLimit(dailyKey, dailyLimit, DAY_MS);
  if (!daily.allowed) {
    return {
      allowed: false,
      response: NextResponse.json(
        isPro
          ? { error: "Daily usage ceiling reached. Please try again tomorrow.", code: "DAILY_LIMIT" }
          : {
              error:
                "You have used all 2 shared AI prompt credits in your 24-hour free member limit. Upgrade to Pro for unlimited AI access.",
              code: "DAILY_LIMIT",
              upgradeRequired: true,
            },
        { status: 429, headers: { "Retry-After": String(daily.retryAfterSeconds) } },
      ),
    };
  }

  return { allowed: true, context: { ip, email, isPro } };
}

export function checkAIToolDailyLimit(
  _context: AIAuthRateContext,
  _toolKey: string,
): { allowed: true } | { allowed: false; response: NextResponse } {
  void _context;
  void _toolKey;
  // Shared 2-credit 24h cap across all AI tools is enforced authoritatively in checkAIGlobalRateLimit
  return { allowed: true };
}
