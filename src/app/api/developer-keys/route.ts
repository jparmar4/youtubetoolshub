import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { hasActiveSubscription } from "@/lib/subscription";

const MAX_KEYS_PER_PRO_USER = 5;

export async function GET() {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isPro = await hasActiveSubscription(email);
    const { rows } = await db.sql`
      SELECT id, key_prefix, label, created_at, last_used_at
      FROM user_api_keys
      WHERE user_email = ${email}
      ORDER BY created_at DESC
    `;

    return NextResponse.json({ isPro, keys: rows });
  } catch (error) {
    console.error("Developer keys GET error:", error);
    return NextResponse.json({ error: "Failed to load API keys" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isPro = await hasActiveSubscription(email);
    if (!isPro) {
      return NextResponse.json(
        { error: "Pro subscription required to generate Developer & MCP API keys." },
        { status: 403 },
      );
    }

    const { rows: existing } = await db.sql<{ cnt: number }>`
      SELECT COUNT(*) as cnt FROM user_api_keys WHERE user_email = ${email}
    `;
    if (Number(existing[0]?.cnt || 0) >= MAX_KEYS_PER_PRO_USER) {
      return NextResponse.json(
        { error: `Maximum ${MAX_KEYS_PER_PRO_USER} active API keys per account. Revoke an old key first.` },
        { status: 400 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { label?: unknown };
    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : "Creator Automation Key";

    const rawSecret = `yth_live_${crypto.randomBytes(24).toString("hex")}`;
    const keyPrefix = rawSecret.slice(0, 16);
    const keyHash = crypto.createHash("sha256").update(rawSecret).digest("hex");
    const id = crypto.randomUUID();

    await db.sql`
      INSERT INTO user_api_keys (id, user_email, key_prefix, key_hash, label)
      VALUES (${id}, ${email}, ${keyPrefix}, ${keyHash}, ${label})
    `;

    return NextResponse.json({
      id,
      key: rawSecret, // Shown once!
      keyPrefix,
      label,
    });
  } catch (error) {
    console.error("Developer keys POST error:", error);
    return NextResponse.json({ error: "Failed to create API key" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing key id" }, { status: 400 });
    }

    await db.sql`
      DELETE FROM user_api_keys
      WHERE id = ${id} AND user_email = ${email}
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Developer keys DELETE error:", error);
    return NextResponse.json({ error: "Failed to revoke API key" }, { status: 500 });
  }
}
