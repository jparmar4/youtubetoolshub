import { NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { extractVideoId } from "@/lib/utils";
import {
  CHANNEL_STATS_REVALIDATE_SECONDS,
  VIDEO_METADATA_REVALIDATE_SECONDS,
  fetchChannelRssFeed,
  fetchYouTubeApiWithRotation,
} from "@/lib/youtubeApiClient";

export interface MonetizationSignal {
  key: string;
  label: string;
  detected: boolean;
  detail: string;
}

export interface MonetizationCheckResult {
  targetType: "video" | "channel";
  videoId: string | null;
  videoTitle: string | null;
  channelId: string | null;
  channelTitle: string;
  channelHandle: string | null;
  avatar: string | null;
  subscribers: number | null;
  totalViews: number | null;
  videoCount: number | null;
  status: "likely_monetized" | "partially_detected" | "unlikely_or_unconfirmed";
  confidenceScore: number;
  summary: string;
  signals: MonetizationSignal[];
  estimatedMonthlyViews: number | null;
  estimatedMonthlyRevenue: {
    low: number;
    mid: number;
    high: number;
  } | null;
}

function parseSubscriberCountText(raw: string): number | null {
  const m = raw.replace(/,/g, "").match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  const n = Number.parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const suffix = (m[2] || "").toUpperCase();
  if (suffix === "B") return Math.round(n * 1_000_000_000);
  if (suffix === "M") return Math.round(n * 1_000_000);
  if (suffix === "K") return Math.round(n * 1_000);
  return Math.round(n);
}

async function fetchPublicHtml(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8_000),
    });
    if (!resp.ok) return null;
    return await resp.text();
  } catch {
    return null;
  }
}

function normalizeTarget(raw: string): { type: "video"; id: string } | { type: "channel"; query: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const vid = extractVideoId(trimmed);
  if (
    vid &&
    (trimmed.includes("watch") ||
      trimmed.includes("youtu.be") ||
      trimmed.includes("/shorts/") ||
      /^[A-Za-z0-9_-]{11}$/.test(trimmed))
  ) {
    return { type: "video", id: vid };
  }
  return { type: "channel", query: trimmed };
}

