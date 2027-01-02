"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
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
import { FaMagic, FaStar, FaRegStar, FaFire, FaBullseye, FaVideo, FaUsers, FaDownload, FaFileAlt } from "react-icons/fa";
import { saveHistory } from "@/lib/history";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaPen } from "react-icons/fa";
import CreatorSoftwareCard from "@/components/ads/CreatorSoftwareCard";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";

const toneOptions = [
    { value: "casual", label: "Casual & Friendly" },
    { value: "professional", label: "Professional" },
    { value: "educational", label: "Educational" },
    { value: "entertaining", label: "Entertaining & Fun" },
    { value: "dramatic", label: "Dramatic & Bold" },
    { value: "curiosity", label: "Curiosity-Driven" },
    { value: "storytelling", label: "Storytelling" },
    { value: "controversial", label: "Hot Take / Controversial" },
    { value: "urgent", label: "Urgent (FOMO)" },
    { value: "empathetic", label: "Empathetic & Personal" },
];

const videoTypeOptions = [
    { value: "tutorial", label: "Tutorial / How-To" },
    { value: "review", label: "Product Review / Comparison" },
    { value: "vlog", label: "Vlog / Lifestyle" },
    { value: "listicle", label: "List / Top 10" },
    { value: "commentary", label: "Commentary / Reaction" },
    { value: "storytime", label: "Storytime / Personal" },
    { value: "news", label: "News / Update" },
    { value: "challenge", label: "Challenge / Experiment" },
];

const audienceOptions = [
    { value: "general", label: "General Audience" },
    { value: "beginners", label: "Beginners" },
    { value: "advanced", label: "Experts / Advanced" },
    { value: "kids", label: "Kids / Family Friendly" },
    { value: "professionals", label: "Business Professionals" },
    { value: "techies", label: "Tech Enthusiasts" },
    { value: "gamers", label: "Gamers" },
];

// All major world languages
const languageOptions = [
    { value: "english", label: "English" },
    { value: "spanish", label: "Spanish (Español)" },
    { value: "mandarin", label: "Chinese (中文)" },
    { value: "hindi", label: "Hindi (हिन्दी)" },
    { value: "arabic", label: "Arabic (العربية)" },
    { value: "portuguese", label: "Portuguese (Português)" },
    { value: "bengali", label: "Bengali (বাংলা)" },
    { value: "russian", label: "Russian (Русский)" },
    { value: "japanese", label: "Japanese (日本語)" },
    { value: "french", label: "French (Français)" },
    { value: "german", label: "German (Deutsch)" },
    { value: "italian", label: "Italian (Italiano)" },
];

interface TitleResult {
    title: string;
    score: number;
    method: string;
    why: string;
}

const titlePresets = [
    { label: "🎮 Gaming", topic: "Minecraft 100 Days Hardcore Survival on an Isolated Island", videoType: "challenge", tone: "dramatic" },
    { label: "💻 Tech", topic: "M4 MacBook Pro Honest Review: 30 Days Later", videoType: "review", tone: "curiosity" },
    { label: "💰 Finance", topic: "How I Built a $10,000/Month Passive Income Stream from Scratch", videoType: "tutorial", tone: "storytelling" },
    { label: "🏋️ Fitness", topic: "15-Minute Daily Morning Routine That Fixed My Posture", videoType: "tutorial", tone: "educational" },
    { label: "🎬 Vlog", topic: "I Traveled Across Japan with Only $50 and a Backpack", videoType: "vlog", tone: "entertaining" },
];

