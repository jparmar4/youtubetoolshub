"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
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
import { FaMagic, FaStar, FaRegStar, FaLightbulb, FaChartLine, FaImage, FaTrophy, FaLayerGroup } from "react-icons/fa";
import { saveHistory } from "@/lib/history";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import IdeaRoiPrioritizer from "@/components/tools/IdeaRoiPrioritizer";

const levelOptions = [
    { value: "beginner", label: "Beginner Audience" },
    { value: "intermediate", label: "Intermediate Audience" },
    { value: "advanced", label: "Advanced / Expert Audience" },
];

const channelSizeOptions = [
    { value: "starting", label: "Just Starting (0 - 1k Subs)" },
    { value: "growing", label: "Growing (1k - 10k Subs)" },
    { value: "established", label: "Established (10k - 100k Subs)" },
    { value: "big", label: "Big Creator (100k+ Subs)" },
];

const goalOptions = [
    { value: "views", label: "Get More Views (Viral)" },
    { value: "subs", label: "Get Subscribers (Community)" },
    { value: "search", label: "Rank in Search (Evergreen)" },
    { value: "money", label: "Make Money (Sales/Sponsors)" },
];

const ideaPresets = [
    { label: "🤖 AI & Coding", niche: "AI Tools and Web Development Coding Tutorials", level: "beginner", goal: "views" },
    { label: "💰 Personal Finance", niche: "Passive Income, Dividend Stocks & Real Estate for Beginners", level: "intermediate", goal: "money" },
    { label: "🚀 Desk Setup & Tech", niche: "Minimalist Desk Setups and Productivity Gear", level: "intermediate", goal: "search" },
    { label: "🍕 Food & Cooking", niche: "15-Minute One-Pot Meals for Busy Professionals", level: "beginner", goal: "views" },
];

interface VideoIdea {
    title: string;
    concept: string;
    score: number;
    difficulty: string;
    angle: string;
    thumbnail_concept: string;
}

function extractJsonArray(text: string): unknown[] | null {
    try {
        const direct: unknown = JSON.parse(text);
        return Array.isArray(direct) ? direct : null;
    } catch {
        // Fallback: scan balanced JSON array blocks (skipping prose brackets like "[1]")
    }

    for (let start = 0; start < text.length; start++) {
        if (text[start] !== "[") continue;

        const stack: string[] = [];
        let inString = false;
        let escaped = false;

        for (let i = start; i < text.length; i++) {
            const cur = text[i];
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (cur === "\\") {
                    escaped = true;
                } else if (cur === '"') {
                    inString = false;
                }
                continue;
            }
            if (cur === '"') {
                inString = true;
            } else if (cur === "{" || cur === "[") {
                stack.push(cur === "{" ? "}" : "]");
            } else if (cur === "}" || cur === "]") {
                const expected = stack.pop();
                if (cur !== expected) {
                    break;
                }
                if (stack.length === 0) {
                    try {
                        const candidate: unknown = JSON.parse(text.slice(start, i + 1));
                        if (
                            Array.isArray(candidate) &&
                            candidate.some((item) => typeof item === "object" && item !== null && !Array.isArray(item))
                        ) {
                            return candidate;
                        }
                    } catch {
                        // Continue scanning later candidates
                    }
                    break;
                }
            }
        }
    }

    return null;
}

