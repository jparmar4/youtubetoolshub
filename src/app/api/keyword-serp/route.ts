import { NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import {
  CHANNEL_STATS_REVALIDATE_SECONDS,
  fetchYouTubeApiWithRotation,
} from "@/lib/youtubeApiClient";

export interface SerpVideoItem {
  rank: number;
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string | null;
  thumbnail: string;
  views: number;
  channelSubscribers: number | null;
  publishedLabel: string;
  ageDays: number | null;
  exactTitleMatch: boolean;
  smallChannelWin: boolean;
  outlierRatio: number | null;
}

export interface KeywordSerpResult {
  keyword: string;
  difficultyScore: number;
  opportunityLabel: "Easy Win" | "Moderate" | "Competitive" | "Hard";
  smallChannelSharePct: number;
  exactTitleMatchPct: number;
  medianTopViews: number;
  avgAgeDays: number | null;
  dataSource: "youtube-api" | "public-serp-fallback";
  strategicAdvice: string[];
  videos: SerpVideoItem[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, "/")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function parseCompactCount(text: string): number {
  const cleaned = text.replace(/,/g, "").trim();
  const m = cleaned.match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return 0;
  const val = Number.parseFloat(m[1]);
  if (!Number.isFinite(val)) return 0;
  const unit = (m[2] || "").toUpperCase();
  if (unit === "B") return Math.round(val * 1_000_000_000);
  if (unit === "M") return Math.round(val * 1_000_000);
  if (unit === "K") return Math.round(val * 1_000);
  return Math.round(val);
}

function parseRelativeAgeDays(text: string): number | null {
  const lower = text.toLowerCase();
  const m = lower.match(/(\d+)\s*(hour|day|week|month|year)/);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  if (!Number.isFinite(n)) return null;
  switch (m[2]) {
    case "hour":
      return 1;
    case "day":
      return n;
    case "week":
      return n * 7;
    case "month":
      return n * 30;
    case "year":
      return n * 365;
    default:
      return null;
  }
}

function hasExactKeywordMatch(title: string, keyword: string): boolean {
  const normTitle = title.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  const normKey = keyword.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!normKey) return false;
  if (normTitle.includes(normKey)) return true;
  const tokens = normKey.split(" ").filter((t) => t.length > 2);
  if (tokens.length === 0) return false;
  const matches = tokens.filter((t) => normTitle.includes(t)).length;
  return matches / tokens.length >= 0.85;
}

async function fetchPublicYouTubeSerp(keyword: string): Promise<SerpVideoItem[]> {
  try {
    const resp = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(keyword)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        next: { revalidate: CHANNEL_STATS_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!resp.ok) return [];
    const html = await resp.text();
    const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as Record<string, unknown>;
    const items: SerpVideoItem[] = [];
    const seen = new Set<string>();

    // Recursive walk for videoRenderer nodes
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object" || items.length >= 10) return;
      if (Array.isArray(node)) {
        for (const el of node) walk(el);
        return;
      }
      const obj = node as Record<string, unknown>;
      if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
        const vr = obj.videoRenderer as Record<string, unknown>;
        const videoId = typeof vr.videoId === "string" ? vr.videoId : "";
        if (videoId && !seen.has(videoId)) {
          seen.add(videoId);
          const titleRuns = (vr.title as { runs?: Array<{ text?: string }> })?.runs;
          const title = decodeHtmlEntities(
            titleRuns?.map((r) => r.text || "").join("") || "Untitled Video",
          );
          const ownerRuns = (vr.ownerText as { runs?: Array<{ text?: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } }> })?.runs;
          const channelTitle = decodeHtmlEntities(ownerRuns?.[0]?.text || "YouTube Channel");
          const channelId =
            ownerRuns?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || null;
          const viewText =
            (vr.viewCountText as { simpleText?: string })?.simpleText ||
            (vr.shortViewCountText as { simpleText?: string })?.simpleText ||
            "0";
          const publishedLabel =
            (vr.publishedTimeText as { simpleText?: string })?.simpleText || "Unknown";
          const views = parseCompactCount(viewText);
          const ageDays = parseRelativeAgeDays(publishedLabel);
          items.push({
            rank: items.length + 1,
            videoId,
            title,
            channelTitle,
            channelId,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            views,
            channelSubscribers: null,
            publishedLabel,
            ageDays,
            exactTitleMatch: hasExactKeywordMatch(title, keyword),
            smallChannelWin: views < 100_000,
            outlierRatio: null,
          });
        }
      }
      for (const value of Object.values(obj)) {
        if (items.length >= 10) break;
        walk(value);
      }
    };

    walk(data);
    return items;
  } catch {
    return [];
  }
}

