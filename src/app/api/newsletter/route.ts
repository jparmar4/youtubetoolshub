import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { db } from "@/lib/db";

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

export async function POST(request: NextRequest) {
  try {
    const ip = getRequestIp(request.headers);
    const rateLimit = enforceRateLimit(`newsletter:${ip}`, 5, 60 * 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many subscription attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { email } = body as { email?: unknown };

    // Validate email
    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 },
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 },
      );
    }

    if (normalizedEmail.length > 254) {
      return NextResponse.json(
        { error: "Email address is too long" },
        { status: 400 },
      );
    }

    if (!isDbConfigured()) {
      return NextResponse.json(
        { error: "Newsletter signup is temporarily unavailable. Please try again later." },
        { status: 503 },
      );
    }

    // Check for duplicates directly in MySQL (the single durable store).
    try {
      const { rows: existing } = await db.sql<{ email: string }>`
        SELECT email FROM newsletter_subscribers WHERE email = ${normalizedEmail} LIMIT 1
      `;
      if (existing.length > 0) {
        return NextResponse.json(
          { message: "You're already subscribed! Check your inbox for our latest tips." },
          { status: 200 },
        );
      }
    } catch (dbErr) {
      console.error("[Newsletter] Duplicate check error:", dbErr);
      if (isDbUnavailableError(dbErr)) {
        return NextResponse.json(
          { error: "Newsletter signup is temporarily unavailable. Please try again later." },
          { status: 503 },
        );
      }
      // Fall through — INSERT IGNORE below still prevents duplicates.
    }

    const source = (request.headers.get("referer") || "direct").slice(0, 255);

    // Persist to MySQL (INSERT IGNORE guards against duplicate-key races).
    await db.sql`
      INSERT IGNORE INTO newsletter_subscribers (email, source)
      VALUES (${normalizedEmail}, ${source})
    `;

    return NextResponse.json(
      { message: "Successfully subscribed! Welcome to YouTube Tools Hub." },
      { status: 201 },
    );
  } catch (error) {
    console.error("[Newsletter] Error:", error);
    if (isDbUnavailableError(error)) {
      return NextResponse.json(
        { error: "Newsletter signup is temporarily unavailable. Please try again later." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405 },
  );
}