function TitleGeneratorSearchSync({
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

export default function TitleGenerator() {
    const [topic, setTopic] = useState("");
    const handleSyncTopic = useCallback((nextTopic: string) => {
        setTopic(nextTopic);
    }, []);

    const [tone, setTone] = useState("casual");
    const [language, setLanguage] = useState("english");
    const [videoType, setVideoType] = useState("tutorial");
    const [targetAudience, setTargetAudience] = useState("general");

    const [titles, setTitles] = useState<TitleResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [savedSet, setSavedSet] = useState<Set<string>>(new Set());
    const [activePreset, setActivePreset] = useState<string | null>(null);

    // Usage tracking
    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { downloadCsv, downloadText } = useExport();
    const { pack, saveTitleVariant, saveTitleVariantsBatch } = useVideoPack();

    const handleSave = async (title: string) => {
        // Save to History (Cloud + Local Fallback)
        try {
            // Find full object if possible for richer history, otherwise just title
            const richData = titles.find(t => t.title === title);
            await saveHistory('youtube-title-generator', richData || { title });
        } catch (error) {
            console.error("Failed to save to history:", error);
        }

        setSavedSet(prev => new Set(prev).add(title));
    };

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter a video topic");
            return;
        }

        if (!checkLimit("youtube-title-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setTitles([]);

        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "title-generator",
                    topic,
                    tone: toneOptions.find(t => t.value === tone)?.label,
                    language: languageOptions.find(l => l.value === language)?.label,
                    videoType: videoTypeOptions.find(t => t.value === videoType)?.label,
                    targetAudience: audienceOptions.find(a => a.value === targetAudience)?.label,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    (data && typeof data.error === "string" && data.error.trim()) ||
                        (data && typeof data.message === "string" && data.message.trim()) ||
                        `Failed to generate titles (${response.status}). Please try again.`,
                );
                return;
            }

            let rawParsed: unknown = null;

            try {
                if (Array.isArray(data.result)) {
                    rawParsed = data.result;
                } else if (typeof data.result === "string") {
                    let resultStr = data.result.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
                    if (resultStr) {
                        try {
                            rawParsed = JSON.parse(resultStr);
                        } catch {
                            const arrayMatch = resultStr.match(/\[[\s\S]*\]/);
                            if (arrayMatch) {
                                resultStr = arrayMatch[0];
                                rawParsed = JSON.parse(resultStr);
                            } else {
                                throw new Error("Unparseable title result");
                            }
                        }
                    }
                }
            } catch {
                setError("Failed to parse results. Please try again.");
                return;
            }

            if (!Array.isArray(rawParsed)) {
                setError("Invalid data format received.");
                return;
            }

            const parsedTitles: TitleResult[] = rawParsed
                .map((entry): TitleResult | null => {
                    if (typeof entry === "string") {
                        const titleText = entry.trim();
                        if (!titleText) return null;
                        return {
                            title: titleText,
                            score: 85,
                            method: "Classic",
                            why: "Standard AI generation",
                        };
                    }
                    if (entry && typeof entry === "object") {
                        const obj = entry as Record<string, unknown>;
                        const titleText = typeof obj.title === "string" ? obj.title.trim() : "";
                        if (!titleText) return null;
                        const numericScore = Number(obj.score);
                        const score = Number.isFinite(numericScore)
                            ? Math.max(0, Math.min(100, Math.round(numericScore)))
                            : 85;
                        const method =
                            typeof obj.method === "string" && obj.method.trim()
                                ? obj.method.trim()
                                : "Classic";
                        const why =
                            typeof obj.why === "string" && obj.why.trim()
                                ? obj.why.trim()
                                : "Optimized for CTR";
                        return { title: titleText, score, method, why };
                    }
                    return null;
                })
                .filter((item): item is TitleResult => item !== null);

            if (parsedTitles.length === 0) {
                setError("No valid titles were returned. Please try again.");
                return;
            }

            setTitles(parsedTitles);

            // Success! Track usage strictly after validated non-empty titles
            increment("youtube-title-generator");

            // Auto-save the first result to history without failing the UI on storage errors
            try {
                await saveHistory('youtube-title-generator', parsedTitles[0]);
            } catch (historyErr) {
                console.error("Failed to save to history:", historyErr);
            }
        } catch (err) {
            console.error("Generation error:", err);
            setError("Failed to generate titles. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const allTitlesText = titles.map(t => t.title).join("\n");

    const handleDownloadCSV = () => {
        const csv = generateCSV(
            titles.map((t) => ({
                Title: t.title,
                "Viral Score": t.score,
                Strategy: t.method,
                "Why It Works": t.why,
            })),
            ["Title", "Viral Score", "Strategy", "Why It Works"],
        );
        downloadCsv(
            `youtube-titles-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.csv`,
            csv,
        );
    };

    const handleDownloadTXT = () => {
        downloadText(
            `youtube-titles-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "export"}.txt`,
            allTitlesText,
        );
    };

    return (
        <ToolPageLayout
            title="Professional YouTube Title Generator"
            slug="youtube-title-generator"
            description="Generate data-backed, high-CTR titles with Viral Scores and Analysis."
        >
            <div className="space-y-8">
                <Suspense fallback={null}>
                    <TitleGeneratorSearchSync onSyncTopic={handleSyncTopic} />
                </Suspense>
                <UsageBanner type="ai" toolSlug="youtube-title-generator" />
                <LimitReachedModal
                    isOpen={!!limitReachedTool}
                    onClose={closeLimitModal}
                    toolSlug={limitReachedTool}
                />

                {/* Pro Input Section */}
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
                                    options={titlePresets.map((preset, i) => ({
                                        id: `preset-${i}`,
                                        label: preset.label.replace(/^\S+\s/, ""),
                                        icon: preset.label.match(/^\S+/)?.[0],
                                    }))}
                                    activeId={activePreset}
                                    onSelect={(id) => {
                                        const preset = titlePresets[Number(id.replace("preset-", ""))];
                                        if (!preset) return;
                                        setActivePreset(id);
                                        setTopic(preset.topic);
                                        setVideoType(preset.videoType);
                                        setTone(preset.tone);
                                    }}
                                />
                            </div>
                            <Input
                                label="Video Topic (Be Specific)"
                                placeholder="e.g., how to fix a leaky faucet without tools"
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
                                label="Video Type"
                                options={videoTypeOptions}
                                value={videoType}
                                onChange={(e) => setVideoType(e.target.value)}
                                icon={<FaVideo />}
                            />
                            <Select
                                label="Target Audience"
                                options={audienceOptions}
                                value={targetAudience}
                                onChange={(e) => setTargetAudience(e.target.value)}
                                icon={<FaUsers />}
                            />
                        </div>

                        <div className="space-y-4">
                            <Select
                                label="Tone Strategy"
                                options={toneOptions}
                                value={tone}
                                onChange={(e) => setTone(e.target.value)}
                                icon={<FaMagic />}
                            />
                            <Select
                                label="Language"
                                options={languageOptions}
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                            />
                        </div>
                    </div>

                    <Button type="submit" isLoading={loading} disabled={loading} className="w-full py-4 text-lg">
                        <FaMagic className="mr-2" />
                        {loading ? "Analyzing Viral Patterns..." : "Generate Professional Titles"}
                    </Button>

                </form>

                {/* Error Display */}
                {error && <ErrorNotice message={error} onRetry={() => setError("")} />}

                {/* Loading State */}
                {loading && (
                    <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
                        <div className="inline-block relative">
                            <div className="w-16 h-16 rounded-full border-4 border-red-100 border-t-emerald-500 animate-spin" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <FaMagic className="text-emerald-500 animate-pulse" />
                            </div>
                        </div>
                        <p className="text-slate-600 text-lg">Analyzing 1,000+ viral titles...</p>
                    </div>
                )}

                {/* Empty state before first run */}
                {!loading && !error && titles.length === 0 && (
                    <ToolEmptyState
                        title="AI-scored titles will appear here"
                        description="Enter a topic above or tap a quick preset, then generate titles scored for curiosity, clarity and click-through."
                    />
                )}

                {/* Results Section - List Layout */}
                <div className="space-y-4">
                    {titles.length > 0 && !loading && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-slate-50 border border-slate-200 rounded-2xl shadow-sm">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <FaFire className="text-orange-500" /> Generated Titles ({titles.length})
                            </h3>
                            <div className="flex flex-wrap items-center gap-2">
                                <SaveToVideoPackButton
                                    compact
                                    label="Save All to Pack"
                                    savedLabel="All Saved"
                                    toastMessage={`Saved ${titles.length} title variants to Active Video Pack!`}
                                    onSave={() => saveTitleVariantsBatch(titles.map((t) => t.title), topic)}
                                    isAlreadySaved={titles.length > 0 && titles.every((t) => pack.titleVariants.includes(t.title))}
                                />
                                <CopyButton text={allTitlesText} variant="button" label="Copy All" />
                                <button
                                    type="button"
                                    onClick={handleDownloadCSV}
                                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm"
                                    title="Download titles as CSV"
                                >
                                    <FaDownload className="text-[11px]" />
                                    <span>CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadTXT}
                                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm"
                                    title="Download titles as Plain Text"
                                >
                                    <FaFileAlt className="text-[11px]" />
                                    <span>TXT</span>
                                </button>
                            </div>
                        </div>
                    )}

                    <AnimatePresence>
                        {titles.map((item, i) => {
                            const isSaved = savedSet.has(item.title);
                            const titleLen = item.title.length;
                            return (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.05 }}
                                    className="bg-white rounded-2xl p-5 border border-slate-200 hover:shadow-lg hover:border-purple-200 transition-all group relative overflow-hidden"
                                >
                                    <div className="flex flex-col md:flex-row gap-5 items-start">

                                        {/* Score Badge */}
                                        <div className="flex-shrink-0 flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200">
                                            <span className={`text-xl font-black ${item.score >= 90 ? "text-emerald-600" :
                                                item.score >= 80 ? "text-blue-600" : "text-amber-600"
                                                }`}>
                                                {item.score}
                                            </span>
                                            <span className="text-[11px] uppercase font-bold text-slate-600">Score</span>
                                        </div>

                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-start justify-between gap-3">
                                                <h4 className="text-lg font-bold text-slate-900 pr-8 leading-snug">
                                                    {item.title}
                                                </h4>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                                <span className="px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 font-medium flex items-center gap-1.5 border border-purple-200">
                                                    <FaBullseye className="text-xs" /> {item.method}
                                                </span>
                                                <span className={`px-2.5 py-1 rounded-md font-semibold ${titleLen <= 60 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                                    {titleLen} chars {titleLen <= 60 ? '✓ Mobile Safe' : '⚠ Truncates on Mobile'}
                                                </span>
                                                <span className="text-slate-600 border-l border-slate-200 pl-2">
                                                    {item.why}
                                                </span>
                                            </div>

                                            {titleLen > 55 && (
                                                <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                                                    <strong className="text-slate-700">Mobile 55ch preview:</strong> &ldquo;{item.title.slice(0, 54).trimEnd()}…&rdquo;
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 md:self-center">
                                            <Link
                                                href={`/tools/youtube-title-ab-tester?titleA=${encodeURIComponent(item.title)}`}
                                                className="px-2.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-all font-bold text-xs"
                                                title="Compare against competing titles in A/B/C Simulator"
                                            >
                                                Test A/B/C →
                                            </Link>
                                            <SaveToVideoPackButton
                                                compact
                                                toastMessage="Title saved to Active Video Pack!"
                                                isAlreadySaved={pack.titleVariants.includes(item.title)}
                                                onSave={() =>
                                                    saveTitleVariant(item.title, {
                                                        select: true,
                                                        topic,
                                                    })
                                                }
                                            />
                                            <Link
                                                href={`/tools/youtube-description-generator?topic=${encodeURIComponent(item.title)}`}
                                                className="p-2 rounded-xl bg-purple-50 text-purple-600 hover:bg-purple-100 transition-all font-medium text-sm flex items-center gap-2"
                                                title="Write SEO Description"
                                            >
                                                <FaPen /> Write Desc
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => handleSave(item.title)}
                                                disabled={isSaved}
                                                className={`cursor-pointer p-2 rounded-xl transition-all disabled:cursor-default ${isSaved
                                                    ? "bg-amber-50 text-amber-500"
                                                    : "bg-slate-50 text-slate-600 hover:text-amber-500 hover:bg-amber-50"
                                                    }`}
                                                title="Save Title"
                                                aria-label={isSaved ? "Saved Title" : "Save Title"}
                                            >
                                                {isSaved ? <FaStar /> : <FaRegStar />}
                                            </button>
                                            <CopyButton text={item.title} variant="icon" />
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>

                    {titles.length > 0 && !loading && (
                        <WorkflowBridgeCard
                            subtitle={`Pre-fill "${titles[0]?.title || topic}" directly into your description, tags, opening hook & 3-way A/B test suite:`}
                            actions={[
                                {
                                    href: `/tools/ab-packaging-studio?topic=${encodeURIComponent(titles[0]?.title || topic)}`,
                                    label: "Create 3 A/B Thumbnail Concepts",
                                    description: "Build Curiosity, Outcome & Contrarian thumbnails paired with this headline.",
                                },
                                {
                                    href: `/tools/hook-auditor?title=${encodeURIComponent(titles[0]?.title || topic)}`,
                                    label: "Audit Your First 30s Hook",
                                    description: "Verify sentence-1 confirms the click promise set by this title.",
                                },
                                {
                                    href: `/tools/youtube-tag-generator?topic=${encodeURIComponent(titles[0]?.title || topic)}`,
                                    label: "Generate SEO Tags & Description",
                                    description: "Auto-fills your winning title straight into the SEO tag generator.",
                                },
                            ]}
                        />
                    )}
                </div>
                <CreatorSoftwareCard defaultCategory="seo" />
            </div>
        </ToolPageLayout>
    );
}