function buildMetrics(
  keyword: string,
  videos: SerpVideoItem[],
  dataSource: "youtube-api" | "public-serp-fallback",
): KeywordSerpResult {
  const top = videos.slice(0, 10);
  const viewsList = top.map((v) => v.views).filter((v) => v > 0);
  const medianTopViews = median(viewsList);

  const exactMatches = top.filter((v) => v.exactTitleMatch).length;
  const exactTitleMatchPct = top.length > 0 ? Math.round((exactMatches / top.length) * 100) : 0;

  const smallWins = top.filter((v) => v.smallChannelWin).length;
  const smallChannelSharePct = top.length > 0 ? Math.round((smallWins / top.length) * 100) : 0;

  const ages = top.map((v) => v.ageDays).filter((a): a is number => a !== null);
  const avgAgeDays = ages.length > 0 ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null;

  // Difficulty scoring model (0..100)
  // Higher median views, lower small-channel share, higher exact-title saturation, and newer competition raise difficulty.
  const viewPressure =
    medianTopViews >= 1_000_000
      ? 42
      : medianTopViews >= 250_000
        ? 34
        : medianTopViews >= 75_000
          ? 24
          : medianTopViews >= 15_000
            ? 15
            : 8;
  const authorityPressure = Math.round(((100 - smallChannelSharePct) / 100) * 32);
  const titlePressure = Math.round((exactTitleMatchPct / 100) * 16);
  const freshnessPenalty = avgAgeDays !== null && avgAgeDays > 540 ? -10 : avgAgeDays !== null && avgAgeDays < 90 ? 10 : 0;

  const difficultyScore = Math.max(
    8,
    Math.min(96, viewPressure + authorityPressure + titlePressure + freshnessPenalty),
  );

  const opportunityLabel: KeywordSerpResult["opportunityLabel"] =
    difficultyScore <= 34
      ? "Easy Win"
      : difficultyScore <= 56
        ? "Moderate"
        : difficultyScore <= 75
          ? "Competitive"
          : "Hard";

  const strategicAdvice: string[] = [];
  if (smallChannelSharePct >= 40) {
    strategicAdvice.push(
      `Strong breakout opening: ${smallChannelSharePct}% of top-10 videos come from smaller or lower-authority channels.`,
    );
  } else {
    strategicAdvice.push(
      `Top slots are authority-heavy (${100 - smallChannelSharePct}% big channels). Narrow "${keyword}" with a specific year, budget, or audience modifier.`,
    );
  }

  if (exactTitleMatchPct <= 40) {
    strategicAdvice.push(
      `Low title saturation (${exactTitleMatchPct}% exact-match). Front-loading "${keyword}" in your title & first 150 description chars gives immediate search relevance.`,
    );
  } else {
    strategicAdvice.push(
      `High title saturation (${exactTitleMatchPct}% exact-match). Differentiate with a concrete proof hook, fresh 2027 test result, or contrarian angle to win CTR.`,
    );
  }

  if (avgAgeDays !== null && avgAgeDays > 365) {
    strategicAdvice.push(
      `Aging SERP (avg. ~${Math.round(avgAgeDays / 30)} months old). Publishing an updated 2027 walkthrough can leapfrog stale tutorials quickly.`,
    );
  } else {
    strategicAdvice.push(
      `Active, fresh SERP — pair your search keyword with a 3-variant thumbnail test to outperform Browse + Search click-through rates.`,
    );
  }

  return {
    keyword,
    difficultyScore,
    opportunityLabel,
    smallChannelSharePct,
    exactTitleMatchPct,
    medianTopViews,
    avgAgeDays,
    dataSource,
    strategicAdvice,
    videos: top,
  };
}

