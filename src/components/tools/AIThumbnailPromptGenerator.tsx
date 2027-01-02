"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaMagic, FaRocket, FaLightbulb, FaStar } from "react-icons/fa";
import { saveHistory } from "@/lib/history";
import { useSearchParams } from "next/navigation";

// Comprehensive options for prompt generation
const nicheOptions = [
    { value: "gaming", label: "🎮 Gaming" },
    { value: "tech", label: "💻 Tech & Reviews" },
    { value: "education", label: "📚 Education" },
    { value: "vlog", label: "📷 Vlog & Lifestyle" },
    { value: "cooking", label: "🍳 Cooking & Food" },
    { value: "fitness", label: "💪 Fitness & Health" },
    { value: "finance", label: "💰 Finance & Business" },
    { value: "entertainment", label: "🎬 Entertainment" },
    { value: "music", label: "🎵 Music" },
    { value: "beauty", label: "💄 Beauty & Fashion" },
    { value: "travel", label: "✈️ Travel" },
    { value: "diy", label: "🔧 DIY & Crafts" },
];

const subjectOptions = [
    { value: "person-reaction", label: "Person with Reaction Face" },
    { value: "person-action", label: "Person Doing Action" },
    { value: "product-focus", label: "Product/Object Focus" },
    { value: "scene", label: "Scene/Environment" },
    { value: "comparison", label: "Before/After or VS" },
    { value: "abstract", label: "Abstract/Conceptual" },
    { value: "text-heavy", label: "Text-Focused Design" },
    { value: "collage", label: "Multi-Element Collage" },
];

const moodOptions = [
    { value: "excited", label: "😆 Excited & Energetic" },
    { value: "shocked", label: "😱 Shocked & Surprised" },
    { value: "curious", label: "🤔 Curious & Intriguing" },
    { value: "professional", label: "💼 Professional & Trust" },
    { value: "fun", label: "🎉 Fun & Playful" },
    { value: "dramatic", label: "🎭 Dramatic & Intense" },
    { value: "calm", label: "😌 Calm & Peaceful" },
    { value: "urgent", label: "⚡ Urgent & FOMO" },
];

const colorSchemeOptions = [
    { value: "vibrant", label: "🌈 Vibrant & Bold" },
    { value: "neon", label: "💜 Neon & Cyberpunk" },
    { value: "warm", label: "🔥 Warm (Red/Orange/Yellow)" },
    { value: "cool", label: "❄️ Cool (Blue/Purple/Teal)" },
    { value: "minimal", label: "⚪ Minimal & Clean" },
    { value: "dark", label: "🖤 Dark & Moody" },
    { value: "pastel", label: "🌸 Soft & Pastel" },
    { value: "gold", label: "✨ Luxury Gold/Black" },
];

const compositionOptions = [
    { value: "centered", label: "Centered Focus" },
    { value: "rule-of-thirds", label: "Rule of Thirds" },
    { value: "diagonal", label: "Dynamic Diagonal" },
    { value: "split", label: "Split Screen" },
    { value: "close-up", label: "Extreme Close-up" },
    { value: "wide", label: "Wide/Panoramic" },
];

const quickPromptTemplates = [
    {
        label: "Viral Reaction",
        prompt: `Photorealistic YouTube thumbnail, [TOPIC], person with shocked surprised expression looking at camera, mouth open, eyes wide, vibrant lighting, ultra HD, professional photography, trending on YouTube, 1280x720`
    },
    {
        label: "Professional Expert",
        prompt: `Professional YouTube thumbnail, [TOPIC], confident expert presenter in modern studio, clean minimalist background, soft professional lighting, high-end production quality, trustworthy appealing look, 8K detailed, 1280x720`
    },
    {
        label: "Dramatic Impact",
        prompt: `Cinematic YouTube thumbnail, [TOPIC], dramatic movie poster style, high contrast lighting with rim light, dynamic composition, Hollywood quality, intense mood, volumetric lighting, 1280x720`
    },
];

