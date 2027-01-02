"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { FaSearch, FaSpinner, FaIdCard, FaUser, FaRss, FaListUl, FaDownload, FaGlobe, FaCalendarAlt } from "react-icons/fa";
import Image from "next/image";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";

interface ChannelDetails {
    id: string;
    title: string;
    description?: string;
    customUrl?: string;
    uploadsPlaylistId?: string;
    rssFeedUrl?: string;
    country?: string;
    keywords?: string;
    publishedAt?: string;
    thumbnails?: {
        default?: { url?: string };
        medium?: { url?: string };
        high?: { url?: string };
    };
    statistics?: {
        viewCount?: string | number | null;
        subscriberCount?: string | number | null;
        videoCount?: string | number | null;
        hiddenSubscriberCount?: boolean;
    };
}

function ChannelIdUrlSync({ onQuery }: { onQuery: (q: string) => void }) {
    const sp = useSearchParams();
    const q = (sp.get("query") || sp.get("handle") || "").trim();
    const lastRef = useRef("");
    useEffect(() => {
        if (!q || lastRef.current === q) return;
        lastRef.current = q;
        onQuery(q);
    }, [q, onQuery]);
    return null;
}

const ALLOWED_IMAGE_HOSTS = new Set([
    "yt3.ggpht.com",
    "yt3.googleusercontent.com",
    "lh3.googleusercontent.com",
    "i.ytimg.com",
    "img.youtube.com",
    "avatars.githubusercontent.com",
    "placehold.co",
]);

function isAllowedNextImageUrl(url?: string | null): url is string {
    if (!url || typeof url !== "string" || !url.trim()) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
        return false;
    }
}

const formatStat = (num?: string | number | null): string => {
    if (num === null || num === undefined) return "—";
    if (typeof num === "string" && num.trim() === "") return "—";
    const parsed = typeof num === "number" ? num : Number(num);
    if (!Number.isFinite(parsed)) return "—";
    return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1,
    }).format(parsed);
};

const CHANNEL_PRESETS = [
    { label: "📱 @mkbhd", query: "@mkbhd" },
    { label: "🏆 @MrBeast", query: "@MrBeast" },
    { label: "🔬 @veritasium", query: "@veritasium" },
];

