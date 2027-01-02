"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import { Input, Textarea } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaMagic, FaYoutube, FaPen, FaEye, FaAlignLeft, FaHashtag, FaImage } from "react-icons/fa";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { saveHistory } from "@/lib/history";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";

const videoTypeOptions = [
    { value: "tutorial", label: "Tutorial / How-To" },
    { value: "vlog", label: "Vlog / Lifestyle" },
    { value: "review", label: "Product Review" },
    { value: "gaming", label: "Gaming / Let's Play" },
    { value: "education", label: "Educational / Deep Dive" },
    { value: "story", label: "Storytime / Commentary" },
    { value: "business", label: "Business / Professional" },
];

const toneOptions = [
    { value: "casual", label: "Casual & Friendly (Best for Vlogs)" },
    { value: "excited", label: "High Energy / Hype (Best for Gaming)" },
    { value: "professional", label: "Professional & Clean (Best for Business)" },
    { value: "funny", label: "Humorous & Witty (Best for Entertainment)" },
    { value: "educational", label: "Clear & Concise (Best for Tutorials)" },
];

const descriptionPresets = [
    {
        label: "💻 Tutorial",
        topic: "How to Build and Deploy Full-Stack Next.js Apps in 2027",
        videoType: "tutorial",
        tone: "educational",
        keywords: "Next.js, React, Full Stack, Web Development",
    },
    {
        label: "📷 Review",
        topic: "Sony A7 IV Review: 1 Year Later (Is It Still Worth It?)",
        videoType: "review",
        tone: "professional",
        keywords: "Sony A7 IV, Camera Review, Filmmaking gear",
    },
    {
        label: "✈️ Vlog",
        topic: "48 Hours in Tokyo: Hidden Street Food & Secret Markets",
        videoType: "vlog",
        tone: "casual",
        keywords: "Tokyo travel, Japan street food, Travel vlog",
    },
    {
        label: "🎮 Gaming",
        topic: "Defeating the Hardest Boss in Elden Ring Without Taking Damage",
        videoType: "gaming",
        tone: "excited",
        keywords: "Elden Ring, Boss fight, Gaming guide, No hit run",
    },
];

