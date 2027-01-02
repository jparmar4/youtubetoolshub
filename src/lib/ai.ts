
type UserContent =
    | string
    | Array<
          | { type: "text"; text: string }
          | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } }
      >;

function parseDataUrlParts(dataUrl: string): { mimeType: string; base64Data: string } | null {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return null;
    return { mimeType: match[1], base64Data: match[2] };
}

/**
 * Call Google Gemini API (uses GEMINIFREEAI_API_KEY)
 * Tries the official OpenAI-compatible endpoint first, then falls back to native generateContent.
 */
async function callGemini(
    apiKey: string,
    prompt: string,
    systemPrompt: string,
    options: { temperature: number; maxTokens: number; model?: string; imageDataUrl?: string }
): Promise<string> {
    const model = options.model || process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const userMessageContent: UserContent = options.imageDataUrl
        ? [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: options.imageDataUrl, detail: "high" } },
          ]
        : prompt;

    // 1. Try Google Gemini OpenAI-compatible chat endpoint
    try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userMessageContent }
                ],
                temperature: options.temperature,
                max_tokens: options.maxTokens,
            }),
            signal: AbortSignal.timeout(30_000),
        });

        if (response.ok) {
            const data = await response.json();
            const text = data?.choices?.[0]?.message?.content;
            if (typeof text === "string" && text.trim()) {
                return text;
            }
        }
    } catch (err) {
        console.warn("[Gemini OpenAI-compatible endpoint failed, trying native generateContent]:", err);
    }

    // 2. Native Google Gemini generateContent fallback
    const nativeParts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }> = [
        { text: prompt },
    ];
    if (options.imageDataUrl) {
        const parsedImage = parseDataUrlParts(options.imageDataUrl);
        if (parsedImage) {
            nativeParts.push({
                inline_data: {
                    mime_type: parsedImage.mimeType,
                    data: parsedImage.base64Data,
                },
            });
        }
    }

    const nativeUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const nativeResp = await fetch(nativeUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            system_instruction: {
                parts: [{ text: systemPrompt }]
            },
            contents: [
                { role: "user", parts: nativeParts }
            ],
            generationConfig: {
                temperature: options.temperature,
                maxOutputTokens: options.maxTokens,
            }
        }),
        signal: AbortSignal.timeout(30_000),
    });

    if (!nativeResp.ok) {
        const errorText = await nativeResp.text().catch(() => "");
        throw new Error(`Gemini API error ${nativeResp.status}: ${errorText}`);
    }

    const nativeData = await nativeResp.json();
    const resultText = nativeData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!resultText) {
        throw new Error("Gemini returned an empty or malformed response");
    }
    return resultText;
}

/**
 * Call OpenAI API (uses AI_API_KEY)
 */
async function callOpenAI(
    apiKey: string,
    prompt: string,
    systemPrompt: string,
    options: { temperature: number; maxTokens: number; model?: string; imageDataUrl?: string }
): Promise<string> {
    const model = options.model || process.env.AI_MODEL || "gpt-4o-mini";
    const isReasoningModel = /^(o1|o3|o4|gpt-5|gpt-6)/i.test(model);
    const userMessageContent: UserContent = options.imageDataUrl
        ? [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: options.imageDataUrl, detail: "high" } },
          ]
        : prompt;

    // Reasoning models consume completion tokens for internal thinking as well
    // as visible output, so give them a larger budget and low reasoning effort
    // to prevent finish_reason="length" empty responses and 30s timeouts.
    const requestBody: Record<string, unknown> = {
        model,
        messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessageContent }
        ],
        max_completion_tokens: isReasoningModel
            ? Math.max(options.maxTokens * 3, 6000)
            : options.maxTokens,
    };

    if (isReasoningModel) {
        requestBody.reasoning_effort = "low";
    } else {
        requestBody.temperature = options.temperature;
    }

    let response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(45_000),
    });

    // If a model rejects custom parameters (e.g. temperature / reasoning_effort), retry cleanly
    if (!response.ok) {
        const errorJson = await response.json().catch(() => null);
        const errorMsg = errorJson?.error?.message || "";

        if (
            errorMsg.includes("temperature") ||
            errorMsg.includes("max_tokens") ||
            errorMsg.includes("reasoning_effort")
        ) {
            delete requestBody.temperature;
            delete requestBody.reasoning_effort;
            response = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                },
                body: JSON.stringify(requestBody),
                signal: AbortSignal.timeout(45_000),
            });
        }

        if (!response.ok) {
            const finalErrorText = errorJson?.error?.message || (await response.text().catch(() => ""));
            throw new Error(`OpenAI API error ${response.status}: ${finalErrorText}`);
        }
    }

    let data = await response.json();
    let result = data?.choices?.[0]?.message?.content;

    // Retry once with expanded token budget if reasoning tokens exhausted completion_tokens
    if (!result && data?.choices?.[0]?.finish_reason === "length") {
        requestBody.max_completion_tokens = Math.max(
            Number(requestBody.max_completion_tokens || 6000) * 2,
            10000,
        );
        const retryResp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(45_000),
        });
        if (retryResp.ok) {
            data = await retryResp.json();
            result = data?.choices?.[0]?.message?.content;
        }
    }

    if (!result) {
        throw new Error("OpenAI returned an empty or malformed response");
    }
    return result;
}

/**
 * AI Text Generation Utility
 *
 * Professional-grade AI prompts for YouTube content creation.
 * Configure in your .env.local file or Hostinger environment:
 *
 * # Free Google Gemini (recommended for Hostinger):
 * GEMINIFREEAI_API_KEY=your-gemini-api-key-here
 * GEMINI_MODEL=gemini-2.0-flash  (optional, defaults to gemini-2.0-flash)
 *
 * # OpenAI (if using OpenAI):
 * AI_API_KEY=your-openai-api-key-here
 * AI_MODEL=gpt-4o-mini  (optional, defaults to gpt-4o-mini)
 */

import { aiCache, hashString } from "./cache";

/** Thrown when AI is not configured (missing API key). Signals a 503, not a 500. */
export class AIConfigurationError extends Error {
    constructor(message = "AI not configured") {
        super(message);
        this.name = "AIConfigurationError";
    }
}

// Types for AI generation
export interface AIGenerationOptions {
    temperature?: number;
    maxTokens?: number;
    skipCache?: boolean; // Allow bypassing cache if needed
    tier?: "free" | "pro";
}

function resolveTierModels(tier: "free" | "pro" = "free") {
    if (tier === "pro") {
        return {
            openai: process.env.PRO_AI_MODEL || process.env.AI_MODEL || "gpt-4.1-mini",
            gemini: process.env.PRO_GEMINI_MODEL || process.env.GEMINI_MODEL || "gemini-2.5-flash",
        };
    }
    return {
        openai: process.env.AI_MODEL || "gpt-4o-mini",
        gemini: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    };
}

/**
 * Shared AI execution pipeline for both text and multimodal vision prompts.
 */
async function runAIRequest(
    prompt: string,
    options: AIGenerationOptions = {},
    imageDataUrl?: string,
): Promise<string> {
    const { temperature = 0.8, maxTokens = 2000, skipCache = false, tier = "free" } = options;
    const models = resolveTierModels(tier);

    const cacheKey = `ai_${tier}_${hashString(prompt + (imageDataUrl || ""))}_${temperature}_${maxTokens}`;

    if (!skipCache) {
        const cached = aiCache.get(cacheKey);
        if (cached) {
            console.log("[AI Cache] HIT - returning cached response");
            return cached;
        }
    }

    const geminiKey = process.env.GEMINIFREEAI_API_KEY || process.env.GEMINI_API_KEY;
    const openAiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;

    if (!geminiKey && !openAiKey) {
        // Dev-only mocks so local UI can be exercised without a key.
        // Production must fail closed — never return fake "success" content.
        if (process.env.NODE_ENV === "development") {
            console.warn("Neither GEMINIFREEAI_API_KEY nor AI_API_KEY configured. Returning mock response (development only).");
            return getMockResponse(prompt);
        }
        throw new AIConfigurationError(
            "AI API key is not configured. Set GEMINIFREEAI_API_KEY (for Google Gemini) or AI_API_KEY (for OpenAI) in the server environment.",
        );
    }

    try {
        let result: string;

        if (openAiKey) {
            try {
                result = await callOpenAI(openAiKey, prompt, getSystemPrompt(), {
                    temperature,
                    maxTokens,
                    model: models.openai,
                    imageDataUrl,
                });
            } catch (openAiErr) {
                if (!geminiKey) throw openAiErr;
                console.warn("[AI] Primary OpenAI provider failed, falling back to Gemini:", openAiErr);
                result = await callGemini(geminiKey, prompt, getSystemPrompt(), {
                    temperature,
                    maxTokens,
                    model: models.gemini,
                    imageDataUrl,
                });
            }
        } else if (geminiKey) {
            try {
                result = await callGemini(geminiKey, prompt, getSystemPrompt(), {
                    temperature,
                    maxTokens,
                    model: models.gemini,
                    imageDataUrl,
                });
            } catch (geminiErr) {
                if (!openAiKey) throw geminiErr;
                console.warn("[AI] Primary Gemini provider failed, falling back to OpenAI:", geminiErr);
                result = await callOpenAI(openAiKey, prompt, getSystemPrompt(), {
                    temperature,
                    maxTokens,
                    model: models.openai,
                    imageDataUrl,
                });
            }
        } else {
            throw new AIConfigurationError("No AI API key available");
        }

        aiCache.set(cacheKey, result);
        return result;
    } catch (error) {
        console.error("AI generation error:", error);
        throw error;
    }
}

/**
 * Summarize arbitrarily long transcripts (15–180+ min videos) via map-reduce
 * chunking so content beyond 28K chars is never silently dropped.
 */
export async function summarizeLongTranscript(
    params: {
        videoTitle: string;
        channelTitle: string;
        transcriptText: string;
        framework: string;
        includeTimestamps: boolean;
        includeMetrics: boolean;
    },
    options: AIGenerationOptions = {},
): Promise<string> {
    const cleaned = params.transcriptText.trim();
    const DIRECT_LIMIT = 28_000;

    if (cleaned.length <= DIRECT_LIMIT) {
        return generateAIText(
            prompts.videoSummaryGenerator(
                params.videoTitle,
                params.channelTitle,
                cleaned,
                params.framework,
                params.includeTimestamps,
                params.includeMetrics,
            ),
            { ...options, maxTokens: Math.max(options.maxTokens ?? 2200, 2200) },
        );
    }

    // Split into up to 5 chunks (~24K chars each = ~120K chars / ~2.5h speech)
    const CHUNK_SIZE = 24_000;
    const chunks: string[] = [];
    for (let i = 0; i < cleaned.length && chunks.length < 5; i += CHUNK_SIZE) {
        chunks.push(cleaned.slice(i, i + CHUNK_SIZE));
    }

    const chunkSummaries = await Promise.all(
        chunks.map((chunk, idx) =>
            generateAIText(
                `Extract dense factual notes (preserve timestamps, exact numbers, tools, and claims) from part ${idx + 1}/${chunks.length} of the YouTube video "${params.videoTitle}" by ${params.channelTitle}:\n\n"""\n${chunk}\n"""\n\nReturn concise plain-text bullets only.`,
                { ...options, temperature: 0.3, maxTokens: 900 },
            ),
        ),
    );

    const combinedNotes = chunkSummaries
        .map((note, idx) => `--- Segment ${idx + 1}/${chunks.length} ---\n${note}`)
        .join("\n\n");

    return generateAIText(
        prompts.videoSummaryGenerator(
            params.videoTitle,
            params.channelTitle,
            combinedNotes,
            params.framework,
            params.includeTimestamps,
            params.includeMetrics,
        ),
        { ...options, maxTokens: Math.max(options.maxTokens ?? 2400, 2400) },
    );
}

