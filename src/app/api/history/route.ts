
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { hasActiveSubscription } from "@/lib/subscription";
import { verifyOrigin } from "@/lib/verifyOrigin";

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

export async function GET() {
    try {
        let session = null;
        try {
            session = await auth();
        } catch {
            session = null;
        }
        if (!session || !session.user?.email) {
            return NextResponse.json({ authenticated: false, items: [] }, { status: 200 });
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }

        const email = session.user.email;
        const isProServer = await hasActiveSubscription(email);
        const itemLimit = isProServer ? 200 : 50;

        // Fetch valid items for this user (Pro items never expire)
        const { rows } = await db.sql`
            SELECT * FROM history_items 
            WHERE user_email = ${email} 
            AND (expires_at IS NULL OR expires_at > NOW()) 
            ORDER BY created_at DESC 
            LIMIT ${itemLimit}
        `;

        // Map to frontend format. A single malformed row must not 500 the
        // user's whole history — fall back to the raw string.
        const mapped = rows.map(item => {
            let content: unknown = item.content;
            if (typeof content === 'string') {
                try {
                    content = JSON.parse(content);
                } catch {
                    // keep raw string
                }
            }
            return {
                id: item.id,
                tool_slug: item.tool_slug,
                type: item.type || (item.tool_slug.includes('audit') ? 'audit' :
                    item.tool_slug.includes('title') ? 'title' :
                        item.tool_slug.includes('idea') ? 'idea' : 'other'),
                content,
                created_at: item.created_at,
            };
        });

        return NextResponse.json(mapped);
    } catch (error) {
        console.error("History fetch error:", error);
        if (isDbUnavailableError(error)) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }
        return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
    }
}

// Save item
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

        const rawBody = await request.text();
        // Cap payload size so history can't be used as free unbounded storage
        if (rawBody.length > 100_000) {
            return NextResponse.json({ error: "Payload too large" }, { status: 413 });
        }

        let parsedBody: unknown;
        try {
            parsedBody = JSON.parse(rawBody);
        } catch {
            return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
            return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
        }
        const body = parsedBody as { toolSlug?: unknown; type?: unknown; content?: unknown };

        const { toolSlug, type, content } = body;
        const email = session.user.email;

        // Validate toolSlug (same shape as usage/route.ts — lowercase slugs)
        if (!toolSlug || typeof toolSlug !== "string" || !/^[a-z0-9-]{1,100}$/.test(toolSlug)) {
            return NextResponse.json({ error: "Invalid toolSlug" }, { status: 400 });
        }

        if (content == null) {
            return NextResponse.json({ error: "Content is required" }, { status: 400 });
        }

        const contentStr = JSON.stringify(content);
        if (contentStr.length > 80_000) {
            return NextResponse.json({ error: "Content too large" }, { status: 413 });
        }

        if (type != null && (typeof type !== "string" || type.length > 50)) {
            return NextResponse.json({ error: "Invalid type" }, { status: 400 });
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }

        // Determine retention server-side from DB — Pro Cloud Vault never expires
        const isProServer = await hasActiveSubscription(email);
        let expiresAt: Date | null = null;
        if (!isProServer) {
            expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 14);
        }

        const id = crypto.randomUUID();

        await db.sql`
            INSERT INTO history_items (id, user_email, tool_slug, content, type, expires_at)
            VALUES (${id}, ${email}, ${toolSlug}, ${contentStr}, ${type || 'other'}, ${expiresAt})
        `;

        return NextResponse.json({ id: id, success: true });
    } catch (error) {
        console.error("History save error:", error);
        if (isDbUnavailableError(error)) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }
        return NextResponse.json({ error: "Failed to save item" }, { status: 500 });
    }
}

// Delete item
export async function DELETE(request: Request) {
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

        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id");

        if (!id) {
            return NextResponse.json({ error: "Missing ID" }, { status: 400 });
        }

        if (!isDbConfigured()) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }

        const email = session.user.email;

        await db.sql`
            DELETE FROM history_items 
            WHERE id = ${id} AND user_email = ${email}
        `;

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("History delete error:", error);
        if (isDbUnavailableError(error)) {
            return NextResponse.json(
                { error: "History storage is temporarily unavailable." },
                { status: 503 },
            );
        }
        return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
    }
}
