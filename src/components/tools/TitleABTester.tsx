"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";

import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaBalanceScale } from "react-icons/fa";
import { safeJSONParse } from "@/lib/utils";
import { saveHistory } from "@/lib/history";

// Interfaces
interface TitleMetrics {
    score: number;
    ctr_prediction: string;
    impulse_rating: "High" | "Medium" | "Low";
    strengths: string[];
    weaknesses: string[];
}

interface TitleAnalysis {
    winner: "A" | "B";
    confidence: number;
    analysis: string;
    titleA: TitleMetrics;
    titleB: TitleMetrics;
}

// Constants



const AB_TITLE_PRESETS = [
    {
        label: "🏥 Health / Habit",
        titleA: "I Quit Sugar for 30 Days",
        titleB: "The Truth About Sugar (What Happens After 30 Days)",
        context: "Health & self-improvement beginners",
    },
    {
        label: "💻 Tech Review",
        titleA: "MacBook Pro M4 Review",
        titleB: "I Replaced My Desktop With the M4 MacBook Pro for 30 Days",
        context: "Creative pros & developers",
    },
    {
        label: "💰 Investing",
        titleA: "How to Invest $1,000 in 2027",
        titleB: "Stop Making This $1,000 Investing Mistake in 2027",
        context: "Young retail investors",
    },
];

function parseFiniteNumber(val: unknown): number | null {
    if (typeof val === "number") {
        return Number.isFinite(val) ? val : null;
    }
    if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) return null;
        const parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

function isValidMetricsInput(raw: unknown): raw is Record<string, unknown> {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const obj = raw as Record<string, unknown>;
    const hasScore = parseFiniteNumber(obj.score) !== null;
    const hasCtr = typeof obj.ctr_prediction === "string" && obj.ctr_prediction.trim().length > 0;
    return hasScore || hasCtr;
}

function normalizeMetrics(raw: Record<string, unknown>, fallbackScore: number): TitleMetrics {
    const rating = raw.impulse_rating === "High" || raw.impulse_rating === "Medium" || raw.impulse_rating === "Low"
        ? raw.impulse_rating
        : "Medium";
    const parsedScore = parseFiniteNumber(raw.score);
    return {
        score: parsedScore !== null ? Math.max(0, Math.min(100, Math.round(parsedScore))) : fallbackScore,
        ctr_prediction: typeof raw.ctr_prediction === "string" && raw.ctr_prediction.trim() ? raw.ctr_prediction.trim() : "6.4%",
        impulse_rating: rating,
        strengths: Array.isArray(raw.strengths) ? raw.strengths.filter((s): s is string => typeof s === "string") : [],
        weaknesses: Array.isArray(raw.weaknesses) ? raw.weaknesses.filter((s): s is string => typeof s === "string") : [],
    };
}

function normalizeTitleAnalysis(raw: unknown): TitleAnalysis | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    if (obj.winner !== "A" && obj.winner !== "B") return null;
    if (!isValidMetricsInput(obj.titleA) || !isValidMetricsInput(obj.titleB)) return null;

    const parsedConfidence = parseFiniteNumber(obj.confidence);
    return {
        winner: obj.winner,
        confidence: parsedConfidence !== null ? Math.max(50, Math.min(99, Math.round(parsedConfidence))) : 76,
        analysis: typeof obj.analysis === "string" && obj.analysis.trim() ? obj.analysis.trim() : "Comparison completed based on curiosity tension and click specificity.",
        titleA: normalizeMetrics(obj.titleA, 78),
        titleB: normalizeMetrics(obj.titleB, 74),
    };
}

