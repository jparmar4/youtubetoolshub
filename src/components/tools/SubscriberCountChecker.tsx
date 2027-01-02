"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FaBalanceScale, FaCalendarAlt, FaChartBar, FaExternalLinkAlt, FaSearch, FaSpinner, FaTrophy, FaUsers, FaVideo } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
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
    publishedAt?: string;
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

function getNextPlayButton(subs: number): { name: string; target: number; pct: number; remaining: number } {
    const tiers = [
        { name: "YPP Partner (1K)", target: 1_000 },
        { name: "Silver Play Button (100K)", target: 100_000 },
        { name: "Gold Play Button (1M)", target: 1_000_000 },
        { name: "Diamond Play Button (10M)", target: 10_000_000 },
        { name: "Red Diamond (100M)", target: 100_000_000 },
    ];
    const next = tiers.find((t) => subs < t.target) || { name: "Red Diamond Elite (100M+)", target: 100_000_000 };
    const pct = Math.min(100, Math.round((subs / next.target) * 100));
    return { name: next.name, target: next.target, pct, remaining: Math.max(0, next.target - subs) };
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
        publishedAt: typeof data.publishedAt === "string" ? data.publishedAt : undefined,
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
    const [mode, setMode] = useState<"single" | "battle">("single");
    const [query, setQuery] = useState("");
    const [channel, setChannel] = useState<ChannelDetails | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [imageError, setImageError] = useState(false);

    // Channel vs Channel Battle state
    const [battleA, setBattleA] = useState("@mkbhd");
    const [battleB, setBattleB] = useState("@mrwhosetheboss");
    const [battleLoading, setBattleLoading] = useState(false);
    const [battleError, setBattleError] = useState("");
    const [battleChanA, setBattleChanA] = useState<ChannelDetails | null>(null);
    const [battleChanB, setBattleChanB] = useState<ChannelDetails | null>(null);
    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const runSubBattle = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!battleA.trim() || !battleB.trim()) {
            setBattleError("Enter both channels to compare live subscriber counts.");
            return;
        }
        if (!checkLimit("youtube-subscriber-count-checker")) return;
        setBattleLoading(true);
        setBattleError("");
        try {
            const [resA, resB] = await Promise.all([
                fetch("/api/channel-id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: battleA.trim() }) }),
                fetch("/api/channel-id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: battleB.trim() }) }),
            ]);
            const [dataA, dataB] = await Promise.all([resA.json().catch(() => null), resB.json().catch(() => null)]);
            const normA = resA.ok ? normalizeChannelData(dataA) : null;
            const normB = resB.ok ? normalizeChannelData(dataB) : null;
            if (!normA || !normB) {
                setBattleError(!normA ? `Channel A: ${dataA?.error || "Not found"}` : `Channel B: ${dataB?.error || "Not found"}`);
                return;
            }
            setBattleChanA(normA);
            setBattleChanB(normB);
            increment("youtube-subscriber-count-checker");
        } catch {
            setBattleError("Could not compare channels right now. Please retry.");
        } finally {
            setBattleLoading(false);
        }
    };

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

                {/* Single vs Channel Battle Toggle */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                        type="button"
                        onClick={() => setMode("single")}
                        className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                            mode === "single" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
                        }`}
                    >
                        <FaUsers className="w-3.5 h-3.5" /> Single Channel Lookup
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode("battle")}
                        className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                            mode === "battle" ? "bg-purple-600 text-white" : "bg-white border border-slate-200 text-slate-700"
                        }`}
                    >
                        <FaBalanceScale className="w-3.5 h-3.5" /> Live Sub Battle (A vs B)
                    </button>
                </div>

                {mode === "battle" && (
                    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                        <form onSubmit={(e) => void runSubBattle(e)} className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto] items-center gap-3">
                            <Input value={battleA} onChange={(e) => setBattleA(e.target.value)} placeholder="@mkbhd" aria-label="Channel A" />
                            <span className="text-center font-black text-xs text-purple-600">VS</span>
                            <Input value={battleB} onChange={(e) => setBattleB(e.target.value)} placeholder="@mrwhosetheboss" aria-label="Channel B" />
                            <Button type="submit" isLoading={battleLoading}>
                                <FaTrophy className="mr-1.5" /> Battle
                            </Button>
                        </form>
                        {battleError && <p className="text-xs font-bold text-rose-600">{battleError}</p>}
                        {battleChanA && battleChanB && (() => {
                            const sA = Number(battleChanA.statistics?.subscriberCount || 0);
                            const sB = Number(battleChanB.statistics?.subscriberCount || 0);
                            const gap = Math.abs(sA - sB);
                            const leader = sA >= sB ? battleChanA.title : battleChanB.title;
                            return (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[
                                            { c: battleChanA, subs: sA, win: sA >= sB },
                                            { c: battleChanB, subs: sB, win: sB > sA },
                                        ].map(({ c, subs, win }) => (
                                            <div key={c.id} className={`rounded-2xl p-5 border-2 ${win ? "border-emerald-400 bg-emerald-50/40" : "border-slate-200 bg-slate-50"}`}>
                                                <div className="flex items-center justify-between">
                                                    <span className="font-black text-slate-900">{c.title}</span>
                                                    {win && <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-emerald-600 text-white">LEADER</span>}
                                                </div>
                                                <div className="text-3xl font-black text-slate-900 font-outfit mt-2 tabular-figures">
                                                    {formatNumber(subs)}
                                                </div>
                                                <div className="text-xs text-slate-500 mt-1">
                                                    {formatNumber(c.statistics?.viewCount)} total views · {formatNumber(c.statistics?.videoCount)} videos
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="rounded-xl bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                                        <span>{leader} leads by <strong className="text-amber-300">{formatNumber(gap)}</strong> subscribers</span>
                                        <ShareResultCardButton
                                            badgeText="Live Subscriber Battle"
                                            headline={`${battleChanA.title} vs ${battleChanB.title}`}
                                            subtitle={`${leader} leads by ${formatNumber(gap)} subscribers`}
                                            accent="purple"
                                            filename="youtube-sub-battle.png"
                                            buttonLabel="Download PNG"
                                            metrics={[
                                                { label: battleChanA.title, value: formatNumber(sA) },
                                                { label: battleChanB.title, value: formatNumber(sB) },
                                                { label: "Lead Gap", value: formatNumber(gap) },
                                            ]}
                                        />
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}

                {mode === "single" && (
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
                )}

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                    Public statistics are provided by YouTube. Counts can be hidden or rounded by YouTube. This tool does not require account access.{" "}
                    <Link href="https://developers.google.com/youtube/v3/docs/channels/list" target="_blank" rel="noreferrer" className="font-semibold underline">
                        API source <FaExternalLinkAlt className="inline ml-1 text-xs" />
                    </Link>
                </div>

                {/* Empty state before first run */}
                {mode === "single" && !loading && !error && !channel && (
                    <ToolEmptyState
                        icon={<FaUsers aria-hidden="true" className="text-xl" />}
                        title="Channel statistics will appear here"
                        description="Enter a channel URL, @handle, or video URL above to look up the public subscriber, video, and view counts via the official YouTube Data API."
                    />
                )}

                {mode === "single" && channel && (() => {
                    const subNum = Number(channel?.statistics?.subscriberCount || 0);
                    const playButton = Number.isFinite(subNum) && subNum > 0 ? getNextPlayButton(subNum) : null;
                    return (
                    <div className="space-y-6">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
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
                                        {channel.publishedAt && (
                                            <p className="mt-1 text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
                                                <FaCalendarAlt className="w-3 h-3" />
                                                Joined {new Date(channel.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <ShareResultCardButton
                                    badgeText="Live YouTube Stats"
                                    headline={`${channel.title} — ${formatNumber(channel?.statistics?.subscriberCount)} Subs`}
                                    subtitle={`${formatNumber(channel?.statistics?.viewCount)} total views · ${formatNumber(channel?.statistics?.videoCount)} videos`}
                                    accent="purple"
                                    filename={`youtube-subs-${channel.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}
                                    buttonLabel="PNG Stats Card"
                                    metrics={[
                                        { label: "Subscribers", value: formatNumber(channel?.statistics?.subscriberCount) },
                                        { label: "Total Views", value: formatNumber(channel?.statistics?.viewCount) },
                                        { label: "Avg Views / Video", value: formatNumber(averageViews) },
                                    ]}
                                />
                            </div>

                            {playButton && (
                                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                                    <div className="flex justify-between text-xs font-bold">
                                        <span className="text-slate-700 inline-flex items-center gap-1.5">
                                            <FaTrophy className="text-amber-500" />
                                            Next Milestone: {playButton.name}
                                        </span>
                                        <span className="text-purple-700">
                                            {playButton.pct}% ({formatNumber(playButton.remaining)} to go)
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                        <div className="h-full rounded-full bg-gradient-to-r from-purple-600 to-emerald-500" style={{ width: `${playButton.pct}%` }} />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <StatCard icon={<FaUsers />} label="Subscribers" value={channel?.statistics?.hiddenSubscriberCount ? "Hidden" : formatNumber(channel?.statistics?.subscriberCount)} />
                            <StatCard icon={<FaVideo />} label="Videos" value={formatNumber(channel?.statistics?.videoCount)} />
                            <StatCard icon={<FaChartBar />} label="Total Views" value={formatNumber(channel?.statistics?.viewCount)} />
                            <StatCard icon={<FaChartBar />} label="Avg. Views / Video" value={formatNumber(averageViews)} />
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Project Play Button dates, scan outlier topics, or estimate monthly earnings for this channel."
                            actions={[
                                {
                                    href: `/tools/youtube-milestone-countdown-calculator?subs=${encodeURIComponent(String(subNum || 1000))}`,
                                    label: "Project Next Play Button Date",
                                    description: "Pre-fills this exact subscriber count into the milestone countdown roadmap.",
                                },
                                {
                                    href: `/tools/channel-outlier-scanner?handle=${encodeURIComponent(channel.customUrl || channel.id)}`,
                                    label: "Scan Channel Outliers",
                                    description: "Find breakout videos exceeding the channel median baseline.",
                                },
                                {
                                    href: `/tools/youtube-earnings-calculator?handle=${encodeURIComponent(channel.customUrl || channel.id)}`,
                                    label: "Estimate AdSense Earnings",
                                    description: "Model monthly and yearly RPM payouts for this channel.",
                                },
                            ]}
                        />
                    </div>
                    );
                })()}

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