function DescriptionSearchSync({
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

export default function DescriptionGenerator() {
    const [topic, setTopic] = useState("");
    const handleSyncTopic = useCallback((nextTopic: string) => {
        setTopic(nextTopic);
    }, []);
    const [videoType, setVideoType] = useState("tutorial");
    const [tone, setTone] = useState("casual");
    const [keywords, setKeywords] = useState("");
    const [description, setDescription] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<"preview" | "edit">("preview");

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, saveDescription } = useVideoPack();

    // Legacy save logic could be added here if needed, but description tool didn't have save button before
    const saveToHistory = async (desc: string) => {
        try {
            await saveHistory('youtube-description-generator', {
                topic,
                videoType,
                tone,
                keywords,
                description: desc
            });
        } catch (error) {
            console.error("Failed to save to cloud history:", error);
        }
    };

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter a video topic");
            return;
        }

        if (!checkLimit("youtube-description-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setDescription("");

        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "description-generator",
                    topic,
                    videoType: videoTypeOptions.find(t => t.value === videoType)?.label,
                    tone: toneOptions.find(t => t.value === tone)?.label,
                    keywords,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    (data && typeof data.error === "string" && data.error.trim()) ||
                        (data && typeof data.message === "string" && data.message.trim()) ||
                        `Failed to generate description (${response.status}). Please try again.`,
                );
                return;
            }

            const formattedDescription =
                data.result != null ? formatDescriptionFromJSON(data.result).trim() : "";

            if (!formattedDescription) {
                setError("AI returned an empty description. Please try again.");
                return;
            }

            setDescription(formattedDescription);
            increment("youtube-description-generator");

            // Save to history
            saveToHistory(formattedDescription);

            setViewMode("preview");
        } catch (err) {
            console.error("Generation error:", err);
            setError("Failed to generate description. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <ToolPageLayout
            title="Optimized Description Generator"
            slug="youtube-description-generator"
            description="Create SEO-ready, human-sounding descriptions that get clicks."
        >
        <div className="space-y-8">
            <Suspense fallback={null}>
                <DescriptionSearchSync onSyncTopic={handleSyncTopic} />
            </Suspense>
            <UsageBanner type="ai" toolSlug="youtube-description-generator" />
            <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

            {/* Input Section */}
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void handleGenerate();
                }}
                className="bg-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-200"
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div className="col-span-1 md:col-span-2">
                        {/* Quick Presets Pills */}
                        <div className="mb-3">
                            <PresetPills
                                options={descriptionPresets.map((preset, i) => ({
                                    id: `preset-${i}`,
                                    label: preset.label.replace(/^\S+\s/, ""),
                                    icon: preset.label.match(/^\S+/)?.[0],
                                }))}
                                activeId={activePreset}
                                onSelect={(id) => {
                                    const preset = descriptionPresets[Number(id.replace("preset-", ""))];
                                    if (!preset) return;
                                    setActivePreset(id);
                                    setTopic(preset.topic);
                                    setVideoType(preset.videoType);
                                    setTone(preset.tone);
                                    setKeywords(preset.keywords);
                                }}
                            />
                        </div>
                        <Input
                            label="Video Topic / Summary"
                            placeholder="e.g., How to edit videos faster in Premiere Pro"
                            value={topic}
                            onChange={(e) => {
                                setTopic(e.target.value);
                                setActivePreset(null);
                            }}
                            className="text-lg"
                        />
                    </div>

                    <div className="space-y-4">
                        <Select
                            label="Video Category"
                            options={videoTypeOptions}
                            value={videoType}
                            onChange={(e) => setVideoType(e.target.value)}
                            icon={<FaYoutube />}
                        />
                        <Select
                            label="Tone of Voice"
                            options={toneOptions}
                            value={tone}
                            onChange={(e) => setTone(e.target.value)}
                            icon={<FaAlignLeft />}
                        />
                    </div>

                    <div className="space-y-4">
                        <Input
                            label="Keywords to Target (Optional)"
                            placeholder="e.g., video editing, premiere pro hacks"
                            value={keywords}
                            onChange={(e) => setKeywords(e.target.value)}
                        />
                    </div>
                </div>

                <Button type="submit" isLoading={loading} disabled={loading} className="w-full py-4 text-lg">
                    <FaMagic className="mr-2" />
                    {loading ? "Writing Description..." : "Generate Description"}
                </Button>

            </form>

            {error && <ErrorNotice message={error} onRetry={() => setError("")} />}

            {loading && (
                <div
                    className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-8 text-center"
                    role="status"
                    aria-live="polite"
                >
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center animate-pulse">
                        <FaMagic className="w-8 h-8 text-white" />
                    </div>
                    <p className="text-slate-600">
                        Writing a human-sounding description optimized for SEO...
                    </p>
                </div>
            )}

            {/* Empty state before first run */}
            {!loading && !error && !description && (
                <ToolEmptyState
                    title="Your SEO description will appear here"
                    description="Enter a video topic above or tap a quick preset — the generated description includes timestamps, key takeaways and hashtags ready to paste into YouTube."
                />
            )}

            {/* Results Section */}
            {description && !loading && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <FaAlignLeft className="text-blue-600" /> Result
                            </h3>
                            <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                                    description.length > 5000
                                        ? "bg-rose-50 text-rose-700 border-rose-200"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                            >
                                {description.length.toLocaleString()} / 5,000 chars
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {(pack.chapters.length > 0 || pack.tags.length > 0) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const extras: string[] = [];
                                        if (pack.chapters.length > 0 && !description.includes(pack.chapters[0])) {
                                            extras.push("CHAPTERS:\n" + pack.chapters.join("\n"));
                                        }
                                        if (pack.tags.length > 0) {
                                            const hashtags = pack.tags
                                                .slice(0, 5)
                                                .map((t) => `#${t.replace(/[^a-zA-Z0-9]+/g, "")}`)
                                                .filter((t) => t.length > 1)
                                                .join(" ");
                                            if (hashtags && !description.includes(hashtags)) {
                                                extras.push(hashtags);
                                            }
                                        }
                                        if (extras.length > 0) {
                                            setDescription((prev) => `${prev.trim()}\n\n${extras.join("\n\n")}`);
                                        }
                                    }}
                                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
                                >
                                    + Import Pack Chapters &amp; Tags
                                </button>
                            )}
                            <SaveToVideoPackButton
                                compact
                                toastMessage="Description saved to Active Video Pack!"
                                isAlreadySaved={
                                    description.trim().length > 0 &&
                                    pack.description.trim() === description.trim()
                                }
                                onSave={() => saveDescription(description, topic)}
                            />
                            <button
                                type="button"
                                onClick={() => setViewMode("preview")}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer ${viewMode === "preview"
                                    ? "bg-slate-100 text-slate-900 font-semibold"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                <FaEye /> Preview
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode("edit")}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer ${viewMode === "edit"
                                    ? "bg-slate-100 text-slate-900 font-semibold"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                <FaPen /> Edit
                            </button>
                            <Link
                                href={`/tools/youtube-ai-thumbnail-prompt?topic=${encodeURIComponent(topic)}`}
                                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 text-purple-700 hover:bg-purple-50"
                            >
                                <FaImage /> Thumbnail
                            </Link>
                            <CopyButton text={description} variant="button" label="Copy" />
                        </div>
                    </div>

                    {viewMode === "preview" ? (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex items-center gap-2">
                                <FaYoutube className="text-red-600" />
                                <span className="text-xs font-bold text-slate-600 uppercase">YouTube Player View</span>
                            </div>
                            <div className="p-6">
                                <div className="space-y-2">
                                    <div className="h-6 w-3/4 bg-slate-100 rounded mb-4"></div>
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 rounded-full bg-slate-200"></div>
                                        <div className="space-y-1">
                                            <div className="h-3 w-32 bg-slate-100 rounded"></div>
                                            <div className="h-3 w-20 bg-slate-100 rounded"></div>
                                        </div>
                                    </div>

                                    {/* First-150-Char Above-the-Fold YouTube "...more" Cutoff Preview */}
                                    <div className="mb-4 rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5">
                                        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-800 mb-1">
                                            <span>Above-the-Fold Preview (First 150 Chars Before &ldquo;...more&rdquo;)</span>
                                            <span>{Math.min(150, description.length)} / 150</span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                                            {description.slice(0, 150)}
                                            {description.length > 150 && (
                                                <span className="font-bold text-slate-500"> ...more</span>
                                            )}
                                        </p>
                                    </div>

                                    <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-xl text-sm leading-relaxed text-slate-800 whitespace-pre-wrap font-sans">
                                        {description}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl overflow-hidden shadow-sm border border-slate-200">
                            <Textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                rows={15}
                                className="border-0 focus:ring-0 p-6 font-mono text-sm leading-relaxed text-slate-800"
                            />
                        </div>
                    )}

                    <div className="bg-green-50 rounded-xl p-4 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                            <FaHashtag className="text-green-600 text-sm"/>
                        </div>
                        <p className="text-sm text-green-700">
                            <strong>Pro Tip:</strong> Paste this into your default upload settings on YouTube if you use a consistent template!
                        </p>
                    </div>

                    <WorkflowBridgeCard
                        subtitle="Complete your video upload package with matched search tags, scored titles, and a clickable thumbnail."
                        actions={[
                            {
                                href: `/tools/youtube-tag-generator?topic=${encodeURIComponent(topic)}`,
                                label: "Generate 500-Char Tags",
                                description: "Build primary, search, broad, and long-tail tag sets from this topic.",
                            },
                            {
                                href: `/tools/youtube-title-generator?topic=${encodeURIComponent(topic)}`,
                                label: "Generate High-CTR Titles",
                                description: "Generate curiosity-driven titles that match your opening lines.",
                            },
                            {
                                href: `/tools/youtube-ai-thumbnail-prompt?topic=${encodeURIComponent(topic)}`,
                                label: "Create AI Thumbnail Prompt",
                                description: "Turn this video angle into a vivid visual thumbnail brief.",
                            },
                        ]}
                    />
                </div>
            )}
        </div>
        </ToolPageLayout>
    );
}

