"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import { toast } from "@/components/ui/Toast";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ThumbnailCanvasComposer from "@/components/tools/ThumbnailCanvasComposer";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaMagic, FaStar, FaRegStar, FaPalette, FaBrain, FaDownload } from "react-icons/fa";
import { saveItem } from "@/lib/dashboard";
import { saveHistory } from "@/lib/history";

function extractPrimaryHex(text: string): string {
    const match = text.match(/#[0-9a-fA-F]{6}\b/);
    return match ? match[0] : "#FACC15";
}

// Constants
const styleOptions = [
    { value: "bold-colorful", label: "Bold & Colorful (MrBeast Style)" },
    { value: "minimal-clean", label: "Minimal & Clean (Tech/Lifestyle)" },
    { value: "mysterious", label: "Mysterious (True Crime/Documentary)" },
    { value: "professional", label: "Professional (Business/Finance)" },
    { value: "urgent", label: "Urgent/Warning (News/Updates)" },
];

const emotionOptions = [
    { value: "excited", label: "Excited / Hype" },
    { value: "shocked", label: "Shocked / Surprised" },
    { value: "curious", label: "Curious / Query" },
    { value: "negative", label: "Negative / Fear (Loss Aversion)" },
    { value: "confident", label: "Confident / Authority" },
];

interface ThumbnailIdea {
    text: string;
    trigger: string;
    color_suggestion: string;
}

export default function ThumbnailGenerator() {
    const [topic, setTopic] = useState("");
    const [style, setStyle] = useState("bold-colorful");
    const [emotion, setEmotion] = useState("excited");
    const [results, setResults] = useState<ThumbnailIdea[]>([]);
    const [activeStudioIdea, setActiveStudioIdea] = useState<ThumbnailIdea | null>(null);
    const [loading, setLoading] = useState(false);
    const [savedSet, setSavedSet] = useState<Set<string>>(new Set());

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const [error, setError] = useState("");

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter a video topic");
            return;
        }
        if (!checkLimit("youtube-thumbnail-generator")) return;

        setLoading(true);
        setError("");
        setResults([]);
        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "thumbnail-text",
                    topic,
                    style:
                        styleOptions.find((s) => s.value === style)?.label ||
                        style,
                    emotion:
                        emotionOptions.find((e) => e.value === emotion)?.label ||
                        emotion,
                }),
            });
            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(data?.error || `Failed to generate thumbnail ideas (${response.status})`);
                return;
            }

            if (data.result != null) {
                let rawParsed: unknown = null;
                try {
                    if (Array.isArray(data.result)) {
                        rawParsed = data.result;
                    } else if (typeof data.result === "string") {
                        let cleanJson = data.result.replace(/```json\s*|\s*```/gi, "").trim();
                        const arrayMatch = cleanJson.match(/\[[\s\S]*\]/);
                        if (arrayMatch) cleanJson = arrayMatch[0];
                        rawParsed = JSON.parse(cleanJson);
                    }
                } catch (e) {
                    console.error("Parse error", e);
                    setError("Could not parse thumbnail ideas. Please try again.");
                    return;
                }

                const parsed: ThumbnailIdea[] = Array.isArray(rawParsed)
                    ? rawParsed
                          .filter(
                              (item): item is Record<string, unknown> =>
                                  typeof item === "object" && item !== null,
                          )
                          .map((item) => ({
                              text: typeof item.text === "string" ? item.text.trim() : "",
                              trigger:
                                  typeof item.trigger === "string" && item.trigger.trim()
                                      ? item.trigger.trim()
                                      : "Curiosity Hook",
                              color_suggestion:
                                  typeof item.color_suggestion === "string" &&
                                  item.color_suggestion.trim()
                                      ? item.color_suggestion.trim()
                                      : "High contrast colors recommendation",
                          }))
                          .filter((item) => item.text.length > 0)
                    : [];

                if (parsed.length > 0) {
                    setResults(parsed);
                    increment("youtube-thumbnail-generator");

                    try {
                        saveHistory("youtube-thumbnail-generator", {
                            topic,
                            results: parsed,
                        });
                    } catch (e) {
                        console.error(e);
                    }
                } else {
                    setError("No thumbnail ideas returned. Please try again.");
                }
            } else {
                setError("No thumbnail ideas returned. Please try again.");
            }
        } catch (err) {
            console.error(err);
            setError(
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to generate thumbnail ideas. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (idea: ThumbnailIdea) => {
        const saved = await saveItem({
            type: 'other',
            toolSlug: 'youtube-thumbnail-generator',
            content: { title: idea.text, description: idea.trigger }
        });
        if (!saved) {
            toast.error("Sign in to save concepts to your cloud library.");
            return;
        }
        setSavedSet(prev => new Set(prev).add(idea.text));
        toast.success("Saved concept!");
    };

    return (
        <ToolPageLayout
            title="Professional Thumbnail Text Generator"
            slug="youtube-thumbnail-generator"
            description="Generate psychological hooks and design concepts for higher CTR."
        >
            <div className="space-y-8">
                <UsageBanner type="ai" toolSlug="youtube-thumbnail-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleGenerate();
                    }}
                    className="bg-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-200"
                >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                        <div className="md:col-span-3">
                            <Input
                                label="Video Topic"
                                placeholder="e.g., I tried the most dangerous sport"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                className="text-lg"
                            />
                        </div>
                        <Select
                            label="Visual Style"
                            options={styleOptions}
                            value={style}
                            onChange={(e) => setStyle(e.target.value)}
                        />
                        <Select
                            label="Psychological Trigger"
                            options={emotionOptions}
                            value={emotion}
                            onChange={(e) => setEmotion(e.target.value)}
                        />
                        <div className="flex items-end">
                            <Button type="submit" isLoading={loading} className="w-full py-4 text-lg">
                                <FaMagic className="mr-2" />
                                Generate Concepts
                            </Button>
                        </div>
                    </div>
                    {error && (
                        <ErrorNotice message={error} onRetry={() => void handleGenerate()} className="mt-4" />
                    )}
                </form>


                {/* Results Section */}
                {results.length > 0 && (
                    <div className="space-y-6">
                        <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <FaBrain className="text-purple-500" /> Psychology-Backed Concepts
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {results.map((idea, i) => {
                                const isSaved = savedSet.has(idea.text);
                                const accentHex = extractPrimaryHex(idea.color_suggestion);
                                return (
                                    <div
                                        key={i}
                                        className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-purple-500/30 transition-all flex flex-col justify-between group h-full"
                                    >
                                        <div>
                                            {/* Trigger Badge */}
                                            <div className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 mb-4">
                                                {idea.trigger || "Curiosity Hook"}
                                            </div>

                                            {/* Main Text Preview tinted with parsed AI accent hex */}
                                            <div
                                                className="rounded-xl p-4 mb-4 text-center transform group-hover:scale-[1.02] transition-transform border border-white/10"
                                                style={{
                                                    background: `linear-gradient(145deg, #0f172a 0%, #020617 75%, ${accentHex}33 100%)`,
                                                }}
                                            >
                                                <p
                                                    className="text-2xl md:text-3xl font-black tracking-tighter uppercase leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]"
                                                    style={{ color: accentHex }}
                                                >
                                                    {idea.text}
                                                </p>
                                            </div>

                                            {/* Color Suggestion */}
                                            <div className="flex items-start gap-2 text-sm text-slate-600 mb-4">
                                                <span
                                                    className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0 mt-1"
                                                    style={{ backgroundColor: accentHex }}
                                                />
                                                <FaPalette className="flex-shrink-0 mt-0.5 text-slate-500" />
                                                <span>{idea.color_suggestion || "High contrast colors recommendation"}</span>
                                            </div>
                                        </div>

                                        <div className="space-y-2 pt-4 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setActiveStudioIdea(idea)}
                                                className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 px-3 transition-colors"
                                            >
                                                <FaDownload className="w-3 h-3" />
                                                Open in 1280×720 PNG Studio
                                            </button>
                                            <div className="flex items-center justify-between">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSave(idea)}
                                                    disabled={isSaved}
                                                    className={`cursor-pointer flex items-center gap-2 text-sm font-medium transition-colors disabled:cursor-default ${isSaved
                                                        ? "text-amber-500"
                                                        : "text-slate-600 hover:text-amber-500"
                                                        }`}
                                                >
                                                    {isSaved ? <FaStar /> : <FaRegStar />}
                                                    {isSaved ? "Saved" : "Save"}
                                                </button>
                                                <CopyButton text={idea.text} label="Copy Text" variant="button" />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {activeStudioIdea && (
                            <ThumbnailCanvasComposer
                                key={activeStudioIdea.text}
                                initialText={activeStudioIdea.text}
                                initialAccentHex={extractPrimaryHex(activeStudioIdea.color_suggestion)}
                                onClose={() => setActiveStudioIdea(null)}
                            />
                        )}
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
