"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { FaChartBar } from "react-icons/fa";
import { calculateEngagementRate, formatNumber } from "@/lib/utils";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { saveHistory } from "@/lib/history";


export default function EngagementCalculator() {
    const [views, setViews] = useState("");
    const [likes, setLikes] = useState("");
    const [comments, setComments] = useState("");
    const [shares, setShares] = useState("");
    const [result, setResult] = useState<{
        rate: number;
        rating: string;
        views: number;
        likes: number;
        comments: number;
        shares: number;
    } | null>(null);

    const [error, setError] = useState("");

    const handleCalculate = () => {
        const viewsNum = parseCalculatorInput(views);
        const likesNum = parseCalculatorInput(likes);
        const commentsNum = parseCalculatorInput(comments);
        const sharesNum = parseCalculatorInput(shares);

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
                        <div className="mt-6 bg-slate-50 rounded-xl p-4 border border-slate-100">
                            <h4 className="font-medium text-slate-900 mb-2">
                                Engagement Benchmarks
                            </h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div><span className="text-red-600 font-medium">&lt; 2%</span> Needs Work</div>
                                <div><span className="text-yellow-600 font-medium">2-5%</span> Average</div>
                                <div><span className="text-blue-600 font-medium">5-10%</span> Good</div>
                                <div><span className="text-green-600 font-medium">10%+</span> Excellent</div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