function formatDescriptionFromJSON(jsonResult: unknown, depth = 0): string {
    if (jsonResult == null || depth > 4) return "";

    try {
        const content = jsonResult;

        if (typeof content !== "string") {
            if (typeof content !== "object" || Array.isArray(content)) {
                return "";
            }
            const typedContent = content as { description?: unknown; result?: unknown };

            // Handle structured { description: { ... } } payloads
            if (
                typedContent.description &&
                typeof typedContent.description === "object" &&
                !Array.isArray(typedContent.description)
            ) {
                return formatStructuredDescription(
                    typedContent.description as Record<string, unknown>,
                );
            }

            if (typeof typedContent.description === "string") {
                return formatDescriptionFromJSON(typedContent.description, depth + 1);
            }

            if (typedContent.result != null) {
                const fromResult = formatDescriptionFromJSON(typedContent.result, depth + 1);
                if (fromResult) return fromResult;
            }

            // Handle direct structured description objects ({ hook, main_body, ... })
            return formatStructuredDescription(content as Record<string, unknown>);
        }

        // Strip markdown code fences if present before inspecting JSON vs plain text
        const cleaned = content
            .replace(/```json\s*/gi, "")
            .replace(/```\s*/g, "")
            .trim();

        if (
            !cleaned ||
            cleaned === "null" ||
            cleaned === "undefined" ||
            cleaned === "false" ||
            cleaned === "true" ||
            cleaned === "NaN" ||
            cleaned === "Infinity" ||
            cleaned === "-Infinity" ||
            cleaned === "[object Object]" ||
            /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)
        ) {
            return "";
        }

        if (cleaned.startsWith("{") || cleaned.startsWith("[")) {
            try {
                const parsed: unknown = JSON.parse(cleaned);
                if (typeof parsed === "object" && parsed !== null) {
                    return formatDescriptionFromJSON(parsed, depth + 1);
                }
                if (typeof parsed === "string") {
                    return formatDescriptionFromJSON(parsed, depth + 1);
                }
                return "";
            } catch {
                // If JSON.parse fails, treat as plain-text description (e.g. starting with [0:00])
                return cleaned;
            }
        }

        return cleaned;
    } catch (e) {
        console.error("Error formatting description:", e);
        return typeof jsonResult === "string" ? jsonResult.trim() : "";
    }
}

