import { NextResponse } from "next/server";
import { extractVideoId } from "@/lib/utils";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";
import {
    CHANNEL_STATS_REVALIDATE_SECONDS,
    VIDEO_METADATA_REVALIDATE_SECONDS,
    fetchChannelRssFeed,
    fetchYouTubeApiWithRotation,
    getConfiguredYouTubeApiKeys,
} from "@/lib/youtubeApiClient";

interface ChannelLookupResponse {
    items?: Array<{
        id?: string | { channelId?: string };
        snippet?: {
            title?: string;
            description?: string;
            customUrl?: string;
            publishedAt?: string;
            country?: string;
            thumbnails?: Record<string, unknown>;
            channelId?: string;
        };
        statistics?: Record<string, unknown>;
        contentDetails?: {
            relatedPlaylists?: {
                uploads?: string;
            };
        };
        brandingSettings?: {
            channel?: {
                keywords?: string;
                country?: string;
            };
            image?: {
                bannerExternalUrl?: string;
            };
        };
    }>;
}

type ParsedChannelQuery =
    | { kind: "id"; value: string }
    | { kind: "handle"; value: string }
    | { kind: "video"; value: string }
    | { kind: "legacy-path"; path: string; fallbackHandle: string }
    | { kind: "search"; value: string };

const RESERVED_SINGLE_SEGMENTS = new Set([
    "watch",
    "playlist",
    "feed",
    "results",
    "shorts",
    "live",
    "embed",
    "gaming",
    "music",
    "podcasts",
    "news",
    "sports",
]);

function decodeHtmlEntities(text: string): string {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#(\d+);/g, (_, num) => {
            const code = Number(num);
            return Number.isFinite(code) ? String.fromCodePoint(code) : "";
        });
}

function parseCompactCount(raw: string | undefined | null): string | null {
    if (!raw || typeof raw !== "string") return null;
    const cleaned = raw.trim().replace(/,/g, "");
    const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([KMB])?/i);
    if (!match) return null;
    const base = Number.parseFloat(match[1]);
    if (!Number.isFinite(base)) return null;
    const suffix = (match[2] || "").toUpperCase();
    const mult =
        suffix === "B" ? 1_000_000_000 : suffix === "M" ? 1_000_000 : suffix === "K" ? 1_000 : 1;
    return String(Math.round(base * mult));
}

function parseChannelQuery(query: string): ParsedChannelQuery {
    const trimmed = query.trim();

    if (/^UC[A-Za-z0-9_-]{20,30}$/.test(trimmed)) {
        return { kind: "id", value: trimmed };
    }

    if (/^@[A-Za-z0-9_.-]{1,64}$/.test(trimmed)) {
        return { kind: "handle", value: trimmed };
    }

    if (
        trimmed.includes("youtube.com") ||
        trimmed.includes("youtu.be") ||
        trimmed.includes("youtube-nocookie.com")
    ) {
        try {
            const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
            const urlObj = new URL(withProtocol);
            const host = urlObj.hostname.replace(/^www\./i, "").toLowerCase();
            const isYouTubeHost =
                host === "youtube.com" ||
                host === "m.youtube.com" ||
                host === "music.youtube.com" ||
                host === "youtube-nocookie.com" ||
                host === "youtu.be";

            if (isYouTubeHost) {
                const pathSegments = urlObj.pathname.split("/").filter(Boolean);
                const isExplicitVideoUrl =
                    host === "youtu.be" ||
                    urlObj.searchParams.has("v") ||
                    /^\/(?:shorts|embed|v|live|watch)\//i.test(urlObj.pathname);

                if (isExplicitVideoUrl) {
                    const videoId = extractVideoId(trimmed);
                    if (videoId) {
                        return { kind: "video", value: videoId };
                    }
                }

                if (
                    pathSegments[0] === "channel" &&
                    pathSegments[1] &&
                    /^UC[A-Za-z0-9_-]{20,30}$/.test(pathSegments[1])
                ) {
                    return { kind: "id", value: pathSegments[1] };
                }

                if (pathSegments[0]?.startsWith("@")) {
                    return { kind: "handle", value: pathSegments[0] };
                }

                if ((pathSegments[0] === "c" || pathSegments[0] === "user") && pathSegments[1]) {
                    return {
                        kind: "legacy-path",
                        path: `/${pathSegments[0]}/${pathSegments[1]}`,
                        fallbackHandle: `@${pathSegments[1]}`,
                    };
                }

                if (
                    pathSegments.length === 1 &&
                    /^[A-Za-z0-9_.-]{2,64}$/.test(pathSegments[0]) &&
                    !RESERVED_SINGLE_SEGMENTS.has(pathSegments[0].toLowerCase())
                ) {
                    return {
                        kind: "legacy-path",
                        path: `/${pathSegments[0]}`,
                        fallbackHandle: `@${pathSegments[0]}`,
                    };
                }
            }
        } catch {
            // Fall through to non-URL parsing
        }
    }

    // Bare single token (including 11-char channel names like "MrBeast6000"): treat as handle, NEVER video ID
    if (/^[A-Za-z0-9_.-]{2,64}$/.test(trimmed)) {
        return { kind: "handle", value: `@${trimmed}` };
    }

    return { kind: "search", value: trimmed };
}

