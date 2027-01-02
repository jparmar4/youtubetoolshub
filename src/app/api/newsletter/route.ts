import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { siteConfig } from "@/config/site";

async function sendWelcomeMatrixEmail(toEmail: string): Promise<boolean> {
  const host = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const gmailUser = process.env.EMAIL_USER?.trim();
  const gmailPass = process.env.EMAIL_PASS?.trim();

  const useSmtp = Boolean(host && smtpUser && smtpPass);
  const useGmail = !useSmtp && Boolean(gmailUser && gmailPass);
  if (!useSmtp && !useGmail) return false;

  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = useSmtp
      ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user: smtpUser!, pass: smtpPass! },
        })
      : nodemailer.createTransport({
          service: "gmail",
          auth: { user: gmailUser!, pass: gmailPass! },
        });
    const senderAddress = useSmtp ? smtpUser! : gmailUser!;

    const reportUrl = `${siteConfig.url}/research/youtube-cpm-rpm-report-2026`;
    const nicheUrl = `${siteConfig.url}/blog/youtube-niche-finder-b2b-profitability-guide`;
    const algoUrl = `${siteConfig.url}/blog/youtube-algorithm-explained-2027`;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"YouTube Tools Hub" <${senderAddress}>`,
      to: toEmail,
      subject: "Your 2027 YouTube SEO & High-CPM Niche Matrix",
      text: [
        "Welcome to YouTube Tools Hub!",
        "",
        "Here are your direct links to the 2027 Creator Growth Matrix:",
        `1. 52-Country CPM & RPM Benchmark Report: ${reportUrl}`,
        `2. 2027 High-CPM & B2B Niche Profitability Guide: ${nicheUrl}`,
        `3. 2027 YouTube Algorithm 4-Feed Breakdown: ${algoUrl}`,
        `4. Free Creator Tools Suite (No Extension): ${siteConfig.url}/tools`,
      ].join("\n"),
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;">
          <h2 style="color:#6d28d9;">Your 2027 YouTube Growth &amp; High-CPM Matrix</h2>
          <p>Thanks for joining YouTube Tools Hub. Jump straight into your creator benchmarks:</p>
          <ul>
            <li><a href="${reportUrl}"><strong>52-Country CPM &amp; RPM Benchmark Report</strong></a></li>
            <li><a href="${nicheUrl}"><strong>2027 High-CPM &amp; B2B Niche Profitability Matrix</strong></a></li>
            <li><a href="${algoUrl}"><strong>2027 YouTube Algorithm 4-Feed Breakdown</strong></a></li>
            <li><a href="${siteConfig.url}/tools"><strong>Open All Free Browser Tools</strong></a></li>
          </ul>
          <p style="font-size:12px;color:#64748b;">— Jitu, Founder of YouTube Tools Hub</p>
        </div>
      `,
    });
    return true;
  } catch (err) {
    console.warn("[Newsletter] Welcome email delivery skipped:", err);
    return false;
  }
}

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

    const emailed = await sendWelcomeMatrixEmail(normalizedEmail);

    return NextResponse.json(
      {
        message: emailed
          ? "Subscribed! Your 2027 Creator Growth Matrix is on its way to your inbox."
          : "Subscribed! Your 2027 Creator Growth Matrix is unlocked below.",
        emailed,
        matrixUrl: "/blog/youtube-niche-finder-b2b-profitability-guide",
        reportUrl: "/resources/youtube-cpm-rates",
      },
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
