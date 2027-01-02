import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { hasActiveSubscription } from "@/lib/subscription";
import {
  AI_FREE_DAILY_CREDITS,
  AI_GUEST_DAILY_CREDITS,
  AI_PRO_DAILY_IMAGE_LIMIT,
  getTotalAiCreditsUsed,
} from "@/lib/usage";
import { checkAiIpRateLimit, createRateLimitJsonResponse } from "@/lib/rateLimit";

/** Free members share 5 total AI prompt credits per rolling 24h across all AI tools */
export const AI_FREE_HOURLY_LIMIT = AI_FREE_DAILY_CREDITS;
export const AI_FREE_DAILY_LIMIT = AI_FREE_DAILY_CREDITS;
export const AI_GUEST_DAILY_LIMIT = AI_GUEST_DAILY_CREDITS;
export const AI_PRO_HOURLY_LIMIT = 80;
/** Pro users keep a generous daily text ceiling while image generations have a dedicated cap */
export const AI_PRO_DAILY_LIMIT = 600;
export const AI_PRO_BURST_10M_LIMIT = 100;
export const AI_TOOL_DAILY_FREE_LIMIT = AI_FREE_DAILY_CREDITS;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface AIAuthRateContext {
  ip: string;
  email: string | null;
  isPro: boolean;
  isGuest: boolean;
}

function isDbConfigured(): boolean {
  const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  const host = process.env.MYSQL_HOST || process.env.DB_HOST;
  const user = process.env.MYSQL_USER || process.env.DB_USER;
  const password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD;
  const database = process.env.MYSQL_DATABASE || process.env.DB_NAME;
  return Boolean(
    (connectionUrl && connectionUrl.startsWith("mysql://")) ||
      (host && user && password && database),
  );
}

async function getPersistedDailyAiCredits(email: string): Promise<number> {
  if (!isDbConfigured()) return 0;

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

/**
 * Authoritatively record an AI credit increment server-side in MySQL so
 * credit accounting cannot be bypassed by direct API calls skipping `/api/usage`.
 */
export async function recordServerAiCredit(
  context: AIAuthRateContext,
  toolSlug: string,
): Promise<void> {
  if (!context.email || !isDbConfigured()) return;
  const safeSlug = toolSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 80) || "ai_total";

  try {
    const today = new Date().toISOString().split("T")[0];
    const { rows } = await db.sql`
      SELECT date, usage_data FROM user_usage WHERE user_email = ${context.email} LIMIT 1
    `;
    let currentUsage: Record<string, number> = {};
    if (rows[0]) {
      const recordDate =
        rows[0].date instanceof Date
          ? rows[0].date.toISOString().split("T")[0]
          : String(rows[0].date).split("T")[0];
      if (recordDate === today) {
        currentUsage =
          typeof rows[0].usage_data === "string"
            ? (JSON.parse(rows[0].usage_data) as Record<string, number>)
            : ((rows[0].usage_data || {}) as Record<string, number>);
      }
    }
    currentUsage[safeSlug] = (Number(currentUsage[safeSlug]) || 0) + 1;
    const serialized = JSON.stringify(currentUsage);
    await db.sql`
      INSERT INTO user_usage (user_email, date, usage_data)
      VALUES (${context.email}, ${today}, ${serialized})
      ON DUPLICATE KEY UPDATE date = ${today}, usage_data = ${serialized}
    `;
  } catch (err) {
    console.warn("[AI Rate Limit] Failed to persist server credit:", err);
  }
}

export async function checkAIGlobalRateLimit(
  headers: Headers,
  options?: { scope?: string; isImageGeneration?: boolean },
): Promise<
  | { allowed: true; context: AIAuthRateContext }
  | { allowed: false; response: NextResponse | Response }