export async function POST(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) return originCheck.response;

    const ip = getRequestIp(request.headers);
    const rate = enforceRateLimit(`keyword-serp:${ip}`, 20, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many keyword SERP lookups. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const body = (await request.json().catch(() => null)) as { keyword?: unknown } | null;
    const keyword = typeof body?.keyword === "string" ? body.keyword.trim().slice(0, 100) : "";

    if (keyword.length < 2) {
      return NextResponse.json(
        { error: "Enter a keyword phrase of at least 2 characters to analyze." },
        { status: 400 },
      );
    }

    // Attempt official YouTube Data API v3 search + batch video/channel stats first
    const searchRes = await fetchYouTubeApiWithRotation<{
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelId?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
      }>;
    }>(
      `search?part=snippet&type=video&maxResults=10&relevanceLanguage=en&q=${encodeURIComponent(keyword)}`,
      { revalidate: CHANNEL_STATS_REVALIDATE_SECONDS },
    );

    if (searchRes.ok && Array.isArray(searchRes.data.items) && searchRes.data.items.length > 0) {
      const searchItems = searchRes.data.items.filter((i) => i.id?.videoId);
      const videoIds = searchItems.map((i) => i.id!.videoId!).join(",");
      const channelIds = [
        ...new Set(searchItems.map((i) => i.snippet?.channelId).filter(Boolean) as string[]),
      ].join(",");

      const [videosRes, channelsRes] = await Promise.all([
        fetchYouTubeApiWithRotation<{
          items?: Array<{ id?: string; statistics?: { viewCount?: string } }>;
        }>(`videos?part=statistics&id=${encodeURIComponent(videoIds)}`, {
          revalidate: CHANNEL_STATS_REVALIDATE_SECONDS,
        }),
        channelIds
          ? fetchYouTubeApiWithRotation<{
              items?: Array<{ id?: string; statistics?: { subscriberCount?: string } }>;
            }>(`channels?part=statistics&id=${encodeURIComponent(channelIds)}`, {
              revalidate: CHANNEL_STATS_REVALIDATE_SECONDS,
            })
          : Promise.resolve({ ok: false as const, status: 0, error: "", quotaExhausted: false }),
      ]);

      const viewMap = new Map<string, number>();
      if (videosRes.ok && videosRes.data.items) {
        for (const v of videosRes.data.items) {
          if (v.id) viewMap.set(v.id, Number.parseInt(v.statistics?.viewCount || "0", 10) || 0);
        }
      }

      const subMap = new Map<string, number>();
      if (channelsRes.ok && channelsRes.data.items) {
        for (const c of channelsRes.data.items) {
          if (c.id && c.statistics?.subscriberCount) {
            subMap.set(c.id, Number.parseInt(c.statistics.subscriberCount, 10) || 0);
          }
        }
      }

      const now = Date.now();
      const videos: SerpVideoItem[] = searchItems.map((item, idx) => {
        const videoId = item.id!.videoId!;
        const title = decodeHtmlEntities(item.snippet?.title || "Untitled Video");
        const channelId = item.snippet?.channelId || null;
        const views = viewMap.get(videoId) || 0;
        const subs = channelId && subMap.has(channelId) ? subMap.get(channelId)! : null;
        const pubTs = item.snippet?.publishedAt ? Date.parse(item.snippet.publishedAt) : NaN;
        const ageDays = Number.isFinite(pubTs) ? Math.max(1, Math.round((now - pubTs) / 86_400_000)) : null;
        const publishedLabel =
          ageDays === null
            ? "Unknown"
            : ageDays < 30
              ? `${ageDays}d ago`
              : ageDays < 365
                ? `${Math.round(ageDays / 30)}mo ago`
                : `${(ageDays / 365).toFixed(1)}y ago`;
        const outlierRatio = subs && subs > 0 ? Number((views / subs).toFixed(2)) : null;
        return {
          rank: idx + 1,
          videoId,
          title,
          channelTitle: decodeHtmlEntities(item.snippet?.channelTitle || "YouTube Channel"),
          channelId,
          thumbnail:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          views,
          channelSubscribers: subs,
          publishedLabel,
          ageDays,
          exactTitleMatch: hasExactKeywordMatch(title, keyword),
          smallChannelWin: subs !== null ? subs < 50_000 : views < 75_000,
          outlierRatio,
        };
      });

      return NextResponse.json(buildMetrics(keyword, videos, "youtube-api"), {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        },
      });
    }

    // Quota-free public YouTube SERP fallback
    const fallbackVideos = await fetchPublicYouTubeSerp(keyword);
    if (fallbackVideos.length === 0) {
      return NextResponse.json(
        { error: "Could not retrieve YouTube search results right now. Please try another phrase." },
        { status: 502 },
      );
    }

    return NextResponse.json(buildMetrics(keyword, fallbackVideos, "public-serp-fallback"), {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
      },
    });
  } catch (error) {
    console.error("Keyword SERP error:", error);
    return NextResponse.json(
      { error: "Failed to analyze YouTube search results. Please try again." },
      { status: 500 },
    );
  }
}
