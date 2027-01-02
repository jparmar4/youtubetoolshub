import { NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { fetchChannelRssFeed, fetchYouTubeApiWithRotation } from "@/lib/youtubeApiClient";

export interface NicheOutlierVideo {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  nicheId: string;
  thumbnail: string;
  views: number;
  channelMedianViews: number;
  channelSubscribers?: number | null;
  outlierRatio: number;
  publishedAt: string;
  url: string;
}

interface NicheDirectoryEntry {
  id: string;
  label: string;
  description: string;
  channels: Array<{ id: string; name: string }>;
}

const NICHE_DIRECTORY: NicheDirectoryEntry[] = [
  {
    id: "ai-tech",
    label: "AI & Tech Reviews",
    description: "Consumer tech, AI software teardowns, and flagship comparisons.",
    channels: [
      { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" },
      { id: "UCXuqSBlHAE6Xw-yeJA0Tunw", name: "Linus Tech Tips" },
      { id: "UCsBjURrPoezykLs9EqgamOA", name: "Fireship" },
      { id: "UCbfYPyITQ-7l4upoX8nvctg", name: "Two Minute Papers" },
    ],
  },
  {
    id: "finance-business",
    label: "Personal Finance & Business",
    description: "High-RPM investing, creator business models, and macro explainers.",
    channels: [
      { id: "UCV6KDgJskWaEckne5aPA0aQ", name: "Graham Stephan" },
      { id: "UCoOae5nYA7VqaXzerajD0lg", name: "Ali Abdaal" },
      { id: "UCnMn36GT_H0X-w5_ckLtlgQ", name: "Financial Education" },
      { id: "UCGy7SkBjcIAgTiwkXEtPnYg", name: "Andrei Jikh" },
    ],
  },
  {
    id: "creator-growth",
    label: "YouTube Growth & Filmmaking",
    description: "Creator strategy, video editing, camera craft, and packaging analysis.",
    channels: [
      { id: "UCkRfArvrzheW2E7b6SVT7vQ", name: "YouTube Creators" },
      { id: "UCoOae5nYA7VqaXzerajD0lg", name: "Ali Abdaal" },
      { id: "UC3DkFux8Iv-aYnTRWzwaiBA", name: "Peter McKinnon" },
      { id: "UCWQaM7SpSECp9FELz-cHzuQ", name: "Colin and Samir" },
    ],
  },
  {
    id: "coding-dev",
    label: "Coding & Software Engineering",
    description: "Web dev, AI engineering, system design, and practical build logs.",
    channels: [
      { id: "UCsBjURrPoezykLs9EqgamOA", name: "Fireship" },
      { id: "UC8butISFwT-Wl7EV0hUK0BQ", name: "freeCodeCamp.org" },
      { id: "UCFbNIlppjAuEX4znoulh0Cw", name: "Web Dev Simplified" },
      { id: "UC29ju8bIPH5as8OGnQzwJyA", name: "Traversy Media" },
    ],
  },
  {
    id: "science-doc",
    label: "Science & Video Essays",
    description: "High-retention curiosity explainers, engineering tests, and deep dives.",
    channels: [
      { id: "UCHnyfMqiRRG1u-2MsSQLbXA", name: "Veritasium" },
      { id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt" },
      { id: "UCY1kMZp36IQSyNx_9h4mpCg", name: "Mark Rober" },
      { id: "UCJ0-OtVpF0wOKEqT2Z1HEtA", name: "ElectroBOOM" },
      { id: "UC6nSFpj9HTCZ5t-N3Rm3-HA", name: "Vsauce" },
    ],
  },
  {
    id: "fitness-health",
    label: "Fitness & Performance",
    description: "Evidence-based training, biomechanics, nutrition, and transformation arcs.",
    channels: [
      { id: "UCe0TLA0EsQbE-MjuHXevj2A", name: "ATHLEAN-X" },
      { id: "UC68tlK0mAEzUyHx5x5k-S1Q", name: "Jeff Nippard" },
      { id: "UC2D2CMWXMOVWx7giW1n3LIg", name: "Andrew Huberman" },
      { id: "UCfQgsboHjSyRLOpNcyKlGjg", name: "Renaissance Periodization" },
    ],
  },
];

function computeMedian(nums: number[]): number {
  const valid = nums.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 0
    ? Math.round((valid[mid - 1] + valid[mid]) / 2)
    : valid[mid];
}

export async function GET(request: Request) {
  try {
    const originCheck = verifyOrigin(request);
    if (!originCheck.allowed) {
      return originCheck.response;
    }

    const ip = getRequestIp(request.headers);
    const rate = enforceRateLimit(`niche-outliers:${ip}`, 30, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many niche explorer requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const { searchParams } = new URL(request.url);
    const nicheParam = (searchParams.get("niche") || "ai-tech").trim().toLowerCase();
    const minRatio = Math.max(1.0, Math.min(10, Number(searchParams.get("minRatio") || 1.3)));
    const excludeShorts = searchParams.get("excludeShorts") !== "false";
    const searchQuery = (searchParams.get("q") || "").trim().slice(0, 100);
    const maxSubs = Math.max(0, Number(searchParams.get("maxSubs") || 0));
    const daysWindow = Math.max(0, Math.min(365, Number(searchParams.get("days") || 0)));

    const niche =
      NICHE_DIRECTORY.find((item) => item.id === nicheParam) || NICHE_DIRECTORY[0];

    // Live Searchable Small-Channel Outlier Mode (when ?q= is provided)
    if (searchQuery) {
      const publishedAfter =
        daysWindow > 0
          ? new Date(Date.now() - daysWindow * 24 * 60 * 60 * 1000).toISOString()
          : undefined;
      const searchQs = new URLSearchParams({
        part: "id",
        type: "video",
        q: searchQuery,
        order: "viewCount",
        maxResults: "18",
      });
      if (publishedAfter) searchQs.set("publishedAfter", publishedAfter);

      const searchRes = await fetchYouTubeApiWithRotation<{
        items?: Array<{ id?: { videoId?: string } }>;
      }>(`search?${searchQs.toString()}`, { revalidate: 3600 });

      const videoIds = (searchRes.ok ? searchRes.data.items || [] : [])
        .map((it) => it.id?.videoId)
        .filter((id): id is string => Boolean(id));

      if (videoIds.length > 0) {
        const videoQs = new URLSearchParams({
          part: "snippet,statistics,contentDetails",
          id: videoIds.join(","),
        });
        const videoRes = await fetchYouTubeApiWithRotation<{
          items?: Array<{
            id: string;
            snippet?: {
              title?: string;
              channelId?: string;
              channelTitle?: string;
              publishedAt?: string;
              thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
            };
            statistics?: { viewCount?: string };
            contentDetails?: { duration?: string };
          }>;
        }>(`videos?${videoQs.toString()}`, { revalidate: 3600 });

        const videoItems = videoRes.ok ? videoRes.data.items || [] : [];
        const uniqueChannelIds = Array.from(
          new Set(
            videoItems
              .map((v) => v.snippet?.channelId)
              .filter((id): id is string => Boolean(id)),
          ),
        );

        const subsMap = new Map<string, number>();
        if (uniqueChannelIds.length > 0) {
          const chQs = new URLSearchParams({
            part: "statistics",
            id: uniqueChannelIds.join(","),
          });
          const chRes = await fetchYouTubeApiWithRotation<{
            items?: Array<{ id: string; statistics?: { subscriberCount?: string } }>;
          }>(`channels?${chQs.toString()}`, { revalidate: 21600 });
          for (const ch of chRes.ok ? chRes.data.items || [] : []) {
            const subCount = Number(ch.statistics?.subscriberCount || 0);
            if (Number.isFinite(subCount) && subCount > 0) {
              subsMap.set(ch.id, subCount);
            }
          }
        }

        const isShortDuration = (iso?: string) => {
          if (!iso) return false;
          const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
          if (!m) return false;
          const totalSec =
            Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
          return totalSec > 0 && totalSec <= 61;
        };

        const searchOutliers: NicheOutlierVideo[] = [];
        for (const v of videoItems) {
          if (excludeShorts && isShortDuration(v.contentDetails?.duration)) continue;
          const views = Number(v.statistics?.viewCount || 0);
          const chId = v.snippet?.channelId || "";
          const subs = subsMap.get(chId) ?? null;
          if (maxSubs > 0 && subs !== null && subs > maxSubs) continue;
          if (views <= 0) continue;
          // Breakout ratio for topic search: Views / max(Subs, 500)
          const baseline = subs && subs > 0 ? Math.max(subs, 500) : Math.max(1000, Math.round(views / 2));
          const ratio = Number((views / baseline).toFixed(2));
          if (ratio < minRatio) continue;
          searchOutliers.push({
            videoId: v.id,
            title: v.snippet?.title || "Untitled Video",
            channelTitle: v.snippet?.channelTitle || "YouTube Creator",
            channelId: chId,
            nicheId: "search",
            thumbnail:
              v.snippet?.thumbnails?.high?.url ||
              v.snippet?.thumbnails?.medium?.url ||
              `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
            views,
            channelMedianViews: baseline,
            channelSubscribers: subs,
            outlierRatio: ratio,
            publishedAt: v.snippet?.publishedAt || new Date().toISOString(),
            url: `https://www.youtube.com/watch?v=${v.id}`,
          });
        }

        searchOutliers.sort((a, b) => b.outlierRatio - a.outlierRatio);

        return NextResponse.json(
          {
            mode: "search",
            query: searchQuery,
            niche: {
              id: "search",
              label: `Search: "${searchQuery}"`,
              description:
                maxSubs > 0
                  ? `Small-channel breakout videos (<${maxSubs.toLocaleString()} subs) outperforming subscriber size.`
                  : `Live topic breakout videos ranked by Views-to-Subscribers multiplier.`,
            },
            niches: NICHE_DIRECTORY.map((n) => ({
              id: n.id,
              label: n.label,
              description: n.description,
              channelCount: n.channels.length,
            })),
            channelsScanned: uniqueChannelIds.length,
            totalOutliers: searchOutliers.length,
            videos: searchOutliers.slice(0, 36),
          },
          {
            headers: {
              "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
            },
          },
        );
      }
    }

    const cutoffMs = daysWindow > 0 ? Date.now() - daysWindow * 24 * 60 * 60 * 1000 : 0;

    const feeds = await Promise.all(
      niche.channels.map(async (ch) => {
        const rss = await fetchChannelRssFeed(ch.id);
        return { ch, rss };
      }),
    );

    const outliers: NicheOutlierVideo[] = [];
    let channelsScanned = 0;

    for (const { ch, rss } of feeds) {
      if (!rss || rss.entries.length === 0) continue;
      channelsScanned++;
      const pool = excludeShorts
        ? rss.entries.filter((e) => !e.isShort)
        : rss.entries;
      const effectivePool = pool.length >= 3 ? pool : rss.entries;
      const med = computeMedian(effectivePool.map((e) => e.views));
      if (med <= 0) continue;

      for (const entry of effectivePool) {
        if (entry.views <= 0) continue;
        if (cutoffMs > 0 && Date.parse(entry.publishedAt) < cutoffMs) continue;
        const ratio = Number((entry.views / med).toFixed(2));
        if (ratio >= minRatio) {
          outliers.push({
            videoId: entry.videoId,
            title: entry.title,
            channelTitle: rss.channelTitle || ch.name,
            channelId: ch.id,
            nicheId: niche.id,
            thumbnail: entry.thumbnail,
            views: entry.views,
            channelMedianViews: med,
            outlierRatio: ratio,
            publishedAt: entry.publishedAt,
            url: entry.url,
          });
        }
      }
    }

    outliers.sort((a, b) => b.outlierRatio - a.outlierRatio);

    return NextResponse.json(
      {
        niche: {
          id: niche.id,
          label: niche.label,
          description: niche.description,
        },
        niches: NICHE_DIRECTORY.map((n) => ({
          id: n.id,
          label: n.label,
          description: n.description,
          channelCount: n.channels.length,
        })),
        channelsScanned,
        totalOutliers: outliers.length,
        videos: outliers.slice(0, 36),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        },
      },
    );
  } catch (error) {
    console.error("Niche outlier explorer error:", error);
    return NextResponse.json(
      { error: "Unable to load niche outliers right now. Please try again." },
      { status: 500 },
    );
  }
}