function ThumbnailPromptSearchSync({
    onSyncTopic,
}: {
    onSyncTopic: (topic: string) => void;
}) {
    const searchParams = useSearchParams();
    const urlTopic = searchParams.get("topic") || "";

    useEffect(() => {
        if (!urlTopic) return;
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) onSyncTopic(urlTopic);
        });
        return () => {
            cancelled = true;
        };
    }, [urlTopic, onSyncTopic]);

    return null;
}

export default function AIThumbnailPromptGenerator() {
    const [videoTopic, setVideoTopic] = useState("");
    const handleSyncTopic = useCallback((nextTopic: string) => {
        setVideoTopic(nextTopic);
    }, []);
    const [niche, setNiche] = useState("tech");
    const [subject, setSubject] = useState("person-reaction");
    const [mood, setMood] = useState("excited");
    const [colorScheme, setColorScheme] = useState("vibrant");
    const [composition, setComposition] = useState("rule-of-thirds");
    const [loading, setLoading] = useState(false);
    const [generatedPrompts, setGeneratedPrompts] = useState<string[]>([]);
    const [error, setError] = useState("");

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const handleGenerate = async () => {
        if (!videoTopic.trim()) {
            setError("Please enter your video topic");
            return;
        }

        if (!checkLimit("youtube-ai-thumbnail-prompt")) {
            return;
        }

        setError("");
        setLoading(true);
        setGeneratedPrompts([]);

        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "thumbnail-prompt",
                    videoTopic,
                    niche: nicheOptions.find(n => n.value === niche)?.label,
                    subject: subjectOptions.find(s => s.value === subject)?.label,
                    mood: moodOptions.find(m => m.value === mood)?.label,
                    colorScheme: colorSchemeOptions.find(c => c.value === colorScheme)?.label,
                    composition: compositionOptions.find(c => c.value === composition)?.label,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                const msg =
                    data && typeof data.error === "string" && data.error.trim()
                        ? data.error.trim()
                        : `Failed to generate prompts (${response.status}). Please try again.`;
                throw new Error(msg);
            }

            const normalizePromptArray = (arr: unknown[]): string[] =>
                arr
                    .map((item) => {
                        if (typeof item === "string") return item.trim();
                        if (item && typeof item === "object" && typeof (item as { prompt?: unknown }).prompt === "string") {
                            return (item as { prompt: string }).prompt.trim();
                        }
                        return "";
                    })
                    .filter((item) => item.length > 0);

            const extractPromptsFromUnknown = (value: unknown): string[] => {
                if (Array.isArray(value)) {
                    return normalizePromptArray(value);
                }
                if (value && typeof value === "object") {
                    const obj = value as { prompt?: unknown; prompts?: unknown; result?: unknown };
                    if (typeof obj.prompt === "string" && obj.prompt.trim()) {
                        return [obj.prompt.trim()];
                    }
                    if (Array.isArray(obj.prompts)) {
                        return normalizePromptArray(obj.prompts);
                    }
                    if (Array.isArray(obj.result)) {
                        return normalizePromptArray(obj.result);
                    }
                    return [];
                }
                if (typeof value === "string") {
                    const trimmed = value.trim();
                    if (trimmed && trimmed !== "null" && trimmed !== "undefined" && trimmed !== "false" && trimmed !== "true") {
                        return [trimmed];
                    }
                }
                return [];
            };

            let finalPrompts: string[] = [];

            if (Array.isArray(data.result) || (data.result && typeof data.result === "object")) {
                finalPrompts = extractPromptsFromUnknown(data.result);
            } else if (typeof data.result === "string") {
                const cleaned = data.result
                    .replace(/```json\s*/gi, "")
                    .replace(/```\s*/g, "")
                    .trim();

                if (cleaned) {
                    let parsedUnknown: unknown = null;
                    let didExactJsonParse = false;
                    try {
                        parsedUnknown = JSON.parse(cleaned);
                        didExactJsonParse = true;
                    } catch {
                        const arrMatch = cleaned.match(/\[[\s\S]*\]/);
                        if (arrMatch) {
                            try {
                                parsedUnknown = JSON.parse(arrMatch[0]);
                            } catch {
                                parsedUnknown = null;
                            }
                        }
                    }

                    if (didExactJsonParse) {
                        finalPrompts = extractPromptsFromUnknown(parsedUnknown);
                    } else if (Array.isArray(parsedUnknown)) {
                        const extracted = normalizePromptArray(parsedUnknown);
                        if (extracted.length > 0) {
                            finalPrompts = extracted;
                        } else if (cleaned !== "null" && cleaned !== "undefined" && cleaned !== "false" && cleaned !== "true") {
                            finalPrompts = [cleaned];
                        }
                    } else if (cleaned !== "null" && cleaned !== "undefined" && cleaned !== "false" && cleaned !== "true") {
                        finalPrompts = [cleaned];
                    }
                }
            }

            if (finalPrompts.length === 0) {
                throw new Error("No prompts were returned. Please try again.");
            }

            setGeneratedPrompts(finalPrompts);
            // Success! Increment usage strictly after verified non-empty prompts
            increment("youtube-ai-thumbnail-prompt");

            // Save to Cloud History
            try {
                await saveHistory('youtube-ai-thumbnail-prompt', {
                    videoTopic,
                    niche,
                    mood,
                    prompts: finalPrompts
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }

        } catch (err) {
            console.error("Generation error:", err);
            setError(
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to generate prompts. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <ToolPageLayout
            title="AI Thumbnail Prompt Generator"
            slug="youtube-ai-thumbnail-prompt"
            description="Generate optimized prompts for AI thumbnail creation - works with any AI image generator"
        >
        <div className="space-y-8">
            <Suspense fallback={null}>
                <ThumbnailPromptSearchSync onSyncTopic={handleSyncTopic} />
            </Suspense>
            <UsageBanner type="ai" toolSlug="youtube-ai-thumbnail-prompt" />
            <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void handleGenerate();
                }}
                className="space-y-8"
            >
                {/* Hero Input Section */}
                <div className="bg-gradient-to-r from-purple-600 via-emerald-500 to-emerald-500 rounded-2xl p-[2px]">
                    <div className="bg-white rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <FaRocket className="text-purple-500 text-xl" />
                            <h3 className="text-lg font-bold text-slate-900">
                                Describe Your Video
                            </h3>
                        </div>
                        <Input
                            placeholder="e.g., How I Made $10,000 in One Week with AI, 10 iPhone Tricks You Didn't Know, My Morning Routine..."
                            value={videoTopic}
                            onChange={(e) => setVideoTopic(e.target.value)}
                        />
                    </div>
                </div>

                {/* Options Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Select
                        label="Content Niche"
                        options={nicheOptions}
                        value={niche}
                        onChange={(e) => setNiche(e.target.value)}
                    />
                    <Select
                        label="Main Subject"
                        options={subjectOptions}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                    />
                    <Select
                        label="Mood & Emotion"
                        options={moodOptions}
                        value={mood}
                        onChange={(e) => setMood(e.target.value)}
                    />
                    <Select
                        label="Color Scheme"
                        options={colorSchemeOptions}
                        value={colorScheme}
                        onChange={(e) => setColorScheme(e.target.value)}
                    />
                    <Select
                        label="Composition"
                        options={compositionOptions}
                        value={composition}
                        onChange={(e) => setComposition(e.target.value)}
                    />
                    <div className="flex items-end">
                        <Button
                            type="submit"
                            isLoading={loading}
                            className="w-full bg-gradient-to-r from-purple-600 to-emerald-600 hover:from-purple-700 hover:to-emerald-700"
                        >
                            <FaMagic className="mr-2" />
                            Generate AI Prompts
                        </Button>
                    </div>
                </div>
            </form>

            {error && <ErrorNotice message={error} onRetry={() => void handleGenerate()} />}


            {/* Quick Templates */}
            <div className="bg-slate-50 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                    <FaLightbulb className="text-yellow-500" />
                    <h3 className="font-semibold text-slate-900">
                        Quick Prompt Templates
                    </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {quickPromptTemplates.map((template, i) => {
                        const resolvedPrompt = template.prompt.replace(
                            /\[TOPIC\]/g,
                            videoTopic.trim() || "your video subject",
                        );
                        return (
                            <div
                                key={i}
                                className="bg-white rounded-xl p-4 border border-slate-200 hover:border-purple-500 transition-colors flex flex-col justify-between gap-2"
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="font-medium text-slate-900 text-sm">
                                            {template.label}
                                        </span>
                                        <CopyButton text={resolvedPrompt} variant="icon" />
                                    </div>
                                    <p className="text-xs text-slate-500 line-clamp-3">
                                        {resolvedPrompt}
                                    </p>
                                </div>
                                <Link
                                    href={`/tools/youtube-ai-thumbnail-generator?prompt=${encodeURIComponent(resolvedPrompt)}`}
                                    className="text-[11px] font-bold text-purple-700 hover:underline"
                                >
                                    Generate Image →
                                </Link>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Loading State */}
            {loading && (
                <div className="flex flex-col items-center justify-center py-12" role="status" aria-live="polite">
                    <div className="relative">
                        <div className="w-20 h-20 rounded-full border-4 border-purple-200"></div>
                        <div className="absolute top-0 left-0 w-20 h-20 rounded-full border-4 border-purple-600 border-t-transparent animate-spin"></div>
                    </div>
                    <p className="mt-4 text-slate-600 font-medium">
                        Crafting perfect prompts...
                    </p>
                </div>
            )}

            {/* Generated Prompts */}
            {generatedPrompts.length > 0 && !loading && (
                <div className="space-y-6">
                    <div className="flex items-center gap-2">
                        <FaStar className="text-yellow-500" />
                        <h3 className="text-xl font-bold text-slate-900">
                            Your AI-Optimized Prompts
                        </h3>
                    </div>

                    <div className="space-y-4">
                        {generatedPrompts.map((prompt, i) => (
                            <div
                                key={i}
                                className="group bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl p-5 border border-slate-200 hover:border-purple-500 transition-all"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="bg-purple-100 text-purple-700 text-xs font-medium px-2 py-1 rounded-full">
                                                Prompt {i + 1}
                                            </span>
                                            {i === 0 && (
                                                <span className="bg-yellow-100 text-yellow-700 text-xs font-medium px-2 py-1 rounded-full">
                                                    ⭐ Recommended
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-slate-700 text-sm leading-relaxed">
                                            {prompt}
                                        </p>
                                    </div>
                                    <div className="flex-shrink-0 flex flex-col gap-2">
                                        <CopyButton text={prompt} variant="button" label="Copy" />
                                        <Link
                                            href={`/tools/youtube-ai-thumbnail-generator?prompt=${encodeURIComponent(prompt)}`}
                                            className="inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-700 text-white px-3 py-1.5 text-xs font-bold transition-colors"
                                        >
                                            Generate Image →
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Usage Tips */}
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6">
                        <h4 className="font-semibold text-slate-900 mb-3">
                            💡 Pro Tips for Best Results
                        </h4>
                        <ul className="space-y-2 text-sm text-slate-600">
                            <li className="flex items-start gap-2">
                                <span className="text-blue-500 font-bold">1.</span>
                                Use these prompts with our <strong>AI Thumbnail Generator</strong> for instant results
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-blue-500 font-bold">2.</span>
                                Add <code className="bg-slate-200 px-1 rounded text-xs">--no text</code> in Midjourney to avoid text on thumbnails
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-blue-500 font-bold">3.</span>
                                Combine multiple prompts or mix elements for unique results
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-blue-500 font-bold">4.</span>
                                Generate 3-5 variations and A/B test to find what works best
                            </li>
                        </ul>
                    </div>
                </div>
            )}

            {/* Empty state before first generation */}
            {!loading && !error && generatedPrompts.length === 0 && (
                <ToolEmptyState
                    title="Ready to Create Perfect Prompts"
                    description="Enter your video topic and customize the options above to generate AI-optimized prompts for stunning thumbnails."
                />
            )}
        </div>
        </ToolPageLayout>
    );
}