> {
  const ip = getRequestIp(headers);
  const scope = options?.scope || "ai-generate";
  const isImageGeneration = Boolean(options?.isImageGeneration);

  let email: string | null = null;
  try {
    const session = await auth();
    email = session?.user?.email?.trim().toLowerCase() || null;
  } catch (err) {
    console.warn("[AI Rate Limit] Failed to read auth session:", err);
  }

  let isPro = false;
  if (email) {
    try {
      isPro = await hasActiveSubscription(email);
    } catch (err) {
      console.error("[AI Rate Limit] Failed to check subscription, falling back to free:", err);
      isPro = false;
    }
  }

  // Apply IP sliding-window guard AFTER auth/Pro lookup so Pro users get a 5x burst ceiling
  const ipRate = checkAiIpRateLimit(
    headers,
    isPro ? `${scope}:pro` : scope,
    isPro ? AI_PRO_BURST_10M_LIMIT : 20,
  );
  if (!ipRate.allowed) {
    return {
      allowed: false,
      response: createRateLimitJsonResponse(
        ipRate,
        isPro
          ? "High burst rate detected. Please pause a moment before running more AI requests."
          : "Too many AI requests from this IP. Limit is 20 requests per 10 minutes.",
      ),
    };
  }

  // Anonymous browser visitors get 2 free trial AI runs / 24h (text & critique)
  // before being prompted to sign in for 5 daily member credits or Pro.
  if (!email) {
    if (isImageGeneration) {
      const imgTrial = enforceRateLimit(`ai-guest-img-24h:ip:${ip}`, 1, DAY_MS);
      if (!imgTrial.allowed) {
        return {
          allowed: false,
          response: NextResponse.json(
            {
              error:
                "You've used your free guest AI thumbnail trial. Sign in with Google for 5 daily credits or upgrade to Pro.",
              code: "AUTH_REQUIRED",
              signInRequired: true,
            },
            { status: 401 },
          ),
        };
      }
    } else {
      const guestDaily = enforceRateLimit(
        `ai-guest-24h:ip:${ip}`,
        AI_GUEST_DAILY_LIMIT,
        DAY_MS,
      );
      if (!guestDaily.allowed) {
        return {
          allowed: false,
          response: NextResponse.json(
            {
              error: `You've used your ${AI_GUEST_DAILY_LIMIT} free guest AI trials for today. Sign in free for ${AI_FREE_DAILY_LIMIT} daily credits, or go Pro for unlimited access.`,
              code: "AUTH_REQUIRED",
              signInRequired: true,
            },
            { status: 401 },
          ),
        };
      }
    }

    return { allowed: true, context: { ip, email: null, isPro: false, isGuest: true } };
  }

  if (isPro && isImageGeneration) {
    const proImgDaily = enforceRateLimit(
      `ai-pro-img-24h:user:${email}`,
      AI_PRO_DAILY_IMAGE_LIMIT,
      DAY_MS,
    );
    if (!proImgDaily.allowed) {
      return {
        allowed: false,
        response: NextResponse.json(
          {
            error: `You've reached today's Pro HD Thumbnail limit (${AI_PRO_DAILY_IMAGE_LIMIT} renders / 24h). Text AI tools remain unlimited.`,
            code: "DAILY_IMAGE_LIMIT",
          },
          { status: 429, headers: { "Retry-After": String(proImgDaily.retryAfterSeconds) } },
        ),
      };
    }
  }

  if (!isPro) {
    const dbTotalUsed = await getPersistedDailyAiCredits(email);
    if (dbTotalUsed >= AI_FREE_DAILY_LIMIT) {
      return {
        allowed: false,
        response: NextResponse.json(
          {
            error: `You have used all ${AI_FREE_DAILY_LIMIT} shared AI prompt credits in your 24-hour free member limit. Upgrade to Pro for unlimited AI access.`,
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
              error: `You have used all ${AI_FREE_DAILY_LIMIT} shared AI prompt credits in your 24-hour free member limit. Upgrade to Pro for unlimited AI access.`,
              code: "DAILY_LIMIT",
              upgradeRequired: true,
            },
        { status: 429, headers: { "Retry-After": String(daily.retryAfterSeconds) } },
      ),
    };
  }

  return { allowed: true, context: { ip, email, isPro, isGuest: false } };
}

export function checkAIToolDailyLimit(
  _context: AIAuthRateContext,
  _toolKey: string,
): { allowed: true } | { allowed: false; response: NextResponse } {
  void _context;
  void _toolKey;
  return { allowed: true };
}