function formatStructuredDescription(d: Record<string, unknown>): string {
    const hook = getString(d.hook);
    const body =
        getString(d.video_summary) ||
        getString(d.main_body) ||
        getString(d.summary) ||
        getString(d.body);
    const timestampEntries = formatListEntries(d.timestamps);
    const keyPointEntries = formatListEntries(d.key_points ?? d.key_insights);
    const resources = formatResources(d.resources_links ?? d.resources);
    const cta = getString(d.call_to_action) || getString(d.cta);
    const hashtags = formatHashtags(d.hashtags);

    const sections: string[] = [];
    if (hook) sections.push(hook);
    if (body) sections.push(body);
    if (timestampEntries.length > 0) {
        sections.push(`TIMESTAMPS:\n${timestampEntries.join("\n")}`);
    }
    if (keyPointEntries.length > 0) {
        sections.push(`KEY TAKEAWAYS:\n${keyPointEntries.join("\n")}`);
    }
    if (resources) sections.push(resources);
    if (cta) sections.push(cta);
    if (hashtags) sections.push(hashtags);

    return sections.join("\n\n").trim();
}

function formatListEntries(value: unknown): string[] {
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed ? [trimmed] : [];
    }
    if (!Array.isArray(value)) return [];

    const entries: string[] = [];
    for (const item of value) {
        if (typeof item === "string") {
            const trimmed = item.trim();
            if (trimmed) entries.push(trimmed);
            continue;
        }
        if (item && typeof item === "object" && !Array.isArray(item)) {
            const obj = item as Record<string, unknown>;
            const timeStr =
                getScalarString(obj.time) ||
                getScalarString(obj.timestamp) ||
                getScalarString(obj.start) ||
                getScalarString(obj.at);
            const labelStr =
                getString(obj.title) ||
                getString(obj.label) ||
                getString(obj.text) ||
                getString(obj.description) ||
                getString(obj.topic) ||
                getString(obj.name) ||
                getString(obj.point) ||
                getString(obj.insight) ||
                getString(obj.content) ||
                getString(obj.value);

            if (timeStr && labelStr) {
                entries.push(`${timeStr} ${labelStr}`);
            } else if (timeStr) {
                entries.push(timeStr);
            } else if (labelStr) {
                entries.push(labelStr);
            } else {
                const fallbackParts = Object.values(obj)
                    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
                    .map((v) => v.trim());
                if (fallbackParts.length > 0) {
                    entries.push(fallbackParts.join(" - "));
                }
            }
        }
    }
    return entries;
}

function formatResources(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) {
        return formatListEntries(value).join("\n");
    }
    return "";
}

function formatHashtags(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) {
        return value
            .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
            .map((item) => item.trim())
            .join(" ");
    }
    return "";
}

function getString(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

function getScalarString(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return "";
}
