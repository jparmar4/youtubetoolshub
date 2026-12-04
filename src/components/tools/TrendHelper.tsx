"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaChartLine, FaSpinner, FaFire, FaEye, FaLightbulb } from "react-icons/fa";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";


// Interfaces
interface TrendingVideo {
    id: string;
    title: string;
    thumbnail: string;
    channel: string;
    views: string;
    publishedAt: string;
    url: string;
}

interface AISuggestion {
    topic: string;
    angle: string;
    reason: string;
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

// Constants
const regionOptions = [
    { value: "us", label: "United States" },
    { value: "gb", label: "United Kingdom" },
    { value: "in", label: "India" },
    { value: "ca", label: "Canada" },
    { value: "au", label: "Australia" },
];

export default function TrendHelper() {
    const [region, setRegion] = useState("us");
    const [niche, setNiche] = useState("");
    const [trendingVideos, setTrendingVideos] = useState<TrendingVideo[]>([]);
    const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);
    const [loadingTrending, setLoadingTrending] = useState(true);
    const [loadingAI, setLoadingAI] = useState(false);
    const [error, setError] = useState("");
    const [aiError, setAiError] = useState("");
    const [isDemo, setIsDemo] = useState(false);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    // Manual refresh for viral trending videos
    const fetchTrending = useCallback(async () => {
        setLoadingTrending(true);
        setError("");
        setIsDemo(false);

        try {
            const response = await fetch(`/api/trending?region=${encodeURIComponent(region)}`);
            const data = await response.json().catch(() => null);

            if (data?.demo) {
                setTrendingVideos([]);
                setIsDemo(true);
                return;
            }

            if (!response.ok || !data || data.error) {
                setTrendingVideos([]);
                setError(data?.error || "Failed to fetch trending videos");
                return;
            }

            setTrendingVideos(Array.isArray(data.videos) ? data.videos : []);
        } catch (err) {
            console.error("Error fetching trending:", err);
            setTrendingVideos([]);
            setError("Failed to fetch trending videos");
        } finally {
            setLoadingTrending(false);
        }
    }, [region]);

