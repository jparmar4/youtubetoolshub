import { NextResponse } from "next/server";
import { AIConfigurationError, generateAIText, prompts, summarizeLongTranscript } from "@/lib/ai";
import { checkAIGlobalRateLimit, recordServerAiCredit } from "@/lib/ai-rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";

const MAX_REQUEST_BYTES = 24_000;
const MAX_TRANSCRIPT_REQUEST_BYTES = 180_000;
const LONG_PAYLOAD_TOOLS = new Set([
    "video-summary",
    "youtube-video-summary-generator",
    "video-summary-generator",
    "chapters-from-transcript",
    "youtube-timestamp-generator",
    "video-repurposer",
    "youtube-repurposer",
]);

export async function POST(request: Request) {
    try {
        const originCheck = verifyOrigin(request);
        if (!originCheck.allowed) {
            return originCheck.response;
        }

        const rawBody = await request.text();
        if (rawBody.length > MAX_TRANSCRIPT_REQUEST_BYTES) {
            return NextResponse.json({ error: "Request is too large (max 180KB)." }, { status: 413 });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let body: any;
        try {
            body = JSON.parse(rawBody);
        } catch {
            return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
        }
        const { tool: rawTool, ...params } = body as {
            tool?: string;
            [key: string]: unknown;
        };

        if (rawBody.length > MAX_REQUEST_BYTES && !(typeof rawTool === "string" && LONG_PAYLOAD_TOOLS.has(rawTool))) {
            return NextResponse.json({ error: "Request is too large" }, { status: 413 });
        }

        // Normalize legacy / alternate client tool names
        const toolAliases: Record<string, string> = {
            "content-calendar": "calendar-generator",
            "content-calendar-generator": "calendar-generator",
            "calendar": "calendar-generator",
            "youtube-content-calendar-generator": "calendar-generator",
            "thumbnail-generator": "thumbnail-text",
            "thumbnail-ideas": "thumbnail-text",
            "intro-generator": "intro-script",
            "intro-script-generator": "intro-script",
            "video-ideas-generator": "video-ideas",
            "channel-name-generator": "channel-name",
            "sponsorship": "sponsorship-estimator",
            "earnings-sponsorship": "sponsorship-estimator",
            "packaging-studio": "ab-packaging-studio",
            "youtube-ab-packaging-studio": "ab-packaging-studio",
            "youtube-hook-auditor": "hook-auditor",
            "youtube-shorts-series-planner": "shorts-series-planner",
            "youtube-video-summary-generator": "video-summary",
            "video-summary-generator": "video-summary",
            "youtube-timestamp-generator": "chapters-from-transcript",
            "youtube-shorts-script-planner": "shorts-script",
            "youtube-repurposer": "video-repurposer",
        };
        const tool =
            typeof rawTool === "string"
                ? toolAliases[rawTool] || rawTool
                : "";

        const str = (v: unknown, fallback = ""): string =>
            typeof v === "string" ? v : fallback;
        const num = (v: unknown, fallback = 0): number => {
            const n = Number(v);
            return Number.isFinite(n) ? n : fallback;
        };

        // Flexible field aliases used by different client components
        const topic =
            str(params.topic) ||
            str(params.niche) ||
            str(params.videoTopic) ||
            str(params.query) ||
            "";
        const niche = str(params.niche) || str(params.topic) || "";
        const days = num(params.days || params.duration || params.dayCount, 30);

        if (!tool) {
            return NextResponse.json(
                { error: "Tool type is required" },
                { status: 400 },
            );
        }

        let prompt: string;

        // Build prompt based on tool type
        switch (tool) {
            case "title-generator":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.titleGenerator(
                    topic,
                    str(params.tone, "Normal"),
                    str(params.language, "English"),
                    str(params.targetAudience),
                    str(params.videoType),
                );
                break;

            case "description-generator":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.descriptionGenerator(
                    topic,
                    str(params.videoType, "Tutorial"),
                    str(params.tone, "Casual & Friendly"),
                    str(params.keywords),
                );
                break;

            case "tag-generator":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.tagGenerator(
                    topic,
                    niche || str(params.niche),
                    str(params.targetAudience),
                );
                break;

            case "video-ideas":
                if (!niche) {
                    return NextResponse.json(
                        { error: "Niche is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.videoIdeasGenerator(
                    niche,
                    str(params.level, "Beginner"),
                    str(params.channelSize),
                    str(params.contentGoal),
                );
                break;

            case "trend-helper":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic or niche is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.trendHelper(
                    topic,
                    str(params.region, "Global"),
                );
                break;

            case "calendar-generator":
                if (!niche && !topic) {
                    return NextResponse.json(
                        { error: "Niche is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.calendarGenerator(
                    niche || topic,
                    str(params.frequency, "Weekly"),
                    days,
                );
                break;

            case "thumbnail-text":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.thumbnailTextGenerator(
                    topic,
                    str(params.style, "Bold & Colorful"),
                    str(params.emotion, "Excited"),
                );
                break;

            case "channel-name":
                if (!niche && !topic) {
                    return NextResponse.json(
                        { error: "Niche is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.channelNameGenerator(
                    niche || topic,
                    str(params.tone, "Fun"),
                );
                break;

            case "hashtag-generator":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.hashtagGenerator(topic, niche || str(params.niche));
                break;

            case "intro-script":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.introScriptGenerator(
                    topic,
                    str(params.personality, "Fun"),
                    str(params.length, "10-15 sec"),
                    str(params.structure, "Standard Hook"),
                );
                break;

            case "title-ab-tester": {
                const titleA = str(params.titleA).trim();
                const titleB = str(params.titleB).trim();
                const titleC = str(params.titleC).trim();
                if (!titleA || !titleB) {
                    return NextResponse.json(
                        { error: "Both Title A and Title B are required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.titleABTester(
                    titleA,
                    titleB,
                    str(params.context),
                    titleC || undefined,
                );
                break;
            }

            case "thumbnail-prompt": {
                const videoTopic = (str(params.videoTopic) || topic).trim();
                if (!videoTopic) {
                    return NextResponse.json(
                        { error: "Video topic is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.thumbnailPromptGenerator(
                    videoTopic,
                    niche || str(params.niche),
                    str(params.subject),
                    str(params.mood),
                    str(params.colorScheme),
                    str(params.composition),
                );
                break;
            }

            case "sponsorship-estimator":
                prompt = prompts.sponsorshipEstimator(
                    niche || str(params.niche) || topic,
                    str(params.subscribers),
                    str(params.dealViews),
                );
                break;

            case "ab-packaging-studio":
                if (!topic) {
                    return NextResponse.json(
                        { error: "Video topic or working title is required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.abPackagingStudio(
                    topic,
                    str(params.targetAudience) || str(params.audience) || niche || "YouTube Creators",
                );
                break;

            case "hook-auditor": {
                const videoTitle = str(params.videoTitle) || str(params.title) || topic;
                const introScript = str(params.introScript) || str(params.script);
                if (!videoTitle.trim() || !introScript.trim()) {
                    return NextResponse.json(
                        { error: "Both video title and intro script are required" },
                        { status: 400 },
                    );
                }
                prompt = prompts.hookAuditor(videoTitle.trim(), introScript.trim());
                break;
            }

            case "shorts-series-planner": {
                if (!topic.trim()) {
                    return NextResponse.json(
                        { error: "Series topic or core promise is required" },
                        { status: 400 },
                    );
                }
                const rawCount = num(params.episodeCount || params.episodes, 5);
                const episodeCount = rawCount === 3 || rawCount === 7 ? rawCount : 5;
                const seriesTone = str(params.tone, "Educational Breakdown");
                prompt = prompts.shortsSeriesPlanner(topic.trim(), episodeCount, seriesTone);
                break;
            }

            case "video-summary": {
                const rawVideoTitle = str(params.videoTitle) || str(params.title) || topic;
                const channelTitle = str(params.channelTitle) || "YouTube Creator";
                const transcriptText = str(params.transcriptText) || str(params.transcript) || "";
                if (!transcriptText.trim() && !rawVideoTitle.trim()) {
                    return NextResponse.json(
                        { error: "Provide a YouTube URL or transcript excerpt to summarize." },
                        { status: 400 },
                    );
                }
                const videoTitle = rawVideoTitle.trim() || "YouTube Video";
                const globalLimit = await checkAIGlobalRateLimit(request.headers, { scope: "ai-generate" });
                if (!globalLimit.allowed) {
                    return globalLimit.response;
                }
                const summaryResult = await summarizeLongTranscript(
                    {
                        videoTitle,
                        channelTitle: channelTitle.trim(),
                        transcriptText: transcriptText.trim() || `Summarize the YouTube video titled "${videoTitle}".`,
                        framework: str(params.framework, "executive"),
                        includeTimestamps: params.includeTimestamps !== false,
                        includeMetrics: params.includeMetrics !== false,
                    },
                    { tier: globalLimit.context.isPro ? "pro" : "free" },
                );
                await recordServerAiCredit(globalLimit.context, "youtube-video-summary-generator");
                return NextResponse.json(
                    { result: summaryResult, tier: globalLimit.context.isPro ? "pro" : "free" },
                    { headers: { "Cache-Control": "private, no-store" } },
                );
            }

            case "chapters-from-transcript": {
                const videoTitle = (str(params.videoTitle) || str(params.title) || topic || "YouTube Video").trim();
                const transcriptText = (str(params.transcriptText) || str(params.transcript) || "").trim();
                if (!transcriptText) {
                    return NextResponse.json(
                        { error: "Timed transcript text is required to auto-generate chapters." },
                        { status: 400 },
                    );
                }
                const maxChapters = Math.max(3, Math.min(20, num(params.maxChapters, 10)));
                prompt = prompts.chaptersFromTranscript(videoTitle, transcriptText, maxChapters);
                break;
            }

            case "shorts-script": {
                if (!topic.trim()) {
                    return NextResponse.json(
                        { error: "Shorts topic is required." },
                        { status: 400 },
                    );
                }
                prompt = prompts.shortsScriptGenerator(
                    topic.trim(),
                    str(params.durationMode, "30-45s Punchy Loop"),
                    str(params.tone, "Direct & Energetic"),
                    str(params.targetAudience, "YouTube Shorts viewers"),
                );
                break;
            }

            case "video-repurposer": {
                const nested =
                    params.data && typeof params.data === "object" && !Array.isArray(params.data)
                        ? (params.data as Record<string, unknown>)
                        : {};
                const videoTitle = (
                    str(params.videoTitle) ||
                    str(nested.videoTitle) ||
                    str(params.title) ||
                    topic ||
                    "YouTube Video"
                ).trim();
                const channelTitle = (
                    str(params.channelTitle) ||
                    str(nested.channelTitle) ||
                    "YouTube Creator"
                ).trim();
                const transcriptText = (
                    str(params.transcriptText) ||
                    str(params.transcript) ||
                    str(nested.transcriptText) ||
                    str(nested.transcript) ||
                    ""
                ).trim();
                const tone =
                    str(params.tone) || str(nested.tone) || "Insightful & Practical";
                if (!transcriptText && !videoTitle) {
                    return NextResponse.json(
                        { error: "Provide a YouTube URL or transcript notes to repurpose." },
                        { status: 400 },
                    );
                }
                prompt = prompts.videoRepurposer(
                    videoTitle,
                    channelTitle,
                    transcriptText || `Repurpose key ideas from the YouTube video "${videoTitle}".`,
                    tone,
                );
                break;
            }

            default:
                return NextResponse.json(
                    { error: `Unknown tool type: ${tool}` },
                    { status: 400 }
                );
        }

        const globalLimit = await checkAIGlobalRateLimit(request.headers, { scope: "ai-generate" });
        if (!globalLimit.allowed) {
            return globalLimit.response;
        }

        const TOOL_TO_CREDIT_SLUG: Record<string, string> = {
            "title-generator": "youtube-title-generator",
            "description-generator": "youtube-description-generator",
            "tag-generator": "youtube-tag-generator",
            "video-ideas": "youtube-video-ideas-generator",
            "trend-helper": "youtube-trend-helper",
            "calendar-generator": "youtube-content-calendar-generator",
            "thumbnail-text": "youtube-thumbnail-generator",
            "channel-name": "youtube-channel-name-generator",
            "hashtag-generator": "youtube-hashtag-generator",
            "intro-script": "youtube-intro-script-generator",
            "title-ab-tester": "youtube-title-ab-tester",
            "thumbnail-prompt": "youtube-ai-thumbnail-prompt",
            "sponsorship-estimator": "youtube-sponsorship-calculator",
            "ab-packaging-studio": "ab-packaging-studio",
            "hook-auditor": "hook-auditor",
            "shorts-series-planner": "shorts-series-planner",
            "video-summary": "youtube-video-summary-generator",
            "chapters-from-transcript": "youtube-timestamp-generator",
            "shorts-script": "youtube-shorts-script-planner",
            "video-repurposer": "youtube-repurposer",
        };
        const canonicalCreditSlug = TOOL_TO_CREDIT_SLUG[tool] || tool;

        const result = await generateAIText(prompt, {
            tier: globalLimit.context.isPro ? "pro" : "free",
        });
        await recordServerAiCredit(globalLimit.context, canonicalCreditSlug);

        return NextResponse.json(
            { result, tier: globalLimit.context.isPro ? "pro" : "free" },
            {
                headers: {
                    "Cache-Control": "private, no-store",
                },
            }
        );
    } catch (error) {
        console.error("Generation error:", error);
        if (error instanceof AIConfigurationError) {
            return NextResponse.json(
                { error: "AI generation is temporarily unavailable." },
                {
                    status: 503,
                    headers: {
                        "Cache-Control": "private, no-store",
                    },
                },
            );
        }
        // Never echo raw internal error text (DB config, fetch failures) to
        // the client — it is already logged above.
        return NextResponse.json(
            { error: "Failed to generate content. Please try again." },
            {
                status: 500,
                headers: {
                    "Cache-Control": "private, no-store",
                },
            },
        );
    }
}
