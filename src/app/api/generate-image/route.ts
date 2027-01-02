import { NextRequest, NextResponse } from "next/server";
import { checkAIGlobalRateLimit, recordServerAiCredit } from "@/lib/ai-rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";

/**
 * AI Thumbnail Image Generation API
 *
 * Uses Replicate API with FLUX Schnell for fast, affordable thumbnail generation.
 * Generates 2 images per request so users can pick the best one.
 */

// FLUX Schnell - Fast and affordable (~$0.003/image)
const FLUX_SCHNELL_VERSION = "5599ed30703defd1d160a25a63321b4dec97101d98b4674bcc56e41f62f35637";

// Replicate API response type
interface ReplicateResult {
    status: string;
    output?: string[];
    urls?: {
        get?: string;
    };
    error?: string;
}

export async function POST(req: NextRequest) {
    try {
        const originCheck = verifyOrigin(req);
        if (!originCheck.allowed) {
            return originCheck.response;
        }

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const { prompt, style, aspectRatio } = body as {
            prompt?: unknown;
            style?: unknown;
            aspectRatio?: unknown;
        };
        const resolvedAspectRatio = aspectRatio === "9:16" ? "9:16" : "16:9";

        if (typeof prompt !== "string" || prompt.trim().length === 0) {
            return NextResponse.json(
                { error: "Prompt is required" },
                { status: 400 }
            );
        }
        if (prompt.length > 2_000) {
            return NextResponse.json({ error: "Prompt is too long" }, { status: 413 });
        }

        const globalLimit = await checkAIGlobalRateLimit(req.headers, {
            scope: "ai-generate-image",
            isImageGeneration: true,
        });
        if (!globalLimit.allowed) {
            return globalLimit.response;
        }

        const apiToken = process.env.REPLICATE_API_TOKEN;
        if (!apiToken) {
            console.warn("REPLICATE_API_TOKEN not configured. Returning demo preview.");
            return NextResponse.json({
                success: true,
                demo: true,
                images: [
                    "https://placehold.co/1280x720/1a1a2e/ffffff.png?text=Thumbnail+Option+1",
                    "https://placehold.co/1280x720/2e1a2e/ffffff.png?text=Thumbnail+Option+2",
                ],
                message: "Demo preview generated. Live AI image rendering is currently in preview mode.",
            });
        }

        // Build enhanced prompt
        const enhancedPrompt = buildThumbnailPrompt(prompt, typeof style === "string" ? style : undefined);

        console.log("Generating 2 thumbnails with FLUX Schnell...");

        // Call Replicate API - Generate 2 images
        const startResponse = await fetch("https://api.replicate.com/v1/predictions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiToken}`,
                "Content-Type": "application/json",
                "Prefer": "wait"
            },
            body: JSON.stringify({
                version: FLUX_SCHNELL_VERSION,
                input: {
                    prompt: enhancedPrompt,
                    go_fast: true,
                    num_outputs: 2,  // Generate 2 images
                    aspect_ratio: resolvedAspectRatio,
                    output_format: "webp",
                    output_quality: 90
                }
            }),
            signal: AbortSignal.timeout(30_000),
        });

        if (!startResponse.ok) {
            const errorText = await startResponse.text().catch(() => "");
            console.error("Replicate API error:", errorText);
            return NextResponse.json(
                { error: "Image generation service is temporarily unavailable. Please try again." },
                { status: startResponse.status >= 500 || startResponse.status === 429 ? 503 : 502 },
            );
        }

        const prediction = await startResponse.json() as ReplicateResult;

        // Check if output is ready
        if (prediction.output && prediction.output.length > 0) {
            await recordServerAiCredit(globalLimit.context, "youtube-ai-thumbnail-generator");
            return NextResponse.json({
                success: true,
                images: prediction.output,
            });
        }

        // Poll for result if not ready
        if (
            (prediction.status === "starting" || prediction.status === "processing") &&
            prediction.urls?.get
        ) {
            const result = await pollForResult(prediction.urls.get, apiToken);

            if (result.output && result.output.length > 0) {
                await recordServerAiCredit(globalLimit.context, "youtube-ai-thumbnail-generator");
                return NextResponse.json({
                    success: true,
                    images: result.output,
                });
            }
        }

        return NextResponse.json(
            { error: "Image generation did not produce outputs. Please try again." },
            { status: 502 },
        );

    } catch (error) {
        console.error("Image generation error:", error);
        return NextResponse.json(
            { error: "Failed to generate images. Please try again." },
            { status: 500 }
        );
    }
}

/**
 * Poll for prediction result
 */
async function pollForResult(url: string, apiToken: string, maxAttempts = 25): Promise<ReplicateResult> {
    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(resolve => setTimeout(resolve, 1000));

        const response = await fetch(url, {
            headers: {
                "Authorization": `Bearer ${apiToken}`,
            },
            signal: AbortSignal.timeout(10_000),
        });

        if (!response.ok) {
            throw new Error(`Replicate poll error: ${response.status}`);
        }

        const result = await response.json() as ReplicateResult;

        if (result.status === "succeeded") {
            return result;
        }

        if (result.status === "failed" || result.status === "canceled") {
            throw new Error(result.error || "Prediction failed");
        }
    }

    throw new Error("Prediction timed out");
}

/**
 * Build enhanced prompt for better thumbnail results
 */
function buildThumbnailPrompt(userPrompt: string, style?: string): string {
    const styleEnhancements: Record<string, string> = {
        gaming: "vibrant gaming aesthetic with RGB neon lighting, dynamic energy, esports quality",
        tech: "clean minimalist Apple-style, professional studio lighting, premium tech look",
        vlog: "warm golden hour lifestyle photography, natural authentic candid feel",
        education: "bright professional clean look, trustworthy educational style",
        entertainment: "cinematic dramatic lighting, Hollywood movie poster quality",
        business: "executive professional portrait, Forbes cover style, corporate elegance",
        kids: "bright colorful cheerful Pixar-style, family-friendly fun",
        cooking: "appetizing food photography, warm delicious Bon Appetit style"
    };

    const normalizedStyle = (style || "").toLowerCase();
    const styleBoost = normalizedStyle && styleEnhancements[normalizedStyle]
        ? `, ${styleEnhancements[normalizedStyle]}`
        : ", professional YouTube thumbnail quality";

    const mediumDirective =
        normalizedStyle === "kids"
            ? "3D animated cinema render quality, vibrant Pixar/Disney lighting, ultra-crisp detail, high contrast, clean composition."
            : normalizedStyle === "gaming"
              ? "Ultra-sharp 4K gaming key-art visual, high contrast, crisp focal subject, dramatic neon rim lighting, clean composition."
              : "Ultra high resolution photograph, 8K detail, professional DSLR quality, sharp focus, vibrant saturated colors, high contrast, clean composition with blurred background. Photo-realistic, NOT illustrated.";

    // Concise but effective prompt for FLUX Schnell
    return `${userPrompt}${styleBoost}. ${mediumDirective} Absolutely NO text, NO words, NO letters, NO watermarks in the image.`;
}