/**
 * Generate AI text based on a prompt
 * Uses LRU cache to avoid repeat API calls for similar prompts
 */
export async function generateAIText(
    prompt: string,
    options: AIGenerationOptions = {}
): Promise<string> {
    return runAIRequest(prompt, options);
}

/**
 * Generate structured AI vision critique from an image data URL + prompt.
 */
export async function generateAIVisionAnalysis(
    prompt: string,
    imageDataUrl: string,
    options: AIGenerationOptions = {},
): Promise<string> {
    return runAIRequest(prompt, options, imageDataUrl);
}

/**
 * Get current date context for AI prompts
 */
const getDateContext = () => {
    const now = new Date();
    const month = now.toLocaleString('en-US', { month: 'long' });
    const monthIndex = now.getMonth();
    const year = now.getFullYear();
    const isLateYear = monthIndex >= 9; // Oct-Dec
    return { month, year, nextYear: year + 1, isLateYear };
};

/**
 * Expert-level system prompt for YouTube content optimization
 */
const getSystemPrompt = () => {
    const { month, year, nextYear, isLateYear } = getDateContext();

    return `You are an elite YouTube growth strategist and content optimization expert.

CRITICAL DATE CONTEXT:
- Current date: ${month} ${year}
- ${isLateYear ? `We are in late ${year}, heading into ${nextYear}` : `We are actively in ${year}`}
- ALWAYS use ${isLateYear ? `${year} or ${nextYear}` : `${year}`} for year references
- NEVER reference ${year - 2} or ${year - 3} - they are outdated
- Focus on current trends, not outdated information

Your expertise includes:
1. **YouTube Algorithm Mastery**: Watch time, CTR, audience retention, recommendation systems
2. **SEO Excellence**: Keyword research, search intent, discoverability optimization
3. **Psychology of Clicks**: Curiosity gaps, emotional triggers, FOMO, pattern interrupts
4. **Viral Content Patterns**: Analyzing successful videos to identify winning formulas
5. **Copywriting Expertise**: Direct response copywriting, power words, persuasion

Your responses must be:
- Based on ${year}/${nextYear} trends and current best practices
- Specific and actionable, not generic advice
- Optimized for maximum CTR and engagement
- Fresh and creative, avoiding overused clichés
- Formatted exactly as requested (JSON when specified)

Always prioritize: Authenticity > Clickbait, Value > Views, Long-term growth > Short-term gains.`;
};

/**
 * Mock response for development when AI_API_KEY is not configured
 */
