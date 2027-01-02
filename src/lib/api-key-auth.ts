import "server-only";

import crypto from "node:crypto";
import { db } from "@/lib/db";
import { hasActiveSubscription } from "@/lib/subscription";

export interface ApiKeyAuthResult {
  provided: boolean;
  valid: boolean;
  userEmail?: string;
  keyId?: string;
  isPro?: boolean;
  error?: string;
}

/**
 * Extracts and verifies a Developer & MCP API key (`yth_live_*`) from either
 * `Authorization: Bearer <key>` or `X-API-Key: <key>`.
 */
export async function verifyDeveloperApiKey(request: Request): Promise<ApiKeyAuthResult> {
  const authHeader = (request.headers.get("authorization") || "").trim();
  const xApiKey = (request.headers.get("x-api-key") || "").trim();

  let rawKey = "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    rawKey = authHeader.slice(7).trim();
  } else if (xApiKey) {
    rawKey = xApiKey;
  }

  if (!rawKey) {
    return { provided: false, valid: false };
  }

  if (!rawKey.startsWith("yth_live_") || rawKey.length < 32 || rawKey.length > 128) {
    return { provided: true, valid: false, error: "Invalid API key format." };
  }

  try {
    const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
    const { rows } = await db.sql<{ id: string; user_email: string }>`
      SELECT id, user_email
      FROM user_api_keys
      WHERE key_hash = ${keyHash}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) {
      return { provided: true, valid: false, error: "API key not found or revoked." };
    }

    const isPro = await hasActiveSubscription(row.user_email);
    if (!isPro) {
      return {
        provided: true,
        valid: false,
        userEmail: row.user_email,
        error: "An active Pro subscription is required to use Developer & MCP API keys.",
      };
    }

    // Fire-and-forget last_used_at audit stamp
    void db.sql`
      UPDATE user_api_keys
      SET last_used_at = NOW()
      WHERE id = ${row.id}
    `.catch(() => {});

    return {
      provided: true,
      valid: true,
      userEmail: row.user_email,
      keyId: row.id,
      isPro: true,
    };
  } catch (err) {
    console.error("[ApiKeyAuth] Verification error:", err);
    return { provided: true, valid: false, error: "Unable to verify API key right now." };
  }
}
