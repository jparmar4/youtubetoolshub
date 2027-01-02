"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import RichAiOutput from "@/components/ui/RichAiOutput";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { useVideoPack } from "@/context/VideoPackContext";
import { FaMicrophone, FaPlay, FaSpinner } from "react-icons/fa";
import { safeJSONParse } from "@/lib/utils";
import { saveHistory } from "@/lib/history";

const INTRO_PRESETS = [
    { label: "🚀 Growth Tutorial", topic: "How to get your first 1,000 YouTube subscribers faster in 2027" },
    { label: "💻 Tech Teardown", topic: "I replaced my $2,500 MacBook Pro with a $499 Mini PC for 30 days" },
    { label: "💰 Finance Myth", topic: "Why keeping $20,000 in a savings account is silently costing you" },
];

function IntroSearchSync({ onSyncTopic }: { onSyncTopic: (t: string) => void }) {
    const sp = useSearchParams();
    const initial = sp.get("topic") || sp.get("title") || "";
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

const personalityOptions = [
    { value: "energetic", label: "Energetic & Excited" },
    { value: "calm", label: "Calm & Professional" },
    { value: "fun", label: "Fun & Playful" },
    { value: "serious", label: "Serious & Authoritative" },
    { value: "friendly", label: "Friendly & Relatable" },
    { value: "teacher", label: "Teacher & Educational" },
    { value: "storyteller", label: "Storyteller" },
    { value: "motivational", label: "Motivational & Inspiring" },
];

const lengthOptions = [
    { value: "10-15 seconds", label: "Short (10-15 sec)" },
    { value: "20-30 seconds", label: "Standard (20-30 sec)" },
    { value: "30-45 seconds", label: "Detailed (30-45 sec)" },
];

const structureOptions = [
    { value: "Standard Hook", label: "Standard Hook (H-C-P-T)" },
    { value: "Story Start", label: "Story Start (Transformation)" },
    { value: "Cold Open", label: "Cold Open (Immediate Action)" },
    { value: "Controversial", label: "Controversial (Pattern Interrupt)" },
];

interface ScriptResult {
    hook: string;
    context: string;
    promise: string;
    transition: string;
}

export default function IntroScriptGenerator() {
    const [topic, setTopic] = useState("");
    const handleSyncTopic = useCallback((t: string) => setTopic(t), []);
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [personality, setPersonality] = useState("energetic");
    const [length, setLength] = useState("10-15 seconds");
    const [structure, setStructure] = useState("Standard Hook");
    const [scriptData, setScriptData] = useState<ScriptResult | null>(null);
    const [rawScript, setRawScript] = useState(""); // Fallback
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, updatePack } = useVideoPack();

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError("Please enter your video topic");
            return;
        }

        if (!checkLimit("youtube-intro-script-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setScriptData(null);
        setRawScript("");

        try {
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "intro-script", // API calls this "intro-script", UI component "intro-generator" but API route expects "intro-script" for the case? Wait, route.ts has "intro-script". OK.
                    topic,
                    personality: personalityOptions.find(p => p.value === personality)?.label,
                    length,
                    structure: structureOptions.find(s => s.value === structure)?.label,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    data?.error ||
                        (response.status === 503
                            ? "AI generation is temporarily unavailable. Please try again shortly."
                            : "Failed to generate script. Please try again.")
                );
                return;
            }

            let parsedCandidate: unknown = null;
            let rawFallback = "";

            if (typeof data.result === "string") {
                parsedCandidate = safeJSONParse<unknown>(data.result, null);
                if (!parsedCandidate || typeof parsedCandidate !== "object" || Array.isArray(parsedCandidate)) {
                    rawFallback = data.result
                        .replace(/```json\s*/gi, "")
                        .replace(/```\s*/g, "")
                        .trim();
                }
            } else if (data.result && typeof data.result === "object" && !Array.isArray(data.result)) {
                parsedCandidate = data.result;
            }

            const obj =
                parsedCandidate && typeof parsedCandidate === "object" && !Array.isArray(parsedCandidate)
                    ? (parsedCandidate as Record<string, unknown>)
                    : null;

            const normalizedScript: ScriptResult | null =
                obj && typeof obj.hook === "string" && obj.hook.trim().length > 0
                    ? {
                          hook: obj.hook.trim(),
                          context: typeof obj.context === "string" ? obj.context.trim() : "",
                          promise: typeof obj.promise === "string" ? obj.promise.trim() : "",
                          transition: typeof obj.transition === "string" ? obj.transition.trim() : "",
                      }
                    : null;

            if (!normalizedScript && !rawFallback) {
                setError("Failed to generate script. Please try again.");
                return;
            }

            increment("youtube-intro-script-generator");

            if (normalizedScript) {
                setScriptData(normalizedScript);
            } else {
                setRawScript(rawFallback);
            }

            // Save to Cloud History
            try {
                const historyContent = normalizedScript ? normalizedScript : { script: rawFallback };
                await saveHistory('youtube-intro-script-generator', {
                    topic,
                    personality,
                    length,
                    structure,
                    result: historyContent
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }

        } catch (err) {
            console.error("Generation error:", err);
            setError("Failed to generate script. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const getFullText = () => {
        if (scriptData) {
            return [scriptData.hook, scriptData.context, scriptData.promise, scriptData.transition]
                .filter((part) => typeof part === "string" && part.trim().length > 0)
                .join("\n\n");
        }
        return rawScript;
    };

    return (
        <ToolPageLayout
            title="YouTube Intro Script Generator"
            slug="youtube-intro-script-generator"
            description="Create engaging video intros that hook viewers in seconds"
        >
            <div className="space-y-8">
                <Suspense fallback={null}>
                    <IntroSearchSync onSyncTopic={handleSyncTopic} />
                </Suspense>
                <UsageBanner type="ai" toolSlug="youtube-intro-script-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <div className="bg-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-200 space-y-5">
                    <PresetPills
                        label="Try sample intro topic"
                        options={INTRO_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = INTRO_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setTopic(preset.topic);
                        }}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <Input
                                label="Video Topic"
                                placeholder="e.g., How to grow a YouTube channel from 0 to 1000 subscribers"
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
                        </div>
                        <Select
                            label="Personality"
                            options={personalityOptions}
                            value={personality}
                            onChange={(e) => setPersonality(e.target.value)}
                        />
                        <div className="grid grid-cols-2 gap-4">
                            <Select
                                label="Intro Length"
                                options={lengthOptions}
                                value={length}
                                onChange={(e) => setLength(e.target.value)}
                            />
                            <Select
                                label="Structure"
                                options={structureOptions}
                                value={structure}
                                onChange={(e) => setStructure(e.target.value)}
                            />
                        </div>
                    </div>

                    <Button onClick={handleGenerate} isLoading={loading} disabled={loading} className="w-full py-4 text-lg">
                        {loading ? "Writing Script..." : "Generate Intro Script"}
                    </Button>

                </div>

                {error && <ErrorNotice message={error} onRetry={() => setError("")} />}

                {loading && (
                    <div
                        className="bg-slate-50 rounded-xl p-8 text-center animate-pulse"
                        role="status"
                        aria-live="polite"
                    >
                        <FaSpinner className="w-8 h-8 mx-auto text-purple-600 mb-3 animate-spin" />
                        <p className="text-slate-600 font-medium">Writing your retention-focused intro script...</p>
                    </div>
                )}

                {!loading && !error && !scriptData && !rawScript && (
                    <ToolEmptyState
                        title="Your intro script will appear here"
                        description="Enter your video topic and tone above to generate a Hook, Context, Promise, and Transition script."
                    />
                )}

                {/* Results Section */}
                {(scriptData || rawScript) && !loading && (() => {
                    const fullScript = getFullText();
                    const wordCount = fullScript.trim().split(/\s+/).filter(Boolean).length;
                    const spokenSec = Math.max(3, Math.round((wordCount / 150) * 60));
                    return (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                    <FaPlay className="text-purple-500" /> Your Intro Script
                                </h3>
                                <p className="text-xs font-bold text-slate-500 mt-0.5">
                                    {wordCount} words · ~{spokenSec}s spoken @ 150 WPM (Target: {length})
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <SaveToVideoPackButton
                                    compact
                                    label="Save to Pack"
                                    toastMessage="Saved intro script to Active Video Pack!"
                                    onSave={() =>
                                        updatePack({
                                            topic: pack.topic || topic.trim(),
                                            notes: [pack.notes, `[Intro Script]\n${fullScript}`].filter(Boolean).join("\n\n"),
                                        })
                                    }
                                />
                                <CopyButton text={fullScript} variant="button" label="Copy Full Script" />
                            </div>
                        </div>

                        {scriptData ? (
                            <div className="space-y-4">
                                {scriptData.hook && (
                                    <ScriptSection
                                        title="🎬 The Hook (0-3s)"
                                        content={scriptData.hook}
                                        tip="Purpose: Grab attention immediately. Stop the scroll."
                                        color="text-rose-700"
                                        bgColor="bg-rose-50"
                                    />
                                )}
                                {scriptData.context && (
                                    <ScriptSection
                                        title="📍 Context (3-8s)"
                                        content={scriptData.context}
                                        tip="Purpose: Show relevance. 'This is for you if...'"
                                        color="text-blue-700"
                                        bgColor="bg-blue-50"
                                    />
                                )}
                                {scriptData.promise && (
                                    <ScriptSection
                                        title="✨ The Promise (8-15s)"
                                        content={scriptData.promise}
                                        tip="Purpose: High stakes. 'By the end, you will...'"
                                        color="text-purple-700"
                                        bgColor="bg-purple-50"
                                    />
                                )}
                                {scriptData.transition && (
                                    <ScriptSection
                                        title="➡️ Transition (15s+)"
                                        content={scriptData.transition}
                                        tip="Purpose: Smooth handoff. 'Let's dive in.'"
                                        color="text-emerald-700"
                                        bgColor="bg-emerald-50"
                                    />
                                )}
                            </div>
                        ) : (
                            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                                <RichAiOutput content={rawScript} />
                            </div>
                        )}

                        {/* Validation Reading Tips */}
                        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-100 space-y-3">
                            <h4 className="font-bold text-slate-900 flex items-center gap-2">
                                <FaMicrophone /> Pro Delivery Tips
                            </h4>
                            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-600">
                                <li>• <strong>Energy Check:</strong> Record yourself. Are you 20% more energetic than usual? You need to be.</li>
                                <li>• <strong>Speed:</strong> Read the Hook fast, then slow down for the Context.</li>
                                <li>• <strong>Eye Contact:</strong> Look at the lens, not the screen!</li>
                                <li>• <strong>No Fluff:</strong> If a word handles no purpose, cut it. The intro must be tight.</li>
                            </ul>
                            <div className="pt-2 border-t border-purple-200/60 flex flex-wrap gap-4">
                                <Link
                                    href={`/tools/hook-auditor?title=${encodeURIComponent(topic)}&script=${encodeURIComponent(fullScript.slice(0, 900))}`}
                                    className="text-xs font-extrabold text-purple-700 hover:underline"
                                >
                                    Stress-test in First 30s Hook Auditor →
                                </Link>
                                <Link
                                    href="/tools/youtube-script-pacing-analyzer"
                                    className="text-xs font-extrabold text-indigo-700 hover:underline"
                                >
                                    Check WPM &amp; Filler Words in Script Pacing Analyzer →
                                </Link>
                            </div>
                        </div>
                    </div>
                    );
                })()}
            </div>
        </ToolPageLayout>
    );
}

const ScriptSection = ({ title, content, tip, color, bgColor }: { title: string, content: string, tip: string, color: string, bgColor: string }) => (
    <div className={`rounded-xl p-5 border border-slate-200 bg-white hover:shadow-md transition-shadow`}>
        <div className="flex flex-col md:flex-row md:items-start gap-4">
            <div className={`shrink-0 rounded-lg px-3 py-1 ${bgColor} ${color} font-bold text-sm uppercase tracking-wider w-fit`}>
                {title}
            </div>
            <div className="flex-1">
                <p className="text-lg text-slate-900 font-medium leading-relaxed">
                    {content}
                </p>
                <p className="text-xs text-slate-500 mt-2 italic">
                    {tip}
                </p>
            </div>
        </div>
    </div>
);
