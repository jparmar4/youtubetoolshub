"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { FaChartBar, FaMagic, FaSpinner } from "react-icons/fa";
import { calculateEngagementRate, extractVideoId, formatNumber } from "@/lib/utils";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { saveHistory } from "@/lib/history";

const ENGAGEMENT_PRESETS = [
    { label: "🚀 High-CTR Tutorial", views: "50000", likes: "3100", comments: "240", shares: "85" },
    { label: "📱 Viral Short", views: "250000", likes: "14500", comments: "410", shares: "620" },
    { label: "🎬 Steady Vlog", views: "18000", likes: "720", comments: "68", shares: "12" },
];


export default function EngagementCalculator() {
    const [views, setViews] = useState("");
    const [likes, setLikes] = useState("");
    const [comments, setComments] = useState("");
    const [shares, setShares] = useState("");
    const [formatType, setFormatType] = useState<"long" | "shorts">("long");
    const [videoUrl, setVideoUrl] = useState("");
    const [fetchingVideo, setFetchingVideo] = useState(false);
    const [loadedTitle, setLoadedTitle] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [result, setResult] = useState<{
        rate: number;
        weightedRate: number;
        rating: string;
        views: number;
        likes: number;
        comments: number;
        shares: number;
        format: "long" | "shorts";
    } | null>(null);

    const [error, setError] = useState("");

    const computeAndStore = (
        viewsRaw: string,
        likesRaw: string,
        commentsRaw: string,
        sharesRaw: string,
        targetFormat: "long" | "shorts" = formatType,
    ) => {
        const viewsNum = parseCalculatorInput(viewsRaw);
        const likesNum = parseCalculatorInput(likesRaw);
        const commentsNum = parseCalculatorInput(commentsRaw);
        const sharesNum = parseCalculatorInput(sharesRaw);

        if (!Number.isFinite(viewsNum) || viewsNum <= 0) {
            setError("Enter a valid view count greater than zero");
            setResult(null);
            return;
        }

        if (
            !Number.isFinite(likesNum) || likesNum < 0 ||
            !Number.isFinite(commentsNum) || commentsNum < 0 ||
            !Number.isFinite(sharesNum) || sharesNum < 0
        ) {
            setError("Enter valid non-negative numbers for likes, comments, and shares");
            setResult(null);
            return;
        }

        setError("");
        const engagement = calculateEngagementRate(viewsNum, likesNum, commentsNum, sharesNum);
        const weightedRate = +(((likesNum + commentsNum * 5 + sharesNum * 3) / viewsNum) * 100).toFixed(2);
        // Format-aware benchmarks: Shorts skew slightly higher on likes; Long-Form leans heavier on comments
        const calibratedRating =
            targetFormat === "shorts"
                ? engagement.rate >= 8
                    ? "Excellent"
                    : engagement.rate >= 5
                      ? "Good"
                      : engagement.rate >= 2.5
                        ? "Average"
                        : "Needs Improvement"
                : engagement.rate >= 7
                  ? "Excellent"
                  : engagement.rate >= 4
                    ? "Good"
                    : engagement.rate >= 2
                      ? "Average"
                      : "Needs Improvement";

        setResult({
            rate: engagement.rate,
            weightedRate,
            rating: calibratedRating,
            views: viewsNum,
            likes: likesNum,
            comments: commentsNum,
            shares: sharesNum,
            format: targetFormat,
        });

        // Save to Cloud History
        void saveHistory('youtube-engagement-rate-calculator', {
            views: viewsNum,
            likes: likesNum,
            comments: commentsNum,
            shares: sharesNum,
            rate: engagement.rate,
            rating: calibratedRating
        }).catch((err) => {
            console.error("Failed to save to cloud history:", err);
        });
    };

    const handleAutoFillVideo = async () => {
        const vid = extractVideoId(videoUrl);
        if (!vid) {
            setError("Paste a valid YouTube watch URL, Shorts URL, or 11-char video ID.");
            return;
        }
        setFetchingVideo(true);
        setError("");
        try {
            const res = await fetch(`/api/video-xray?v=${encodeURIComponent(vid)}`);
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !data.video) {
                setError(data?.error || "Could not fetch public stats for that video.");
                return;
            }
            const nextViews = String(data.video.views ?? 0);
            const nextLikes = String(data.video.likes ?? 0);
            const nextComments = String(data.video.commentsCount ?? 0);
            const detectedFmt: "long" | "shorts" = data.video.isShort ? "shorts" : "long";
            setViews(nextViews);
            setLikes(nextLikes);
            setComments(nextComments);
            setShares("0");
            setFormatType(detectedFmt);
            setLoadedTitle(data.video.title || "");
            setActivePreset(null);
            computeAndStore(nextViews, nextLikes, nextComments, "0", detectedFmt);
        } catch {
            setError("Network error while fetching video engagement metrics.");
        } finally {
            setFetchingVideo(false);
        }
    };

    const handleCalculate = () => {
        computeAndStore(views, likes, comments, shares);
    };

    const getRatingColor = (rating: string) => {
        switch (rating) {
            case "Excellent":
                return "text-green-600 bg-green-50";
            case "Good":
                return "text-blue-600 bg-blue-50";
            case "Average":
                return "text-yellow-600 bg-yellow-50";
            case "Needs Improvement":
                return "text-red-600 bg-red-50";
            default:
                return "text-slate-500 bg-slate-50";
        }
    };

    return (
        <ToolPageLayout
            title="YouTube Engagement Rate Calculator"
            slug="youtube-engagement-rate-calculator"
            description="Calculate your video's engagement rate and compare to benchmarks"
        >
            <div className="space-y-6">
                {/* 1-Click Live Video URL Auto-Fill */}
                <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-4 space-y-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                        <FaMagic className="w-3 h-3 text-purple-600" />
                        Auto-Fill From Any Live YouTube Video URL
                    </span>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex-1">
                            <Input
                                value={videoUrl}
                                onChange={(e) => setVideoUrl(e.target.value)}
                                placeholder="Paste YouTube watch or Shorts URL..."
                                className="text-xs sm:text-sm"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void handleAutoFillVideo()}
                            disabled={fetchingVideo}
                            className="shrink-0"
                        >
                            {fetchingVideo ? <FaSpinner className="mr-1.5 animate-spin" /> : null}
                            Fetch Live Stats
                        </Button>
                    </div>
                    {loadedTitle && (
                        <p className="text-xs font-bold text-purple-900 truncate">
                            Loaded: {loadedTitle} ({formatType === "shorts" ? "Shorts" : "Long-Form"})
                        </p>
                    )}
                </div>

                {/* Format Benchmark Toggle + Sample Presets */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <PresetPills
                        label="Try sample video engagement"
                        options={ENGAGEMENT_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = ENGAGEMENT_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            const nextFmt: "long" | "shorts" = id === "preset-1" ? "shorts" : "long";
                            setActivePreset(id);
                            setFormatType(nextFmt);
                            setViews(preset.views);
                            setLikes(preset.likes);
                            setComments(preset.comments);
                            setShares(preset.shares);
                            computeAndStore(preset.views, preset.likes, preset.comments, preset.shares, nextFmt);
                        }}
                    />
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
                        <button
                            type="button"
                            onClick={() => setFormatType("long")}
                            className={`cursor-pointer px-3 py-1 rounded-lg ${formatType === "long" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`}
                        >
                            Long-Form Benchmark
                        </button>
                        <button
                            type="button"
                            onClick={() => setFormatType("shorts")}
                            className={`cursor-pointer px-3 py-1 rounded-lg ${formatType === "shorts" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`}
                        >
                            Shorts Benchmark
                        </button>
                    </div>
                </div>

                {/* Input Section */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Input
                        type="text"
                        label="Total Views"
                        placeholder="e.g., 10000"
                        value={views}
                        onChange={(e) => setViews(e.target.value)}
                    />
                    <Input
                        type="text"
                        label="Total Likes"
                        placeholder="e.g., 500"
                        value={likes}
                        onChange={(e) => setLikes(e.target.value)}
                    />
                    <Input
                        type="text"
                        label="Total Comments"
                        placeholder="e.g., 50"
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                    />
                    <Input
                        type="text"
                        label="Total Shares"
                        placeholder="e.g., 10"
                        value={shares}
                        onChange={(e) => setShares(e.target.value)}
                    />
                </div>

                <Button onClick={handleCalculate}>
                    <FaChartBar className="mr-2" />
                    Calculate Engagement
                </Button>
                {error && <ErrorNotice message={error} />}


                {/* Results Section */}
                {result && (
                    <div className="mt-8">
                        <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="text-center sm:text-left">
                                <span className="text-xs font-extrabold uppercase tracking-wider text-purple-700 block mb-1">
                                    {result.format === "shorts" ? "YouTube Shorts Benchmark" : "Long-Form Benchmark"}
                                </span>
                                <h3 className="text-lg font-medium text-slate-600 mb-1">
                                    Standard Engagement Rate
                                </h3>
                                <p className="text-4xl font-black text-slate-900 mb-3 tabular-figures">
                                    {result.rate.toFixed(2)}%
                                </p>
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                    <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold ${getRatingColor(result.rating)}`}>
                                        {result.rating}
                                    </span>
                                    <span className="inline-block px-3 py-1.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800">
                                        Weighted ER (5× Comments): {result.weightedRate.toFixed(2)}%
                                    </span>
                                </div>
                            </div>
                            <RadialScoreGauge
                                score={Math.min(100, Math.round(result.rate * 10))}
                                max={100}
                                size={110}
                                strokeWidth={9}
                                tone={result.rating === "Excellent" ? "emerald" : result.rating === "Good" ? "purple" : "amber"}
                                label="ER Score"
                                sublabel={result.rating}
                            />
                        </div>

                        {/* Breakdown */}
                        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white rounded-xl p-4 text-center shadow-sm border border-slate-100">
                                <p className="text-2xl font-bold text-slate-900">
                                    {formatNumber(result.views)}
                                </p>
                                <p className="text-sm text-slate-500">Views</p>
                            </div>
                            <div className="bg-white rounded-xl p-4 text-center shadow-sm border border-slate-100">
                                <p className="text-2xl font-bold text-blue-500">
                                    {formatNumber(result.likes)}
                                </p>
                                <p className="text-sm text-slate-500">Likes</p>
                            </div>
                            <div className="bg-white rounded-xl p-4 text-center shadow-sm border border-slate-100">
                                <p className="text-2xl font-bold text-green-500">
                                    {formatNumber(result.comments)}
                                </p>
                                <p className="text-sm text-slate-500">Comments</p>
                            </div>
                            <div className="bg-white rounded-xl p-4 text-center shadow-sm border border-slate-100">
                                <p className="text-2xl font-bold text-purple-500">
                                    {formatNumber(result.shares)}
                                </p>
                                <p className="text-sm text-slate-500">Shares</p>
                            </div>
                        </div>

                        {/* Benchmarks */}
                        <div className="mt-6 bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h4 className="font-medium text-slate-900 mb-2">
                                    Engagement Benchmarks
                                </h4>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                                    <div><span className="text-red-600 font-medium">&lt; 2%</span> Needs Work</div>
                                    <div><span className="text-yellow-600 font-medium">2-5%</span> Average</div>
                                    <div><span className="text-blue-600 font-medium">5-10%</span> Good</div>
                                    <div><span className="text-green-600 font-medium">10%+</span> Excellent</div>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <ShareResultCardButton
                                    badgeText="YouTube Engagement Rate"
                                    headline={`${result.rate.toFixed(2)}% Engagement (${result.rating})`}
                                    subtitle={loadedTitle || `Weighted ER: ${result.weightedRate.toFixed(2)}% · ${formatNumber(result.views)} views`}
                                    accent={result.rating === "Excellent" ? "emerald" : "purple"}
                                    filename="youtube-engagement-rate-card.png"
                                    buttonLabel="PNG Card"
                                    metrics={[
                                        { label: "Standard ER", value: `${result.rate.toFixed(2)}%` },
                                        { label: "Weighted ER", value: `${result.weightedRate.toFixed(2)}%` },
                                        { label: "Total Views", value: formatNumber(result.views) },
                                    ]}
                                />
                                <CopyButton
                                    text={`YouTube Engagement Audit\n• Views: ${result.views.toLocaleString()}\n• Likes: ${result.likes.toLocaleString()} | Comments: ${result.comments.toLocaleString()} | Shares: ${result.shares.toLocaleString()}\n• Standard ER: ${result.rate.toFixed(2)}% (${result.rating}) | Weighted ER: ${result.weightedRate.toFixed(2)}%\nCalculated at https://www.youtubetoolshub.com/tools/youtube-engagement-rate-calculator`}
                                    variant="button"
                                    label="Copy Report"
                                />
                            </div>
                        </div>

                        <div className="mt-6">
                            <WorkflowBridgeCard
                                subtitle={`Turn ${result.rate.toFixed(2)}% engagement (${result.rating}) into sponsorship pricing and breakout benchmarks:`}
                                actions={[
                                    {
                                        href: `/tools/youtube-sponsorship-calculator?views=${result.views}`,
                                        label: "Price Brand Deal Sponsorships",
                                        description: `Pre-fills ${result.views.toLocaleString()} views to calculate 60s mid-roll sponsor rates.`,
                                    },
                                    {
                                        href: `/tools/youtube-outlier-calculator`,
                                        label: "Check Video Outlier Score",
                                        description: "Compare this video's reach against your channel's 10-video baseline median.",
                                    },
                                ]}
                            />
                        </div>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