    // Fetch AI suggestions based on niche
    const fetchAISuggestions = async () => {
        const trimmedNiche = niche.trim();
        if (!trimmedNiche) {
            setAiError("Please enter your niche to get AI trend ideas.");
            return;
        }

        if (!checkLimit("youtube-trend-helper")) {
            return;
        }

        setLoadingAI(true);
        setAiError("");
        setAiSuggestions([]); // Clear previous suggestions

        let timeoutId: ReturnType<typeof setTimeout> | undefined;

        try {
            const controller = new AbortController();
            timeoutId = setTimeout(() => controller.abort(), 30000);

            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "trend-helper",
                    // API prompt uses `topic`; accept niche as the topic seed
                    topic: trimmedNiche,
                    niche: trimmedNiche,
                    region: "Global",
                }),
                signal: controller.signal,
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setAiError(data?.error || "Failed to generate AI trend ideas. Please try again.");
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
                setAiError("Could not parse AI trend suggestions. Please try again.");
                return;
            }

            const suggestions: AISuggestion[] = parsed
                .map((item: unknown) => {
                    const obj = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
                    const topic = typeof obj.topic === "string" ? obj.topic.trim() : "";
                    const angle = typeof obj.angle === "string" ? obj.angle.trim() : "";
                    const reason = typeof obj.reason === "string" ? obj.reason.trim() : "";
                    return {
                        topic,
                        angle: angle || reason,
                        reason,
                    };
                })
                .filter((item) => item.topic.length > 0)
                .slice(0, 8);

            if (suggestions.length === 0) {
                setAiError("No valid trend ideas were returned. Please try again.");
                return;
            }

            setAiSuggestions(suggestions);
            // Increment strictly AFTER verified parsing and non-empty validation
            increment("youtube-trend-helper");

            // Save to Cloud History
            try {
                await saveHistory("youtube-trend-helper", {
                    type: "ai-suggestions",
                    niche: trimmedNiche,
                    suggestions,
                });
            } catch (histError) {
                console.error("Failed to save to cloud history:", histError);
            }
        } catch (err) {
            console.error("AI generation error:", err);
            setAiError(
                err instanceof Error && err.name === "AbortError"
                    ? "Request timed out. Please try again."
                    : "Failed to generate AI trend ideas. Please try again."
            );
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
            setLoadingAI(false);
        }
    };

    // Load trending on mount and region change
    useEffect(() => {
        let cancelled = false;

        async function loadTrendingForRegion() {
            try {
                const response = await fetch(`/api/trending?region=${encodeURIComponent(region)}`);
                const data = await response.json().catch(() => null);
                if (cancelled) return;

                if (data?.demo) {
                    setTrendingVideos([]);
                    setIsDemo(true);
                    return;
                }

                if (!response.ok || !data || data.error) {
                    setTrendingVideos([]);
                    setError(data?.error || "Failed to fetch trending videos");
                    return;
                }

                setTrendingVideos(Array.isArray(data.videos) ? data.videos : []);
            } catch (err) {
                if (!cancelled) {
                    console.error("Error fetching trending:", err);
                    setTrendingVideos([]);
                    setError("Failed to fetch trending videos");
                }
            } finally {
                if (!cancelled) {
                    setLoadingTrending(false);
                }
            }
        }

        void loadTrendingForRegion();
        return () => {
            cancelled = true;
        };
    }, [region]);

    const formatViews = (views: string) => {
        const num = parseInt(views, 10);
        if (!Number.isFinite(num) || num < 0) return views || "0";
        if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
        if (num >= 1000) return (num / 1000).toFixed(1) + "K";
        return num.toLocaleString();
    };

    return (
        <ToolPageLayout
            title="YouTube Trend & Topic Helper"
            slug="youtube-trend-helper"
            description="See what's actually trending on YouTube right now"
        >
            <div className="space-y-6">
                <UsageBanner type="ai" toolSlug="youtube-trend-helper" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Region Selector */}
                <div className="flex flex-wrap gap-4 items-end">

                    <div className="w-64">
                        <Select
                            label="Select Region"
                            options={regionOptions}
                            value={region}
                            onChange={(e) => {
                                setRegion(e.target.value);
                                setLoadingTrending(true);
                                setTrendingVideos([]);
                                setError("");
                                setIsDemo(false);
                            }}
                        />
                    </div>
                    <Button onClick={fetchTrending} isLoading={loadingTrending} variant="outline">
                        <FaChartLine className="mr-2" />
                        Refresh Trends
                    </Button>
                </div>


                {/* Regional Feed Fallback Notice */}
                {isDemo && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <h4 className="font-medium text-amber-900 mb-1">
                            Live Regional Feed Temporarily Unavailable
                        </h4>
                        <p className="text-sm text-amber-800">
                            Live regional trending videos are currently unavailable. You can still generate tailored AI trend ideas for your niche below.
                        </p>
                    </div>
                )}

                {error && <ErrorNotice message={error} onRetry={fetchTrending} />}

                {/* Real Trending Videos */}
                {!isDemo && (
                    <div className="space-y-4">
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <FaFire className="text-emerald-500" />
                            Trending on YouTube ({regionOptions.find(r => r.value === region)?.label})
                        </h3>

                        {loadingTrending ? (
                            <div
                                className="bg-slate-50 rounded-xl p-8 text-center"
                                role="status"
                                aria-live="polite"
                            >
                                <FaSpinner className="w-8 h-8 mx-auto text-emerald-500 animate-spin mb-3" />
                                <p className="text-slate-600">Loading trending videos...</p>
                            </div>
                        ) : trendingVideos.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {trendingVideos.slice(0, 10).map((video, i) => (
                                    <div
                                        key={video.id}
                                        className="bg-white border border-slate-200 rounded-xl p-4 hover:border-red-300 transition-colors"
                                    >
                                        <div className="flex items-start gap-3">
                                            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">
                                                {i + 1}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="font-medium text-slate-900 text-sm line-clamp-2">
                                                    {video.title}
                                                </h4>
                                                <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                                                    <span>{video.channel}</span>
                                                    <span className="flex items-center gap-1">
                                                        <FaEye className="w-3 h-3" />
                                                        {formatViews(video.views)} views
                                                    </span>
                                                </div>
                                                <div className="mt-2">
                                                    <CopyButton text={video.title} variant="button" label="Copy Title" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : !error ? (
                            <ToolEmptyState
                                title="No trending videos available"
                                description="No trending videos were returned for this region right now. Try refreshing or switching regions, or generate AI trend ideas below."
                            />
                        ) : null}
                    </div>
                )}

                {/* AI Suggestions Section */}
                <div className="border-t border-slate-200 pt-6 space-y-4">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <FaLightbulb className="text-yellow-500" />
                        AI Trending Ideas for Your Niche
                    </h3>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            void fetchAISuggestions();
                        }}
                        className="flex flex-wrap gap-4 items-end"
                    >
                        <div className="flex-1 min-w-64">
                            <Input
                                label="Your Niche"
                                placeholder="e.g., Tech reviews, Cooking, Fitness"
                                value={niche}
                                onChange={(e) => setNiche(e.target.value)}
                            />
                        </div>
                        <Button type="submit" isLoading={loadingAI} disabled={!niche.trim() || loadingAI}>
                            {loadingAI ? (
                                <>
                                    <FaSpinner className="mr-2 animate-spin" />
                                    Generating...
                                </>
                            ) : (
                                <>
                                    <FaLightbulb className="mr-2" />
                                    Get Trending Ideas
                                </>
                            )}
                        </Button>
                    </form>

                    {aiError && <ErrorNotice message={aiError} onRetry={() => void fetchAISuggestions()} />}

                    {/* Empty state before first run */}
                    {!loadingAI && !aiError && aiSuggestions.length === 0 && (
                        <ToolEmptyState
                            title="AI trend ideas will appear here"
                            description="Enter your niche above to get trending topic ideas, each with a suggested angle and why it is trending."
                        />
                    )}

                    {aiSuggestions.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {aiSuggestions.map((suggestion, i) => (
                                <div
                                    key={i}
                                    className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl p-4"
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="text-xl">🔥</span>
                                        <div>
                                            <h4 className="font-medium text-slate-900">
                                                {suggestion.topic}
                                            </h4>
                                            <p className="text-sm text-slate-600 mt-1">
                                                {suggestion.angle}
                                            </p>
                                            <div className="mt-2">
                                                <CopyButton text={suggestion.topic} variant="button" label="Copy" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <YouTubeApiAttribution />
            </div>
        </ToolPageLayout>
    );
}
