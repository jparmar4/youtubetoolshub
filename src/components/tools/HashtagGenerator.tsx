"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useExport } from "@/hooks/useExport";
import { useVideoPack } from "@/context/VideoPackContext";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaHashtag, FaBookmark, FaCheckCircle, FaFire, FaLayerGroup, FaBullseye, FaDownload, FaFileAlt, FaExclamationTriangle } from "react-icons/fa";
import { generateCSV, safeJSONParse } from "@/lib/utils";
import { saveItem } from "@/lib/dashboard";
import { saveHistory } from "@/lib/history";
import { motion } from "framer-motion";

const HASHTAG_PRESETS = [
    { label: "📱 Video Editing", topic: "CapCut and Premiere Pro mobile editing workflow", niche: "Filmmaking" },
    { label: "💰 Personal Finance", topic: "Index fund investing for beginners in 2027", niche: "Finance" },
    { label: "🤖 AI Productivity", topic: "Free AI coding agents and automation workflows", niche: "Tech" },
];

function HashtagSearchSync({ onSyncTopic }: { onSyncTopic: (t: string) => void }) {
    const sp = useSearchParams();
    const initial = sp.get("topic") || "";
    useEffect(() => {
        if (!initial) return;
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) onSyncTopic(initial);
        });
        return () => {
            cancelled = true;
        };
    }, [initial, onSyncTopic]);
    return null;
}



interface HashtagItem {
    tag: string;
    volume?: string;
    relevance?: string;
}

interface HashtagResult {
    broad: HashtagItem[];
    niche: HashtagItem[];
    trending: HashtagItem[];
}

function normalizeHashtagBucket(bucket: unknown): HashtagItem[] {
    if (!Array.isArray(bucket)) return [];
    return bucket
        .map((entry): HashtagItem | null => {
            if (typeof entry === "string") {
                const cleaned = entry.trim().replace(/\s+/g, "");
                if (!cleaned) return null;
                return { tag: cleaned.startsWith("#") ? cleaned : `#${cleaned}` };
            }
            if (entry && typeof entry === "object" && !Array.isArray(entry)) {
                const obj = entry as { tag?: unknown; volume?: unknown; relevance?: unknown };
                if (typeof obj.tag !== "string") return null;
                const cleaned = obj.tag.trim().replace(/\s+/g, "");
                if (!cleaned) return null;
                return {
                    tag: cleaned.startsWith("#") ? cleaned : `#${cleaned}`,
                    volume: typeof obj.volume === "string" && obj.volume.trim() ? obj.volume.trim() : undefined,
                    relevance: typeof obj.relevance === "string" && obj.relevance.trim() ? obj.relevance.trim() : undefined,
                };
            }
            return null;
        })
        .filter((item): item is HashtagItem => item !== null);
}