function VideoIdeasSearchSync({
    onSyncTopic,
}: {
    onSyncTopic: (topic: string) => void;
}) {
    const searchParams = useSearchParams();
    const urlTopic = searchParams.get("topic") || searchParams.get("niche") || "";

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

export default function VideoIdeasGenerator() {
    const [workspaceMode, setWorkspaceMode] = useState<"ai" | "roi">("ai");
    const [niche, setNiche] = useState("");
    const handleSyncTopic = useCallback((nextTopic: string) => {
        setNiche(nextTopic);
    }, []);

    const [level, setLevel] = useState("beginner");
    const [channelSize, setChannelSize] = useState("starting");
    const [contentGoal, setContentGoal] = useState("views");

    const [ideas, setIdeas] = useState<VideoIdea[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [savedSet, setSavedSet] = useState<Set<string>>(new Set());
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, saveIdea } = useVideoPack();

    const handleSave = async (idea: VideoIdea) => {
        // Save to Cloud History (falls back to localStorage for guests)
        try {
            await saveHistory("youtube-video-ideas-generator", {
                title: idea.title,
                concept: idea.concept,
                score: idea.score,
                difficulty: idea.difficulty,
                angle: idea.angle,
                thumbnail_concept: idea.thumbnail_concept,
            });
            setSavedSet((prev) => new Set(prev).add(idea.title));
        } catch (histError) {
            console.error("Failed to save to cloud history:", histError);
        }
    };

    const handleGenerate = async () => {
        if (!niche.trim()) {
            setError("Please enter your niche");
            return;
        }

        if (!checkLimit("youtube-video-ideas-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setIdeas([]);

        let timeoutId: ReturnType<typeof setTimeout> | undefined;

        try {
            const controller = new AbortController();
            timeoutId = setTimeout(() => controller.abort(), 45000);

            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "video-ideas",
                    niche: niche.trim(),
                    level: levelOptions.find(l => l.value === level)?.label,
                    channelSize: channelSizeOptions.find(c => c.value === channelSize)?.label,
                    contentGoal: goalOptions.find(g => g.value === contentGoal)?.label,
                }),
                signal: controller.signal,
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(data?.error || "Failed to generate ideas. Please try again.");
                return;
            }

            const rawResult = typeof data.result === "string"
                ? data.result
                : Array.isArray(data.result)
                    ? JSON.stringify(data.result)
                    : "";
            const cleaned = rawResult.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();

            const parsed = extractJsonArray(cleaned);
            if (!parsed) {
                console.error("JSON Parse Error: could not extract ideas array from result:", cleaned);
                setError("Failed to process AI response. Please try again.");
                return;
            }

            const normalized: VideoIdea[] = parsed
                .map((item: unknown) => {
                    const obj = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
                    const title = typeof obj.title === "string" ? obj.title.trim() : "";
                    const concept = typeof obj.concept === "string" ? obj.concept.trim() : "";
                    const rawScore = Number(obj.score);
                    const score = Number.isFinite(rawScore)
                        ? Math.min(100, Math.max(0, Math.round(rawScore)))
                        : 80;
                    return {
                        title,
                        concept,
                        score,
                        difficulty: typeof obj.difficulty === "string" && obj.difficulty.trim() ? obj.difficulty.trim() : "Medium",
                        angle: typeof obj.angle === "string" && obj.angle.trim() ? obj.angle.trim() : "Strategic",
                        thumbnail_concept: typeof obj.thumbnail_concept === "string" && obj.thumbnail_concept.trim()
                            ? obj.thumbnail_concept.trim()
                            : "Descriptive visual relating to title.",
                    };
                })
                .filter((idea) => idea.title.length > 0 && idea.concept.length > 0);

            if (normalized.length === 0) {
                setError("AI did not return any valid video ideas. Please try again.");
                return;
            }

            setIdeas(normalized);
            // Increment strictly AFTER verified non-empty parsing
            increment("youtube-video-ideas-generator");

            // Auto-save the first result or summary to history
            try {
                await saveHistory("youtube-video-ideas-generator", {
                    title: normalized[0].title,
                    concept: normalized[0].concept,
                    score: normalized[0].score,
                    difficulty: normalized[0].difficulty,
                    angle: normalized[0].angle,
                    thumbnail_concept: normalized[0].thumbnail_concept,
                });
            } catch (histErr) {
                console.error("Failed to auto-save history:", histErr);
            }

        } catch (err) {
            console.error("Generation error:", err);
            setError(
                err instanceof Error && err.name === "AbortError"
                    ? "Request timed out. Please try again."
                    : "Failed to generate ideas. Please try again."
            );
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
            setLoading(false);
        }
    };

    const allIdeasText = ideas.map((idea, i) => `${i + 1}. ${idea.title}\nConcept: ${idea.concept}`).join("\n\n");

    return (
        <ToolPageLayout
            title="Strategic Video Ideas Generator"
            slug="youtube-video-ideas-generator"
            description="Get proven video concepts tailored to your channel size and growth goals."
        >
        <div className="space-y-8">
                <Suspense fallback={null}>
                    <VideoIdeasSearchSync onSyncTopic={handleSyncTopic} />
                </Suspense>

                {/* Mode Switcher: AI Idea Generator vs Live SERP x RPM Dollar ROI Matrix */}
                <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200 w-fit">
                    <button
                        type="button"
                        onClick={() => setWorkspaceMode("ai")}
                        className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                            workspaceMode === "ai"
                                ? "bg-purple-600 text-white shadow-sm"
                                : "text-slate-700 hover:text-slate-900"
                        }`}
                    >
                        ✨ AI Idea Generator
                    </button>
                    <button
                        type="button"
                        onClick={() => setWorkspaceMode("roi")}
                        className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                            workspaceMode === "roi"
                                ? "bg-emerald-600 text-white shadow-sm"
                                : "text-slate-700 hover:text-slate-900"
                        }`}
                    >
                        💰 What Should I Film Next? (SERP × RPM ROI)
                    </button>
                </div>

                {workspaceMode === "roi" ? (
                    <IdeaRoiPrioritizer />
                ) : (
                <>
                <UsageBanner type="ai" toolSlug="youtube-video-ideas-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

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
                                    options={ideaPresets.map((preset, i) => ({
                                        id: `preset-${i}`,
                                        label: preset.label.replace(/^\S+\s/, ""),
                                        icon: preset.label.match(/^\S+/)?.[0],
                                    }))}
                                    activeId={activePreset}
                                    onSelect={(id) => {
                                        const preset = ideaPresets[Number(id.replace("preset-", ""))];
                                        if (!preset) return;
                                        setActivePreset(id);
                                        setNiche(preset.niche);
                                        setLevel(preset.level);
                                        setContentGoal(preset.goal);
                                    }}
                                />
                            </div>
                            <Input
                                label="Your Niche (Be Specific)"
                                placeholder="e.g., Sustainable tech reviews, Vegan meal prep for students"
                                value={niche}
                                onChange={(e) => {
                                    setNiche(e.target.value);
                                    setActivePreset(null);
                                }}
                                className="text-lg"
                            />
                        </div>

                        <div className="space-y-4">
                            <Select
                                label="Channel Size"
                                options={channelSizeOptions}
                                value={channelSize}
                                onChange={(e) => setChannelSize(e.target.value)}
                                icon={<FaChartLine />}
                            />
                            <Select
                                label="Audience Level"
                                options={levelOptions}
                                value={level}
                                onChange={(e) => setLevel(e.target.value)}
                                icon={<FaLayerGroup />}
                            />
                        </div>

                        <div className="space-y-4">
                            <Select
                                label="Primary Goal"
                                options={goalOptions}
                                value={contentGoal}
                                onChange={(e) => setContentGoal(e.target.value)}
                                icon={<FaTrophy />}
                            />
                        </div>
                    </div>

                    <Button type="submit" isLoading={loading} disabled={loading} className="w-full py-4 text-lg">
                        <FaMagic className="mr-2" />
                        {loading ? "Strategizing Concepts..." : "Generate Strategic Ideas"}
                    </Button>

                </form>

                {error && <ErrorNotice message={error} onRetry={() => void handleGenerate()} />}

                {loading && (
                    <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
                        <div className="inline-block relative">
                            <div className="w-16 h-16 rounded-full border-4 border-red-100 border-t-emerald-500 animate-spin" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <FaLightbulb className="text-emerald-500 animate-pulse" />
                            </div>
                        </div>
                        <p className="text-slate-600 text-lg">Brainstorming viral angles for your niche...</p>
                    </div>
                )}

                {/* Empty state before first run */}
                {!loading && !error && ideas.length === 0 && (
                    <ToolEmptyState
                        title="Strategic video ideas will appear here"
                        description="Enter your niche above or tap a quick preset — each idea includes a concept, difficulty rating, angle and thumbnail concept tuned to your channel size and goal."
                    />
                )}

                {/* Results - Card Layout */}
                <div className="space-y-6">
                    {ideas.length > 0 && !loading && (
                        <div className="flex items-center justify-between px-2">
                            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <FaLightbulb className="text-yellow-500" /> Best Strategy Matches
                            </h3>
                            <CopyButton text={allIdeasText} variant="button" label="Copy All Ideas" />
                        </div>
                    )}

                    <AnimatePresence>
                        {ideas.map((idea, i) => {
                            const isSaved = savedSet.has(idea.title);
                            return (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.1 }}
                                    className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-red-200 transition-all group relative overflow-hidden"
                                >
                                    <div className="flex flex-col md:flex-row gap-6">

                                        {/* Score Visual */}
                                        <div className="flex-shrink-0 flex flex-col items-center gap-3">
                                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 flex flex-col items-center justify-center">
                                                <span className={`text-xl font-black ${idea.score >= 90 ? "text-emerald-600" :
                                                    idea.score >= 80 ? "text-blue-600" : "text-amber-600"
                                                    }`}>
                                                    {idea.score}
                                                </span>
                                                <span className="text-[11px] uppercase font-bold text-slate-600">Score</span>
                                            </div>
                                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${idea.difficulty === 'Easy' ? 'bg-emerald-100 text-emerald-700' :
                                                idea.difficulty === 'Medium' ? 'bg-amber-100 text-amber-700' :
                                                    'bg-rose-100 text-rose-700'
                                                }`}>
                                                {idea.difficulty}
                                            </span>
                                        </div>

                                        <div className="flex-1 space-y-3">
                                            <div className="flex flex-wrap justify-between items-start gap-2">
                                                <div className="space-y-1">
                                                    <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">{idea.angle} Angle</span>
                                                    <h4 className="text-lg font-bold text-slate-900 leading-tight">
                                                        {idea.title}
                                                    </h4>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <SaveToVideoPackButton
                                                        compact
                                                        isAlreadySaved={pack.titleVariants.includes(idea.title)}
                                                        toastMessage="Video idea added to Active Video Pack!"
                                                        onSave={() =>
                                                            saveIdea({
                                                                title: idea.title,
                                                                topic: niche.trim() || idea.title,
                                                                thumbnailPrompt: idea.thumbnail_concept,
                                                                notes: `[${idea.angle} · Score ${idea.score}/100 · ${idea.difficulty}] ${idea.concept}`,
                                                            })
                                                        }
                                                    />
                                                    <Link
                                                        href={`/tools/youtube-title-generator?topic=${encodeURIComponent(idea.title)}`}
                                                        className="p-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all font-medium text-sm flex items-center gap-2"
                                                        title="Generate Optimized Titles"
                                                    >
                                                        <FaMagic /> Generate Titles
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSave(idea)}
                                                        disabled={isSaved}
                                                        className={`cursor-pointer p-2 rounded-xl transition-all disabled:cursor-default ${isSaved
                                                            ? "bg-amber-50 text-amber-500"
                                                            : "bg-slate-50 text-slate-600 hover:text-amber-500 hover:bg-amber-50"
                                                            }`}
                                                        title="Save Idea"
                                                        aria-label={isSaved ? "Saved Idea" : "Save Idea"}
                                                    >
                                                        {isSaved ? <FaStar /> : <FaRegStar />}
                                                    </button>
                                                    <CopyButton text={idea.title} variant="icon" />
                                                </div>
                                            </div>

                                            <p className="text-slate-600 text-sm">
                                                {idea.concept}
                                            </p>

                                            <div className="bg-slate-50 rounded-lg p-3 flex gap-3 items-start border border-slate-200">
                                                <FaImage className="text-slate-500 mt-1 flex-shrink-0" />
                                                <div>
                                                    <span className="text-xs font-bold text-slate-500 uppercase block mb-1">Thumbnail Concept</span>
                                                    <p className="text-sm text-slate-600 italic">
                                                        &quot;{idea.thumbnail_concept}&quot;
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
                </>
                )}
            </div>
        </ToolPageLayout>
    );
}