async function resolveChannelIdFromInput(query: string): Promise<{
  channelId: string | null;
  channelTitle: string;
  handle: string | null;
  avatar: string | null;
  subscribers: number | null;
  totalViews: number | null;
  videoCount: number | null;
  channelHtml: string | null;
}> {
  const trimmed = query.trim();
  let channelId: string | null = /^UC[A-Za-z0-9_-]{20,30}$/.test(trimmed) ? trimmed : null;
  let handle: string | null = trimmed.startsWith("@") ? trimmed : null;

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

  let channelTitle = handle || channelId || trimmed;
  let avatar: string | null = null;
  let subscribers: number | null = null;
  let totalViews: number | null = null;
  let videoCount: number | null = null;

  // Try YouTube Data API first
  if (channelId || handle) {
    const param = channelId
      ? `id=${encodeURIComponent(channelId)}`
      : `forHandle=${encodeURIComponent((handle || "").replace(/^@/, ""))}`;
    const apiRes = await fetchYouTubeApiWithRotation<{
      items?: Array<{
        id?: string;
        snippet?: { title?: string; customUrl?: string; thumbnails?: { default?: { url?: string }; medium?: { url?: string } } };
        statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
      }>;
    }>(`channels?part=snippet,statistics&${param}`, {
      revalidate: CHANNEL_STATS_REVALIDATE_SECONDS,
    });

    const item = apiRes.ok ? apiRes.data.items?.[0] : undefined;
    if (item?.id) {
      channelId = item.id;
      channelTitle = item.snippet?.title || channelTitle;
      handle = item.snippet?.customUrl || handle;
      avatar = item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || null;
      subscribers = item.statistics?.subscriberCount ? Number.parseInt(item.statistics.subscriberCount, 10) : null;
      totalViews = item.statistics?.viewCount ? Number.parseInt(item.statistics.viewCount, 10) : null;
      videoCount = item.statistics?.videoCount ? Number.parseInt(item.statistics.videoCount, 10) : null;
    }
  }

  const pageUrl = channelId
    ? `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`
    : handle
      ? `https://www.youtube.com/${encodeURIComponent(handle)}`
      : null;

  const channelHtml = pageUrl ? await fetchPublicHtml(pageUrl) : null;

  if (channelHtml) {
    if (!channelId) {
      const idMatch =
        channelHtml.match(/"externalId":"(UC[A-Za-z0-9_-]{20,30})"/) ||
        channelHtml.match(/"channelId":"(UC[A-Za-z0-9_-]{20,30})"/);
      if (idMatch) channelId = idMatch[1];
    }
    if (!channelTitle || channelTitle.startsWith("@") || channelTitle.startsWith("UC")) {
      const titleMatch =
        channelHtml.match(/<meta property="og:title" content="([^"]+)"/) ||
        channelHtml.match(/"title":"([^"]+)"/);
      if (titleMatch) channelTitle = titleMatch[1];
    }
    if (!avatar) {
      const avMatch = channelHtml.match(/<meta property="og:image" content="([^"]+)"/);
      if (avMatch) avatar = avMatch[1];
    }
    if (subscribers === null) {
      const subMatch = channelHtml.match(/"subscriberCountText":\{"simpleText":"([^"]+)"\}/);
      if (subMatch) subscribers = parseSubscriberCountText(subMatch[1]);
    }
  }

  return {
    channelId,
    channelTitle,
    handle,
    avatar,
    subscribers,
    totalViews,
    videoCount,
    channelHtml,
  };
}

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const ip = getRequestIp(request.headers);
    const rate = enforceRateLimit(`monetization-checker:${ip}`, 25, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many monetization checks. Please retry in a few minutes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const body = (await request.json().catch(() => null)) as { input?: unknown } | null;
    const rawInput = typeof body?.input === "string" ? body.input.trim() : "";
    const target = normalizeTarget(rawInput);

    if (!target) {
      return NextResponse.json(
        { error: "Enter a YouTube video URL, @handle, channel URL, or UC channel ID." },
        { status: 400 },
      );
    }

    let videoId: string | null = target.type === "video" ? target.id : null;
    let videoTitle: string | null = null;
    let channelId: string | null = null;
    let channelTitle = "";
    let channelHandle: string | null = null;
    let avatar: string | null = null;
    let subscribers: number | null = null;
    let totalViews: number | null = null;
    let videoCount: number | null = null;
    let channelHtml: string | null = null;
    let watchHtml: string | null = null;

    let cachedRss: Awaited<ReturnType<typeof fetchChannelRssFeed>> = null;
    if (target.type === "video") {
      watchHtml = await fetchPublicHtml(`https://www.youtube.com/watch?v=${encodeURIComponent(target.id)}`);
      const apiVideo = await fetchYouTubeApiWithRotation<{
        items?: Array<{
          snippet?: { title?: string; channelId?: string; channelTitle?: string };
        }>;
      }>(`videos?part=snippet&id=${encodeURIComponent(target.id)}`, {
        revalidate: VIDEO_METADATA_REVALIDATE_SECONDS,
      });
      const vItem = apiVideo.ok ? apiVideo.data.items?.[0] : undefined;
      videoTitle = vItem?.snippet?.title || null;
      channelId = vItem?.snippet?.channelId || null;
      channelTitle = vItem?.snippet?.channelTitle || "";

      if (watchHtml) {
        if (!channelId) {
          const cidMatch = watchHtml.match(/"channelId":"(UC[A-Za-z0-9_-]{20,30})"/);
          if (cidMatch) channelId = cidMatch[1];
        }
        if (!videoTitle) {
          const vtMatch = watchHtml.match(/<meta name="title" content="([^"]+)"/);
          if (vtMatch) videoTitle = vtMatch[1];
        }
      }

      if (channelId) {
        const ch = await resolveChannelIdFromInput(channelId);
        channelTitle = ch.channelTitle || channelTitle;
        channelHandle = ch.handle;
        avatar = ch.avatar;
        subscribers = ch.subscribers;
        totalViews = ch.totalViews;
        videoCount = ch.videoCount;
        channelHtml = ch.channelHtml;
      }
    } else {
      const ch = await resolveChannelIdFromInput(target.query);
      channelId = ch.channelId;
      channelTitle = ch.channelTitle;
      channelHandle = ch.handle;
      avatar = ch.avatar;
      subscribers = ch.subscribers;
      totalViews = ch.totalViews;
      videoCount = ch.videoCount;
      channelHtml = ch.channelHtml;

      // Inspect latest public video on the channel via RSS (reused for revenue estimation below)
      if (channelId) {
        cachedRss = await fetchChannelRssFeed(channelId);
        const latest = cachedRss?.entries?.[0];
        if (latest) {
          videoId = latest.videoId;
          videoTitle = latest.title;
          watchHtml = await fetchPublicHtml(
            `https://www.youtube.com/watch?v=${encodeURIComponent(latest.videoId)}`,
          );
        }
      }
    }

    if (!channelId && !watchHtml) {
      return NextResponse.json(
        { error: "Could not locate that YouTube video or channel. Verify the URL or @handle." },
        { status: 404 },
      );
    }

    const combinedHtml = `${channelHtml || ""}\n${watchHtml || ""}`;
    const hasMonetizationFlag =
      /"is_monetization_enabled"\s*:\s*"?true"?/i.test(combinedHtml) ||
      /key":"is_monetization_enabled","value":"true"/i.test(combinedHtml);
    const hasYtAdSignal =
      /"yt_ad"\s*:\s*"1"/i.test(watchHtml || "") ||
      /"adPlacements"\s*:\s*\[/i.test(watchHtml || "") ||
      /"playerAds"\s*:\s*\[/i.test(watchHtml || "") ||
      /"adBreakHeartbeatParams"/i.test(watchHtml || "") ||
      /"adSlots"\s*:\s*\[/i.test(watchHtml || "");
    const hasFanFundingSignal =
      /sponsorButton|channelMemberships|superThanks|merchandiseShelf|productListRenderer|Join this channel/i.test(
        combinedHtml,
      );
    const meetsYppSubs = subscribers !== null ? subscribers >= 1000 : false;
    const meetsFanFundingSubs = subscribers !== null ? subscribers >= 500 : false;
    const isEstablishedPartnerScale = Boolean(
      subscribers !== null &&
        subscribers >= 100_000 &&
        (totalViews === null || totalViews >= 5_000_000) &&
        (videoCount === null || videoCount >= 10),
    );

    const signals: MonetizationSignal[] = [
      {
        key: "ypp_subscriber_floor",
        label: "YPP Subscriber Threshold (1,000+ Full / 500+ Fan Funding)",
        detected: meetsYppSubs,
        detail:
          subscribers !== null
            ? meetsYppSubs
              ? `${subscribers.toLocaleString()} subscribers — exceeds the 1,000-subscriber full AdSense YPP threshold${isEstablishedPartnerScale ? " (established partner scale)" : ""}.`
              : meetsFanFundingSubs
                ? `${subscribers.toLocaleString()} subscribers — eligible for 500-sub Fan Funding tier, below 1,000-sub AdSense threshold.`
                : `${subscribers.toLocaleString()} subscribers — below the 1,000-subscriber YPP AdSense threshold.`
            : "Public subscriber count unavailable or hidden by channel owner.",
      },
      {
        key: "fan_funding",
        label: "Memberships, Shopping Shelf, or Super Thanks Cues",
        detected: hasFanFundingSignal,
        detail: hasFanFundingSignal
          ? "Fan-funding / Shopping / Join membership cues detected — only enabled on YPP-approved channels."
          : "No public Join membership or merch shelf markers exposed on this anonymous snapshot.",
      },
      {
        key: "watch_ad_slots",
        label: "Watch-Page Ad Delivery Markers",
        detected: hasYtAdSignal,
        detail: hasYtAdSignal
          ? "Active ad placement / ad-slot delivery markers found on the inspected watch page."
          : "Anonymous server-fetched HTML did not return localized ad-auction slots (common when fetched from datacenter IPs).",
      },
      {
        key: "channel_monetization_flag",
        label: "Channel Metadata & Activity Scale",
        detected: hasMonetizationFlag || isEstablishedPartnerScale,
        detail: hasMonetizationFlag
          ? "Public channel page metadata includes YouTube's is_monetization_enabled flag."
          : isEstablishedPartnerScale
            ? `Active verified-scale catalog (${(videoCount || 0).toLocaleString()} uploads${totalViews ? `, ${(totalViews / 1_000_000).toFixed(1)}M lifetime views` : ""}) — YouTube deprecated the legacy anonymous HTML flag on most pages, but channel scale strongly aligns with active YPP status.`
            : "Legacy is_monetization_enabled HTML flag was not exposed on this snapshot.",
      },
    ];

    let confidenceScore = 0;
    if (hasMonetizationFlag) confidenceScore += 44;
    if (hasFanFundingSignal) confidenceScore += 34;
    if (hasYtAdSignal) confidenceScore += 16;
    if (meetsYppSubs) confidenceScore += 22;
    if (isEstablishedPartnerScale && (hasMonetizationFlag || hasFanFundingSignal || hasYtAdSignal)) {
      confidenceScore += 18;
    } else if (isEstablishedPartnerScale) {
      confidenceScore += 12;
    }
    confidenceScore = Math.min(96, confidenceScore);

    let status: MonetizationCheckResult["status"] = "unlikely_or_unconfirmed";
    let summary =
      "No definitive YouTube Partner Program (YPP) monetization signals were confirmed on this public snapshot.";

    if (
      (hasMonetizationFlag && (meetsYppSubs || subscribers === null)) ||
      (hasFanFundingSignal && meetsYppSubs) ||
      (isEstablishedPartnerScale && hasYtAdSignal) ||
      confidenceScore >= 70
    ) {
      status = "likely_monetized";
      summary =
        "Strong public monetization indicators detected across subscriber eligibility, ad/fan-funding signals, and channel metadata.";
    } else if (hasYtAdSignal || meetsYppSubs || hasFanFundingSignal || isEstablishedPartnerScale) {
      status = "partially_detected";
      summary = isEstablishedPartnerScale
        ? "Eligible Partner Scale (100K+ subs), but no direct ad/fan-funding markers were exposed in this anonymous snapshot (note: brand, government, or demonetized channels can also show large subscriber counts)."
        : "Partial signals detected — YouTube serves ads on both monetized and some non-YPP videos, so partner payout status cannot be confirmed from public HTML alone.";
    }

    // Estimate rough monthly views & Shorts-aware revenue using cached RSS (no duplicate network fetch)
    let estimatedMonthlyViews: number | null = null;
    let isShortsHeavy = false;
    if (channelId) {
      const rss = cachedRss ?? (await fetchChannelRssFeed(channelId));
      if (rss && rss.entries.length > 0) {
        const shortsCount = rss.entries.filter((e) => e.isShort).length;
        isShortsHeavy = shortsCount / rss.entries.length >= 0.65;
        const recent30d = rss.entries.filter((e) => {
          const ts = Date.parse(e.publishedAt);
          return Number.isFinite(ts) && Date.now() - ts <= 35 * 24 * 60 * 60 * 1000;
        });
        const sample = recent30d.length >= 2 ? recent30d : rss.entries.slice(0, 6);
        const sumViews = sample.reduce((acc, item) => acc + (item.views || 0), 0);
        if (sumViews > 0) {
          estimatedMonthlyViews = recent30d.length >= 2 ? sumViews : Math.round(sumViews * 1.4);
        }
      }
    }

    const estimatedMonthlyRevenue =
      estimatedMonthlyViews && estimatedMonthlyViews > 0
        ? isShortsHeavy
          ? {
              low: Math.round((estimatedMonthlyViews / 1000) * 0.03),
              mid: Math.round((estimatedMonthlyViews / 1000) * 0.07),
              high: Math.round((estimatedMonthlyViews / 1000) * 0.14),
            }
          : {
              low: Math.round((estimatedMonthlyViews / 1000) * 1.8),
              mid: Math.round((estimatedMonthlyViews / 1000) * 4.5),
              high: Math.round((estimatedMonthlyViews / 1000) * 11.0),
            }
        : null;

    const result: MonetizationCheckResult = {
      targetType: target.type,
      videoId,
      videoTitle,
      channelId,
      channelTitle: channelTitle || "YouTube Channel",
      channelHandle,
      avatar,
      subscribers,
      totalViews,
      videoCount,
      status,
      confidenceScore,
      summary,
      signals,
      estimatedMonthlyViews,
      estimatedMonthlyRevenue,
    };

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    console.error("Monetization checker error:", error);
    return NextResponse.json(
      { error: "Unable to complete monetization check right now. Please try again." },
      { status: 500 },
    );
  }
}
