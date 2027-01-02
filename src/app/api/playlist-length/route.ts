import { NextResponse } from "next/server";
import { parseDuration } from "@/lib/utils";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import {
    VIDEO_METADATA_REVALIDATE_SECONDS,
    fetchYouTubeApiWithRotation,
    getConfiguredYouTubeApiKeys,
    type YouTubeApiResponse,
} from "@/lib/youtubeApiClient";
import { verifyOrigin } from "@/lib/verifyOrigin";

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

function extractPlaylistId(query: string): string {
    const trimmed = query.trim();
    if (
        trimmed.includes("youtube.com") ||
        trimmed.includes("youtu.be") ||
        trimmed.includes("list=")
    ) {
        try {
            const withProtocol = /^https?:\/\//i.test(trimmed)
                ? trimmed
                : trimmed.startsWith("//")
                  ? `https:${trimmed}`
                  : `https://${trimmed}`;
            const urlParams = new URL(withProtocol).searchParams;
            const listParam = urlParams.get("list");
            if (listParam) return listParam.trim();
        } catch {
            // Fall through to regex extraction
        }
        const listMatch = trimmed.match(/[?&]list=([A-Za-z0-9_-]{10,50})/i);
        if (listMatch?.[1]) return listMatch[1];
    }
    return trimmed;
}

function extractJsonObjectAfterMarker(html: string, markers: string[]): unknown | null {
    for (const marker of markers) {
        const idx = html.indexOf(marker);
        if (idx === -1) continue;
        const braceStart = html.indexOf("{", idx + marker.length);
        if (braceStart === -1) continue;

        let depth = 0;
        let inString = false;
        let escaped = false;

        for (let i = braceStart; i < html.length; i++) {
            const ch = html[i];
            if (escaped) {
                escaped = false;
                continue;
            }
            if (ch === "\\" && inString) {
                escaped = true;
                continue;
            }
            if (ch === '"') {
                inString = !inString;
                continue;
            }
            if (!inString) {
                if (ch === "{") depth++;
                else if (ch === "}") {
                    depth--;
                    if (depth === 0) {
                        const rawJson = html.slice(braceStart, i + 1);
                        try {
                            return JSON.parse(rawJson);
                        } catch {
                            break;
                        }
                    }
                }
            }
        }
    }
    return null;
}

function parseClockDuration(text: string | undefined): number {
    if (!text || typeof text !== "string") return 0;
    const parts = text
        .trim()
        .split(":")
        .map((p) => Number.parseInt(p, 10));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0];
    return 0;
}

export interface PlaylistVideoEntry {
    index: number;
    videoId: string;
    title: string;
    durationSeconds: number;
}

function collectPlaylistVideosFromNode(
    node: unknown,
    seenIds: Set<string>,
): { videos: PlaylistVideoEntry[]; durations: number[]; continuationToken: string | null; firstThumbnail: string } {
    const videos: PlaylistVideoEntry[] = [];
    const durations: number[] = [];
    let continuationToken: string | null = null;
    let firstThumbnail = "";

    const visit = (cur: unknown) => {
        if (!cur || typeof cur !== "object") return;
        if (Array.isArray(cur)) {
            for (const item of cur) visit(item);
            return;
        }
        const obj = cur as Record<string, unknown>;

        if (obj.playlistVideoRenderer && typeof obj.playlistVideoRenderer === "object") {
            const r = obj.playlistVideoRenderer as {
                videoId?: string;
                title?: { simpleText?: string; runs?: Array<{ text?: string }> };
                lengthSeconds?: string;
                lengthText?: { simpleText?: string; runs?: Array<{ text?: string }> };
                thumbnail?: { thumbnails?: Array<{ url?: string }> };
            };
            const vid = typeof r.videoId === "string" ? r.videoId : "";
            if (!vid || !seenIds.has(vid)) {
                if (vid) seenIds.add(vid);
                const lenSec = r.lengthSeconds ? Number.parseInt(r.lengthSeconds, 10) : 0;
                const clockText = r.lengthText?.simpleText || r.lengthText?.runs?.[0]?.text;
                const sec = Number.isFinite(lenSec) && lenSec > 0 ? lenSec : parseClockDuration(clockText);
                const titleText =
                    r.title?.simpleText ||
                    (r.title?.runs || []).map((x) => x.text || "").join("") ||
                    `Video #${videos.length + 1}`;
                durations.push(sec);
                videos.push({
                    index: videos.length + 1,
                    videoId: vid,
                    title: decodeHtmlEntities(titleText.trim()),
                    durationSeconds: sec,
                });
                if (!firstThumbnail) {
                    const thumbs = r.thumbnail?.thumbnails;
                    firstThumbnail =
                        thumbs?.[thumbs.length - 1]?.url ||
                        thumbs?.[0]?.url ||
                        (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : "");
                }
            }
        }

        if (
            !continuationToken &&
            obj.continuationItemRenderer &&
            typeof obj.continuationItemRenderer === "object"
        ) {
            const c = obj.continuationItemRenderer as {
                continuationEndpoint?: { continuationCommand?: { token?: string } };
            };
            const token = c.continuationEndpoint?.continuationCommand?.token;
            if (typeof token === "string" && token) {
                continuationToken = token;
            }
        }

        for (const val of Object.values(obj)) {
            if (val && typeof val === "object") {
                visit(val);
            }
        }
    };

    visit(node);
    return { videos, durations, continuationToken, firstThumbnail };
}

