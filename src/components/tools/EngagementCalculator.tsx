"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { FaChartBar } from "react-icons/fa";
import { calculateEngagementRate, formatNumber } from "@/lib/utils";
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
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [result, setResult] = useState<{
        rate: number;
        rating: string;
        views: number;
        likes: number;
        comments: number;
        shares: number;
    } | null>(null);

    const [error, setError] = useState("");

    const computeAndStore = (viewsRaw: string, likesRaw: string, commentsRaw: string, sharesRaw: string) => {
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
        setResult({
            ...engagement,
            views: viewsNum,
            likes: likesNum,
            comments: commentsNum,
            shares: sharesNum,
        });

        // Save to Cloud History
        void saveHistory('youtube-engagement-rate-calculator', {
            views: viewsNum,
            likes: likesNum,
            comments: commentsNum,
            shares: sharesNum,
            rate: engagement.rate,
            rating: engagement.rating
        }).catch((err) => {
            console.error("Failed to save to cloud history:", err);
        });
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
                        setActivePreset(id);
                        setViews(preset.views);
                        setLikes(preset.likes);
                        setComments(preset.comments);
                        setShares(preset.shares);
                        computeAndStore(preset.views, preset.likes, preset.comments, preset.shares);
                    }}
                />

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
                        <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-8 text-center">
                            <h3 className="text-lg font-medium text-slate-600 mb-2">
                                Engagement Rate
                            </h3>
                            <p className="text-4xl font-bold text-slate-900 mb-4">
                                {result.rate.toFixed(2)}%
                            </p>
                            <span className={`inline-block px-6 py-2 rounded-full text-lg font-semibold ${getRatingColor(result.rating)}`}>
                                {result.rating}
                            </span>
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
                            <CopyButton
                                text={`YouTube Engagement Audit\n• Views: ${result.views.toLocaleString()}\n• Likes: ${result.likes.toLocaleString()} | Comments: ${result.comments.toLocaleString()} | Shares: ${result.shares.toLocaleString()}\n• Engagement Rate: ${result.rate.toFixed(2)}% (${result.rating})\nCalculated at https://www.youtubetoolshub.com/tools/youtube-engagement-rate-calculator`}
                                variant="button"
                                label="Copy Report"
                            />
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