export default function ChannelIdFinder() {
    const [query, setQuery] = useState("");
    const [channelData, setChannelData] = useState<ChannelDetails | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [avatarError, setAvatarError] = useState(false);

    const handleSearch = useCallback(async (overrideQuery?: string) => {
        const target = (overrideQuery ?? query).trim();
        setError("");
        setChannelData(null);
        setAvatarError(false);

        if (!target) {
            setError("Please enter a channel URL or handle");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/channel-id", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ query: target }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    data?.error ||
                        (response.status === 503
                            ? "Channel lookup is temporarily unavailable. Please try again later."
                            : "Failed to fetch channel details")
                );
                return;
            }

            const resolvedId =
                typeof data.id === "string" && data.id.trim()
                    ? data.id.trim()
                    : typeof data.channelId === "string"
                      ? data.channelId.trim()
                      : "";

            if (!resolvedId) {
                setError("Could not resolve Channel ID from the response. Please try again.");
                return;
            }

            const resolvedHandle =
                typeof data.customUrl === "string" && data.customUrl.trim()
                    ? data.customUrl.trim()
                    : typeof data.handle === "string" && data.handle.trim()
                      ? data.handle.trim()
                      : undefined;

            const normalized: ChannelDetails = {
                id: resolvedId,
                title:
                    typeof data.title === "string" && data.title.trim()
                        ? data.title.trim()
                        : "YouTube Channel",
                description: typeof data.description === "string" ? data.description : undefined,
                customUrl: resolvedHandle,
                uploadsPlaylistId:
                    typeof data.uploadsPlaylistId === "string" && data.uploadsPlaylistId.trim()
                        ? data.uploadsPlaylistId.trim()
                        : resolvedId.startsWith("UC")
                          ? `UU${resolvedId.slice(2)}`
                          : undefined,
                rssFeedUrl:
                    typeof data.rssFeedUrl === "string" && data.rssFeedUrl.trim()
                        ? data.rssFeedUrl.trim()
                        : `https://www.youtube.com/feeds/videos.xml?channel_id=${resolvedId}`,
                country: typeof data.country === "string" && data.country.trim() ? data.country.trim() : undefined,
                keywords: typeof data.keywords === "string" && data.keywords.trim() ? data.keywords.trim() : undefined,
                publishedAt: typeof data.publishedAt === "string" ? data.publishedAt : undefined,
                thumbnails: data.thumbnails && typeof data.thumbnails === "object" ? data.thumbnails : undefined,
                statistics: data.statistics && typeof data.statistics === "object" ? data.statistics : undefined,
            };

            setChannelData(normalized);

            // Save to Cloud History
            try {
                await saveHistory('youtube-channel-id-finder', {
                    query: target,
                    channelTitle: normalized.title,
                    channelId: normalized.id,
                    customUrl: normalized.customUrl
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }
        } catch (err) {
            console.error("Search error:", err);
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [query]);

    const handleUrlAuto = useCallback((q: string) => {
        setQuery(q);
        void handleSearch(q);
    }, [handleSearch]);

    const avatarUrl =
        channelData?.thumbnails?.high?.url ||
        channelData?.thumbnails?.medium?.url ||
        channelData?.thumbnails?.default?.url;
    const canRenderAvatar = isAllowedNextImageUrl(avatarUrl) && !avatarError;

    return (
        <ToolPageLayout
            title="YouTube Channel ID Finder"
            slug="youtube-channel-id-finder"
            description="Find the unique Channel ID (UC...) and User ID for any YouTube channel instantly."
        >
            <div className="space-y-8">
                <Suspense fallback={null}>
                    <ChannelIdUrlSync onQuery={handleUrlAuto} />
                </Suspense>
                {/* Input Section */}
                <div className="max-w-2xl mx-auto space-y-4">
                    <PresetPills
                        label="Try sample creator channel"
                        options={CHANNEL_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = CHANNEL_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setQuery(preset.query);
                            void handleSearch(preset.query);
                        }}
                    />
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1">
                            <Input
                                label="Channel URL, Handle (@name), or Video URL"
                                placeholder="@MrBeast or https://youtube.com/..."
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setActivePreset(null);
                                    if (error) setError("");
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !loading) {
                                        void handleSearch();
                                    }
                                }}
                                error={error}
                            />
                        </div>
                        <div className="sm:pt-7">
                            <Button onClick={() => void handleSearch()} isLoading={loading} disabled={loading} className="w-full sm:w-auto">
                                {loading ? (
                                    <>
                                        <FaSpinner className="mr-2 animate-spin" />
                                        Searching...
                                    </>
                                ) : (
                                    <>
                                        <FaSearch className="mr-2" />
                                        Find ID
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>

                {error && <ErrorNotice message={error} onRetry={() => void handleSearch()} />}

                {/* Empty state before first run */}
                {!loading && !error && !channelData && (
                    <ToolEmptyState
                        icon={<FaIdCard aria-hidden="true" className="text-xl" />}
                        title="Channel ID details will appear here"
                        description="Enter a channel URL, @handle, or video URL above to reveal the permanent UC... channel ID, handle, and public channel stats."
                    />
                )}

                {/* Results Section */}
                {channelData && !loading && (
                    <div className="animate-fade-in space-y-6">
                        {/* Channel Header Card */}
                        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                                <div className="shrink-0">
                                    <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-slate-50 shadow-md bg-slate-100 flex items-center justify-center">
                                        {canRenderAvatar ? (
                                            <Image
                                                src={avatarUrl}
                                                alt={`${channelData.title} YouTube Channel profile picture`}
                                                fill
                                                sizes="(max-width: 640px) 96px, 128px"
                                                className="object-cover"
                                                onError={() => setAvatarError(true)}
                                            />
                                        ) : (
                                            <FaUser aria-hidden="true" className="w-10 h-10 text-slate-400" />
                                        )}
                                    </div>
                                </div>
                                <div className="flex-1 text-center sm:text-left space-y-2">
                                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                                        {channelData.title}
                                    </h2>
                                    {channelData.customUrl && (
                                        <div className="text-slate-500 font-medium">
                                            {channelData.customUrl}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap justify-center sm:justify-start gap-4 mt-2">
                                        <div className="bg-slate-50 px-3 py-1 rounded-lg text-sm text-slate-600">
                                            <span className="font-bold text-slate-900">
                                                {channelData.statistics?.hiddenSubscriberCount
                                                    ? "Hidden"
                                                    : formatStat(channelData.statistics?.subscriberCount)}
                                            </span>{" "}
                                            Subscribers
                                        </div>
                                        <div className="bg-slate-50 px-3 py-1 rounded-lg text-sm text-slate-600">
                                            <span className="font-bold text-slate-900">
                                                {formatStat(channelData.statistics?.videoCount)}
                                            </span>{" "}
                                            Videos
                                        </div>
                                        <div className="bg-slate-50 px-3 py-1 rounded-lg text-sm text-slate-600">
                                            <span className="font-bold text-slate-900">
                                                {formatStat(channelData.statistics?.viewCount)}
                                            </span>{" "}
                                            Views
                                        </div>
                                        {channelData.country && (
                                            <div className="bg-slate-50 px-3 py-1 rounded-lg text-sm text-slate-600 inline-flex items-center gap-1.5">
                                                <FaGlobe className="w-3 h-3 text-slate-400" />
                                                <span className="font-bold text-slate-900">{channelData.country}</span>
                                            </div>
                                        )}
                                        {channelData.publishedAt && (
                                            <div className="bg-slate-50 px-3 py-1 rounded-lg text-sm text-slate-600 inline-flex items-center gap-1.5">
                                                <FaCalendarAlt className="w-3 h-3 text-slate-400" />
                                                <span>Joined {new Date(channelData.publishedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
                                            </div>
                                        )}
                                    </div>
                                    {avatarUrl && (
                                        <div className="pt-2">
                                            <a
                                                href={`/api/download-image?url=${encodeURIComponent(avatarUrl)}&filename=${encodeURIComponent(`${channelData.id}-avatar.jpg`)}`}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-100 text-xs font-bold text-slate-800 hover:text-purple-800 transition-colors"
                                            >
                                                <FaDownload className="w-3 h-3" /> Download HD Avatar
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-blue-100 rounded-lg">
                                        <FaIdCard className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900">Permanent Channel ID (UC...)</h3>
                                </div>
                                <div className="bg-white rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                                    <code className="text-sm sm:text-base font-mono text-blue-600 break-all">
                                        {channelData.id}
                                    </code>
                                    <CopyButton text={channelData.id} variant="icon" />
                                </div>
                                <p className="mt-2.5 text-xs text-blue-800">
                                    Never changes even if the creator renames their @handle.
                                </p>
                            </div>

                            <div className="bg-purple-50 border border-purple-100 rounded-2xl p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-purple-100 rounded-lg">
                                        <FaUser className="w-5 h-5 text-purple-600" />
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900">Handle &amp; Subscribe Link</h3>
                                </div>
                                <div className="bg-white rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                                    <code className="text-sm sm:text-base font-mono text-purple-600 break-all">
                                        {channelData.customUrl || `https://youtube.com/channel/${channelData.id}`}
                                    </code>
                                    <CopyButton
                                        text={`https://www.youtube.com/channel/${channelData.id}?sub_confirmation=1`}
                                        variant="button"
                                        label="Copy Sub Link"
                                    />
                                </div>
                                <p className="mt-2.5 text-xs text-purple-800">
                                    One-click subscribe popup URL ready for bios &amp; descriptions.
                                </p>
                            </div>

                            {channelData.uploadsPlaylistId && (
                                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5">
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="p-2 bg-emerald-100 rounded-lg">
                                                <FaListUl className="w-5 h-5 text-emerald-700" />
                                            </div>
                                            <h3 className="text-base font-bold text-slate-900">All-Uploads Playlist ID (UU...)</h3>
                                        </div>
                                        <Link
                                            href={`/tools/youtube-playlist-length-calculator?list=${encodeURIComponent(channelData.uploadsPlaylistId)}`}
                                            className="text-xs font-extrabold text-emerald-700 hover:underline"
                                        >
                                            Calc Total Hours →
                                        </Link>
                                    </div>
                                    <div className="bg-white rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                                        <code className="text-sm font-mono text-emerald-700 break-all">
                                            {channelData.uploadsPlaylistId}
                                        </code>
                                        <CopyButton text={channelData.uploadsPlaylistId} variant="icon" />
                                    </div>
                                </div>
                            )}

                            {channelData.rssFeedUrl && (
                                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5">
                                    <div className="flex items-center gap-2.5 mb-3">
                                        <div className="p-2 bg-amber-100 rounded-lg">
                                            <FaRss className="w-5 h-5 text-amber-700" />
                                        </div>
                                        <h3 className="text-base font-bold text-slate-900">Live XML RSS Feed (Zero-API)</h3>
                                    </div>
                                    <div className="bg-white rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                                        <code className="text-xs font-mono text-amber-900 break-all">
                                            {channelData.rssFeedUrl}
                                        </code>
                                        <CopyButton text={channelData.rssFeedUrl} variant="icon" />
                                    </div>
                                </div>
                            )}
                        </div>

                        {channelData.keywords && (
                            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
                                <h3 className="text-sm font-bold text-slate-900">Channel Branding Keywords</h3>
                                <div className="flex flex-wrap gap-1.5">
                                    {(channelData.keywords.match(/"[^"]+"|\S+/g) || []).slice(0, 24).map((kw, idx) => (
                                        <span key={idx} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                                            {kw.replace(/^"|"$/g, "")}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Channel Description */}
                        {channelData.description && (
                            <div className="bg-slate-50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold text-slate-900 mb-3">About Channel</h3>
                                <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed max-h-48 overflow-y-auto">
                                    {channelData.description}
                                </p>
                            </div>
                        )}

                        <WorkflowBridgeCard
                            subtitle="Scan this channel's top breakout videos or benchmark live subscriber counts."
                            actions={[
                                {
                                    href: `/tools/channel-outlier-scanner?handle=${encodeURIComponent(channelData.customUrl || channelData.id)}`,
                                    label: "Scan Breakout Outliers",
                                    description: "Find this channel's 2x-10x outlier videos vs its median views.",
                                },
                                {
                                    href: "/tools/youtube-subscriber-count-checker",
                                    label: "Check Live Sub Benchmarks",
                                    description: "Inspect total views, uploads, and per-video averages.",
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
