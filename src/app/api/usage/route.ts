
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { hasActiveSubscription } from "@/lib/subscription";
import { verifyOrigin } from "@/lib/verifyOrigin";
import {
    AI_FREE_DAILY_CREDITS,
    getTotalAiCreditsUsed,
    isAiCreditTool,
} from "@/lib/usage";

function isDbConfigured(): boolean {
    const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
    if (connectionUrl && connectionUrl.startsWith("mysql://")) {
        return true;
    }
    const host = process.env.MYSQL_HOST || process.env.DB_HOST;
    const user = process.env.MYSQL_USER || process.env.DB_USER;
    const password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD;
    const database = process.env.MYSQL_DATABASE || process.env.DB_NAME;
    return Boolean(host && user && password && database);
}

function isDbUnavailableError(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const err = error as { message?: unknown; code?: unknown };
    const msg = typeof err.message === "string" ? err.message : "";
    const code = typeof err.code === "string" ? err.code : "";
    if (msg.includes("Database not configured")) return true;
    return (
        code === "ECONNREFUSED" ||
        code === "ETIMEDOUT" ||
        code === "ENOTFOUND" ||
        code === "EAI_AGAIN" ||
        code === "PROTOCOL_CONNECTION_LOST" ||
        code === "ECONNRESET" ||
        code === "ER_ACCESS_DENIED_ERROR"
    );
}

function safeParseUsageData(raw: unknown): Record<string, number> {
    if (raw == null) return {};
    if (typeof raw === "string") {
        try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed)
                ? (parsed as Record<string, number>)
                : {};
        } catch {
            return {};
        }
    }
    if (typeof raw === "object" && !Array.isArray(raw)) {
        return raw as Record<string, number>;
    }
    return {};
}

// Fetch usage
export async function GET() {
    try {
        let session = null;
        try {
            session = await auth();
        } catch {
            session = null;
        }
        // If no user, we can returns null or specific status. 
        // Usage lib handles guest logic, here we only serve logged in users.
        if (!session || !session.user?.email) {
            return NextResponse.json({ usage: null });
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "Usage tracking is temporarily unavailable." },
                { status: 503 },
            );
        }

        const email = session.user.email;
        const today = new Date().toISOString().split('T')[0];

        // Fetch usage record
        const { rows } = await db.sql`
            SELECT * FROM user_usage WHERE user_email = ${email}
        `;

        const record = rows[0];

        // If no record or old date, return empty usage
        if (!record) {
            return NextResponse.json({ usage: {} });
        }

        const recordDate = record.date instanceof Date
            ? record.date.toISOString().split('T')[0]
            : String(record.date).split('T')[0];

        if (recordDate !== today) {
            return NextResponse.json({ usage: {} });
        }

        const usageData = safeParseUsageData(record.usage_data);

        return NextResponse.json({ usage: usageData });

    } catch (error) {
        console.error("Usage fetch error:", error);
        if (isDbUnavailableError(error)) {
            return NextResponse.json(
                { error: "Usage tracking is temporarily unavailable." },
                { status: 503 },
            );
        }
        return NextResponse.json({ error: "Failed to fetch usage" }, { status: 500 });
    }
}

// Increment usage
export async function POST(request: Request) {
    try {
        const originCheck = verifyOrigin(request);
        if (!originCheck.allowed) return originCheck.response;

        let session = null;
        try {
            session = await auth();
        } catch {
            session = null;
        }
        if (!session || !session.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const parsedBody = await request.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const { toolSlug } = parsedBody;

        // Validate toolSlug — must be a non-empty string of known slug characters
        if (
            !toolSlug ||
            typeof toolSlug !== "string" ||
            !/^[a-z0-9-]{1,80}$/.test(toolSlug)
        ) {
            return NextResponse.json({ error: "Invalid toolSlug" }, { status: 400 });
        }

        // Light rate limiting per user to prevent rapid-fire abuse
        const email = session.user.email;
        const today = new Date().toISOString().split('T')[0];
        const rateLimit = enforceRateLimit(`usage-post:${email}`, 60, 60_000);
        if (!rateLimit.allowed) {
            return NextResponse.json(
                { error: "Too many requests" },
                { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
            );
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "Usage tracking is temporarily unavailable." },
                { status: 503 },
            );
        }

        // We need to fetch, check date, increment, and save.
        // Postgres does not have deep merge for jsonb easily for this specific "increment field" logic via single query without functions.
        // So we will do read-modify-write which is acceptable here.

        const { rows } = await db.sql`
            SELECT * FROM user_usage WHERE user_email = ${email}
        `;

        let currentUsage: Record<string, number> = {};

        if (rows.length > 0) {
            const record = rows[0];
            const recordDate = record.date instanceof Date
                ? record.date.toISOString().split('T')[0]
                : String(record.date).split('T')[0];

            if (recordDate === today) {
                currentUsage = safeParseUsageData(record.usage_data);
            }
        }

        // Enforce shared 24h free-member cap across all AI tools on DB writes too
        if (isAiCreditTool(toolSlug)) {
            const isPro = await hasActiveSubscription(email).catch(() => false);
            if (!isPro && getTotalAiCreditsUsed(currentUsage) >= AI_FREE_DAILY_CREDITS) {
                return NextResponse.json(
                    { error: `Daily shared AI credit limit (${AI_FREE_DAILY_CREDITS} / 24h) reached.` },
                    { status: 429 },
                );
            }
        }

        // Increment
        const stats = currentUsage;
        const currentCount = stats[toolSlug] || 0;
        const newCount = currentCount + 1;

        const newUsage = { ...stats, [toolSlug]: newCount };
        const usageJson = JSON.stringify(newUsage);

        // Save (MySQL ON DUPLICATE KEY UPDATE)
        await db.sql`
            INSERT INTO user_usage (user_email, date, usage_data)
            VALUES (${email}, ${today}, ${usageJson})
            ON DUPLICATE KEY UPDATE date = VALUES(date), usage_data = VALUES(usage_data)
        `;

        return NextResponse.json({ usage: newCount });

    } catch (error) {
        console.error("Usage increment error:", error);
        if (isDbUnavailableError(error)) {
            return NextResponse.json(
                { error: "Usage tracking is temporarily unavailable." },
                { status: 503 },
            );
        }
        return NextResponse.json({ error: "Failed to increment usage" }, { status: 500 });
    }
}