function isConsentOrBlockedPage(html: string, finalUrl: string): boolean {
    const lowerUrl = finalUrl.toLowerCase();
    return (
        lowerUrl.includes("consent.youtube.com") ||
        lowerUrl.includes("consent.google.com") ||
        html.includes("Before you continue to YouTube") ||
        html.includes("g-recaptcha") ||
        html.includes("Our systems have detected unusual traffic")
    );
}

interface ExtractedPublicChannel {
    id: string;
    title: string;
    description: string;
    handle: string;
    avatar: string;
    subscriberCount: string | null;
    videoCount: string | null;
    viewCount: string | null;
    country: string;
}

function extractChannelFromHtml(html: string, fallbackHandle = ""): ExtractedPublicChannel | null {
    const channelIdMatch =
        html.match(/"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{20,30})"/) ||
        html.match(/<meta\s+itemprop="identifier"\s+content="(UC[A-Za-z0-9_-]{20,30})"/i) ||
        html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,30})"/i) ||
        html.match(/"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{20,30})"/) ||
        html.match(/"browseId"\s*:\s*"(UC[A-Za-z0-9_-]{20,30})"/);

    const id = channelIdMatch?.[1];
    if (!id) return null;

    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const titleTagMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const descMatch = html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i);
    const imageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
    const handleMatch = html.match(/https:\/\/www\.youtube\.com\/(@[A-Za-z0-9_.-]+)/);

    const subTextMatch =
        html.match(/"subscriberCountText"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"/) ||
        html.match(/"subscriberCountText"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([^"]+)"/) ||
        html.match(/"content"\s*:\s*"([^"]*\bsubscribers?\b[^"]*)"/i);

    const videoTextMatch =
        html.match(/"videosCountText"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([^"]+)"/) ||
        html.match(/"videosCountText"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"/) ||
        html.match(/"content"\s*:\s*"(\d[\d.,KMB]*\s+videos?)"/i);

    const viewTextMatch =
        html.match(/"viewCountText"\s*:\s*"([\d,.\sKMB]+)\s*views?"/i) ||
        html.match(/"viewCountText"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"/) ||
        html.match(/"content"\s*:\s*"(\d[\d.,KMB]*\s+views?)"/i);

    const countryMatch = html.match(/"country"\s*:\s*"([A-Za-z\s]{2,40})"/);

    const rawTitle =
        ogTitleMatch?.[1] ||
        (titleTagMatch?.[1] ? titleTagMatch[1].replace(/\s*-\s*YouTube\s*$/i, "") : "");

    return {
        id,
        title: rawTitle ? decodeHtmlEntities(rawTitle.trim()) : "",
        description: descMatch?.[1] ? decodeHtmlEntities(descMatch[1].trim()) : "",
        handle: handleMatch?.[1] || fallbackHandle,
        avatar: imageMatch?.[1] || "",
        subscriberCount: parseCompactCount(subTextMatch?.[1]),
        videoCount: parseCompactCount(videoTextMatch?.[1]),
        viewCount: parseCompactCount(viewTextMatch?.[1]),
        country: countryMatch?.[1] ? decodeHtmlEntities(countryMatch[1].trim()) : "",
    };
}

async function fetchYouTubeHtmlPage(url: string): Promise<
    | { ok: true; html: string; finalUrl: string }
    | { ok: false; status: 404 | 503 }
> {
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

        if (resp.status === 404) {
            return { ok: false, status: 404 };
        }
        if (!resp.ok) {
            return { ok: false, status: 503 };
        }

        const html = await resp.text();
        if (isConsentOrBlockedPage(html, resp.url || url)) {
            return { ok: false, status: 503 };
        }
        return { ok: true, html, finalUrl: resp.url || url };
    } catch {
        return { ok: false, status: 503 };
    }
}

async function resolveChannelPublicFallback(target: ParsedChannelQuery): Promise<NextResponse> {
    if (target.kind === "search") {
        return NextResponse.json(
            {
                error: "Please enter a valid channel @handle, channel URL, UC... channel ID, or video URL.",
            },
            { status: 422 },
        );
    }

    let channelPageUrl = "";
    let defaultHandle = "";
    let oembedAuthorName = "";

    if (target.kind === "id") {
        channelPageUrl = `https://www.youtube.com/channel/${encodeURIComponent(target.value)}`;
    } else if (target.kind === "handle") {
        defaultHandle = target.value;
        const cleanHandle = target.value.startsWith("@") ? target.value.slice(1) : target.value;
        channelPageUrl = `https://www.youtube.com/@${encodeURIComponent(cleanHandle)}`;
    } else if (target.kind === "legacy-path") {
        defaultHandle = target.fallbackHandle;
        channelPageUrl = `https://www.youtube.com${target.path}`;
    } else if (target.kind === "video") {
        // First try lightweight oEmbed to discover author_url / author_name
        try {
            const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
                `https://www.youtube.com/watch?v=${target.value}`,
            )}&format=json`;
            const oembedResp = await fetch(oembedUrl, {
                signal: AbortSignal.timeout(8_000),
            });
            if (oembedResp.ok) {
                const oembedData = (await oembedResp.json()) as {
                    author_url?: string;
                    author_name?: string;
                };
                if (oembedData.author_name) oembedAuthorName = oembedData.author_name;
                if (oembedData.author_url) channelPageUrl = oembedData.author_url;
            }
        } catch {
            // Fall through to watch HTML lookup
        }

        if (!channelPageUrl) {
            const watchPage = await fetchYouTubeHtmlPage(
                `https://www.youtube.com/watch?v=${encodeURIComponent(target.value)}`,
            );
            if (!watchPage.ok) {
                return NextResponse.json(
                    {
                        error:
                            watchPage.status === 404
                                ? "No channel found"
                                : "YouTube channel lookup is temporarily unavailable. Please try again later.",
                    },
                    { status: watchPage.status },
                );
            }
            const extractedFromWatch = extractChannelFromHtml(watchPage.html);
            if (!extractedFromWatch) {
                return NextResponse.json({ error: "No channel found" }, { status: 404 });
            }
            channelPageUrl = `https://www.youtube.com/channel/${encodeURIComponent(extractedFromWatch.id)}`;
        }
    }

    const pageRes = await fetchYouTubeHtmlPage(channelPageUrl);
    if (!pageRes.ok) {
        return NextResponse.json(
            {
                error:
                    pageRes.status === 404
                        ? "No channel found"
                        : "YouTube channel lookup is temporarily unavailable. Please try again later.",
            },
            { status: pageRes.status },
        );
    }

    const extracted = extractChannelFromHtml(pageRes.html, defaultHandle);
    if (!extracted) {
        return NextResponse.json({ error: "No channel found" }, { status: 404 });
    }

    let finalTitle = extracted.title || oembedAuthorName;
    if (!finalTitle) {
        const rss = await fetchChannelRssFeed(extracted.id);
        if (rss?.channelTitle) {
            finalTitle = decodeHtmlEntities(rss.channelTitle);
        }
    }

    const uploadsPlaylistId = extracted.id.startsWith("UC")
        ? `UU${extracted.id.slice(2)}`
        : "";

    return NextResponse.json(
        {
            success: true,
            fallback: true,
            id: extracted.id,
            channelId: extracted.id,
            uploadsPlaylistId,
            rssFeedUrl: `https://www.youtube.com/feeds/videos.xml?channel_id=${extracted.id}`,
            title: finalTitle || extracted.id,
            description: extracted.description,
            customUrl: extracted.handle,
            handle: extracted.handle,
            country: extracted.country,
            keywords: "",
            bannerUrl: "",
            publishedAt: "",
            thumbnails: extracted.avatar
                ? {
                      default: { url: extracted.avatar },
                      medium: { url: extracted.avatar },
                      high: { url: extracted.avatar },
                  }
                : {},
            statistics: {
                viewCount: extracted.viewCount,
                subscriberCount: extracted.subscriberCount,
                videoCount: extracted.videoCount,
                hiddenSubscriberCount: false,
            },
        },
        {
            headers: {
                "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
            },
        },
    );
}

async function resolveChannelByQuery(rawQuery: unknown, headers: Headers) {
    const ip = getRequestIp(headers);
    const rl = enforceRateLimit(`channel-id:${ip}`, 30, 60 * 60 * 1000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: "Too many requests. Please try again later." },
            { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
        );
    }

    const query = typeof rawQuery === "string" ? rawQuery.trim() : "";
    if (!query) {
        return NextResponse.json(
            { error: "Please enter a channel URL or handle" },
            { status: 400 }
        );
    }

    const target = parseChannelQuery(query);
    const configuredKeys = getConfiguredYouTubeApiKeys();

    if (configuredKeys.length === 0) {
        return resolveChannelPublicFallback(target);
    }

    const searchPart = "snippet";
    const channelPart = "snippet,statistics,contentDetails,brandingSettings";
    let usedSearch = false;
    let endpoint = "";

    if (target.kind === "handle") {
        endpoint = `channels?part=${channelPart}&forHandle=${encodeURIComponent(target.value)}`;
    } else if (target.kind === "id") {
        endpoint = `channels?part=${channelPart}&id=${encodeURIComponent(target.value)}`;
    } else if (target.kind === "legacy-path") {
        endpoint = `channels?part=${channelPart}&forHandle=${encodeURIComponent(target.fallbackHandle)}`;
    } else if (target.kind === "video") {
        const videoRes = await fetchYouTubeApiWithRotation<ChannelLookupResponse>(
            `videos?part=snippet&id=${encodeURIComponent(target.value)}`,
            { revalidate: VIDEO_METADATA_REVALIDATE_SECONDS },
        );

        if (!videoRes.ok) {
            if (videoRes.quotaExhausted || videoRes.status >= 500 || videoRes.status === 429) {
                return resolveChannelPublicFallback(target);
            }
            return NextResponse.json(
                { error: "No channel found for that video" },
                { status: videoRes.status === 400 || videoRes.status === 404 ? 404 : videoRes.status }
            );
        }

        const resolvedChannelId = videoRes.data.items?.[0]?.snippet?.channelId;
        if (!resolvedChannelId) {
            return NextResponse.json({ error: "No channel found" }, { status: 404 });
        }
        endpoint = `channels?part=${channelPart}&id=${encodeURIComponent(resolvedChannelId)}`;
    } else {
        endpoint = `search?part=${searchPart}&q=${encodeURIComponent(target.value)}&type=channel`;
        usedSearch = true;
    }

    const chRes = await fetchYouTubeApiWithRotation<ChannelLookupResponse>(endpoint, {
        revalidate: CHANNEL_STATS_REVALIDATE_SECONDS,
    });

    if (!chRes.ok) {
        if (chRes.quotaExhausted || chRes.status >= 500 || chRes.status === 429) {
            return resolveChannelPublicFallback(target);
        }
        return NextResponse.json(
            { error: "YouTube channel lookup failed" },
            { status: chRes.status }
        );
    }

    let data = chRes.data;

    // For legacy /c/ or /user/ URLs where forHandle returned empty, fall back to HTML ID discovery or search
    if ((!data.items || data.items.length === 0) && target.kind === "legacy-path") {
        return resolveChannelPublicFallback(target);
    }

    if (!data.items || data.items.length === 0) {
        return NextResponse.json(
            { error: "No channel found" },
            { status: 404 }
        );
    }

    let channelDetails = data.items[0];

    // If /search was used, fetch full channel snippet + statistics + contentDetails by resolved channel ID
    if (usedSearch || !channelDetails.statistics) {
        const rawId =
            typeof channelDetails.id === "object" && channelDetails.id !== null
                ? channelDetails.id.channelId
                : channelDetails.id;
        const finalId = typeof rawId === "string" ? rawId : undefined;

        if (!finalId) {
            return NextResponse.json(
                { error: "Could not resolve channel ID" },
                { status: 404 }
            );
        }

        const detailsRes = await fetchYouTubeApiWithRotation<ChannelLookupResponse>(
            `channels?part=${channelPart}&id=${encodeURIComponent(finalId)}`,
            { revalidate: CHANNEL_STATS_REVALIDATE_SECONDS },
        );

        if (!detailsRes.ok) {
            if (detailsRes.quotaExhausted || detailsRes.status >= 500 || detailsRes.status === 429) {
                return resolveChannelPublicFallback({ kind: "id", value: finalId });
            }
            return NextResponse.json(
                { error: "YouTube channel lookup failed" },
                { status: detailsRes.status }
            );
        }

        data = detailsRes.data;
        if (!data.items || data.items.length === 0) {
            return NextResponse.json(
                { error: "Channel details not found" },
                { status: 404 }
            );
        }

        channelDetails = data.items[0];
    }

    const channelId = typeof channelDetails.id === "string" ? channelDetails.id : "";
    const customUrl = channelDetails.snippet?.customUrl || "";
    const handle = customUrl || (target.kind === "handle" ? target.value : "");
    const uploadsPlaylistId =
        channelDetails.contentDetails?.relatedPlaylists?.uploads ||
        (channelId.startsWith("UC") ? `UU${channelId.slice(2)}` : "");
    const country =
        channelDetails.snippet?.country ||
        channelDetails.brandingSettings?.channel?.country ||
        "";
    const keywords = channelDetails.brandingSettings?.channel?.keywords || "";
    const bannerUrl = channelDetails.brandingSettings?.image?.bannerExternalUrl || "";

    return NextResponse.json(
        {
            success: true,
            fallback: false,
            id: channelId,
            channelId,
            uploadsPlaylistId,
            rssFeedUrl: channelId
                ? `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
                : "",
            title: channelDetails.snippet?.title || "",
            description: channelDetails.snippet?.description || "",
            customUrl,
            handle,
            country,
            keywords,
            bannerUrl,
            publishedAt: channelDetails.snippet?.publishedAt || "",
            thumbnails: channelDetails.snippet?.thumbnails || {},
            statistics: {
                viewCount: null,
                subscriberCount: null,
                videoCount: null,
                hiddenSubscriberCount: false,
                ...(channelDetails.statistics || {}),
            },
        },
        {
            headers: {
                "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
            },
        }
    );
}

export async function GET(req: Request) {
    const originCheck = verifyOrigin(req);
    if (!originCheck.allowed) {
        return originCheck.response;
    }

    try {
        const { searchParams } = new URL(req.url);
        const rawQuery = searchParams.get("query") ?? searchParams.get("url");
        return await resolveChannelByQuery(rawQuery, req.headers);
    } catch (error) {
        console.error("Channel ID API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    const originCheck = verifyOrigin(req);
    if (!originCheck.allowed) {
        return originCheck.response;
    }

    try {
        const parsedBody = await req.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const rawQuery = parsedBody.query ?? parsedBody.url;
        return await resolveChannelByQuery(rawQuery, req.headers);
    } catch (error) {
        console.error("Channel ID API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