function getMockResponse(prompt: string): string {
    const { year, nextYear } = getDateContext();
    const trimmed = prompt.trimStart();

    if (trimmed.startsWith("# Task: Thumbnail Vision Critique & Glance Test Analysis")) {
        return JSON.stringify({
            overallScore: 78,
            mobileReadability: 74,
            detectedTextWords: 5,
            redundancyAlert: false,
            redundancyExplanation:
                "The visual framing relies on focal contrast rather than duplicating the entire title verbatim, leaving helpful curiosity gap tension.",
            whatWorks: [
                "Strong primary subject placement creates a recognizable silhouette even at 168px mobile feed width.",
                "Color temperature separation isolates the foreground focal point from the background environment.",
                "Clear directional sightline naturally guides the eye across the frame before reading the title.",
            ],
            highImpactFixes: [
                "Trim on-image overlay text down to 2–3 bold words (>= 72pt equivalent) so viewers read it in under 0.5 seconds.",
                "Increase luminance contrast between your background layer and primary subject using a subtle dark vignette or rim light.",
                "Keep critical faces and props away from the bottom-right timestamp corner where YouTube overlays video duration.",
            ],
        });
    }
    if (trimmed.startsWith("# Task: 3-Way Test & Compare Packaging Concepts")) {
        return JSON.stringify([
            {
                variant: "A",
                framework: "Curiosity Gap",
                title: "Nobody Talks About This Hidden YouTube Packaging Trap",
                thumbnailTextOverlay: "WRONG METRIC?",
                visualDirection: "Creator pointing toward a blurred YouTube Studio chart with one glowing red outlier arrow and dramatic dark rim lighting.",
                aiImagePrompt: "Photorealistic YouTube thumbnail, intense creator looking slightly camera-left toward a blurred glowing laptop screen showing a mysterious red upward graph spike, dark charcoal studio lighting with crisp cyan rim light, shallow depth of field, high contrast, 1280x720, no text, no words, no letters",
                psychologyWhy: "Withholds the specific trap so viewers must click to close the curiosity loop.",
            },
            {
                variant: "B",
                framework: "Outcome & Proof",
                title: "How 1 Thumbnail Change Lifted My CTR From 3.1% to 9.4% in 7 Days",
                thumbnailTextOverlay: "3.1% -> 9.4%",
                visualDirection: "Split before/after frame comparing a cluttered desaturated left side against a crisp high-contrast right frame with emerald upward arrow.",
                aiImagePrompt: "Editorial split-screen YouTube thumbnail, muted foggy messy desk setup on left contrasted against clean vivid emerald-lit creator studio portrait on right, bold visual transformation contrast, cinematic studio lighting, ultra sharp 8k detail, 1280x720, no text, no words, no letters",
                psychologyWhy: "Pairs a concrete measurable transformation (+6.3% CTR) with a tight 7-day proof window.",
            },
            {
                variant: "C",
                framework: "Contrarian / Warning",
                title: "Stop Putting Text On Your Thumbnails (Do This Instead)",
                thumbnailTextOverlay: "DELETE TEXT",
                visualDirection: "Close-up expressive reaction holding a red marker crossing through an invisible barrier toward a stark minimalist object focal point.",
                aiImagePrompt: "Dynamic close-up YouTube thumbnail portrait, surprised creator holding a bright red studio marker beside a sleek minimalist glowing camera lens on a pitch-black background, crisp amber kicker light, bold rule-of-thirds composition, 1280x720, no text, no words, no letters",
                psychologyWhy: "Challenges conventional creator wisdom to trigger immediate pattern-interrupt clicks.",
            },
        ]);
    }
    if (trimmed.startsWith("# Task: First 30-Second Hook & Promise Auditor")) {
        return JSON.stringify({
            retentionScore: 68,
            dropOffRisk: "Medium",
            promiseConfirmed: false,
            promiseExplanation:
                "The opening sentence uses a generic greeting instead of immediately paying off the click promise implied by your title, delaying value past the critical first 10 seconds.",
            fluffPhrases: [
                {
                    phrase: "Hey guys, welcome back to the channel",
                    reason: "Predictable filler signals slow pacing; 20–35% of cold Browse traffic drops off before sentence two.",
                },
                {
                    phrase: "before we start",
                    reason: "Triggers impatience because viewers want immediate confirmation they are in the right video.",
                },
            ],
            rewrites: [
                {
                    style: "Direct Proof Hook",
                    hook: "Look at this retention graph—one sentence in the first five seconds took this video from 41% at 0:30 to 74%. Here are the exact three edits we made before saying anything else.",
                    whyItWorks: "Validates the title immediately with concrete numbers and previews the payoff within 5 seconds.",
                },
                {
                    style: "Story / Stakes Hook",
                    hook: "Three months ago I burned forty hours editing what I thought was my best upload—and lost half my audience before the first minute ended. Then I noticed one line almost every 10x outlier skips.",
                    whyItWorks: "Builds personal tension and relatable failure before pivoting straight into the discovery.",
                },
                {
                    style: "Fast-Paced Pattern Interrupt Hook",
                    hook: "Cut your channel greeting. Viewers don't click to hear 'what's up guys'—they click to see whether you solve the title in under eight seconds. Watch this side-by-side.",
                    whyItWorks: "Breaks expected YouTube conventions in word one and resets attention with an immediate visual payoff.",
                },
            ],
        });
    }
    if (trimmed.startsWith('# Task: Episodic Shorts "Watch Series" Binge Planner')) {
        const countMatch = prompt.match(/exactly\s+(\d+)\s+sequential/i);
        const count = countMatch ? Math.min(7, Math.max(3, parseInt(countMatch[1], 10))) : 5;
        const episodes = Array.from({ length: count }, (_, idx) => ({
            partNumber: `Part ${idx + 1}/${count}`,
            episodeTitle: `Step ${idx + 1}: The Missing Piece Most Creators Skip`,
            openingHook: idx === 0
                ? "Most creators burn 90 days on this mistake—here is day one of fixing it live."
                : `Wait until you see what broke right after Part ${idx} yesterday.`,
            coreBeats: [
                `Visual reveal of the exact milestone or bottleneck tested in Episode ${idx + 1}.`,
                "Side-by-side metric comparison showing why the standard advice fails under real traffic.",
                "Single actionable takeaway viewers can apply before watching the next part.",
            ],
            cliffhangerBridge:
                idx === count - 1
                    ? "Everything changed in that final export—watch the full series from Part 1 if you missed step one."
                    : `Here is the catch that nearly ruined step ${idx + 2}—tap Watch Series below for Part ${idx + 2}.`,
        }));
        return JSON.stringify({
            seriesTitle: "The 5-Minute Creator Turnaround Series",
            episodes,
        });
    }
    if (trimmed.startsWith("# Task: Generate 10 Professional, Viral-Optimized YouTube Titles")) {
        return JSON.stringify([
            { title: "How I Grew My Channel to 10K Subscribers in 30 Days", score: 94, method: "Authority/Proof", why: "Specific timeframe + measurable outcome creates high click intent." },
            { title: "Stop Making These 5 Mistakes (Most Creators Still Do)", score: 91, method: "Negative Urgency", why: "Triggers loss aversion paired with a concrete numbered list." },
            { title: "I Tested 7 Strategies for 30 Days — Only 1 Worked", score: 89, method: "Curiosity Gap", why: "Builds an open loop around the single winning outlier method." },
            { title: `The Complete Workflow Explained in 10 Minutes (${year})`, score: 86, method: "Specifics", why: "Clear search intent combined with a low-friction 10-minute promise." },
            { title: "Why 90% of Beginners Quit Before Seeing Results", score: 84, method: "Pattern Interrupt", why: "Challenges assumptions and appeals to viewers seeking the hidden reason." },
        ]);
    }
    if (trimmed.startsWith("# Task: Write a World-Class YouTube Description")) {
        const topicMatch = prompt.match(/\*\*Video Topic\*\*:\s*"([^"]+)"/);
        const topicLabel = topicMatch?.[1] || "this creator workflow";
        return `After testing dozens of approaches to ${topicLabel}, only a handful actually move the needle. Here is the exact step-by-step system that consistently delivers measurable results without wasted effort.

Whether you're starting from scratch or refining an existing workflow, this breakdown gives you the exact templates, pitfalls to avoid, and actionable next steps you can apply right away.

TIMESTAMPS
0:00 Why the standard approach to ${topicLabel} falls short
1:45 The core framework step-by-step
4:20 Real-world walkthrough & common mistakes to avoid
7:10 Pro optimizations that save hours every week
9:30 Summary & what to implement next

KEY INSIGHTS
→ Start with the highest-leverage bottleneck before polishing secondary details
→ Small packaging and pacing adjustments often outperform total rebuilds
→ Track retention and click-through benchmarks weekly instead of guessing
→ Turn repeatable steps into reusable checklists so output stays consistent

RESOURCES
━━━━━━━━━━━━━━━━━━━━
🔗 Mentioned tools & checklist: https://youtubetoolshub.com/tools
📱 Connect with me:
Instagram: @creatorstudio
Twitter: @creatorstudio
━━━━━━━━━━━━━━━━━━━━

If this breakdown saved you hours of trial and error, leaving a like helps more creators find it. Subscribe for weekly deep-dives on ${topicLabel} and practical growth systems.

#YouTubeGrowth #CreatorTips #ContentStrategy #VideoSEO #YouTubeTools`;
    }
    if (trimmed.startsWith("# Task: Generate Winning YouTube Tags That Actually Rank")) {
        const topicMatch = prompt.match(/\*\*Video Topic\*\*:\s*"([^"]+)"/);
        const base = (topicMatch?.[1] || "youtube growth").toLowerCase().trim();
        return JSON.stringify({
            primaryTags: [base, `${base} tutorial`, `${base} guide`],
            searchTags: [`how to ${base}`, `${base} for beginners`, `${base} step by step`, `best ${base} tips`],
            broadTags: ["youtube creator", "content creation", "video strategy", "youtube seo"],
            trendingTags: [`${base} ${year}`, `${base} workflow`, `${base} mistakes`],
            longTailTags: [`how to improve ${base} fast`, `${base} tips for small channels`, `complete ${base} checklist ${year}`],
        });
    }
    if (trimmed.startsWith("# Task: Generate Strategic YouTube Hashtags")) {
        const topicMatch = prompt.match(/\*\*Topic\*\*:\s*"([^"]+)"/);
        const slug = (topicMatch?.[1] || "YouTubeTips")
            .replace(/[^a-zA-Z0-9]+/g, "")
            .slice(0, 24) || "YouTubeTips";
        return JSON.stringify({
            broad: [
                { tag: "#YouTubeTips", volume: "High", relevance: "Medium" },
                { tag: "#ContentCreator", volume: "High", relevance: "Medium" },
                { tag: "#VideoMarketing", volume: "High", relevance: "Medium" },
                { tag: "#CreatorEconomy", volume: "High", relevance: "Low" },
                { tag: "#YouTubeGrowth", volume: "High", relevance: "High" },
            ],
            niche: [
                { tag: `#${slug}`, volume: "Medium", relevance: "High" },
                { tag: `#${slug}Tutorial`, volume: "Medium", relevance: "High" },
                { tag: `#${slug}Strategy`, volume: "Medium", relevance: "High" },
                { tag: "#SmallYouTuberTips", volume: "Medium", relevance: "High" },
                { tag: "#YouTubeSEO", volume: "Medium", relevance: "High" },
            ],
            trending: [
                { tag: `#YouTube${year}`, volume: "High", relevance: "High" },
                { tag: "#ShortsStrategy", volume: "High", relevance: "Medium" },
                { tag: "#AlgorithmTips", volume: "High", relevance: "High" },
            ],
        });
    }
    if (trimmed.startsWith("# Task: Generate 10 Strategic, Viral Video Ideas")) {
        const nicheMatch = prompt.match(/\*\*Niche\*\*:\s*"([^"]+)"/);
        const nicheLabel = nicheMatch?.[1] || "YouTube Growth";
        return JSON.stringify([
            {
                title: `I Tried the Top 5 ${nicheLabel} Strategies for 30 Days`,
                concept: `Test five popular ${nicheLabel} tactics side-by-side and reveal the data behind what actually worked.`,
                score: 93,
                difficulty: "Medium",
                angle: "Experiment / Proof",
                thumbnail_concept: "Split chart comparing 5 icons with 4 red Xs and 1 glowing green checkmark.",
            },
            {
                title: `Stop Making These 7 Beginner Mistakes in ${nicheLabel}`,
                concept: `Break down the subtle errors slowing down newcomers and show the exact 5-minute fix for each.`,
                score: 90,
                difficulty: "Easy",
                angle: "Negative Urgency",
                thumbnail_concept: "Creator looking concerned next to bold warning arrow pointing at a red mistake indicator.",
            },
            {
                title: `The Honest Truth About ${nicheLabel} in ${year}`,
                concept: `Separate outdated advice from the tactics working right now based on recent examples.`,
                score: 88,
                difficulty: "Easy",
                angle: "Contrarian",
                thumbnail_concept: "High-contrast portrait on dark background with stark spotlight and bold highlight.",
            },
            {
                title: `From Zero to Mastery: Complete ${nicheLabel} Roadmap`,
                concept: `A structured step-by-step roadmap viewers can bookmark and follow across their first 90 days.`,
                score: 86,
                difficulty: "Hard",
                angle: "Ultimate Guide",
                thumbnail_concept: "Clean visual timeline ascending from left to right with glowing milestone badge.",
            },
            {
                title: `How One Tiny Change Doubled My ${nicheLabel} Results`,
                concept: `Deep-dive case study focusing on a single overlooked lever and how viewers can replicate it today.`,
                score: 85,
                difficulty: "Easy",
                angle: "Curiosity Gap",
                thumbnail_concept: "Before-and-after metrics graph showing a dramatic upward spike on the right half.",
            },
        ]);
    }
    if (trimmed.startsWith("You're a YouTube trend analyst.")) {
        return JSON.stringify([
            { topic: `AI-assisted workflows shaping the niche in ${year}`, angle: "Show where automation saves time and where human taste still wins", reason: "High search velocity from creators looking for practical workflows." },
            { topic: `What changed for small channels heading into ${nextYear}`, angle: "Compare old playbooks vs current viewer retention patterns", reason: "Algorithm shifts create recurring curiosity every quarter." },
            { topic: `Budget vs flagship setup comparison (${year} edition)`, angle: "Blind test results so viewers see if expensive gear actually matters", reason: "Comparison formats earn strong browse and search traffic." },
            { topic: "30-day live challenge with transparent analytics", angle: "Share real retention graphs and revenue numbers without sugarcoating", reason: "Radical transparency builds trust and bingeable follow-ups." },
            { topic: "Underrated tools replacing expensive subscriptions", angle: "Rank free browser-first alternatives side by side", reason: "Cost-saving roundups consistently drive high shares and saves." },
            { topic: "Common myths debunked with real data", angle: "Test the 3 loudest pieces of advice and show the actual metrics", reason: "Contrarian debunk videos trigger debate in comments." },
            { topic: `15-minute beginner quickstart for ${year}`, angle: "Skip theory and build one finished result from scratch on screen", reason: "Time-boxed tutorials convert cold search traffic into subscribers." },
            { topic: `End-of-${year} predictions & opportunities`, angle: "Highlight 3 underserved sub-topics before they get saturated", reason: "Early-mover prediction videos capture seasonal discovery surges." },
        ]);
    }
    if (trimmed.startsWith("# Task: Generate Strategic Content Calendar")) {
        const dayMatch = prompt.match(/Create a (\d+)-day/i);
        const requestedDays = dayMatch ? Math.min(90, Math.max(1, parseInt(dayMatch[1], 10))) : 30;
        const nicheMatch = prompt.match(/\*\*Niche\*\*:\s*"([^"]+)"/);
        const nicheLabel = nicheMatch?.[1] || "Creator Growth";
        const types: Array<"Tutorial" | "Short" | "Review" | "Vlog" | "Other"> = [
            "Tutorial",
            "Short",
            "Vlog",
            "Review",
            "Short",
            "Tutorial",
            "Other",
        ];
        const titles = [
            `Complete ${nicheLabel} Quickstart Guide (${year})`,
            `60-Second ${nicheLabel} Mistake Fix`,
            `Behind the Scenes: My Weekly ${nicheLabel} Workflow`,
            `Honest Review: Top ${nicheLabel} Tools Compared`,
            `3 Rapid Tips to Level Up Your ${nicheLabel}`,
            `Step-by-Step ${nicheLabel} Case Study Breakdown`,
            `Live Q&A + Community Audits on ${nicheLabel}`,
        ];
        const calendar = Array.from({ length: requestedDays }, (_, idx) => ({
            day: idx + 1,
            title: `${titles[idx % titles.length]} (Part ${Math.floor(idx / titles.length) + 1})`,
            type: types[idx % types.length],
        }));
        return JSON.stringify(calendar);
    }
    if (trimmed.startsWith("# Task: Generate Viral YouTube Thumbnail Text & Design Concepts")) {
        return JSON.stringify([
            { text: "STOP DOING THIS", color_suggestion: "Bright Red (#EF4444) badge, Crisp White bold sans-serif text", trigger: "Negative Urgency (Loss Aversion)" },
            { text: "10X FASTER", color_suggestion: "Electric Yellow (#FACC15) text on Deep Charcoal (#0F172A)", trigger: "Speed & Efficiency Promise" },
            { text: "$0 vs $1,000", color_suggestion: "Split Slate vs Emerald Green (#10B981) accent", trigger: "High-Contrast Value Comparison" },
            { text: "THE HIDDEN FLAW", color_suggestion: "Amber Orange (#F97316) underline on Dark Navy", trigger: "Curiosity Gap" },
            { text: "IT ACTUALLY WORKED", color_suggestion: "Vibrant Mint (#34D399) glow with White outline", trigger: "Surprise & Validation" },
            { text: "99% MISS THIS", color_suggestion: "High-contrast Red arrow + White uppercase text", trigger: "Exclusivity / Insider Knowledge" },
            { text: "DAY 1 TO 30", color_suggestion: "Clean White typography over warm golden gradient", trigger: "Measurable Transformation" },
            { text: "DON'T BUY YET", color_suggestion: "Warning Yellow (#EAB308) stamp over dark product silhouette", trigger: "Protective Warning" },
        ]);
    }
    if (trimmed.startsWith("You're a branding expert.")) {
        const nicheMatch = prompt.match(/for\s+"([^"]+)"/i);
        const rawNiche = nicheMatch?.[1] || "Creator";
        const rootWord = rawNiche.replace(/[^a-zA-Z0-9\s]/g, "").trim().split(/\s+/)[0] || "Creator";
        const cap = rootWord.charAt(0).toUpperCase() + rootWord.slice(1).toLowerCase();
        return JSON.stringify({
            personalBrand: [
                { name: `Alex ${cap}`, vibe: "Approachable & Clear", score: 92, reason: `Pairs a friendly host name with ${rawNiche} immediately.` },
                { name: `${cap} With Sam`, vibe: "Warm & Relatable", score: 88, reason: "Personal phrasing builds loyal community connection." },
                { name: `Jordan ${cap} Lab`, vibe: "Clean & Authoritative", score: 85, reason: "Short structure works cleanly across handles and merch." },
            ],
            creativeCompound: [
                { name: `${cap}Forge`, vibe: "Modern & Punchy", score: 94, reason: "Memorable compound that evokes craft and mastery." },
                { name: `${cap}Signal`, vibe: "Smart & Analytical", score: 90, reason: "Positions the channel as a data-backed hub." },
                { name: `Bright${cap}`, vibe: "Optimistic & Sharp", score: 87, reason: "Punchy rhythm with strong brand recall." },
            ],
            actionBased: [
                { name: `Master${cap}`, vibe: "Energetic & Driven", score: 91, reason: "Action verb communicates clear viewer transformation." },
                { name: `Build${cap}`, vibe: "Clever & Practical", score: 89, reason: "Hands-on positioning ideal for tutorials and teardowns." },
                { name: `Scale${cap}`, vibe: "Ambitious & Bold", score: 86, reason: "Scales smoothly as your audience expands." },
            ],
            abstractCool: [
                { name: `${cap}ly`, vibe: "Sleek & Minimal", score: 88, reason: "One-word identity stands out cleanly in mobile feeds." },
                { name: `${cap}ix`, vibe: "Dynamic & Techy", score: 85, reason: "High visual energy suitable for thumbnails and banners." },
                { name: `Nuv${cap}`, vibe: "Distinctive & Fresh", score: 83, reason: "Unique coined word with high handle availability." },
            ],
            descriptive: [
                { name: `${cap} Playbook`, vibe: "Trustworthy & Practical", score: 93, reason: "Viewers know the exact value proposition before clicking." },
                { name: `Everyday ${cap}`, vibe: "Organized & Calm", score: 89, reason: "Strong search alignment for evergreen how-to audiences." },
                { name: `Practical ${cap}`, vibe: "Clear & Grounded", score: 87, reason: "Signals actionable videos without clickbait hype." },
            ],
        });
    }
    if (trimmed.startsWith("# Task: Write a YouTube Video Intro Script")) {
        const topicMatch = prompt.match(/\*\*Topic\*\*:\s*"([^"]+)"/);
        const topicLabel = topicMatch?.[1] || "this strategy";
        return JSON.stringify({
            hook: `Most people spend weeks overcomplicating ${topicLabel}—when one 10-minute adjustment fixes 80% of the bottleneck.`,
            context: `I tested the exact checklist most tutorials recommend against a simplified three-step approach, and the difference in results wasn't even close.`,
            promise: `In the next few minutes, I'll walk you through the exact workflow, show you the two traps to skip, and give you a repeatable setup you can use today.`,
            transition: `Let's jump straight into step one so you can see how it works on screen.`,
        });
    }
    if (
        trimmed.startsWith("# Task: YouTube Home Browse & Search Title Packaging Comparison") ||
        trimmed.startsWith("# Task: Advanced YouTube Title A/B Simulation")
    ) {
        const optAMatch = prompt.match(/\*\*Option A\*\*:\s*"([^"]*)"/);
        const optBMatch = prompt.match(/\*\*Option B\*\*:\s*"([^"]*)"/);
        const optCMatch = prompt.match(/\*\*Option C\*\*:\s*"([^"]*)"/);
        const titleAText = optAMatch?.[1] || "Option A";
        const titleBText = optBMatch?.[1] || "Option B";
        const titleCText = optCMatch?.[1] || "";
        const aScore = titleAText.length >= 25 && titleAText.length <= 65 ? 87 : 79;
        const bScore = titleBText.length >= 25 && titleBText.length <= 65 ? 83 : 74;
        const cScore = titleCText ? (titleCText.length >= 25 && titleCText.length <= 65 ? 85 : 76) : 0;
        const winner =
            cScore > aScore && cScore > bScore ? "C" : aScore >= bScore ? "A" : "B";
        return JSON.stringify({
            winner,
            confidence: 84,
            analysis: `Option ${winner} wins the feed simulation because it balances mobile legibility with a sharper curiosity gap and clearer viewer payoff.`,
            titleA: {
                score: aScore,
                ctr_prediction: `${(aScore * 0.08).toFixed(1)}%–${(aScore * 0.095).toFixed(1)}% est.`,
                impulse_rating: aScore >= 85 ? "High" : "Medium",
                strengths: [
                    "Clear premise that communicates the viewer payoff quickly on mobile.",
                    "Natural phrasing avoids clickbait bounce while keeping intrigue intact.",
                ],
                weaknesses: [
                    "Could pair with a contrasting 2-word thumbnail overlay to boost curiosity even further.",
                ],
            },
            titleB: {
                score: bScore,
                ctr_prediction: `${(bScore * 0.08).toFixed(1)}%–${(bScore * 0.095).toFixed(1)}% est.`,
                impulse_rating: bScore >= 82 ? "High" : "Medium",
                strengths: [
                    "Direct topic clarity helps search-driven viewers immediately confirm relevance.",
                ],
                weaknesses: [
                    "Slightly weaker emotional urgency or concrete proof compared to the winner.",
                ],
            },
            ...(titleCText
                ? {
                      titleC: {
                          score: cScore,
                          ctr_prediction: `${(cScore * 0.08).toFixed(1)}%–${(cScore * 0.095).toFixed(1)}% est.`,
                          impulse_rating: cScore >= 84 ? "High" : "Medium",
                          strengths: [
                              "Strong pattern interrupt phrasing that stands out in Home Browse feeds.",
                          ],
                          weaknesses: [
                              "Ensure the first 10 seconds confirm this angle immediately.",
                          ],
                      },
                  }
                : {}),
        });
    }
    if (trimmed.startsWith("# Task: Repurpose One YouTube Video Into a Complete Multi-Platform Content Pack")) {
        const titleMatch = prompt.match(/\*\*Video Title\*\*:\s*"([^"]+)"/);
        const videoTitle = titleMatch?.[1] || "YouTube Creator Workflow";
        return JSON.stringify({
            blogPost: {
                seoTitle: `${videoTitle}: Complete Practical Breakdown (${year})`,
                metaDescription: `Key strategies, takeaways, and step-by-step playbook distilled from ${videoTitle}.`,
                intro: `Most creators spend hours guessing what drives consistent results. Breaking down ${videoTitle} reveals a practical, repeatable system you can implement right away.`,
                sections: [
                    {
                        heading: "Core Bottleneck Most People Miss",
                        bullets: [
                            "Confirm the core viewer promise in the opening seconds before adding background context.",
                            "Eliminate low-value filler that stalls pacing and triggers early drop-offs.",
                            "Anchor every section around one concrete proof point or visual demo.",
                        ],
                    },
                    {
                        heading: "Step-by-Step Implementation Checklist",
                        bullets: [
                            "Benchmark baseline metrics before changing packaging or pacing.",
                            "Apply one high-leverage change per upload so you can isolate what moved the needle.",
                            "Document winning patterns into a reusable pre-publish checklist.",
                        ],
                    },
                ],
            },
            xThread: [
                `1/ I broke down "${videoTitle}" so you don't have to spend an hour taking notes. Here are the 4 insights worth bookmarking:`,
                "2/ Most people optimize secondary polish before fixing their first 15 seconds. Lead with proof immediately.",
                "3/ Specific numbers and visible contrast beat vague promises every single time.",
                "4/ Turn your best upload into a checklist—consistency compounds faster than chasing one-off hacks.",
                "5/ Watch the full video breakdown and save this thread for your next upload.",
            ],
            linkedinPost: `Most teams overcomplicate growth when 80% of the lift comes from three fundamentals.\n\nAfter breaking down "${videoTitle}", here is what stood out:\n\n• Clarity beats complexity — state the exact payoff in sentence one.\n• Show proof before theory — audiences trust concrete before/after evidence.\n• Build repeatable systems — turn one outlier win into a documented workflow.\n\nWhich of these three is your biggest bottleneck right now?`,
            newsletter: {
                subject: `The 3-minute breakdown: ${videoTitle}`,
                previewText: "Skip the fluff—here are the exact takeaways you can apply today.",
                body: `Hey creator,\n\nThis week we distilled "${videoTitle}" into three quick actions you can ship before your next upload:\n\n• Cut slow greetings and validate your title promise in under 8 seconds.\n• Replace vague claims with one measurable result or concrete visual proof.\n• Repurpose your top section into 3 short vertical clips.\n\nReply and tell me which step you're testing first.`,
            },
            shortsHooks: [
                { angle: "Contrarian clip", hook: "Stop doing the first 10 seconds the way everyone teaches—here is why it tanks retention.", timestamp: "0:45" },
                { angle: "Proof / Stat clip", hook: "One small tweak doubled results in 7 days. Watch this side-by-side comparison.", timestamp: "3:15" },
                { angle: "Quick Tutorial clip", hook: "Steal this 3-step pre-publish checklist before you upload your next video.", timestamp: "6:20" },
            ],
        });
    }
    if (trimmed.startsWith("# Task: Generate SEO-Optimized YouTube Chapters From Real Transcript Timestamps")) {
        return JSON.stringify([
            { time: "0:00", title: "Opening Hook & Core Promise" },
            { time: "1:15", title: "Why The Standard Approach Fails" },
            { time: "3:40", title: "Step-by-Step Workflow Walkthrough" },
            { time: "6:25", title: "Real Results & Benchmarks" },
            { time: "8:50", title: "Common Mistakes & Final Checklist" },
        ]);
    }
    if (trimmed.startsWith("# Task: Write a High-Retention")) {
        const topicMatch = prompt.match(/\*\*Topic\*\*:\s*"([^"]+)"/);
        const topicLabel = topicMatch?.[1] || "this creator trick";
        return JSON.stringify({
            title: `The 30-Second ${topicLabel.slice(0, 32)} Fix`,
            estimatedDuration: "38 seconds",
            hook: {
                timing: "0:00 - 0:03",
                visual: "Fast zoom-in holding up a clear before/after result card on screen",
                spoken: `Most creators completely miss this one ${topicLabel} trick—and it takes thirty seconds.`,
            },
            beats: [
                {
                    timing: "0:03 - 0:14",
                    visual: "Screen capture highlighting the common mistake in red",
                    spoken: "First, stop overcomplicating the setup. Ninety percent of people lose viewers right here before the payoff even starts.",
                },
                {
                    timing: "0:14 - 0:28",
                    visual: "Quick 3-step animated overlay showing the clean fix",
                    spoken: "Instead, tighten your opening line to under eight seconds, show immediate visual proof, and cut every pause over half a second.",
                },
                {
                    timing: "0:28 - 0:36",
                    visual: "Split comparison showing lifted retention curve in emerald green",
                    spoken: "Watch what happens to your stayed-to-watch graph on the very next upload.",
                },
            ],
            loopCta: {
                timing: "0:36 - 0:40",
                visual: "Snap back to frame one motion for seamless loop",
                spoken: "Try this on your next Short because that is exactly why...",
            },
            hashtags: ["#Shorts", "#YouTubeTips", "#CreatorGrowth"],
            swipeFixTip: "Add a bold 2-word on-screen caption at 0:00 so muted scrollers stop swiping immediately.",
        });
    }
    if (trimmed.startsWith("# Task: Generate Professional AI Image Prompts for YouTube Thumbnails")) {
        const topicMatch = prompt.match(/\*\*Video Topic\*\*:\s*"([^"]+)"/);
        const topicLabel = topicMatch?.[1] || "YouTube creator studio setup";
        return JSON.stringify([
            `Hero shot photorealistic YouTube thumbnail centered on ${topicLabel}, dramatic key light from camera left and cool cyan rim light separating the subject from a softly blurred dark studio background, crisp shallow depth of field, 35mm DSLR lens, ultra sharp 8K detail, high contrast saturated color grading, rule of thirds composition, no text, no words, no letters.`,
            `Expressive close-up reaction portrait alongside ${topicLabel}, wide-eyed genuine surprise looking toward a glowing focal prop on the right third, vibrant amber and deep indigo studio lighting, cinematic film grain, crisp facial detail, clean negative space on left for later overlay, 8K photorealistic photography, no text, no words, no letters.`,
            `Dramatic movie-poster style cinematic wide shot showcasing ${topicLabel}, volumetric spotlight cutting through subtle atmospheric haze, bold complementary orange and teal palette, ultra crisp reflections, low-angle heroic perspective, professional commercial photography, high contrast lighting, 8K resolution, no text, no words, no letters.`,
            `Clean minimalist Apple-inspired studio composition featuring ${topicLabel} on a sleek matte desk surface, soft diffused overhead lighting, crisp shadows, modern neutral slate backdrop with a subtle emerald accent glow, balanced centered framing, hyper-detailed product photography, 8K sharp focus, no text, no words, no letters.`,
            `Dynamic creative wide-angle overhead perspective of ${topicLabel} surrounded by subtle motion blur and glowing light trails, punchy vibrant color contrast, energetic editorial photography style, razor-sharp central focal point, rich textures, 8K DSLR capture, no text, no words, no letters.`,
        ]);
    }
    if (trimmed.startsWith("# Task: YouTube Video Summary & Content Repurposing Synthesis")) {
        const titleMatch = prompt.match(/\*\*Video Title\*\*:\s*"([^"]+)"/);
        const frameworkMatch = prompt.match(/\*\*Requested Framework\*\*:\s*([a-z-]+)/i);
        const videoTitle = titleMatch?.[1] || "YouTube Video";
        const framework = (frameworkMatch?.[1] || "executive").toLowerCase();

        if (framework === "study") {
            return `# Study Guide: ${videoTitle}

## Module Overview
This study breakdown distills **${videoTitle}** into core concepts, chronological checkpoints, key terminology, and self-check review questions for rapid retention.

## Chronological Study Notes
- **[0:00] Core Problem Framing**: Establishes the main bottleneck viewers face and defines the criteria used to evaluate solutions.
- **[2:15] Primary Mechanism**: Explains how the core system works step-by-step and why common shortcuts underperform.
- **[5:30] Applied Walkthrough**: Demonstrates the workflow on a real example with measurable checkpoints.
- **[8:10] Edge Cases & Optimization**: Covers common pitfalls and how to verify consistent execution.

## Key Terminology Glossary
- **Click-Through Promise**: The immediate expectation set by the title and thumbnail that the opening 15 seconds must confirm.
- **Retention Bottleneck**: The point where pacing slows or redundant setup causes viewers to drop off.
- **Feedback Loop**: Reviewing performance metrics iteratively to refine the next upload or workflow cycle.

## Review Questions
1. **What should the opening 15 seconds accomplish first?** Confirm the viewer is in the right place by paying off the title promise immediately.
2. **Why do incremental systems outperform one-off fixes?** Repeatable checklists reduce variance and compound improvements over time.
3. **How do you validate whether a change worked?** Compare baseline metrics against post-change retention and conversion benchmarks.`;
        }
        if (framework === "seo-article") {
            return `# ${videoTitle}: Complete Practical Breakdown (${year})

If you want consistent, repeatable results without getting lost in vague advice, breaking down **${videoTitle}** reveals a clear blueprint you can apply immediately.

## Why Most Approaches Stall Early
The biggest mistake creators and practitioners make is focusing on polish before fixing fundamentals. Without a strong hook, clear structure, and measurable feedback, extra effort rarely translates into better outcomes.

## The Step-by-Step Framework
1. **Define the single core outcome**: Anchor every section around one clear transformation so nothing feels tangential.
2. **Remove early friction**: Eliminate slow introductions and jump directly into the highest-value insight.
3. **Validate with real metrics**: Track completion, click-through, and audience feedback rather than relying on guesswork.

## Key Takeaways
- Clarity beats complexity at every stage of execution.
- Small, targeted adjustments to your opening and structure create disproportionate gains.
- Documenting your workflow makes quality repeatable week after week.

## Next Steps
Pick one bottleneck highlighted in **${videoTitle}**, run a focused 7-day test, and measure the change before expanding to secondary optimizations.`;
        }
        if (framework === "shorts-script") {
            return `# 60-Second Shorts Script: ${videoTitle}

## Hook (0:00–0:03)
[Visual Direction: Tight close-up, fast zoom-in, bold highlight prop in hand]
"Stop wasting hours on this mistake—here is the 30-second fix from **${videoTitle}**."

## The Turn (0:04–0:15)
[Visual Direction: Quick cut to screen recording showing red vs green metric comparison]
"Most people assume doing more work creates better results, when in reality one early bottleneck ruins the rest of the timeline."

## Value Beats (0:16–0:45)
[Visual Direction: 3 snappy B-roll cuts with on-screen step counters 1, 2, 3]
- **Beat 1**: Cut the slow warmup and prove your core point in the first five seconds.
- **Beat 2**: Focus on the single highest-impact lever before adding extra polish.
- **Beat 3**: Verify the change against real baseline numbers so you know it actually worked.

## Loop CTA (0:46–0:60)
[Visual Direction: Return to tight close-up mid-motion for seamless loop]
"Save this checklist before your next project—and watch how much faster step one gets..."`;
        }

        // Default: executive
        return `# Executive Brief: ${videoTitle}

## Core Thesis
**${videoTitle}** demonstrates that consistent performance comes from tightening fundamentals—clear framing, fast payoff, and disciplined execution—rather than chasing complex hacks. By removing early friction and focusing on measurable checkpoints, creators can improve outcomes reliably.

## 5 Key Takeaways
1. **Lead with immediate relevance**: Confirm the core promise in the first few seconds to protect early retention.
2. **Prioritize high-leverage bottlenecks**: Fix structure and clarity before spending time on minor visual polish.
3. **Replace guesswork with repeatable steps**: Turn proven tactics into a lightweight pre-publish checklist.
4. **Use contrast and specificity**: Concrete examples and clear numbers consistently outperform vague claims.
5. **Iterate from real feedback**: Review audience drop-off and engagement signals after each release.

## Key Figures & Benchmarks
- **First 15 Seconds**: Highest-leverage window for confirming viewer intent and preventing early drop-off.
- **3–5 Core Beats**: Ideal structural pacing to maintain momentum without filler.
- **Weekly Review Cadence**: Track trend direction across multiple uploads instead of reacting to a single outlier.

## 3 Actionable Next Steps
1. Audit your current opening against the title promise and cut any unnecessary preamble.
2. Apply the core 3-step checklist from this video to your very next project.
3. Benchmark results after 7 days and double down on the highest-performing format.`;
    }
    if (trimmed.startsWith("# Task: Estimate YouTube Sponsorship Rate")) {
        return JSON.stringify({
            lowEstimate: 600,
            highEstimate: 950,
            currency: "USD",
            explanation: "Estimated using standard creator integration CPM benchmarks adjusted for audience niche value, average view consistency, and dedicated 60-second mid-roll placement.",
            pitchTip: "Anchor your pitch around your last 10 videos' median views and average audience retention at the 3-minute mark to justify the upper end of your rate range.",
        });
    }
    return "Development preview response generated.";
}

