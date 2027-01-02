import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { verifyOrigin } from "@/lib/verifyOrigin";

const MAX_PAYLOAD_CHARS = 180_000;

export async function GET() {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { rows } = await db.sql<{
      workspace_json: unknown;
      video_packs_json: unknown;
      updated_at: string;
    }>`
      SELECT workspace_json, video_packs_json, updated_at
      FROM user_workspaces
      WHERE user_email = ${email}
      LIMIT 1
    `;

    const row = rows[0];
    if (!row) {
      return NextResponse.json({ workspace: null, videoPacks: null, updatedAt: null });
    }

    const parseJson = (val: unknown) => {
      if (typeof val === "string") {
        try {
          return JSON.parse(val);
        } catch {
          return null;
        }
      }
      return val ?? null;
    };

    return NextResponse.json({
      workspace: parseJson(row.workspace_json),
      videoPacks: parseJson(row.video_packs_json),
      updatedAt: row.updated_at || null,
    });
  } catch (error) {
    console.error("Workspace GET error:", error);
    return NextResponse.json({ error: "Failed to load cloud workspace" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const raw = await request.text();
    if (raw.length > MAX_PAYLOAD_CHARS) {
      return NextResponse.json({ error: "Workspace payload too large." }, { status: 413 });
    }

    let body: { workspace?: unknown; videoPacks?: unknown };
    try {
      body = JSON.parse(raw) as { workspace?: unknown; videoPacks?: unknown };
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Workspace payload must be a JSON object." }, { status: 400 });
    }

    const workspaceJson =
      body.workspace !== undefined ? JSON.stringify(body.workspace) : null;
    const videoPacksJson =
      body.videoPacks !== undefined ? JSON.stringify(body.videoPacks) : null;

    await db.sql`
      INSERT INTO user_workspaces (user_email, workspace_json, video_packs_json)
      VALUES (${email}, ${workspaceJson}, ${videoPacksJson})
      ON DUPLICATE KEY UPDATE
        workspace_json = COALESCE(VALUES(workspace_json), workspace_json),
        video_packs_json = COALESCE(VALUES(video_packs_json), video_packs_json)
    `;

    return NextResponse.json({ success: true, syncedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Workspace PUT error:", error);
    return NextResponse.json({ error: "Failed to sync cloud workspace" }, { status: 500 });
  }
}
