
import { NextResponse } from "next/server";
import { extractVideoId } from "@/lib/utils";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import {
    fetchYouTubeApiWithRotation,
    getConfiguredYouTubeApiKeys,
    type YouTubeApiResponse,
} from "@/lib/youtubeApiClient";
import { verifyOrigin } from "@/lib/verifyOrigin";

export async function POST(req: Request) {
    try {
        const originCheck = verifyOrigin(req);
        if (!originCheck.allowed) {
            return originCheck.response;
        }

        const parsedBody = await req.json().catch(() => null);
        if (!parsedBody) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const { url, order: rawOrder } = parsedBody as { url?: unknown; order?: unknown };
        // Default to chronological ("time") order so recent giveaway entries have equal odds
        const sortOrder = rawOrder === "relevance" ? "relevance" : "time";

        // Rate limiting: 10 requests/hour per IP (each call makes up to 20 YouTube API calls)
        const ip = getRequestIp((req as { headers: Headers }).headers);
        const rl = enforceRateLimit(`comment-picker:${ip}`, 10, 60 * 60 * 1000);
        if (!rl.allowed) {
            return NextResponse.json(
                { error: "Too many requests. Please try again later." },
                { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
            );
        }

        if (typeof url !== "string" || !url.trim()) {
            return NextResponse.json(
                { error: "Please enter a video URL" },
                { status: 400 }
            );
        }

        const videoId = extractVideoId(url);
        if (!videoId) {
            return NextResponse.json(
                { error: "Invalid YouTube URL" },
                { status: 400 }
            );
        }

        if (getConfiguredYouTubeApiKeys().length === 0) {
            return NextResponse.json(
                { error: "YouTube comment loading is temporarily unavailable. Please try again later." },
                { status: 503 }
            );
        }

        type CommentThreadItem = {
            id?: string;
            snippet?: {
                topLevelComment?: {
                    snippet?: {
                        textDisplay?: string;
                        textOriginal?: string;
                        authorDisplayName?: string;
                        authorProfileImageUrl?: string;
                        authorChannelUrl?: string;
                        publishedAt?: string;
                        likeCount?: number;
                    };
                };
            };
        };

        type CommentThreadsPage = {
            items?: CommentThreadItem[];
            nextPageToken?: string;
        };

        interface NormalizedComment {
            id: string;
            text: string;
            authorDisplayName: string;
            authorProfileImageUrl: string;
            authorChannelUrl: string;
            publishedAt: string;
            likeCount: number;
        }

        const allComments: NormalizedComment[] = [];
        let nextPageToken: string | null = "";
        const maxComments = 2000; // Safety limit
        let fetchedCount = 0;

        // Fetch comments with automatic multi-key rotation on 403 quotaExceeded
        while (nextPageToken !== null && fetchedCount < maxComments) {
            const pageTokenQuery: string = nextPageToken || "";
            const apiRes: YouTubeApiResponse<CommentThreadsPage> =
                await fetchYouTubeApiWithRotation<CommentThreadsPage>(
                    `commentThreads?part=snippet&videoId=${encodeURIComponent(videoId)}&maxResults=100&order=${sortOrder}&textFormat=plainText&pageToken=${encodeURIComponent(pageTokenQuery)}`,
                    { revalidate: 300 },
                );

            if (!apiRes.ok) {
                const rawErr = apiRes.rawError as { error?: { errors?: Array<{ reason?: string }> } } | undefined;
                if (rawErr?.error?.errors?.some((e) => e.reason === "commentsDisabled")) {
                    return NextResponse.json(
                        { error: "Comments are disabled for this video." },
                        { status: 400 }
                    );
                }
                if (apiRes.quotaExhausted || apiRes.status >= 500 || apiRes.status === 429) {
                    return NextResponse.json(
                        { error: "YouTube comment loading is temporarily unavailable. Please try again later." },
                        { status: 503 }
                    );
                }
                return NextResponse.json(
                    { error: "Could not load comments for this video." },
                    { status: apiRes.status }
                );
            }
            const data: CommentThreadsPage = apiRes.data;

            if (Array.isArray(data.items)) {
                const comments = data.items
                    .map((item): NormalizedComment | null => {
                        const s = item?.snippet?.topLevelComment?.snippet;
                        if (!s) return null;
                        return {
                            id: item?.id ?? "",
                            text: (s.textOriginal || s.textDisplay || "").trim(),
                            authorDisplayName: s.authorDisplayName ?? "YouTube User",
                            authorProfileImageUrl: s.authorProfileImageUrl ?? "",
                            authorChannelUrl: s.authorChannelUrl ?? "",
                            publishedAt: s.publishedAt ?? "",
                            likeCount: typeof s.likeCount === "number" ? s.likeCount : 0,
                        };
                    })
                    .filter((comment): comment is NormalizedComment => Boolean(comment));
                allComments.push(...comments);
                fetchedCount += comments.length;
            }

            nextPageToken = data.nextPageToken || null;
        }

        return NextResponse.json(
            {
                comments: allComments,
                count: allComments.length,
                order: sortOrder,
                hasMore: nextPageToken !== null,
            },
            {
                headers: {
                    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
                },
            },
        );

    } catch (error) {
        console.error("Comment Picker API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
