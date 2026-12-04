"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FaChartBar, FaExternalLinkAlt, FaSearch, FaSpinner, FaUsers, FaVideo } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import PresetPills from "@/components/ui/PresetPills";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { useUsage } from "@/hooks/useUsage";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";

interface ChannelDetails {
    id: string;
    title: string;
    customUrl?: string;
    thumbnails?: {
        default?: { url: string };
        medium?: { url: string };
        high?: { url: string };
    };
    statistics?: {
        viewCount?: string | number | null;
        subscriberCount?: string | number | null;
        videoCount?: string | number | null;
        hiddenSubscriberCount?: boolean;
    };
}

const ALLOWED_IMAGE_HOSTS = new Set([
    "i.ytimg.com",
    "img.youtube.com",
    "lh3.googleusercontent.com",
    "yt3.ggpht.com",
    "yt3.googleusercontent.com",
]);

function isSafeImageSrc(url?: string): url is string {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(parsed.hostname);
    } catch {
        return false;
    }
}

function normalizeChannelData(raw: unknown): ChannelDetails | null {
    if (!raw || typeof raw !== "object") return null;
    const data = raw as Record<string, unknown>;
    const id = typeof data.id === "string" ? data.id.trim() : typeof data.channelId === "string" ? data.channelId.trim() : "";
    const title = typeof data.title === "string" ? data.title.trim() : "";
    if (!id && !title) return null;
    const customUrl = typeof data.customUrl === "string" ? data.customUrl : typeof data.handle === "string" ? data.handle : undefined;
    const thumbnails = typeof data.thumbnails === "object" && data.thumbnails !== null
        ? (data.thumbnails as ChannelDetails["thumbnails"])
        : {};
    const statistics = typeof data.statistics === "object" && data.statistics !== null
        ? (data.statistics as ChannelDetails["statistics"])
        : {};
    return {
        id: id || title,
        title: title || customUrl || id,
        customUrl,
        thumbnails,
        statistics,
    };
}

function formatNumber(value?: string | number | null) {
    if (value === null || value === undefined || value === "") return "Unavailable";
    const num = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(num)) return "Unavailable";
    return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(num);
}

const SUB_CHANNEL_PRESETS = [
    { label: "📱 @mkbhd", query: "@mkbhd" },
    { label: "🏆 @MrBeast", query: "@MrBeast" },
    { label: "🔬 @veritasium", query: "@veritasium" },
];

