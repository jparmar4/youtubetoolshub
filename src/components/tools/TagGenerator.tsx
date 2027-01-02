"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import { useExport } from "@/hooks/useExport";
import { generateCSV } from "@/lib/utils";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { saveHistory } from "@/lib/history";
import { FaMagic, FaSpinner, FaStar, FaSearch, FaHashtag, FaFire, FaLightbulb, FaDownload, FaFileAlt, FaTimes, FaCut, FaPlus } from "react-icons/fa";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";

interface TagResult {
    primaryTags?: string[];
    searchTags?: string[];
    broadTags?: string[];
    trendingTags?: string[];
    longTailTags?: string[];
    // Legacy format support
    shortTags?: string[];
}

const tagPresets = [
    { label: "📱 iPhone Editing", topic: "How to edit YouTube videos on iPhone for beginners", niche: "Tech & Video" },
    { label: "🎮 GTA 6 Breakdown", topic: "GTA 6 Trailer secret details, easter eggs and map analysis", niche: "Gaming" },
    { label: "📈 Index Funds", topic: "How to invest in S&P 500 index funds step by step", niche: "Finance" },
    { label: "🍕 Homemade Pizza", topic: "Authentic Neapolitan pizza at home in regular oven", niche: "Cooking" },
];

function TagSection({
    title,
    icon,
    tags: sectionTags,
    color,
    description,
    onRemoveTag,
}: {
    title: string;
    icon: React.ReactNode;
    tags: string[] | undefined;
    color: string;
    description: string;
    onRemoveTag: (tag: string) => void;
}) {
    if (!sectionTags || sectionTags.length === 0) return null;

    const colorClasses: Record<string, string> = {
        red: "bg-red-100 text-red-700",
        blue: "bg-blue-100 text-blue-700",
        green: "bg-green-100 text-green-700",
        orange: "bg-orange-100 text-orange-700",
        purple: "bg-purple-100 text-purple-700",
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2">
                <span className={`p-2 rounded-lg ${colorClasses[color]}`}>{icon}</span>
                <div>
                    <h3 className="font-semibold text-slate-900">{title}</h3>
                    <p className="text-xs text-slate-500">{description}</p>
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                {sectionTags.map((tag, i) => (
                    <span
                        key={`${tag}-${i}`}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 ${colorClasses[color]} rounded-full text-sm font-medium`}
                    >
                        {tag}
                        <CopyButton text={tag} className="!p-0.5 opacity-60 hover:opacity-100" />
                        <button
                            type="button"
                            onClick={() => onRemoveTag(tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="cursor-pointer opacity-50 hover:opacity-100 p-0.5"
                            title="Remove tag"
                        >
                            <FaTimes className="w-2.5 h-2.5" />
                        </button>
                    </span>
                ))}
            </div>
        </div>
    );
}

function TagGeneratorSearchSync({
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

export default function TagGenerator() {
    const [topic, setTopic] = useState("");
    const handleSyncTopic = useCallback((nextTopic: string) => {
        setTopic(nextTopic);
    }, []);

    const [niche, setNiche] = useState("");
    const [tags, setTags] = useState<TagResult>({});
    const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const { downloadCsv, downloadText } = useExport();

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, saveTags } = useVideoPack();

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter a video topic");
            return;
        }

        if (!checkLimit("youtube-tag-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setTags({});
        setLiveSuggestions([]);

        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
            const controller = new AbortController();
            timeoutId = setTimeout(() => controller.abort(), 30000);

            const [response, suggestResp] = await Promise.all([
                fetch("/api/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        tool: "tag-generator",
                        topic,
                        niche: niche || undefined,
                    }),
                    signal: controller.signal,
                }),
                fetch(`/api/youtube-suggest?q=${encodeURIComponent(topic.trim())}`).catch(() => null),
            ]);

            if (suggestResp && suggestResp.ok) {
                const sData = await suggestResp.json().catch(() => null);
                if (Array.isArray(sData?.suggestions)) {
                    setLiveSuggestions(sData.suggestions);
                }
            }

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    (data && typeof data.error === "string" && data.error.trim()) ||
                        (data && typeof data.message === "string" && data.message.trim()) ||
                        `Failed to generate tags (${response.status}). Please try again.`,
                );
                return;
            }

            const toStringList = (val: unknown): string[] =>
                Array.isArray(val)
                    ? val
                          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
                          .map((item) => item.trim())
                    : [];

            let rawObj: unknown = null;
            try {
                if (data.result && typeof data.result === "object" && !Array.isArray(data.result)) {
                    rawObj = data.result;
                } else if (typeof data.result === "string") {
                    let resultStr = data.result.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
                    const objMatch = resultStr.match(/\{[\s\S]*\}/);
                    if (objMatch) resultStr = objMatch[0];
                    if (resultStr) {
                        rawObj = JSON.parse(resultStr);
                    }
                }
            } catch {
                setError("Failed to parse tags. Please try again.");
                return;
            }

            if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
                setError("AI returned an invalid or empty tag set. Please try again.");
                return;
            }

            const obj = rawObj as Record<string, unknown>;
            const seen = new Set<string>();
            const dedupeList = (val: unknown): string[] => {
                const list = toStringList(val);
                const out: string[] = [];
                for (const item of list) {
                    const key = item.toLowerCase();
                    if (seen.has(key)) continue;
                    seen.add(key);
                    out.push(item);
                }
                return out;
            };

            const normalized: TagResult = {
                primaryTags: dedupeList(obj.primaryTags),
                searchTags: dedupeList(obj.searchTags),
                broadTags: dedupeList(obj.broadTags),
                trendingTags: dedupeList(obj.trendingTags),
                longTailTags: dedupeList(obj.longTailTags),
                shortTags: dedupeList(obj.shortTags),
            };

            const normalizedCount =
                (normalized.primaryTags?.length || 0) +
                (normalized.searchTags?.length || 0) +
                (normalized.broadTags?.length || 0) +
                (normalized.trendingTags?.length || 0) +
                (normalized.longTailTags?.length || 0) +
                (normalized.shortTags?.length || 0);

            if (normalizedCount === 0) {
                setError("AI returned an invalid or empty tag set. Please try again.");
                return;
            }

            setTags(normalized);
            // Success! Increment usage strictly after verified non-empty tags
            increment("youtube-tag-generator");

            // Save to Cloud History
            try {
                await saveHistory('youtube-tag-generator', {
                    topic,
                    niche,
                    tags: normalized
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }
        } catch (err) {
            if (err instanceof Error && err.name === "AbortError") {
                setError("Request timed out. Please try again.");
            } else {
                console.error("Generation error:", err);
                setError("Failed to generate tags. Please try again.");
            }
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
            setLoading(false);
        }
    };

    // Combine all unique tags for copy functionality
    const getAllTags = () => {
        const allTags: string[] = [];
        const seen = new Set<string>();
        const pushUnique = (list?: string[]) => {
            if (!Array.isArray(list)) return;
            for (const item of list) {
                const key = item.toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                allTags.push(item);
            }
        };
        pushUnique(tags.primaryTags);
        pushUnique(tags.searchTags);
        pushUnique(tags.broadTags);
        pushUnique(tags.trendingTags);
        pushUnique(tags.longTailTags);
        pushUnique(tags.shortTags);
        return allTags;
    };

    const handleRemoveTag = (target: string) => {
        const key = target.toLowerCase();
        setTags((prev) => ({
            primaryTags: prev.primaryTags?.filter((t) => t.toLowerCase() !== key),
            searchTags: prev.searchTags?.filter((t) => t.toLowerCase() !== key),
            broadTags: prev.broadTags?.filter((t) => t.toLowerCase() !== key),
            trendingTags: prev.trendingTags?.filter((t) => t.toLowerCase() !== key),
            longTailTags: prev.longTailTags?.filter((t) => t.toLowerCase() !== key),
            shortTags: prev.shortTags?.filter((t) => t.toLowerCase() !== key),
        }));
    };

    const handleAddSuggestedTag = (suggestion: string) => {
        const key = suggestion.toLowerCase();
        if (getAllTags().some((t) => t.toLowerCase() === key)) return;
        setTags((prev) => ({
            ...prev,
            searchTags: [...(prev.searchTags || []), suggestion],
        }));
    };

    const handleAutoTrimTo500 = () => {
        let used = 0;
        const keep = new Set<string>();
        for (const tag of getAllTags()) {
            const added = used === 0 ? tag.length : tag.length + 2;
            if (used + added <= 500) {
                used += added;
                keep.add(tag.toLowerCase());
            }
        }
        setTags((prev) => ({
            primaryTags: prev.primaryTags?.filter((t) => keep.has(t.toLowerCase())),
            searchTags: prev.searchTags?.filter((t) => keep.has(t.toLowerCase())),
            broadTags: prev.broadTags?.filter((t) => keep.has(t.toLowerCase())),
            trendingTags: prev.trendingTags?.filter((t) => keep.has(t.toLowerCase())),
            longTailTags: prev.longTailTags?.filter((t) => keep.has(t.toLowerCase())),
            shortTags: prev.shortTags?.filter((t) => keep.has(t.toLowerCase())),
        }));
    };

    const allTags = getAllTags();
    const csvFormat = allTags.join(", ");
    const totalCount = allTags.length;
    const charCount = csvFormat.length;
    const charLimit = 500;

    const handleDownloadCSV = () => {
        const csv = generateCSV(
            allTags.map((tag, i) => ({ Index: i + 1, Tag: tag })),
            ["Index", "Tag"],
        );
        downloadCsv(
            `youtube-tags-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.csv`,
            csv,
        );
    };

    const handleDownloadTXT = () => {
        downloadText(
            `youtube-tags-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.txt`,
            csvFormat,
        );
    };

    const hasTags = allTags.length > 0;

    return (
        <ToolPageLayout
            title="YouTube Tag Generator"
            slug="youtube-tag-generator"
            description="Generate SEO-optimized, trending tags that help your videos rank"
        >
            <div className="space-y-6">
                <Suspense fallback={null}>
                    <TagGeneratorSearchSync onSyncTopic={handleSyncTopic} />
                </Suspense>
                <UsageBanner type="ai" toolSlug="youtube-tag-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Quick Presets Pills */}
                <PresetPills
                    options={tagPresets.map((preset, i) => ({
                        id: `preset-${i}`,
                        label: preset.label.replace(/^\S+\s/, ""),
                        icon: preset.label.match(/^\S+/)?.[0],
                    }))}
                    activeId={activePreset}
                    onSelect={(id) => {
                        const preset = tagPresets[Number(id.replace("preset-", ""))];
                        if (!preset) return;
                        setActivePreset(id);
                        setTopic(preset.topic);
                        setNiche(preset.niche);
                    }}
                />

                {/* Input Section */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleGenerate();
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                            <Input
                                label="Video Topic or Title"
                                placeholder="e.g., How to edit videos on iPhone for beginners"
                                value={topic}
                                onChange={(e) => {
                                    setTopic(e.target.value);
                                    setActivePreset(null);
                                }}
                            />
                        </div>
                        <Input
                            label="Niche/Industry (Optional)"
                            placeholder="e.g., Tech, Gaming, Cooking"
                            value={niche}
                            onChange={(e) => setNiche(e.target.value)}
                        />
                    </div>

                    <Button type="submit" isLoading={loading} disabled={loading}>
                        {loading ? (
                            <>
                                <FaSpinner className="mr-2 animate-spin" />
                                Generating SEO Tags...
                            </>
                        ) : (
                            <>
                                <FaMagic className="mr-2" />
                                Generate Tags
                            </>
                        )}
                    </Button>
                </form>


                {/* Error Display */}
                {error && <ErrorNotice message={error} onRetry={() => setError("")} />}

                {/* Loading State */}
                {loading && (
                    <div
                        className="bg-gradient-to-br from-green-50 to-blue-50 rounded-2xl p-8 text-center border border-slate-200"
                        role="status"
                        aria-live="polite"
                    >
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-green-500 to-blue-500 flex items-center justify-center animate-pulse shadow-md">
                            <FaHashtag className="w-8 h-8 text-white" />
                        </div>
                        <p className="text-slate-600 font-medium">
                            Analyzing topic & generating SEO-optimized tags...
                        </p>
                    </div>
                )}

                {/* Empty state before first run */}
                {!loading && !error && !hasTags && (
                    <ToolEmptyState
                        title="SEO-optimized tags will appear here"
                        description="Enter a topic above or tap a quick preset — tags come grouped by search intent and pre-checked against the 500-character YouTube Studio limit."
                    />
                )}

                {/* Results Section */}
                {hasTags && !loading && (
                    <div className="space-y-6">
                        {/* Summary & Copy Buttons */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-slate-50 border border-slate-200 rounded-2xl">
                            <div>
                                <p className="text-sm font-semibold text-slate-900">
                                    Generated <strong className="text-purple-600">{totalCount} tags</strong>
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${charCount <= charLimit ?'bg-green-100 text-green-700':'bg-rose-100 text-rose-700'}`}>
                                        {charCount} / {charLimit} characters
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        (YouTube Studio Limit: 500)
                                    </span>
                                    {charCount > charLimit && (
                                        <button
                                            type="button"
                                            onClick={handleAutoTrimTo500}
                                            className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-0.5 text-[11px] font-bold hover:bg-rose-700"
                                        >
                                            <FaCut className="w-2.5 h-2.5" /> Auto-Trim to &le;500
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                <SaveToVideoPackButton
                                    compact
                                    toastMessage={`Saved ${allTags.length} tags to Active Video Pack!`}
                                    isAlreadySaved={
                                        allTags.length > 0 &&
                                        allTags.every((t) => pack.tags.includes(t))
                                    }
                                    onSave={() => saveTags(allTags, topic)}
                                />
                                <CopyButton text={csvFormat} variant="button" label="Copy All (CSV)" />
                                <button
                                    type="button"
                                    onClick={handleDownloadCSV}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm cursor-pointer"
                                    title="Download tags as CSV"
                                >
                                    <FaDownload className="text-[11px]" />
                                    <span>CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadTXT}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm cursor-pointer"
                                    title="Download tags as Plain Text"
                                >
                                    <FaFileAlt className="text-[11px]" />
                                    <span>TXT</span>
                                </button>
                            </div>
                        </div>

                        {/* Live YouTube Autocomplete Suggestions Strip */}
                        {liveSuggestions.length > 0 && (
                            <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
                                        Live YouTube Autocomplete Searches (Click + to Add)
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {liveSuggestions.map((s) => {
                                        const already = allTags.some((t) => t.toLowerCase() === s.toLowerCase());
                                        return (
                                            <button
                                                key={s}
                                                type="button"
                                                disabled={already}
                                                onClick={() => handleAddSuggestedTag(s)}
                                                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border transition-colors ${
                                                    already
                                                        ? "bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default"
                                                        : "bg-white border-purple-200 text-purple-800 hover:bg-purple-600 hover:text-white cursor-pointer"
                                                }`}
                                            >
                                                {!already && <FaPlus className="w-2.5 h-2.5" />}
                                                <span>{s}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Tag Sections */}
                        <div className="space-y-6">
                            <TagSection
                                title="Primary Tags (Use First)"
                                icon={<FaStar className="w-4 h-4" />}
                                tags={tags.primaryTags}
                                color="red"
                                description="Most important — put these first in YouTube"
                                onRemoveTag={handleRemoveTag}
                            />

                            <TagSection
                                title="Search Query Tags"
                                icon={<FaSearch className="w-4 h-4" />}
                                tags={tags.searchTags}
                                color="blue"
                                description="How people search for this content"
                                onRemoveTag={handleRemoveTag}
                            />

                            <TagSection
                                title="Broad Category Tags"
                                icon={<FaHashtag className="w-4 h-4" />}
                                tags={tags.broadTags?.length ? tags.broadTags : tags.shortTags}
                                color="green"
                                description="General niche & category keywords"
                                onRemoveTag={handleRemoveTag}
                            />

                            <TagSection
                                title="Trending Tags"
                                icon={<FaFire className="w-4 h-4" />}
                                tags={tags.trendingTags}
                                color="orange"
                                description="Timely & trending variations"
                                onRemoveTag={handleRemoveTag}
                            />

                            <TagSection
                                title="Long-Tail Keywords"
                                icon={<FaLightbulb className="w-4 h-4" />}
                                tags={tags.longTailTags}
                                color="purple"
                                description="Specific phrases for targeted reach"
                                onRemoveTag={handleRemoveTag}
                            />
                        </div>

                        {/* Pro Tips */}
                        <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-4">
                            <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                                <FaLightbulb className="text-amber-500 w-4 h-4" />
                                <span>Pro Tips for Maximum Reach</span>
                            </h4>
                            <ul className="text-sm text-blue-700 space-y-1">
                                <li>• <strong>Order matters:</strong> Put primary tags first - YouTube weights them more</li>
                                <li>• <strong>Use all 500 characters:</strong> More relevant tags = more discovery</li>
                                <li>• <strong>Match your title:</strong> Include your exact title words as tags</li>
                                <li>• <strong>Check competitors:</strong> See what tags successful similar videos use</li>
                            </ul>
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Pair these tags with a high-CTR title, keyword-rich description, and scroll-stopping thumbnail brief."
                            actions={[
                                {
                                    href: `/tools/youtube-description-generator?topic=${encodeURIComponent(topic || tags.primaryTags?.[0] || "")}`,
                                    label: "Generate SEO Description",
                                    description: "Weave your top keywords naturally into the first 2 lines and timestamps.",
                                },
                                {
                                    href: `/tools/youtube-title-generator?topic=${encodeURIComponent(topic || tags.primaryTags?.[0] || "")}`,
                                    label: "Generate High-CTR Titles",
                                    description: "Create 10 clickable title hooks matched to your search intent.",
                                },
                                {
                                    href: `/tools/youtube-ai-thumbnail-prompt?topic=${encodeURIComponent(topic || tags.primaryTags?.[0] || "")}`,
                                    label: "Create AI Thumbnail Prompt",
                                    description: "Draft visual composition prompts aligned with this keyword angle.",
                                },
                            ]}
                        />
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