function parseTitleAnalysisResponse(raw: unknown): TitleAnalysis | null {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        return normalizeTitleAnalysis(raw);
    }
    if (typeof raw !== "string") return null;

    const direct = safeJSONParse<unknown>(raw, null);
    const normalizedDirect = normalizeTitleAnalysis(direct);
    if (normalizedDirect) return normalizedDirect;

    const cleaned = raw
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();

    for (let start = 0; start < cleaned.length; start++) {
        if (cleaned[start] !== "{") continue;

        let depth = 0;
        let inString = false;
        let escaped = false;

        for (let i = start; i < cleaned.length; i++) {
            const cur = cleaned[i];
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
            } else if (cur === "{") {
                depth++;
            } else if (cur === "}") {
                depth--;
                if (depth < 0) break;
                if (depth === 0) {
                    try {
                        const candidate: unknown = JSON.parse(cleaned.slice(start, i + 1));
                        const normalized = normalizeTitleAnalysis(candidate);
                        if (normalized) return normalized;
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

export default function TitleABTester() {
    const [titleA, setTitleA] = useState("");
    const [titleB, setTitleB] = useState("");
    const [context, setContext] = useState("");
    const [result, setResult] = useState<TitleAnalysis | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const handleAnalyze = async () => {
        if (!titleA.trim() || !titleB.trim()) {
            setError("Enter both Title Option A and Title Option B to run the comparison.");
            return;
        }

        if (!checkLimit("youtube-title-ab-tester")) {
            return;
        }

        setError("");
        setResult(null);
        setLoading(true);
        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "title-ab-tester",
                    titleA,
                    titleB,
                    context: context || undefined,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(data?.error || "Failed to analyze titles. Please try again.");
                return;
            }

            const parsed = parseTitleAnalysisResponse(data.result);
            if (!parsed) {
                setError("AI returned an unexpected comparison format. Please try again.");
                return;
            }

            // Success! Increment usage
            increment("youtube-title-ab-tester");
            setResult(parsed);

            // Save to Cloud History
            try {
                await saveHistory('youtube-title-ab-tester', {
                    titleA,
                    titleB,
                    context,
                    result: parsed
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }
        } catch (error) {
            console.error("Analysis error:", error);
            setError("Network error while simulating clicks. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <ToolPageLayout
            title="AI Title Click Simulator"
            slug="youtube-title-ab-tester"
            description="Predict the winner before you publish. Simulate 1,000 keyword impressions."
        >
            <div className="space-y-8">
                <UsageBanner type="ai" toolSlug="youtube-title-ab-tester" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleAnalyze();
                    }}
                    className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6"
                >
                    <PresetPills
                        label="Load sample A/B test pair"
                        options={AB_TITLE_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = AB_TITLE_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setTitleA(preset.titleA);
                            setTitleB(preset.titleB);
                            setContext(preset.context);
                            setError("");
                        }}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Input
                            label="Title Option A"
                            placeholder="e.g., I Quit Sugar for 30 Days"
                            value={titleA}
                            onChange={(e) => {
                                setTitleA(e.target.value);
                                setActivePreset(null);
                            }}
                        />
                        <Input
                            label="Title Option B"
                            placeholder="e.g., The Truth About Sugar (Withdrawal Symptoms)"
                            value={titleB}
                            onChange={(e) => {
                                setTitleB(e.target.value);
                                setActivePreset(null);
                            }}
                        />
                    </div>
                    <div>
                        <Input
                            label="Target Audience / Context (Optional)"
                            placeholder="e.g., Health conscious people, skeptics, beginners"
                            value={context}
                            onChange={(e) => setContext(e.target.value)}
                        />
                    </div>

                    <Button type="submit" isLoading={loading} className="w-full text-lg py-4">
                        {loading ? "Running Click Simulation..." : "Run 1,000-Impression Simulation"}
                    </Button>
                </form>

                {error && (
                    <ErrorNotice message={error} onRetry={() => void handleAnalyze()} />
                )}


                {/* Results Section */}
                {result && (
                    <div className="space-y-8 animate-fade-in">

                        {/* Winner Banner */}
                        <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 to-indigo-600 rounded-3xl p-8 text-white shadow-xl text-center">
                            <div className="absolute inset-0 bg-white/10 opacity-20"></div>
                            <div className="relative z-10">
                                <div className="inline-block bg-white/20 backdrop-blur-md rounded-full px-4 py-1 text-sm font-semibold mb-4">
                                    AI CONFIDENCE: {result.confidence}%
                                </div>
                                <h3 className="text-3xl font-bold mb-2">
                                    Title {result.winner} is the Likely Winner
                                </h3>
                                <p className="text-blue-100 text-lg max-w-2xl mx-auto">
                                    {result.analysis}
                                </p>
                                <div className="mt-5 flex justify-center">
                                    <CopyButton
                                        text={result.winner === "B" ? titleB : titleA}
                                        variant="button"
                                        label="Copy Winning Title"
                                        className="bg-white text-indigo-700 hover:bg-blue-50 border-white/80"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Comparison Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Card A */}
                            <div className={`rounded-2xl border-4 ${result.winner === 'A' ? 'border-emerald-500 shadow-emerald-200/70 shadow-lg bg-white' : 'border-slate-200 bg-slate-50'}`}>
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <span className={`text-sm font-bold px-3 py-1 rounded-full ${result.winner === 'A' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                                            OPTION A
                                        </span>
                                        <span className="font-mono text-sm text-slate-600">
                                            Impulse: <span className="font-bold text-slate-900">{result.titleA.impulse_rating}</span>
                                        </span>
                                    </div>
                                    <h4 className="text-xl font-bold text-slate-900 mb-6 leading-relaxed">
                                        {titleA}
                                    </h4>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-2 gap-4 mb-6">
                                        <div className="bg-white p-3 rounded-xl border border-slate-200">
                                            <p className="text-xs text-slate-600 mb-1">Viral Score</p>
                                            <p className="text-2xl font-bold text-blue-600">{result.titleA.score}</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-slate-200">
                                            <p className="text-xs text-slate-600 mb-1">Proj. CTR</p>
                                            <p className="text-2xl font-bold text-purple-600">{result.titleA.ctr_prediction}</p>
                                        </div>
                                    </div>

                                    {/* Lists */}
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-sm font-semibold text-emerald-700 mb-2 flex items-center">
                                                <FaBalanceScale className="mr-2" /> Strengths
                                            </p>
                                            <ul className="text-sm space-y-1 text-slate-700">
                                                {result.titleA.strengths.map((s, i) => (
                                                    <li key={i} className="flex items-start">
                                                        <span className="mr-2">•</span> {s}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-rose-600 mb-2">Weaknesses</p>
                                            <ul className="text-sm space-y-1 text-slate-600">
                                                {result.titleA.weaknesses.map((w, i) => (
                                                    <li key={i} className="flex items-start">
                                                        <span className="mr-2">•</span> {w}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Card B */}
                            <div className={`rounded-2xl border-4 ${result.winner === 'B' ? 'border-emerald-500 shadow-emerald-200/70 shadow-lg bg-white' : 'border-slate-200 bg-slate-50'}`}>
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <span className={`text-sm font-bold px-3 py-1 rounded-full ${result.winner === 'B' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                                            OPTION B
                                        </span>
                                        <span className="font-mono text-sm text-slate-600">
                                            Impulse: <span className="font-bold text-slate-900">{result.titleB.impulse_rating}</span>
                                        </span>
                                    </div>
                                    <h4 className="text-xl font-bold text-slate-900 mb-6 leading-relaxed">
                                        {titleB}
                                    </h4>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-2 gap-4 mb-6">
                                        <div className="bg-white p-3 rounded-xl border border-slate-200">
                                            <p className="text-xs text-slate-600 mb-1">Viral Score</p>
                                            <p className="text-2xl font-bold text-blue-600">{result.titleB.score}</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-slate-200">
                                            <p className="text-xs text-slate-600 mb-1">Proj. CTR</p>
                                            <p className="text-2xl font-bold text-purple-600">{result.titleB.ctr_prediction}</p>
                                        </div>
                                    </div>

                                    {/* Lists */}
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-sm font-semibold text-emerald-700 mb-2 flex items-center">
                                                <FaBalanceScale className="mr-2" /> Strengths
                                            </p>
                                            <ul className="text-sm space-y-1 text-slate-700">
                                                {result.titleB.strengths.map((s, i) => (
                                                    <li key={i} className="flex items-start">
                                                        <span className="mr-2">•</span> {s}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-rose-600 mb-2">Weaknesses</p>
                                            <ul className="text-sm space-y-1 text-slate-600">
                                                {result.titleB.weaknesses.map((w, i) => (
                                                    <li key={i} className="flex items-start">
                                                        <span className="mr-2">•</span> {w}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Pair your winning title with 3 matching thumbnail concepts for YouTube Studio Test & Compare."
                            actions={[
                                {
                                    href: `/tools/ab-packaging-studio?topic=${encodeURIComponent(result.winner === "B" ? titleB : titleA)}`,
                                    label: "Design Matching Thumbnail Pairs",
                                    description: "Generate 3 psychological thumbnail + text-overlay variants in A/B Packaging Studio.",
                                },
                                {
                                    href: `/tools/hook-auditor?title=${encodeURIComponent(result.winner === "B" ? titleB : titleA)}`,
                                    label: "Audit Opening 30s Hook",
                                    description: "Check whether your intro script delivers immediately on this winning title.",
                                },
                            ]}
                        />
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
