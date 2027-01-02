import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import { extractVideoId } from "@/lib/utils";
import {
  VIDEO_METADATA_REVALIDATE_SECONDS,
  fetchVideoMetadataWithFallback,
  fetchYouTubeApiWithRotation,
  getConfiguredYouTubeApiKeys,
} from "@/lib/youtubeApiClient";

/**
 * YouTube Tag Extractor API
 *
 * Supports:
 * - GET  ?videoId=XXXXXXXXXXX
 * - POST { videoId } or { videoUrl }
 *
 * Uses YouTube Data API v3. Configure YOUTUBE_API_KEY in .env.local.
 */

function jsonError(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ success: false, error: message, ...extra }, { status });
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/**
 * Quota-free public watch-page HTML fallback: extracts YouTube's embedded
 * `keywords` JSON array or `<meta name="keywords">` when YouTube Data API keys
 * are absent or exhausted.
 */
async function scrapePublicWatchTags(videoId: string): Promise<{
  tags: string[];
  title?: string;
  channelTitle?: string;
} | null> {
  try {
    const resp = await fetch(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!resp.ok) return null;
    const html = await resp.text();

    let tags: string[] = [];
    const jsonKwMatch = html.match(/"keywords"\s*:\s*(\[[\s\S]*?\])/);
    if (jsonKwMatch) {
      try {
        const parsed = JSON.parse(jsonKwMatch[1]);
        if (Array.isArray(parsed)) {
          tags = parsed
            .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            .map((t) => t.trim())
            .slice(0, 50);
        }
      } catch {
        // ignore JSON parse failure, fall back to meta tag
      }
    }

    if (tags.length === 0) {
      const metaMatch = html.match(/<meta\s+name="keywords"\s+content="([^"]+)"/i);
      if (metaMatch?.[1]) {
        tags = decodeHtmlEntities(metaMatch[1])
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 50);
      }
    }

    const titleMatch = html.match(/<meta\s+name="title"\s+content="([^"]+)"/i);
    const authorMatch = html.match(/"author"\s*:\s*"([^"]+)"/);

    return {
      tags,
      title: titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]) : undefined,
      channelTitle: authorMatch?.[1] ? decodeHtmlEntities(authorMatch[1]) : undefined,
    };
  } catch {
    return null;
  }
}

async function extractTagsForVideoId(videoId: string, req: NextRequest) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    return jsonError("Invalid video ID format", 400);
  }

  const ip = getRequestIp(req.headers);
  const rl = enforceRateLimit(`extract-tags:${ip}`, 30, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const keys = getConfiguredYouTubeApiKeys();

  try {
    const apiRes = keys.length
      ? await fetchYouTubeApiWithRotation<{
          items?: Array<{
            snippet?: {
              title?: string;
              channelTitle?: string;
              publishedAt?: string;
              description?: string;
              tags?: string[];
            };
          }>;
        }>(`videos?part=snippet&id=${encodeURIComponent(videoId)}`, {
          revalidate: VIDEO_METADATA_REVALIDATE_SECONDS,
        })
      : { ok: false as const, status: 503, error: "No API keys configured", quotaExhausted: false };

    if (!apiRes.ok) {
      // Quota-free public HTML + oEmbed fallback so tags still extract even when API keys are absent/exhausted
      const [scraped, oembedFallback] = await Promise.all([
        scrapePublicWatchTags(videoId),
        fetchVideoMetadataWithFallback(videoId),
      ]);
      const resolvedTitle = scraped?.title || oembedFallback?.title || null;
      const resolvedChannel = scraped?.channelTitle || oembedFallback?.channelTitle || null;
      const scrapedTags = scraped?.tags ?? [];

      if (scrapedTags.length > 0 || resolvedTitle) {
        return NextResponse.json(
          {
            success: true,
            fallback: true,
            dataSource: scrapedTags.length > 0 ? "public-html" : "oembed",
            tags: scrapedTags,
            videoTitle: resolvedTitle,
            channelTitle: resolvedChannel,
            videoInfo: {
              videoTitle: resolvedTitle,
              channelTitle: resolvedChannel,
              publishedAt: null,
            },
            message:
              scrapedTags.length > 0
                ? "Extracted public video tags directly without burning API quota."
                : "Public metadata resolved — this video has no public backend tags set.",
          },
          {
            headers: {
              "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
            },
          },
        );
      }

      if (keys.length === 0) {
        return NextResponse.json({
          success: false,
          demo: true,
          isDemo: true,
          tags: [],
          videoInfo: null,
          message: "Tag extraction is currently running in limited preview mode.",
          error: "Video tag extraction service is not configured.",
        });
      }

      if (apiRes.quotaExhausted || apiRes.status >= 500 || apiRes.status === 429) {
        return jsonError(
          "YouTube tag extraction is temporarily unavailable. Please try again later.",
          503,
        );
      }

      if (apiRes.status === 404 || apiRes.status === 400) {
        return jsonError("Video not found or unavailable.", 404);
      }

      return jsonError(
        "YouTube tag extraction is temporarily unavailable. Please try again later.",
        503,
      );
    }

    const data = apiRes.data;

    if (!data.items || data.items.length === 0) {
      return NextResponse.json({
        success: true,
        tags: [],
        videoTitle: null,
        videoInfo: null,
        message: "Video not found or is private",
      });
    }

    const snippet = data.items[0].snippet || {};
    const tags: string[] = snippet.tags || [];
    const videoInfo = {
      videoTitle: snippet.title as string,
      channelTitle: snippet.channelTitle as string,
      publishedAt: snippet.publishedAt as string,
    };

    return NextResponse.json(
      {
        success: true,
        tags,
        videoTitle: snippet.title,
        channelTitle: snippet.channelTitle,
        description: snippet.description?.substring(0, 300),
        publishedAt: snippet.publishedAt,
        // Client components expect videoInfo object
        videoInfo,
      },
      {
        headers: {
          "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (error) {
    console.error("Tag extraction error:", error);
    // Generic message: raw error text can leak upstream API/DB details.
    return NextResponse.json(
      { success: false, error: "Failed to extract tags. Please try again." },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  const originCheck = verifyOrigin(req);
  if (!originCheck.allowed) {
    return originCheck.response;
  }

  const { searchParams } = new URL(req.url);
  const videoId = searchParams.get("videoId");
  const videoUrl = searchParams.get("videoUrl") || searchParams.get("url");

  const resolved =
    videoId || (videoUrl ? extractVideoId(videoUrl) : null);

  if (!resolved) {
    return jsonError("Video ID or valid YouTube URL is required", 400);
  }

  return extractTagsForVideoId(resolved, req);
}

export async function POST(req: NextRequest) {
  const originCheck = verifyOrigin(req);
  if (!originCheck.allowed) {
    return originCheck.response;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const videoId =
      (typeof body.videoId === "string" && body.videoId) ||
      (typeof body.videoUrl === "string" && extractVideoId(body.videoUrl)) ||
      (typeof body.url === "string" && extractVideoId(body.url)) ||
      null;

    if (!videoId) {
      return jsonError(
        "Please provide a valid YouTube video URL or 11-character video ID",
        400,
      );
    }

    return extractTagsForVideoId(videoId, req);
  } catch (error) {
    console.error("Tag extraction POST error:", error);
    return jsonError("Invalid request body", 400);
  }
}