export default function SubscriberCountChecker() {
    const [query, setQuery] = useState("");
    const [channel, setChannel] = useState<ChannelDetails | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [imageError, setImageError] = useState(false);
    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const checkCount = async (overrideQuery?: string) => {
        const target = (overrideQuery ?? query).trim();
        setError("");
        setChannel(null);
        setImageError(false);

        if (!target) {
            setError("Enter a YouTube channel URL, handle, or video URL");
            return;
        }

        if (!checkLimit("youtube-subscriber-count-checker")) return;

        setLoading(true);
        try {
            const response = await fetch("/api/channel-id", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query: target }),
            });
            const data = await response.json().catch(() => null);

            if (!response.ok || !data) {
                setError(data?.error || "Could not load public channel statistics");
                return;
            }

            const normalized = normalizeChannelData(data);
            if (!normalized) {
                setError("Channel statistics were unavailable in the response. Please try another channel.");
                return;
            }

            setChannel(normalized);
            increment("youtube-subscriber-count-checker");
        } catch {
            setError("Could not reach the checker. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const rawVideoCount = channel?.statistics?.videoCount;
    const rawViewCount = channel?.statistics?.viewCount;
    const videoCount = rawVideoCount !== null && rawVideoCount !== undefined && rawVideoCount !== "" ? Number(rawVideoCount) : NaN;
    const viewCount = rawViewCount !== null && rawViewCount !== undefined && rawViewCount !== "" ? Number(rawViewCount) : NaN;
    const averageViews = Number.isFinite(videoCount) && videoCount > 0 && Number.isFinite(viewCount)
        ? Math.round(viewCount / videoCount)
        : undefined;
    const rawThumbnail = channel?.thumbnails?.high?.url || channel?.thumbnails?.medium?.url || channel?.thumbnails?.default?.url;
    const thumbnail = isSafeImageSrc(rawThumbnail) && !imageError ? rawThumbnail : undefined;

    return (
        <ToolPageLayout
            title="YouTube Subscriber Count Checker"
            slug="youtube-subscriber-count-checker"
            description="Check the public subscriber count, video count, and view count for a YouTube channel using the official YouTube Data API."
        >
            <div className="space-y-8">
                <UsageBanner toolSlug="youtube-subscriber-count-checker" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                <div className="max-w-2xl mx-auto space-y-4">
                    <PresetPills
                        label="Try sample creator channel"
                        options={SUB_CHANNEL_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = SUB_CHANNEL_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setQuery(preset.query);
                            void checkCount(preset.query);
                        }}
                    />
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            void checkCount();
                        }}
                        className="flex flex-col sm:flex-row gap-4"
                    >
                        <div className="flex-1">
                            <Input
                                label="Channel URL, handle, or video URL"
                                placeholder="@creator or https://youtube.com/@creator"
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setActivePreset(null);
                                }}
                                error={error}
                            />
                        </div>
                        <div className="sm:pt-7">
                            <Button type="submit" isLoading={loading} disabled={loading} className="w-full sm:w-auto">
                                {loading ? <FaSpinner className="mr-2 animate-spin" /> : <FaSearch className="mr-2" />}
                                Check Count
                            </Button>
                        </div>
                    </form>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                    Public statistics are provided by YouTube. Counts can be hidden or rounded by YouTube. This tool does not require account access.{" "}
                    <Link href="https://developers.google.com/youtube/v3/docs/channels/list" target="_blank" rel="noreferrer" className="font-semibold underline">
                        API source <FaExternalLinkAlt className="inline ml-1 text-xs" />
                    </Link>
                </div>

                {/* Empty state before first run */}
                {!loading && !error && !channel && (
                    <ToolEmptyState
                        icon={<FaUsers aria-hidden="true" className="text-xl" />}
                        title="Channel statistics will appear here"
                        description="Enter a channel URL, @handle, or video URL above to look up the public subscriber, video, and view counts via the official YouTube Data API."
                    />
                )}

                {channel && (
                    <div className="space-y-6">
                        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row items-center gap-5">
                                {thumbnail ? (
                                    <div className="relative h-24 w-24 overflow-hidden rounded-full border border-slate-200">
                                        <Image
                                            src={thumbnail}
                                            alt={`${channel.title} YouTube channel avatar`}
                                            fill
                                            sizes="96px"
                                            className="object-cover"
                                            onError={() => setImageError(true)}
                                        />
                                    </div>
                                ) : (
                                    <div className="flex h-24 w-24 items-center justify-center rounded-full border border-slate-200 bg-red-50 text-2xl font-bold text-red-600">
                                        {channel.title.slice(0, 1).toUpperCase() || <FaUsers aria-hidden="true" />}
                                    </div>
                                )}
                                <div className="text-center sm:text-left">
                                    <h2 className="text-2xl font-bold text-slate-900">{channel.title}</h2>
                                    <p className="mt-1 text-slate-500">{channel.customUrl || channel.id}</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <StatCard icon={<FaUsers />} label="Subscribers" value={channel?.statistics?.hiddenSubscriberCount ? "Hidden" : formatNumber(channel?.statistics?.subscriberCount)} />
                            <StatCard icon={<FaVideo />} label="Videos" value={formatNumber(channel?.statistics?.videoCount)} />
                            <StatCard icon={<FaChartBar />} label="Total Views" value={formatNumber(channel?.statistics?.viewCount)} />
                            <StatCard icon={<FaChartBar />} label="Avg. Views / Video" value={formatNumber(averageViews)} />
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Estimate this channel's acquisition valuation or find its viral outlier topics."
                            actions={[
                                {
                                    href: "/tools/youtube-channel-valuation-calculator",
                                    label: "Calculate Channel Valuation",
                                    description: "Estimate asset value using 16x-45x monthly profit multiples.",
                                },
                                {
                                    href: `/tools/channel-outlier-scanner?handle=${encodeURIComponent(channel.customUrl || channel.id)}`,
                                    label: "Scan Channel Outliers",
                                    description: "Find breakout videos exceeding the channel median baseline.",
                                },
                            ]}
                        />
                    </div>
                )}

                <YouTubeApiAttribution />
            </div>
        </ToolPageLayout>
    );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">{icon}</div>
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="mt-1 text-sm text-slate-500">{label}</div>
        </div>
    );
}