function CategorySection({
    title,
    icon,
    items,
    color,
    desc,
}: {
    title: string;
    icon: React.ReactNode;
    items: HashtagItem[];
    color: string;
    desc: string;
}) {
    if (!items || items.length === 0) return null;

    const colorClasses: Record<string, string> = {
        purple: "bg-purple-50 text-purple-700 border border-purple-200",
        blue: "bg-blue-50 text-blue-700 border border-blue-200",
        orange: "bg-orange-50 text-orange-700 border border-orange-200",
    };

    const iconBg: Record<string, string> = {
        purple: "bg-purple-100 text-purple-700",
        blue: "bg-blue-100 text-blue-700",
        orange: "bg-orange-100 text-orange-700",
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2">
                <span className={`p-2 rounded-lg ${iconBg[color]}`}>{icon}</span>
                <div>
                    <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                    <p className="text-xs text-slate-500">{desc}</p>
                </div>
            </div>
            <div className="flex flex-wrap gap-3">
                {items.map((item, i) => {
                    const tooltipParts = [
                        item.volume ? `Vol: ${item.volume}` : null,
                        item.relevance ? `Rel: ${item.relevance}` : null,
                    ].filter(Boolean);

                    return (
                        <div
                            key={i}
                            className={`group relative flex items-center gap-2 px-4 py-2 ${colorClasses[color]} rounded-xl text-sm font-semibold hover:brightness-95 transition-all`}
                        >
                            {item.tag}
                            <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity pl-2 border-l border-current/20">
                                <CopyButton text={item.tag} variant="icon" className="!p-0 !h-auto" />
                            </div>
                            {tooltipParts.length > 0 && (
                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                                    {tooltipParts.join(" • ")}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function HashtagGenerator() {
    const [topic, setTopic] = useState("");
    const handleSyncTopic = useCallback((t: string) => setTopic(t), []);
    const [niche, setNiche] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [hashtags, setHashtags] = useState<HashtagResult | null>(null);
    const [pinnedTop3, setPinnedTop3] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { downloadText, downloadCsv } = useExport();
    const { saveTags } = useVideoPack();

    const [error, setError] = useState("");

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter a video topic");
            return;
        }

        if (!checkLimit("youtube-hashtag-generator")) {
            return;
        }

        setLoading(true);
        setSaved(false);
        setError("");
        setHashtags(null);
        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "hashtag-generator",
                    topic,
                    niche,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    data?.error ||
                        (response.status === 503
                            ? "AI generation is temporarily unavailable. Please try again shortly."
                            : "Failed to generate hashtags. Please try again.")
                );
                return;
            }

            let rawParsed: unknown = null;
            if (typeof data.result === "string") {
                rawParsed = safeJSONParse<unknown>(data.result, null);
            } else if (data.result && typeof data.result === "object" && !Array.isArray(data.result)) {
                rawParsed = data.result;
            }

            const obj =
                rawParsed && typeof rawParsed === "object" && !Array.isArray(rawParsed)
                    ? (rawParsed as Record<string, unknown>)
                    : null;

            const normalized: HashtagResult = {
                broad: normalizeHashtagBucket(obj?.broad),
                niche: normalizeHashtagBucket(obj?.niche),
                trending: normalizeHashtagBucket(obj?.trending),
            };

            const totalCount =
                normalized.broad.length + normalized.niche.length + normalized.trending.length;

            if (totalCount === 0) {
                setError("Could not parse valid hashtags from the response. Please try again.");
                return;
            }

            increment("youtube-hashtag-generator");
            setHashtags(normalized);
            const autoTop3 = [
                normalized.niche[0]?.tag,
                normalized.broad[0]?.tag,
                normalized.trending[0]?.tag,
            ].filter((t): t is string => Boolean(t));
            setPinnedTop3(autoTop3);

            // Save to Cloud History
            try {
                await saveHistory('youtube-hashtag-generator', {
                    topic,
                    niche,
                    hashtags: normalized
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }
        } catch (err) {
            console.error("Generation error:", err);
            setError("Failed to generate hashtags. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!hashtags) return;
        const allTags = [
            ...(hashtags.broad ?? []).map(h => h.tag),
            ...(hashtags.niche ?? []).map(h => h.tag),
            ...(hashtags.trending ?? []).map(h => h.tag),
        ];
        try {
            const cloudSaved = await saveItem({
                type: 'hashtag',
                toolSlug: 'youtube-hashtag-generator',
                content: allTags
            });
            if (!cloudSaved) {
                await saveHistory('youtube-hashtag-generator', {
                    topic,
                    niche,
                    hashtags,
                });
            }
            setSaved(true);
        } catch (err) {
            console.error("Failed to save hashtags:", err);
        }
    };

    const allHashtags = hashtags
        ? [...(hashtags.broad ?? []), ...(hashtags.niche ?? []), ...(hashtags.trending ?? [])]
        : [];
    const safeTop15 = allHashtags.slice(0, 15);
    const top3Display = pinnedTop3.length > 0 ? pinnedTop3 : safeTop15.slice(0, 3).map((h) => h.tag);
    const spaceFormat = safeTop15.map((h) => h.tag).join(" ");
    const commaFormat = safeTop15.map((h) => h.tag).join(", ");
    const lineFormat = safeTop15.map((h) => h.tag).join("\n");

    const handleDownloadCSV = () => {
        if (!hashtags) return;
        const rows = [
            ...(hashtags.broad ?? []).map((h) => ({
                tag: h.tag,
                category: "Broad",
                volume: h.volume ?? "",
                relevance: h.relevance ?? "",
            })),
            ...(hashtags.niche ?? []).map((h) => ({
                tag: h.tag,
                category: "Niche",
                volume: h.volume ?? "",
                relevance: h.relevance ?? "",
            })),
            ...(hashtags.trending ?? []).map((h) => ({
                tag: h.tag,
                category: "Trending",
                volume: h.volume ?? "",
                relevance: h.relevance ?? "",
            })),
        ];
        const safeCsv = generateCSV(rows, ["tag", "category", "volume", "relevance"]);
        downloadCsv(
            `youtube-hashtags-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.csv`,
            safeCsv,
        );
    };

    const handleDownloadTXT = () => {
        downloadText(
            `youtube-hashtags-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.txt`,
            lineFormat,
        );
    };

    return (
        <ToolPageLayout
            title="Professional Hashtag Generator"
            slug="youtube-hashtag-generator"
            description="Generate high-performing hashtags categorized by reach and relevance."
        >
            <div className="space-y-8">
                <Suspense fallback={null}>
                    <HashtagSearchSync onSyncTopic={handleSyncTopic} />
                </Suspense>
                <UsageBanner type="ai" toolSlug="youtube-hashtag-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <div className="bg-white rounded-3xl p-6 md:p-8 shadow-md border border-slate-200 space-y-5">
                    <PresetPills
                        label="Load sample hashtag topic"
                        options={HASHTAG_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = HASHTAG_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setTopic(preset.topic);
                            setNiche(preset.niche);
                        }}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Input
                            label="Video Topic"
                            placeholder="e.g., How to edit videos for YouTube"
                            value={topic}
                            onChange={(e) => {
                                setTopic(e.target.value);
                                if (error) setError("");
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !loading) {
                                    void handleGenerate();
                                }
                            }}
                            className="text-lg"
                        />
                        <Input
                            label="Niche (Optional)"
                            placeholder="e.g., Video Editing, Content Creation"
                            value={niche}
                            onChange={(e) => setNiche(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !loading) {
                                    void handleGenerate();
                                }
                            }}
                            className="text-lg"
                        />
                    </div>
                    <Button onClick={handleGenerate} isLoading={loading} className="w-full py-4 text-lg">
                        <FaHashtag className="mr-2" />
                        Generate Hashtag Strategy
                    </Button>
                    {error && <ErrorNotice message={error} className="mt-4" onRetry={() => setError("")} />}

                </div>

                {/* Empty state before first run */}
                {!loading && !error && !hashtags && (
                    <ToolEmptyState
                        title="Your hashtag strategy will appear here"
                        description="Enter a video topic above to get hashtags grouped by broad reach, niche relevance and trending signals."
                    />
                )}

                {/* Results Section */}
                {hashtags && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-8"
                    >
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 shadow-sm">
                            <div>
                                <h3 className="font-bold text-slate-900 text-base">
                                    Generated <span className="text-purple-600">{allHashtags.length} Hashtags</span>
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Grouped by high volume, niche specific, and trending signals
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <SaveToVideoPackButton
                                    compact
                                    label="Save to Pack"
                                    toastMessage="Saved hashtags to Active Video Pack!"
                                    onSave={() => saveTags(safeTop15.map((h) => h.tag.replace(/^#/, "")), topic)}
                                />
                                <CopyButton text={top3Display.join(" ")} variant="button" label="Copy Top 3" />
                                <CopyButton text={spaceFormat} variant="button" label="Copy Safe 15" />
                                <CopyButton text={commaFormat} variant="button" label="Copy (CSV)" />
                                <button
                                    type="button"
                                    onClick={handleDownloadCSV}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm cursor-pointer"
                                    title="Download hashtags as CSV"
                                >
                                    <FaDownload className="text-[11px]" />
                                    <span>CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadTXT}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm cursor-pointer"
                                    title="Download hashtags as Plain Text"
                                >
                                    <FaFileAlt className="text-[11px]" />
                                    <span>TXT</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={saved}
                                    className={`flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg font-semibold transition-colors ${saved
                                        ? "bg-emerald-100 text-emerald-700 cursor-default"
                                        : "bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 shadow-sm cursor-pointer"
                                        }`}
                                >
                                    {saved ? <FaCheckCircle className="text-xs" /> : <FaBookmark className="text-xs" />}
                                    {saved ? "Saved" : "Save"}
                                </button>
                            </div>
                        </div>

                        {/* Top-3 Above-Title YouTube Watch Page Preview + >15 Policy Guard */}
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                                    YouTube Watch Page Preview (First 3 Hashtags Shown Above Title)
                                </span>
                                {allHashtags.length > 15 ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                                        <FaExclamationTriangle className="w-3 h-3" /> Policy Guard: YouTube ignores ALL hashtags if &gt;15 are pasted (Copy Safe 15 caps at 15)
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                        ✓ Policy Safe ({allHashtags.length}/15 max)
                                    </span>
                                )}
                            </div>
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
                                <div className="text-xs font-bold text-blue-600 flex flex-wrap gap-2">
                                    {top3Display.map((tag) => (
                                        <span key={tag}>{tag}</span>
                                    ))}
                                </div>
                                <p className="text-base font-black text-slate-900">{topic || "Your Video Title"}</p>
                            </div>
                        </div>

                        <div className="grid gap-8">
                            <CategorySection
                                title="Broad & High Volume"
                                desc="Use 1-2 of these for maximum discoverability"
                                icon={<FaLayerGroup />}
                                items={hashtags.broad ?? []}
                                color="purple"
                            />
                            <CategorySection
                                title="Niche Specific"
                                desc="Highly relevant to your specific topic"
                                icon={<FaBullseye />}
                                items={hashtags.niche ?? []}
                                color="blue"
                            />
                            <CategorySection
                                title="Trending / Timely"
                                desc="Capitalize on current interest"
                                icon={<FaFire />}
                                items={hashtags.trending ?? []}
                                color="orange"
                            />
                        </div>
                    </motion.div>
                )}
            </div>
        </ToolPageLayout>
    );
}