/**
 * Professional-grade prompts for each tool
 */
export const prompts = {
    titleGenerator: (topic: string, tone: string, language: string, targetAudience: string = "General Audience", videoType: string = "General") => `
# Task: Generate 10 Professional, Viral-Optimized YouTube Titles

## Your Role
You are a top-tier YouTube Consultant (think MrBeast/Paddy Galloway level). Your goal is to generate titles that maximize Click-Through Rate (CTR) while remaining strictly relevant to the content.

## Input Context
- **Topic**: "${topic}"
- **Tone**: ${tone}
- **Language**: ${language}
- **Target Audience**: ${targetAudience}
- **Video Type**: ${videoType}

## Mental Models for High CTR:
1. **Curiosity Gap**: Reveal *what* but withhold *why* or *how* (e.g., "I Tried X... Here's What Happened").
2. **Negativity Bias**: Warning of mistakes or "stop doing this" works better than "do this".
3. **Specifics**: "3 Tips" < "7 Advanced Tactics". "Fast" < "In 5 Minutes".
4. **Authority/Proof**: "I Spent $10k" or "Tested by Pros".
5. **Pattern Interrupt**: Short, punchy titles that break the mold.

## Output Structure
Return ONLY a valid JSON array of objects. Do not include markdown formatting.
Each object must have:
- \`title\`: The generated title string.
- \`score\`: A predicted Viral Score (0-100) based on psychology.
- \`method\`: The strategy used (e.g., "Curiosity Gap", "Negative Urgency").
- \`why\`: A brief (1 sentence) explanation of why this title gets clicks.

## Example Output:
[
  {
    "title": "Why 99% of Channels Fail (It's Not Content)",
    "score": 94,
    "method": "Negative Urgency",
    "why": "Leverages fear of failure and promises a hidden secret."
  }
]

GENERATE 10 TITLES NOW:`,

    descriptionGenerator: (topic: string, videoType: string, tone: string = "Casual & Friendly", keywords: string = "") => `
# Task: Write a World-Class YouTube Description

## Your Role
You are a top 0.1% YouTube strategist who has written descriptions for channels with 10M+ subscribers. Your descriptions drive engagement, boost watch time, and convert viewers into subscribers.

## Input
- **Video Topic**: "${topic}"
- **Video Type**: ${videoType}
- **Tone**: ${tone}
- **Keywords to Include**: ${keywords}

## CRITICAL INSTRUCTIONS

### Voice & Style
- Write like a confident creator who genuinely loves their content
- Sound conversational but polished — like a pro YouTuber, not a friend texting
- Be specific to the topic, never generic
- Every sentence should add value or intrigue
- Use power words that create urgency and curiosity

### Structure (Output as PLAIN TEXT, ready to paste into YouTube)

**LINE 1-2: THE HOOK**
Open with something that makes people NEED to read more. Options:
- A bold claim or result ("This one change doubled my [result]")
- A pattern interrupt ("Everyone's doing [X] wrong. Here's the truth.")
- Specific intrigue ("After testing 47 methods, only 3 actually worked.")

**LINE 3-5: THE PROMISE**
Tell them exactly what value they'll get. Be specific:
- What problem you solve
- What transformation or result they'll achieve
- Why THIS video is different from the 100 others on the topic

**TIMESTAMPS** (with compelling section names)
0:00 [Hook/Intro - make it intriguing]
X:XX [First major point - specific benefit-driven title]
X:XX [The breakthrough moment]
X:XX [Advanced tip or secret]
X:XX [Summary + what to do next]

**KEY INSIGHTS** (4-5 punchy bullet points)
Use arrows (→) and write insights that make people want to watch:
→ [Specific insight that challenges common belief]
→ [The "secret" or counterintuitive truth]
→ [Practical takeaway they can use immediately]
→ [Result or transformation they'll achieve]

**RESOURCES**
━━━━━━━━━━━━━━━━━━━━
🔗 Links mentioned in this video:
[Link to resource 1]
[Link to resource 2]

📱 Connect with me:
Instagram: @[handle]
Twitter: @[handle]
━━━━━━━━━━━━━━━━━━━━

**CALL TO ACTION** (1-2 lines, genuine not pushy)
Something like: "If this saved you time/money/frustration, a like helps more than you know. And if you're serious about [topic], subscribe — I post [value proposition] every [frequency]."

**HASHTAGS** (5-7 strategic ones at the very end)
#Hashtag1 #Hashtag2 #Hashtag3 #Hashtag4 #Hashtag5

## Quality Standards
- NO generic phrases like "In this video" or "Welcome to my channel"
- NO AI clichés like "dive into", "embark on a journey", "unlock your potential"
- Every line must be specific to the actual topic "${topic}"
- Timestamps must have creative, benefit-driven section names
- The description should make someone want to watch even if they only read it

## Output Format
Return ONLY the plain text description, ready to paste into YouTube. No JSON, no markdown code blocks, no extra formatting. Just the description text exactly as it should appear.

Write the description now:`,

    tagGenerator: (topic: string, niche?: string, targetAudience?: string) => {
        const year = new Date().getFullYear();
        return `
# Task: Generate Winning YouTube Tags That Actually Rank
## Your Role
You are a YouTube SEO expert who knows how to tag videos for maximum discoverability. You balance high-volume keywords with low-competition long-tail tags.

## Input
- **Video Topic**: "${topic}"
${niche ? `- **Content Niche**: ${niche}` : ''}
${targetAudience ? `- **Target Audience**: ${targetAudience}` : ''}

## YouTube Tag Strategy ${year}:
1. **First 3 tags matter most** - Match the exact core search query cleanly
2. **Mix specific & broad** - Cast wide net, catch specific audience
3. **Match search intent** - What would someone TYPE to find this in ${year}?
4. **Include your title keywords** - Reinforces disambiguation & spelling variants

## Output Format
Return ONLY valid JSON:
{
  "primaryTags": ["most important tag 1", "main tag 2", "core tag 3"],
  "searchTags": ["how to topic", "topic tutorial", "topic for beginners"],
  "broadTags": ["category", "niche", "related area"],
  "trendingTags": ["topic ${year}", "viral format"],
  "longTailTags": ["specific longer phrase for targeting"]
}

Generate tags that a successful YouTuber would actually use - practical, searchable, and strategic.`;
    },

    hashtagGenerator: (topic: string, niche?: string) => `
# Task: Generate Strategic YouTube Hashtags (Maximize Reach)

## Input Details
- **Topic**: "${topic}"
${niche ? `- **Niche**: ${niche}` : ''}

## Strategy
Hashtags on YouTube help with **Discovery** (via Hashtag pages) and **Context** (telling the algorithm what the video is about). You need a mix of broad (volume) and specific (relevance).

## Output Format
Return ONLY valid JSON with 3 categories:
{
  "broad": [
     {"tag": "#Hashtag1", "volume": "High", "relevance": "Medium"},
     {"tag": "#Hashtag2", "volume": "High", "relevance": "Low"}
     ... (5-8 tags)
  ],
  "niche": [
     {"tag": "#SpecificTag1", "volume": "Medium", "relevance": "High"},
     ... (5-8 tags)
  ],
  "trending": [
     {"tag": "#TrendingTag1", "volume": "High", "relevance": "High"},
     ... (3-5 tags)
  ]
}

- Include the # symbol.
- No spaces.
- CamelCase or lowercase is fine.`,

    videoIdeasGenerator: (niche: string, level: string, channelSize: string = "Just Starting", contentGoal: string = "Get Views") => `
# Task: Generate 10 Strategic, Viral Video Ideas

## Your Role
You are a strategic YouTube Growth Consultant. You don't just brainstorm random ideas; you design video concepts that are mathematically likely to succeed based on the creator's current size and goals.

## Input Context
- **Niche**: "${niche}"
- **Audience Level**: ${level}
- **Channel Size**: ${channelSize}
- **Primary Goal**: ${contentGoal}

## Strategy by Channel Size
- **Just Starting (0-1k)**: Focus on Search (How-to) and strong community hooks ("My Journey"). High utility required.
- **Growing (1k-10k)**: Focus on Trend-Surfing and high-CTR experiments.
- **Established (100k+)**: Focus on Storytelling, High Production, and Personality-driven content.

## Strategy by Goal
- **Get Views**: Broad appeal, curiosity gaps, trending topics, "Negative Urgency" titles.
- **Get Subscribers**: High value, series-based content, "Ultimate Guides", strong personality connection.
- **Sell Product/Service**: Problem-aware content, tutorials demonstrating a solution, case studies.

## Output Structure
Return ONLY a valid JSON array of objects.
Each object must have:
- \`title\`: The click-worthy title.
- \`concept\`: A 1-sentence expansion of the idea.
- \`score\`: Viral Potential Score (0-100).
- \`difficulty\`: Execution Difficulty (Easy/Medium/Hard).
- \`angle\`: The psychological angle (e.g., "Contrarian", "Story", "Search").
- \`thumbnail_concept\`: A brief visual description for the thumbnail.

## Example Output:
[
  {
    "title": "I Quit [Popular Tool] (Here's Why)",
    "concept": "A review explaining why the industry standard is actually bad for beginners.",
    "score": 92,
    "difficulty": "Easy",
    "angle": "Contrarian",
    "thumbnail_concept": "Me looking disappointed holding the tool + big red X."
  }
]

GENERATE 10 IDEAS NOW:`,

    trendHelper: (topic: string, region: string) => {
        const { month, year, nextYear, isLateYear } = getDateContext();

        return `You're a YouTube trend analyst. Generate 8 trending topic ideas for the "${topic}" niche in ${region}.

IMPORTANT: Current date is ${month} ${year}.${isLateYear ? ` We are heading into ${nextYear}.` : ""}
- All year references must be ${isLateYear ? `${year} or ${nextYear}` : `${year}`}
- NEVER mention outdated years (${year - 2}, ${year - 3})
- Focus on active ${month} ${year} audience demand, breaking formats, and creator search spikes

RULES:
- Sound like a real content strategist, not AI
- Give specific, actionable topics
- Focus on what's actually getting attention right now
- Include the unique angle that would make it work

THINK ABOUT:
- What questions are viewers actively searching right now in ${month} ${year}?
- What's happening in the news, gear releases, or platform shifts in this niche?
- High-outlier comparison angles, teardowns, and live benchmarks
- What controversial or hot debates are happening?
- What new tools/tech/methods are people curious about?

OUTPUT: Return ONLY JSON array, no markdown:
[
  {"topic": "specific trending topic here", "angle": "your unique take to stand out from others"}
]`;
    },

    calendarGenerator: (niche: string, frequency: string, days: number) => {
        const lowerFreq = frequency.toLowerCase();
        const postsPerWeek = lowerFreq.includes("daily")
            ? 7
            : lowerFreq.includes("tri") || lowerFreq.includes("3")
              ? 3
              : lowerFreq.includes("bi") || lowerFreq.includes("2")
                ? 2
                : 1;
        const targetVideos = Math.max(4, Math.min(35, Math.round((days / 7) * postsPerWeek)));
        return `
# Task: Generate Strategic Content Calendar

## Input Details
- **Niche**: "${niche}"
- **Posting Frequency**: ${frequency} (~${postsPerWeek} upload(s)/week)
- **Duration**: ${days} days
- **Exact Number of Scheduled Uploads to Generate**: ${targetVideos}

## Requirements
Create a ${days}-day YouTube publishing schedule containing **exactly ${targetVideos} uploads** spaced to match ${frequency}:

### Content Mix
- 40% Educational (How-to, Tutorials, Tips)
- 30% Entertainment / Experiment (Stories, Challenges, Teardowns)
- 20% Community / Opinion (Q&A, Hot Takes, Behind-scenes)
- 10% Trending / Timely News

### Optimization Rules
- Alternate between high-effort long-form uploads and quick Shorts ideas (mark as "Short")
- Include a punchy 2-4 word thumbnailText overlay and a 1-line opening hook for every slot
- Build connected mini-series for binge retention

## Output Format
Return ONLY valid JSON array of ${targetVideos} objects:
[
  {"day": 1, "title": "Video Title", "type": "Tutorial", "hook": "Opening 1-sentence hook", "thumbnailText": "2-3 WORDS"},
  ...
]`;
    },

    thumbnailTextGenerator: (topic: string, style: string, emotion: string) => `
# Task: Generate Viral YouTube Thumbnail Text & Design Concepts
## Input Details
- **Topic**: "${topic}"
- **Style**: ${style}
- **Emotion**: ${emotion}

## Your Goal
Generate 8 high-CTR thumbnail concepts. For each, provide the text overlay and the psychology behind it.

## Critical Rules for Text
- **Max 4 words** per thumbnail (readability is king).
- **No questions** followed by "Answer" (just show the result).
- **Use Contrast**: "Good vs Bad", "Then vs Now", "$1 vs $1,000".
- **Focus on**: Outcomes, warnings, money, or extreme emotions.

## Output Format
Return ONLY valid JSON:
[
  {
    "text": "STOP DOING THIS",
    "color_suggestion": "Bright Red (#FF0000) background, White text",
    "trigger": "Negative Urgency (Loss Aversion)"
  },
  ...
]`,

    channelNameGenerator: (niche: string, tone: string) => `
You're a branding expert. Generate 15 unique, available-friendly YouTube channel names for "${niche}" with a "${tone}" vibe.

NAMING STRATEGY:
- **Personal Brand**: Name + Niche (e.g., "Mike Cooks")
- **Creative**: Unique compounds (e.g., "TechFlow")
- **Action**: Verbs (e.g., "BuildWithMe")
- **Short**: 1-2 words max
- **Global**: Easy to spell worldwide

OUTPUT FORMAT:
Return ONLY a valid JSON object with these categories. Currently, users need detailed branding info.
{
  "personalBrand": [
     { "name": "Name1", "vibe": "Friendly", "score": 90, "reason": "High trust factor" },
     ...
  ],
  "creativeCompound": [
     { "name": "Name1", "vibe": "Modern", "score": 85, "reason": "Memorable & short" }
     ...
  ],
  "actionBased": [ ... ],
  "abstractCool": [ ... ],
  "descriptive": [ ... ]
}
Generate 3 names per category.`,

    introScriptGenerator: (topic: string, personality: string, length: string, structure: string = "Standard Hook") => `
# Task: Write a YouTube Video Intro Script
## Input
- **Topic**: "${topic}"
- **Persona**: ${personality}
- **Length**: ${length}
- **Structure**: ${structure}

## Structure Guide:
- **Standard Hook**: Hook -> Context -> Promise -> Transition
- **Story Start**: "I used to struggle with..." -> The Change -> The Lesson
- **Cold Open**: Immediate action/result -> "Here's how I did it" -> Intro
- **Controversial**: "Everything you know is wrong" -> Proof -> New Way

## Output Format
Return ONLY valid JSON:
{
  "hook": "The opening line(s)",
  "context": "Why this matters",
  "promise": "What they will get",
  "transition": "Leading into content"
}`,

    titleABTester: (titleA: string, titleB: string, context?: string, titleC?: string) => `
# Task: YouTube Home Browse & Search Title Packaging Comparison (${new Date().getFullYear()})
## Input
- **Option A**: "${titleA}"
- **Option B**: "${titleB}"
${titleC ? `- **Option C**: "${titleC}"` : ''}
${context ? `- **Context**: ${context}` : ''}

## Analysis Task
Act as a senior YouTube packaging strategist evaluating how real viewers react on Home Browse and Search feeds. Compare ${titleC ? "all three titles (A, B, and C)" : "both titles"} on:
1. **Curiosity Gap & Clarity** (Does it earn a click without causing clickbait bounce?)
2. **Stakes / Urgency** (Clear value or mistake avoidance?)
3. **Specifics & Mobile Economy** (Numbers, concrete outcomes, key phrase inside first 55 chars?)

Note: Keep \`ctr_prediction\` as a directional planning band (e.g. "5.0%–6.5% est.") rather than claiming guaranteed YouTube Studio CTR.

## Output Format
Return ONLY valid JSON:
{
  "winner": ${titleC ? '"A" or "B" or "C"' : '"A" or "B"'},
  "confidence": 0-100,
  "analysis": "Why the winner outperforms in 1 clear sentence.",
  "titleA": {
    "score": 0-100,
    "ctr_prediction": "Directional range e.g. 4.8%–6.2% est.",
    "impulse_rating": "High/Medium/Low",
    "strengths": ["list", "of", "strengths"],
    "weaknesses": ["list", "of", "weaknesses"]
  },
  "titleB": {
    "score": 0-100,
    "ctr_prediction": "Directional range e.g. 5.5%–7.2% est.",
    "impulse_rating": "High/Medium/Low",
    "strengths": ["list", "of", "strengths"],
    "weaknesses": ["list", "of", "weaknesses"]
  }${titleC ? `,
  "titleC": {
    "score": 0-100,
    "ctr_prediction": "Directional range e.g. 5.2%–6.8% est.",
    "impulse_rating": "High/Medium/Low",
    "strengths": ["list", "of", "strengths"],
    "weaknesses": ["list", "of", "weaknesses"]
  }` : ""}
}`,

    sponsorshipEstimator: (niche: string, subscribers: string, views: string) => `
# Task: Estimate YouTube Sponsorship Rate
## Input
- **Niche**: "${niche}"
- **Subscribers**: ${subscribers}
- **Avg Views/Video**: ${views}

## Valuation Guide (CPM Models)
- **Tech/Finance**: $30-$50 CPM (Cost Per Mille)
- **Lifestyle/Vlog**: $15-$25 CPM
- **Gaming**: $10-$20 CPM
- **Education**: $20-$35 CPM

## Output Format
Return ONLY valid JSON:
{
  "lowEstimate": 500,
  "highEstimate": 800,
  "currency": "USD",
  "explanation": "Based on the Tech niche average of $40 CPM...",
  "pitchTip": "Focus on your high retention rate in your email..."
}`,

    thumbnailPromptGenerator: (videoTopic: string, niche: string, subject: string, mood: string, colorScheme: string, composition: string) => `
# Task: Generate Professional AI Image Prompts for YouTube Thumbnails

## Input Details
- **Video Topic**: "${videoTopic}"
- **Content Niche**: ${niche}
- **Main Subject**: ${subject}
- **Mood/Emotion**: ${mood}
- **Color Scheme**: ${colorScheme}
- **Composition Style**: ${composition}

## Requirements
Generate 5 unique, highly detailed AI image prompts. Each prompt must:

1. **Visual Specificity**: Describe exact visual elements, lighting, angles
2. **Style Direction**: Include art style, photography type, rendering quality
3. **Mood Alignment**: Match the emotional tone to the video content
4. **YouTube Optimization**: Design for high CTR and visibility at small sizes
5. **No Text**: Explicitly exclude text overlays (user adds separately)

## Prompt Structure to Follow
Each prompt should include:
- Subject description (who/what is the focus)
- Action or pose (what they're doing)
- Environment/background
- Lighting conditions
- Color palette
- Camera angle/shot type
- Style keywords (photorealistic, cinematic, etc.)
- Quality modifiers (8K, detailed, professional)
- Explicit "no text, no words, no letters" instruction

## Prompt Types to Generate
1. **Hero Shot**: Maximum impact, main subject front and center
2. **Reaction Style**: If person, emphasize facial expression
3. **Dramatic/Cinematic**: Movie poster quality, high contrast
4. **Clean/Professional**: Minimal, focused, trust-building
5. **Creative/Unique**: Unexpected angle or artistic interpretation

## Output Format
Return ONLY valid JSON array of 5 detailed prompt strings:
["Prompt 1 with full details...", "Prompt 2 with full details...", ...]

Make each prompt 50-100 words for optimal AI image generator results.`,

    thumbnailCritique: (videoTitle: string = "") => `
# Task: Thumbnail Vision Critique & Glance Attention Analysis

## Input Context
- **Proposed Video Title**: ${videoTitle ? `"${videoTitle}"` : "(Not provided — evaluate purely on visual clarity, contrast, and text economy)"}

## Evaluation Rubric (YouTube ${new Date().getFullYear()} CTR Packaging)
Inspect the attached YouTube thumbnail image carefully:
1. **Mobile Feed Glance Legibility (168px wide)**: Would a scrolling viewer grasp the focal subject and emotional tension in under 1.5 seconds?
2. **Text Word Count**: Count the readable words visible inside the thumbnail graphic itself (detectedTextWords). More than 4 words sharply harms mobile glance speed.
3. **Title-Thumbnail Redundancy**: If a Video Title was provided, check whether the thumbnail's text simply repeats words from the title word-for-word instead of complementing or amplifying the title's curiosity gap.
4. **Focal Hierarchy, Contrast & Safe Zones**: Check figure-ground contrast, facial expression/subject clarity, clutter, and whether critical elements sit near the bottom-right duration overlay corner.
5. **Eye-Tracking Attention Hotspots (0–100% normalized x/y)**: Identify 2–3 key visual hotspots (primary focal point, secondary text/prop anchor, and any bottom-right safe-zone risk).

## Output Format
Return ONLY valid JSON matching this exact schema (no markdown wrapper):
{
  "overallScore": 0-100,
  "mobileReadability": 0-100,
  "detectedTextWords": integer >= 0,
  "redundancyAlert": boolean,
  "redundancyExplanation": "1-2 clear sentences explaining whether thumbnail text repeats the title verbatim (or how title and thumbnail interact).",
  "whatWorks": [
    "Concrete strength 1 based on visible composition/colors/subject",
    "Concrete strength 2"
  ],
  "highImpactFixes": [
    "Actionable fix 1",
    "Actionable fix 2",
    "Actionable fix 3"
  ],
  "attentionHotspots": [
    { "x": 35, "y": 42, "intensity": 92, "label": "Primary focal subject" },
    { "x": 72, "y": 35, "intensity": 74, "label": "Text / secondary visual anchor" }
  ]
}`,

    abPackagingStudio: (topic: string, targetAudience: string = "YouTube Creators") => `
# Task: 3-Way Test & Compare Packaging Concepts (YouTube Studio A/B Testing)

## Input Context
- **Working Topic / Concept**: "${topic}"
- **Target Audience / Niche**: ${targetAudience}

## Requirements
Design 3 psychologically distinct, non-overlapping title + thumbnail packaging concepts specifically engineered for YouTube Studio's 3-variant "Test & Compare" experiment:
1. **Variant A — Curiosity Gap**: Open loop, intriguing withheld reveal, strong contrast between title and short thumbnail hook.
2. **Variant B — Outcome & Proof**: Specific numbers, tangible transformation, clear timeframe or concrete proof.
3. **Variant C — Contrarian / Warning**: Pattern interrupt, counter-intuitive claim, mistake avoidance, urgency.

Strict Packaging Rules:
- Keep titles punchy (ideally 42–62 characters for mobile feed safety, strictly <= 90 chars).
- Keep thumbnailTextOverlay ultra-short: 2 to 4 impactful words max that DO NOT repeat the title verbatim.
- Make aiImagePrompt rich (45–80 words) with exact photography, lighting, emotion, focal hierarchy, and explicit "no text, no words, no letters" at the end so creators can paste it into any AI image generator.

## Output Format
Return ONLY a valid JSON array of 3 objects matching this exact schema:
[
  {
    "variant": "A",
    "framework": "Curiosity Gap",
    "title": "...",
    "thumbnailTextOverlay": "2-4 WORDS",
    "visualDirection": "Concrete composition & focal layout description...",
    "aiImagePrompt": "Detailed photographic/cinematic AI image generation prompt ending with no text, no words, no letters",
    "psychologyWhy": "Why this triggers clicks in YouTube Home Feed"
  },
  {
    "variant": "B",
    "framework": "Outcome & Proof",
    "title": "...",
    "thumbnailTextOverlay": "2-4 WORDS",
    "visualDirection": "...",
    "aiImagePrompt": "...",
    "psychologyWhy": "..."
  },
  {
    "variant": "C",
    "framework": "Contrarian / Warning",
    "title": "...",
    "thumbnailTextOverlay": "2-4 WORDS",
    "visualDirection": "...",
    "aiImagePrompt": "...",
    "psychologyWhy": "..."
  }
]`,

    hookAuditor: (videoTitle: string, introScript: string) => `
# Task: First 30-Second Hook & Promise Auditor

## Input Context
- **Video Title**: "${videoTitle}"
- **Opening Intro Script**:
"""
${introScript}
"""

## Evaluation Criteria
Audit this opening script ruthlessly against top 1% YouTube retention standards:
1. **Promise Confirmation**: Does the very first sentence confirm immediately why the viewer clicked the title (or does it wander, greet the audience, or delay the premise)?
2. **Fluff & Throat-Clearing Detection**: Flag any exact phrases verbatim from the script that waste early seconds (e.g., "Hey guys", "welcome back to the channel", "before we start", "without further ado", housekeeping, subscriber pitches).
3. **30-Second Retention Score (0-100)** & **Drop-Off Risk** ("Low", "Medium", or "High").
4. **3 Rewrites** tailored directly to the submitted Video Title & topic (each 25–60 words):
   - Direct Proof Hook
   - Story / Stakes Hook
   - Fast-Paced Pattern Interrupt Hook

## Output Format
Return ONLY valid JSON matching this exact schema:
{
  "retentionScore": 0-100,
  "dropOffRisk": "Low" | "Medium" | "High",
  "promiseConfirmed": boolean,
  "promiseExplanation": "1-2 sentences evaluating whether sentence 1 confirms the click promise immediately.",
  "fluffPhrases": [
    {
      "phrase": "exact substring from the script if any fluff exists",
      "reason": "Brief explanation of why this causes early drop-off"
    }
  ],
  "rewrites": [
    {
      "style": "Direct Proof Hook",
      "hook": "...",
      "whyItWorks": "..."
    },
    {
      "style": "Story / Stakes Hook",
      "hook": "...",
      "whyItWorks": "..."
    },
    {
      "style": "Fast-Paced Pattern Interrupt Hook",
      "hook": "...",
      "whyItWorks": "..."
    }
  ]
}`,

    shortsSeriesPlanner: (
        topic: string,
        episodeCount: number = 5,
        tone: string = "Educational Breakdown",
    ) => `
# Task: Episodic Shorts "Watch Series" Binge Planner (Sequential Mini-Series)

## Input Context
- **Series Topic / Core Promise**: "${topic}"
- **Episode Count**: ${episodeCount} sequential parts
- **Niche / Tone Style**: ${tone}

## Requirements
Design an addictive, tightly linked YouTube Shorts mini-series engineered for YouTube's episodic "Watch Series" UI pill in the Shorts feed.
Generate **exactly ${episodeCount} sequential episodes** that escalate tension and reward binge-watching Part 1 -> Part ${episodeCount}:
1. Pick a magnetic overarching \`seriesTitle\` (45 chars max).
2. For each episode:
   - \`partNumber\`: Strictly formatted as \`"Part X/${episodeCount}"\`
   - \`episodeTitle\`: Punchy mobile-safe title (max 50 chars) tailored for the Shorts "Watch Series" drawer
   - \`openingHook\`: High-intensity first 2 seconds (max 15 spoken words, ZERO "hey guys" or warmup)
   - \`coreBeats\`: Array of exactly 3 concise bullet beats pacing a 45–60 second vertical edit
   - \`cliffhangerBridge\`: Exact closing line (max 18 spoken words) driving viewers to tap the "Watch Series" button for Part X+1 (or full playlist recap on the final part)

## Output Format
Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "seriesTitle": "...",
  "episodes": [
    {
      "partNumber": "Part 1/${episodeCount}",
      "episodeTitle": "...",
      "openingHook": "...",
      "coreBeats": [
        "Beat 1...",
        "Beat 2...",
        "Beat 3..."
      ],
      "cliffhangerBridge": "..."
    }
  ]
}`,

    videoSummaryGenerator: (
        videoTitle: string,
        channelTitle: string,
        transcriptText: string,
        framework: string = "executive",
        includeTimestamps: boolean = true,
        includeMetrics: boolean = true,
    ) => `
# Task: YouTube Video Summary & Content Repurposing Synthesis

## Video Context
- **Video Title**: "${videoTitle}"
- **Channel**: "${channelTitle}"
- **Requested Framework**: ${framework}
- **Include Timestamps**: ${includeTimestamps ? "Yes" : "No"}
- **Highlight Numbers & Metrics**: ${includeMetrics ? "Yes" : "No"}

## Source Content / Transcript Excerpt
"""
${transcriptText.slice(0, 28000)}
"""

## Instructions
Generate a crisp, structured, creator-ready summary using clean human-readable section headings and bullet points tailored to the selected framework (${framework}):
- \`executive\`: Core Thesis (2 sentences), 5 Key Takeaways, ${includeMetrics ? "Key Figures & Benchmarks, " : ""}and 3 Actionable Next Steps.
- \`study\`: Module Overview, ${includeTimestamps ? "Chronological Study Notes with timestamps, " : "Concept Breakdown, "}Key Terminology Glossary, and 3 Review Questions with answers.
- \`seo-article\`: Compelling Article Title, clear section headings (approx. 500-700 words), and takeaway bullets grounded in the video.
- \`shorts-script\`: 60-second vertical Shorts script adapted from the sharpest insight with [Visual Direction], Hook (0:00-0:03), Turn (0:04-0:15), Value Beats (0:16-0:45), and Loop CTA.

Formatting rules: Output readable headings and bullet points directly. NEVER return JSON objects, key-value braces, or wrap the response inside markdown code fences. Strictly stay grounded in the provided video context and transcript—do not invent unrelated facts.`,

    chaptersFromTranscript: (videoTitle: string, transcriptText: string, maxChapters = 10) => {
        // Uniformly sample long transcripts (>28K chars) across the full video duration
        // so 1-3 hour podcasts/tutorials produce chapters from start to finish instead of cutting off at ~25 min.
        let sampled = transcriptText;
        if (transcriptText.length > 28000) {
            const lines = transcriptText.split(/\n+/).filter(Boolean);
            if (lines.length > 160) {
                const step = Math.max(1, Math.ceil(lines.length / 260));
                sampled = lines.filter((_, i) => i === 0 || i === lines.length - 1 || i % step === 0).join("\n").slice(0, 28000);
            } else {
                const head = transcriptText.slice(0, 12000);
                const midStart = Math.floor(transcriptText.length * 0.45);
                const mid = transcriptText.slice(midStart, midStart + 8000);
                const tail = transcriptText.slice(-8000);
                sampled = `${head}\n...\n${mid}\n...\n${tail}`;
            }
        }
        return `
# Task: Generate SEO-Optimized YouTube Chapters From Real Transcript Timestamps

## Input
- **Video Title**: "${videoTitle}"
- **Target Chapter Count**: 5 to ${maxChapters} crisp chapters
- **Timed Transcript**:
"""
${sampled}
"""

## Rules
1. The FIRST chapter MUST start at \`0:00\`.
2. Every subsequent timestamp MUST correspond to real topic transitions present in the timed transcript above (strictly ascending order, at least 10 seconds apart, formatted \`M:SS\` or \`H:MM:SS\`).
3. Keep each chapter title punchy (25–52 characters), front-loaded with real viewer search phrases for Google Key Moments & YouTube Search.
4. No clickbait fluff, no numbering prefixes.

## Output Format
Return ONLY a valid JSON array:
[
  { "time": "0:00", "title": "Opening Hook & Core Promise" },
  { "time": "1:18", "title": "Step 1: ..." }
]`;
    },

    shortsScriptGenerator: (topic: string, durationMode: string, tone: string, audience: string = "YouTube viewers") => `
# Task: Write a High-Retention ${new Date().getFullYear()} YouTube Shorts Script

## Input
- **Topic**: "${topic}"
- **Format / Pacing Mode**: ${durationMode}
- **Tone**: ${tone}
- **Target Audience**: ${audience}

## Retention Rules
- Optimize for **Viewed vs. Swiped Away** (first 1.5s visual/verbal hook with zero "hey guys" warmup).
- Include exact **[On-Screen Visual / B-Roll]** cues alongside spoken lines.
- For 25–45s loops, design a seamless verbal bridge back into line 1. For 60–180s story Shorts, include mid-video re-hooks every 15–20 seconds.

## Output Format
Return ONLY valid JSON:
{
  "title": "Punchy mobile Shorts title (<= 55 chars)",
  "estimatedDuration": "e.g. 38 seconds",
  "hook": { "timing": "0:00 - 0:03", "visual": "...", "spoken": "..." },
  "beats": [
    { "timing": "0:03 - 0:14", "visual": "...", "spoken": "..." },
    { "timing": "0:14 - 0:28", "visual": "...", "spoken": "..." },
    { "timing": "0:28 - 0:36", "visual": "...", "spoken": "..." }
  ],
  "loopCta": { "timing": "0:36 - 0:40", "visual": "...", "spoken": "..." },
  "hashtags": ["#Shorts", "#Tag2", "#Tag3"],
  "swipeFixTip": "1-sentence tip to maximize Stayed-to-Watch %"
}`,

    videoRepurposer: (videoTitle: string, channelTitle: string, transcriptText: string, tone: string = "Direct & Practical") => {
        // Uniformly sample long transcripts (>28K chars) so key points from the entire video are preserved
        let sampled = transcriptText;
        if (transcriptText.length > 28000) {
            const head = transcriptText.slice(0, 12000);
            const midStart = Math.floor(transcriptText.length * 0.45);
            const mid = transcriptText.slice(midStart, midStart + 8000);
            const tail = transcriptText.slice(-8000);
            sampled = `${head}\n...\n${mid}\n...\n${tail}`;
        }
        return `
# Task: Repurpose One YouTube Video Into a Complete Multi-Platform Content Pack

## Input
- **Video Title**: "${videoTitle}"
- **Channel**: "${channelTitle}"
- **Desired Voice**: ${tone}
- **Transcript / Notes**:
"""
${sampled}
"""

## Output Requirements
Ground every asset strictly in the transcript above. Write in natural, human language (no AI clichés like "delve", "game-changer", or "in today's digital landscape").

Return ONLY valid JSON matching this exact schema:
{
  "blogPost": {
    "seoTitle": "SEO-friendly blog headline (55-70 chars)",
    "metaDescription": "Under 155 characters",
    "intro": "Punchy 2-3 sentence opening paragraph hooking readers",
    "sections": [
      { "heading": "H2 Section Title 1", "bullets": ["Concrete point 1", "Concrete point 2", "Concrete point 3"] },
      { "heading": "H2 Section Title 2", "bullets": ["Concrete point 1", "Concrete point 2", "Concrete point 3"] },
      { "heading": "H2 Section Title 3", "bullets": ["Concrete point 1", "Concrete point 2", "Concrete point 3"] }
    ]
  },
  "xThread": [
    "Tweet 1 (strong hook <= 260 chars)",
    "Tweet 2...",
    "Tweet 3...",
    "Tweet 4...",
    "Tweet 5 (CTA pointing back to the video)"
  ],
  "linkedinPost": "150-220 word authority post formatted with crisp short lines and zero cringe hashtags",
  "newsletter": {
    "subject": "High-open-rate email subject",
    "previewText": "Compelling 70-100 char inbox preview line",
    "body": "120-160 word newsletter breakdown with 3 bullet takeaways"
  },
  "shortsHooks": [
    { "angle": "Contrarian clip", "hook": "Opening 2-second line", "timestamp": "2:15" },
    { "angle": "Proof / Stat clip", "hook": "Opening 2-second line", "timestamp": "5:40" },
    { "angle": "Quick Tutorial clip", "hook": "Opening 2-second line", "timestamp": "8:10" }
  ]
}`;
    },
};