async function fetchPlaylistViaPublicHtml(playlistId: string): Promise<NextResponse> {
    const url = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
    let html = "";
    let finalUrl = url;

    try {
        const resp = await fetch(url, {
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            },
            redirect: "follow",
            signal: AbortSignal.timeout(10_000),
        });

        if (resp.status === 404) {
            return NextResponse.json(
                { error: "Playlist not found or private" },
                { status: 404 },
            );
        }
        if (!resp.ok) {
            return NextResponse.json(
                { error: "Playlist lookup is temporarily unavailable. Please try again later." },
                { status: 503 },
            );
        }
        finalUrl = resp.url || url;
        html = await resp.text();
    } catch {
        return NextResponse.json(
            { error: "Playlist lookup is temporarily unavailable. Please try again later." },
            { status: 503 },
        );
    }

    if (
        finalUrl.includes("consent.youtube.com") ||
        finalUrl.includes("consent.google.com") ||
        html.includes("Before you continue to YouTube") ||
        html.includes("Our systems have detected unusual traffic")
    ) {
        return NextResponse.json(
            { error: "Playlist lookup is temporarily unavailable. Please try again later." },
            { status: 503 },
        );
    }

    const initialData = extractJsonObjectAfterMarker(html, [
        "var ytInitialData = ",
        'window["ytInitialData"] = ',
        "ytInitialData = ",
    ]) as {
        alerts?: Array<{ alertRenderer?: { text?: { simpleText?: string; runs?: Array<{ text?: string }> } } }>;
        metadata?: { playlistMetadataRenderer?: { title?: string } };
        header?: {
            playlistHeaderRenderer?: {
                title?: { simpleText?: string; runs?: Array<{ text?: string }> };
                ownerText?: { runs?: Array<{ text?: string }> };
                subtitle?: { runs?: Array<{ text?: string }> };
            };
        };
        microformat?: {
            microformatDataRenderer?: {
                title?: string;
                thumbnail?: { thumbnails?: Array<{ url?: string }> };
            };
        };
    } | null;

    if (!initialData) {
        return NextResponse.json(
            { error: "Playlist lookup is temporarily unavailable. Please try again later." },
            { status: 503 },
        );
    }

    const seenIds = new Set<string>();
    const initialCollected = collectPlaylistVideosFromNode(initialData, seenIds);

    const alertText = (initialData.alerts || [])
        .map(
            (a) =>
                a.alertRenderer?.text?.simpleText ||
                (a.alertRenderer?.text?.runs || []).map((r) => r.text || "").join(""),
        )
        .join(" ")
        .toLowerCase();

    if (
        initialCollected.durations.length === 0 &&
        (alertText.includes("does not exist") ||
            alertText.includes("doesn't exist") ||
            alertText.includes("private") ||
            alertText.includes("unavailable"))
    ) {
        return NextResponse.json(
            { error: "Playlist not found or private" },
            { status: 404 },
        );
    }

    const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1];
    const ogImage = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];

    const headerTitle =
        initialData.metadata?.playlistMetadataRenderer?.title ||
        initialData.header?.playlistHeaderRenderer?.title?.simpleText ||
        (initialData.header?.playlistHeaderRenderer?.title?.runs || [])
            .map((r) => r.text || "")
            .join("") ||
        initialData.microformat?.microformatDataRenderer?.title ||
        (ogTitle ? decodeHtmlEntities(ogTitle) : "");

    const channelTitle =
        initialData.header?.playlistHeaderRenderer?.ownerText?.runs?.[0]?.text ||
        initialData.header?.playlistHeaderRenderer?.subtitle?.runs?.[0]?.text ||
        "YouTube Creator";

    const thumbnail =
        initialData.microformat?.microformatDataRenderer?.thumbnail?.thumbnails?.[0]?.url ||
        ogImage ||
        initialCollected.firstThumbnail ||
        "";

    if (!headerTitle && initialCollected.durations.length === 0) {
        return NextResponse.json(
            { error: "Playlist lookup is temporarily unavailable. Please try again later." },
            { status: 503 },
        );
    }

    const allVideos: PlaylistVideoEntry[] = [...initialCollected.videos];
    let totalSeconds = initialCollected.durations.reduce((acc, s) => acc + s, 0);
    let videoCount = initialCollected.durations.length;
    let continuationToken = initialCollected.continuationToken;
    const maxVideos = 500;

    // Best-effort continuation for playlists > 100 videos
    const innertubeKeyMatch = html.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/);
    const innertubeKey = innertubeKeyMatch?.[1];
    let continuationSteps = 0;

    while (continuationToken && innertubeKey && videoCount < maxVideos && continuationSteps < 4) {
        continuationSteps++;
        try {
            const contResp = await fetch(
                `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(innertubeKey)}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "User-Agent":
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
                    },
                    body: JSON.stringify({
                        context: {
                            client: {
                                clientName: "WEB",
                                clientVersion: "2.20240901.00.00",
                            },
                        },
                        continuation: continuationToken,
                    }),
                    signal: AbortSignal.timeout(8_000),
                },
            );
            if (!contResp.ok) break;
            const contJson = await contResp.json();
            const nextPage = collectPlaylistVideosFromNode(contJson, seenIds);
            if (nextPage.videos.length === 0) break;
            for (const v of nextPage.videos) {
                if (videoCount >= maxVideos) break;
                totalSeconds += v.durationSeconds;
                videoCount++;
                allVideos.push({ ...v, index: videoCount });
            }
            continuationToken = nextPage.continuationToken;
        } catch {
            break;
        }
    }

    return NextResponse.json(
        {
            playlistInfo: {
                title: headerTitle || "YouTube Playlist",
                thumbnail,
                channelTitle,
            },
            videoCount,
            totalSeconds,
            averageSeconds: videoCount > 0 ? Math.round(totalSeconds / videoCount) : 0,
            videos: allVideos,
            unavailableCount: 0,
            fallback: true,
            partial: Boolean(continuationToken),
        },
        {
            headers: {
                "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
            },
        },
    );
}

export async function POST(req: Request) {
    try {
        const originCheck = verifyOrigin(req);
        if (!originCheck.allowed) {
            return originCheck.response;
        }

        const ip = getRequestIp(req.headers);
        const rl = enforceRateLimit(`playlist-length:${ip}`, 20, 60 * 60 * 1000);
        if (!rl.allowed) {
            return NextResponse.json(
                { error: "Too many requests. Please try again later." },
                { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
            );
        }

        const parsedBody = await req.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const rawQuery = parsedBody.query ?? parsedBody.url;
        const query = typeof rawQuery === "string" ? rawQuery.trim() : "";

        if (!query) {
            return NextResponse.json(
                { error: "Please enter a playlist URL" },
                { status: 400 }
            );
        }

        const playlistId = extractPlaylistId(query);

        if (!playlistId) {
            return NextResponse.json(
                { error: "Invalid playlist URL" },
                { status: 400 }
            );
        }

        // Validate playlist ID format (YouTube playlist IDs start with PL, FL, RD, UU, etc.)
        if (!/^[A-Za-z0-9_-]{10,50}$/.test(playlistId)) {
            return NextResponse.json(
                { error: "Invalid playlist ID format" },
                { status: 400 }
            );
        }

        if (getConfiguredYouTubeApiKeys().length === 0) {
            return fetchPlaylistViaPublicHtml(playlistId);
        }

        let totalSeconds = 0;
        let videoCount = 0;
        let nextPageToken: string | null = "";
        const maxVideos = 500; // Safety limit
        let fetchedVideos = 0;

        // Fetch playlist details (title, thumbnail)
        const playlistRes = await fetchYouTubeApiWithRotation<{
            items?: Array<{
                snippet: {
                    title: string;
                    channelTitle: string;
                    thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
                };
            }>;
        }>(`playlists?part=snippet&id=${encodeURIComponent(playlistId)}`, {
            revalidate: VIDEO_METADATA_REVALIDATE_SECONDS,
        });

        if (!playlistRes.ok) {
            if (playlistRes.quotaExhausted || playlistRes.status >= 500 || playlistRes.status === 429) {
                return fetchPlaylistViaPublicHtml(playlistId);
            }
            return NextResponse.json(
                { error: "Playlist not found or private" },
                { status: playlistRes.status === 400 || playlistRes.status === 404 ? 404 : playlistRes.status }
            );
        }
        const playlistData = playlistRes.data;

        if (!playlistData.items || playlistData.items.length === 0) {
            return NextResponse.json(
                { error: "Playlist not found or private" },
                { status: 404 }
            );
        }

        const playlistInfo = {
            title: playlistData.items[0].snippet.title,
            thumbnail: playlistData.items[0].snippet.thumbnails?.medium?.url || playlistData.items[0].snippet.thumbnails?.default?.url,
            channelTitle: playlistData.items[0].snippet.channelTitle,
        };

        type PlaylistItemsPage = {
            items?: Array<{ contentDetails?: { videoId?: string } }>;
            nextPageToken?: string;
        };

        const videos: PlaylistVideoEntry[] = [];
        let unavailableCount = 0;

        // Fetch videos
        while (nextPageToken !== null && fetchedVideos < maxVideos) {
            const pageTokenQuery: string = nextPageToken || "";
            const itemsRes: YouTubeApiResponse<PlaylistItemsPage> =
                await fetchYouTubeApiWithRotation<PlaylistItemsPage>(
                    `playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(playlistId)}&pageToken=${encodeURIComponent(pageTokenQuery)}`,
                    { revalidate: VIDEO_METADATA_REVALIDATE_SECONDS },
                );

            if (!itemsRes.ok) {
                if (itemsRes.quotaExhausted || itemsRes.status >= 500 || itemsRes.status === 429) {
                    return fetchPlaylistViaPublicHtml(playlistId);
                }
                return NextResponse.json(
                    { error: "Playlist not found or private" },
                    { status: itemsRes.status }
                );
            }
            const itemsData: PlaylistItemsPage = itemsRes.data;

            const videoIds = (itemsData.items || [])
                .map((item) => item.contentDetails?.videoId)
                .filter((id): id is string => typeof id === "string" && id.length > 0);
            if (videoIds.length === 0) break;

            // Fetch video titles + durations (0 extra quota)
            const videosRes = await fetchYouTubeApiWithRotation<{
                items?: Array<{
                    id: string;
                    snippet?: { title?: string };
                    contentDetails?: { duration?: string };
                }>;
            }>(`videos?part=snippet,contentDetails&id=${videoIds.join(",")}`, {
                revalidate: VIDEO_METADATA_REVALIDATE_SECONDS,
            });

            if (!videosRes.ok) {
                if (videosRes.quotaExhausted || videosRes.status >= 500 || videosRes.status === 429) {
                    return fetchPlaylistViaPublicHtml(playlistId);
                }
                return NextResponse.json(
                    { error: "Playlist lookup failed" },
                    { status: videosRes.status }
                );
            }
            const videosData = videosRes.data;

            const returnedItems = Array.isArray(videosData.items) ? videosData.items : [];
            unavailableCount += Math.max(0, videoIds.length - returnedItems.length);

            returnedItems.forEach((video) => {
                const duration = video.contentDetails?.duration;
                const sec = duration ? parseDuration(duration) : 0;
                totalSeconds += sec;
                videoCount++;
                videos.push({
                    index: videoCount,
                    videoId: video.id,
                    title: video.snippet?.title || `Video #${videoCount}`,
                    durationSeconds: sec,
                });
            });

            fetchedVideos += videoIds.length;
            nextPageToken = itemsData.nextPageToken || null;
        }

        return NextResponse.json(
            {
                playlistInfo,
                videoCount,
                totalSeconds,
                averageSeconds: videoCount > 0 ? Math.round(totalSeconds / videoCount) : 0,
                videos,
                unavailableCount,
                partial: nextPageToken !== null,
            },
            {
                headers: {
                    "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
                },
            }
        );

    } catch (error) {
        console.error("Playlist API error:", error);
        return NextResponse.json(
            { error: "Playlist lookup is temporarily unavailable. Please try again later." },
            { status: 503 }
        );
    }
}
