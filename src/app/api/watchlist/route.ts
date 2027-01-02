import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { hasActiveSubscription } from "@/lib/subscription";
import {
  CHANNEL_STATS_REVALIDATE_SECONDS,
  fetchChannelRssFeed,
  fetchYouTubeApiWithRotation,
} from "@/lib/youtubeApiClient";

const FREE_WATCHLIST_LIMIT = 3;
const PRO_WATCHLIST_LIMIT = 25;

function median(values: number[]): number {
  const valid = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 0
    ? Math.round((valid[mid - 1] + valid[mid]) / 2)
    : valid[mid];
}

async function scanPublicChannelSnapshot(rawQuery: string): Promise<{
  channelId: string;
  handle: string;
  title: string;
  avatar: string | null;
  subscribers: number | null;
  medianViews: number;
  latestVideoId: string | null;
  latestVideoTitle: string | null;
  latestThumbnail: string | null;
  topOutlierRatio: number;
} | null> {
  const trimmed = rawQuery.trim();
  let channelId: string | null = /^UC[A-Za-z0-9_-]{20,30}$/.test(trimmed) ? trimmed : null;
  let handle = trimmed.startsWith("@") ? trimmed : "";

  if (!channelId && trimmed.includes("youtube.com")) {
    try {
      const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
      const segs = u.pathname.split("/").filter(Boolean);
      if (segs[0]?.startsWith("@")) handle = segs[0];
      else if (segs[0] === "channel" && segs[1]?.startsWith("UC")) channelId = segs[1];
    } catch {
      // ignore
    }
  }
  if (!channelId && !handle && /^[A-Za-z0-9_.-]{2,64}$/.test(trimmed)) {
    handle = `@${trimmed}`;
  }

  let title = handle || channelId || trimmed;
  let avatar: string | null = null;
  let subscribers: number | null = null;

  if (channelId || handle) {
    const param = channelId
      ? `id=${encodeURIComponent(channelId)}`
      : `forHandle=${encodeURIComponent(handle.replace(/^@/, ""))}`;
    const apiRes = await fetchYouTubeApiWithRotation<{
      items?: Array<{
        id?: string;
        snippet?: { title?: string; customUrl?: string; thumbnails?: { default?: { url?: string }; medium?: { url?: string } } };
        statistics?: { subscriberCount?: string };
      }>;
    }>(`channels?part=snippet,statistics&${param}`, {
      revalidate: CHANNEL_STATS_REVALIDATE_SECONDS,
    });
    const item = apiRes.ok ? apiRes.data.items?.[0] : undefined;
    if (item?.id) {
      channelId = item.id;
      title = item.snippet?.title || title;
      handle = item.snippet?.customUrl || handle || channelId;
      avatar = item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || null;
      subscribers = item.statistics?.subscriberCount
        ? Number.parseInt(item.statistics.subscriberCount, 10)
        : null;
    }
  }

  if (!channelId && handle) {
    try {
      const resp = await fetch(`https://www.youtube.com/${encodeURIComponent(handle)}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(8_000),
      });
      if (resp.ok) {
        const html = await resp.text();
        const cidMatch =
          html.match(/"externalId":"(UC[A-Za-z0-9_-]{20,30})"/) ||
          html.match(/"channelId":"(UC[A-Za-z0-9_-]{20,30})"/);
        if (cidMatch) channelId = cidMatch[1];
        const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/);
        if (ogTitle) title = ogTitle[1];
        const ogImg = html.match(/<meta property="og:image" content="([^"]+)"/);
        if (ogImg) avatar = ogImg[1];
      }
    } catch {
      // ignore
    }
  }

  if (!channelId) return null;

  const rss = await fetchChannelRssFeed(channelId);
  const entries = rss?.entries || [];
  const med = median(entries.map((e) => e.views));
  const latest = entries[0] || null;
  const maxViews = entries.reduce((m, e) => Math.max(m, e.views || 0), 0);
  const topOutlierRatio = med > 0 ? Number((maxViews / med).toFixed(2)) : 1.0;

  return {
    channelId,
    handle: handle || rss?.channelTitle || channelId,
    title: rss?.channelTitle || title,
    avatar,
    subscribers,
    medianViews: med,
    latestVideoId: latest?.videoId || null,
    latestVideoTitle: latest?.title || null,
    latestThumbnail: latest?.thumbnail || null,
    topOutlierRatio,
  };
}

export async function GET() {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isPro = await hasActiveSubscription(email);
    const { rows } = await db.sql`
      SELECT id, channel_handle, channel_id, channel_title, avatar, subscribers,
             median_views, latest_video_id, latest_video_title, latest_thumbnail,
             top_outlier_ratio, change_alert, last_checked_at
      FROM tracked_channels
      WHERE user_email = ${email}
      ORDER BY last_checked_at DESC
      LIMIT 30
    `;

    return NextResponse.json({
      channels: rows,
      limit: isPro ? PRO_WATCHLIST_LIMIT : FREE_WATCHLIST_LIMIT,
      isPro,
    });
  } catch (error) {
    console.error("Watchlist GET error:", error);
    return NextResponse.json({ error: "Failed to load competitor watchlist" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Sign in to track competitor channels." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as { query?: unknown } | null;
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) {
      return NextResponse.json(
        { error: "Enter a YouTube @handle, channel URL, or UC ID to track." },
        { status: 400 },
      );
    }

    const scanned = await scanPublicChannelSnapshot(query);
    if (!scanned) {
      return NextResponse.json(
        { error: "Could not resolve that YouTube channel. Double-check the @handle or UC ID." },
        { status: 404 },
      );
    }

    const isPro = await hasActiveSubscription(email);
    const limit = isPro ? PRO_WATCHLIST_LIMIT : FREE_WATCHLIST_LIMIT;
    const [{ rows: existingCount }, { rows: alreadyTracked }] = await Promise.all([
      db.sql<{ cnt: number }>`
        SELECT COUNT(*) as cnt FROM tracked_channels WHERE user_email = ${email}
      `,
      db.sql<{ id: string }>`
        SELECT id FROM tracked_channels WHERE user_email = ${email} AND channel_id = ${scanned.channelId} LIMIT 1
      `,
    ]);

    const existingRowId = alreadyTracked[0]?.id || null;
    if (!existingRowId && Number(existingCount[0]?.cnt || 0) >= limit) {
      return NextResponse.json(
        {
          error: isPro
            ? `Pro watchlist limit reached (${PRO_WATCHLIST_LIMIT} channels). Remove a channel to add another.`
            : `Free accounts can track up to ${FREE_WATCHLIST_LIMIT} channels. Upgrade to Pro to track up to ${PRO_WATCHLIST_LIMIT} competitors.`,
        },
        { status: 403 },
      );
    }

    const id = existingRowId || crypto.randomUUID();
    const initialAlert =
      scanned.topOutlierRatio >= 2.2
        ? `Breakout detected: ${scanned.topOutlierRatio}x outlier in recent uploads`
        : null;

    await db.sql`
      INSERT INTO tracked_channels (
        id, user_email, channel_handle, channel_id, channel_title, avatar,
        subscribers, median_views, latest_video_id, latest_video_title,
        latest_thumbnail, top_outlier_ratio, change_alert, last_checked_at
      ) VALUES (
        ${id}, ${email}, ${scanned.handle}, ${scanned.channelId}, ${scanned.title},
        ${scanned.avatar}, ${scanned.subscribers}, ${scanned.medianViews},
        ${scanned.latestVideoId}, ${scanned.latestVideoTitle}, ${scanned.latestThumbnail},
        ${scanned.topOutlierRatio}, ${initialAlert}, NOW()
      )
      ON DUPLICATE KEY UPDATE
        channel_title = VALUES(channel_title),
        avatar = COALESCE(VALUES(avatar), avatar),
        subscribers = COALESCE(VALUES(subscribers), subscribers),
        median_views = VALUES(median_views),
        latest_video_id = VALUES(latest_video_id),
        latest_video_title = VALUES(latest_video_title),
        latest_thumbnail = VALUES(latest_thumbnail),
        top_outlier_ratio = VALUES(top_outlier_ratio),
        change_alert = VALUES(change_alert),
        last_checked_at = NOW()
    `;

    const today = new Date().toISOString().split("T")[0];
    await db.sql`
      INSERT INTO channel_snapshots (id, tracked_channel_id, subscribers, median_views, top_outlier_ratio, snapshot_date)
      VALUES (${crypto.randomUUID()}, ${id}, ${scanned.subscribers}, ${scanned.medianViews}, ${scanned.topOutlierRatio}, ${today})
    `.catch(() => {});

    return NextResponse.json({ success: true, channel: scanned });
  } catch (error) {
    console.error("Watchlist POST error:", error);
    return NextResponse.json({ error: "Failed to add channel to watchlist" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "Missing tracked channel id" }, { status: 400 });
    }

    const { rows } = await db.sql`
      SELECT id, channel_id, channel_handle, latest_video_id, latest_video_title, median_views
      FROM tracked_channels
      WHERE id = ${id} AND user_email = ${email}
      LIMIT 1
    `;
    const current = rows[0];
    if (!current) {
      return NextResponse.json({ error: "Tracked channel not found" }, { status: 404 });
    }

    const refreshed = await scanPublicChannelSnapshot(String(current.channel_id));
    if (!refreshed) {
      return NextResponse.json({ error: "Could not refresh channel right now." }, { status: 502 });
    }

    let changeAlert: string | null = null;
    if (
      current.latest_video_id &&
      refreshed.latestVideoId &&
      current.latest_video_id === refreshed.latestVideoId &&
      current.latest_video_title &&
      refreshed.latestVideoTitle &&
      current.latest_video_title !== refreshed.latestVideoTitle
    ) {
      changeAlert = `Title swap detected on latest upload: "${refreshed.latestVideoTitle}"`;
    } else if (
      current.latest_video_id &&
      refreshed.latestVideoId &&
      current.latest_video_id !== refreshed.latestVideoId
    ) {
      changeAlert = `New upload published: "${refreshed.latestVideoTitle}"`;
    } else if (refreshed.topOutlierRatio >= 2.2) {
      changeAlert = `Active ${refreshed.topOutlierRatio}x outlier detected in recent uploads`;
    }

    await db.sql`
      UPDATE tracked_channels
      SET
        channel_title = ${refreshed.title},
        avatar = COALESCE(${refreshed.avatar}, avatar),
        subscribers = COALESCE(${refreshed.subscribers}, subscribers),
        median_views = ${refreshed.medianViews},
        latest_video_id = ${refreshed.latestVideoId},
        latest_video_title = ${refreshed.latestVideoTitle},
        latest_thumbnail = ${refreshed.latestThumbnail},
        top_outlier_ratio = ${refreshed.topOutlierRatio},
        change_alert = ${changeAlert},
        last_checked_at = NOW()
      WHERE id = ${id} AND user_email = ${email}
    `;

    const today = new Date().toISOString().split("T")[0];
    await db.sql`
      INSERT INTO channel_snapshots (id, tracked_channel_id, subscribers, median_views, top_outlier_ratio, snapshot_date)
      VALUES (${crypto.randomUUID()}, ${id}, ${refreshed.subscribers}, ${refreshed.medianViews}, ${refreshed.topOutlierRatio}, ${today})
    `.catch(() => {});

    return NextResponse.json({ success: true, changeAlert, refreshed });
  } catch (error) {
    console.error("Watchlist PATCH error:", error);
    return NextResponse.json({ error: "Failed to refresh channel" }, { status: 500 });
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
      return NextResponse.json({ error: "Missing id parameter" }, { status: 400 });
    }

    // Verify ownership before removing channel and its snapshots
    const { rows: owned } = await db.sql<{ id: string }>`
      SELECT id FROM tracked_channels WHERE id = ${id} AND user_email = ${email} LIMIT 1
    `;
    if (owned.length > 0) {
      await db.sql`
        DELETE FROM channel_snapshots WHERE tracked_channel_id = ${id}
      `.catch(() => {});
      await db.sql`
        DELETE FROM tracked_channels
        WHERE id = ${id} AND user_email = ${email}
      `;
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Watchlist DELETE error:", error);
    return NextResponse.json({ error: "Failed to remove tracked channel" }, { status: 500 });
  }
}
