"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { FaSpinner, FaListUl, FaPlayCircle, FaForward } from "react-icons/fa";

import Image from "next/image";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";

interface PlaylistResult {
    playlistInfo: {
        title: string;
        thumbnail?: string;
        channelTitle?: string;
    };
    videoCount: number;
    totalSeconds: number;
    averageSeconds: number;
}

const ALLOWED_IMAGE_HOSTS = new Set([
    "i.ytimg.com",
    "img.youtube.com",
    "yt3.ggpht.com",
    "yt3.googleusercontent.com",
    "lh3.googleusercontent.com",
    "placehold.co",
]);

function isAllowedThumbUrl(url?: string | null): url is string {
    if (!url || typeof url !== "string" || !url.trim()) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
        return false;
    }
}

function normalizePlaylistQuery(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (!/^https?:\/\//i.test(trimmed) && /^(?:www\.|m\.)?youtube\.com\//i.test(trimmed)) {
        return `https://${trimmed}`;
    }
    return trimmed;
}

const SPEED_OPTIONS = [
    {
        speed: 1.25,
        label: "1.25x Speed",
        cardClass: "bg-blue-50 border-blue-100",
        titleClass: "text-blue-700",
        subClass: "text-blue-700",
    },
    {
        speed: 1.5,
        label: "1.50x Speed",
        cardClass: "bg-purple-50 border-purple-100",
        titleClass: "text-purple-700",
        subClass: "text-purple-700",
    },
    {
        speed: 1.75,
        label: "1.75x Speed",
        cardClass: "bg-amber-50 border-amber-100",
        titleClass: "text-amber-800",
        subClass: "text-amber-800",
    },
    {
        speed: 2,
        label: "2.00x Speed",
        cardClass: "bg-green-50 border-green-100",
        titleClass: "text-green-700",
        subClass: "text-green-700",
    },
] as const;

const PLAYLIST_PRESETS = [
    { label: "⚛️ Net Ninja React", url: "https://www.youtube.com/playlist?list=PL4cUxeGkcC9gZD-Tvwfod2gaISzfRiP9d" },
    { label: "🚀 Traversy JS", url: "https://www.youtube.com/playlist?list=PLillGF-RfqbY3c2r0htQyVbDJJoBFE6Rb" },
    { label: "🎵 Top YouTube Tracks", url: "https://www.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI" },
];

export default function PlaylistLengthCalculator() {
    const [query, setQuery] = useState("");
    const [result, setResult] = useState<PlaylistResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [thumbError, setThumbError] = useState(false);

    const handleCalculate = async (overrideQuery?: string) => {
        const target = normalizePlaylistQuery(overrideQuery ?? query);
        setError("");
        setResult(null);
        setThumbError(false);

        if (!target) {
            setError("Please enter a playlist URL");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/playlist-length", {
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
                            ? "Playlist lookup is temporarily unavailable. Please try again later."
                            : "Failed to calculate playlist length")
                );
                return;
            }

            if (!data.playlistInfo || !Number.isFinite(Number(data.totalSeconds))) {
                setError("Unexpected response from playlist service. Please try again.");
                return;
            }

            const normalized: PlaylistResult = {
                playlistInfo: {
                    title:
                        typeof data.playlistInfo.title === "string" && data.playlistInfo.title.trim()
                            ? data.playlistInfo.title.trim()
                            : "YouTube Playlist",
                    thumbnail:
                        typeof data.playlistInfo.thumbnail === "string"
                            ? data.playlistInfo.thumbnail
                            : undefined,
                    channelTitle:
                        typeof data.playlistInfo.channelTitle === "string" &&
                        data.playlistInfo.channelTitle.trim()
                            ? data.playlistInfo.channelTitle.trim()
                            : "YouTube Creator",
                },
                videoCount: Number.isFinite(Number(data.videoCount)) ? Number(data.videoCount) : 0,
                totalSeconds: Math.max(0, Math.round(Number(data.totalSeconds))),
                averageSeconds: Number.isFinite(Number(data.averageSeconds))
                    ? Math.max(0, Math.round(Number(data.averageSeconds)))
                    : 0,
            };

            setResult(normalized);

            // Save to Cloud History
            try {
                await saveHistory('youtube-playlist-length-calculator', {
                    query: target,
                    playlistTitle: normalized.playlistInfo.title,
                    videoCount: normalized.videoCount,
                    totalSeconds: normalized.totalSeconds
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }
        } catch (err) {
            console.error("Calculation error:", err);
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const formatFullDuration = (seconds: number) => {
        if (!Number.isFinite(seconds) || seconds <= 0) return "0 seconds";
        const whole = Math.floor(seconds);
        const days = Math.floor(whole / (3600 * 24));
        const hours = Math.floor((whole % (3600 * 24)) / 3600);
        const minutes = Math.floor((whole % 3600) / 60);
        const secs = whole % 60;

        const parts = [];
        if (days > 0) parts.push(`${days} days`);
        if (hours > 0) parts.push(`${hours} hours`);
        if (minutes > 0) parts.push(`${minutes} minutes`);
        if (secs > 0) parts.push(`${secs} seconds`);

        if (parts.length === 0) return "0 seconds";
        return parts.join(", ");
    };

    // Helper to format concise time for speed cards
    const formatConcise = (seconds: number) => {
        if (!Number.isFinite(seconds) || seconds <= 0) return "0m 0s";
        const whole = Math.floor(seconds);
        const h = Math.floor(whole / 3600);
        const m = Math.floor((whole % 3600) / 60);
        const s = whole % 60;

        if (h > 0) return `${h}h ${m}m ${s}s`;
        return `${m}m ${s}s`;
    };

    return (
        <ToolPageLayout
            title="YouTube Playlist Length Calculator"
            slug="youtube-playlist-length-calculator"
            description="Find out exactly how long a YouTube playlist is. See total duration and time at different playback speeds."
        >
            <div className="space-y-8">
                {/* Input Section */}
                <div className="max-w-2xl mx-auto space-y-4">
                    <PresetPills
                        label="Try sample YouTube playlist"
                        options={PLAYLIST_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = PLAYLIST_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setQuery(preset.url);
                            void handleCalculate(preset.url);
                        }}
                    />
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1">
                            <Input
                                label="Playlist URL"
                                placeholder="https://youtube.com/playlist?list=..."
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setActivePreset(null);
                                    if (error) setError("");
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !loading) {
                                        void handleCalculate();
                                    }
                                }}
                                error={error}
                            />
                        </div>
                        <div className="sm:pt-7">
                            <Button onClick={() => void handleCalculate()} isLoading={loading} disabled={loading} className="w-full sm:w-auto">
                                {loading ? (
                                    <>
                                        <FaSpinner className="mr-2 animate-spin" />
                                        Calculating...
                                    </>
                                ) : (
                                    <>
                                        <FaListUl className="mr-2" />
                                        Calculate Length
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>

                {error && <ErrorNotice message={error} onRetry={() => void handleCalculate()} />}

                {/* Empty state before first run */}
                {!loading && !error && !result && (
                    <ToolEmptyState
                        icon={<FaListUl aria-hidden="true" className="text-xl" />}
                        title="Playlist duration will appear here"
                        description="Paste a YouTube playlist URL above to see its total length, average video length, and watch time at 1.25x, 1.5x, 1.75x, and 2x speeds."
                    />
                )}

                {/* Results Section */}
                {result && !loading && (
                    <div className="animate-fade-in space-y-6">
                        {/* Playlist Info */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex gap-4 items-center min-w-0">
                                    <div className="relative w-24 h-16 sm:w-32 sm:h-20 shrink-0 rounded-lg overflow-hidden bg-slate-200">
                                        {
                                            isAllowedThumbUrl(result.playlistInfo.thumbnail) && !thumbError ? (
                                                <Image
                                                    src={result.playlistInfo.thumbnail}
                                                    alt={`${result.playlistInfo.title} YouTube playlist thumbnail preview`}
                                                    fill
                                                    sizes="(max-width: 640px) 96px, 128px"
                                                    className="object-cover"
                                                    onError={() => setThumbError(true)}
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                                    <FaPlayCircle className="w-8 h-8" />
                                                </div>
                                            )
                                        }
                                    </div>
                                    <div className="min-w-0">
                                        <h2 className="text-lg font-bold text-slate-900 line-clamp-1">
                                            {result.playlistInfo.title}
                                        </h2>
                                        <div className="text-sm text-slate-600">
                                            by {result.playlistInfo.channelTitle || "YouTube Creator"} • {result.videoCount} videos
                                        </div>
                                    </div>
                                </div>
                                <CopyButton
                                    text={`YouTube Playlist: ${result.playlistInfo.title}\n• Videos: ${result.videoCount} (Avg ${formatFullDuration(result.averageSeconds)})\n• 1.00x: ${formatFullDuration(result.totalSeconds)}\n• 1.25x: ${formatConcise(Math.round(result.totalSeconds / 1.25))}\n• 1.50x: ${formatConcise(Math.round(result.totalSeconds / 1.5))}\n• 2.00x: ${formatConcise(Math.round(result.totalSeconds / 2))}\nCalculated at https://www.youtubetoolshub.com/tools/youtube-playlist-length-calculator`}
                                    variant="button"
                                    label="Copy Watch Plan"
                                />
                            </div>
                        </div>

                        {/* Main Result */}
                        <div className="bg-gradient-to-br from-emerald-700 to-emerald-800 rounded-2xl p-8 text-center text-white shadow-lg shadow-emerald-500/20">
                            <div className="text-emerald-50 mb-2 font-medium">Total Duration</div>
                            <div className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 tracking-tight">
                                {formatFullDuration(result.totalSeconds)}
                            </div>
                            <div className="inline-flex items-center gap-2 bg-white/20 px-4 py-1.5 rounded-full text-sm backdrop-blur-sm">
                                <span className="text-white/95">Average video length:</span>
                                <span className="font-bold">{formatFullDuration(result.averageSeconds)}</span>
                            </div>
                        </div>

                        {/* Speed Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {SPEED_OPTIONS.map((item) => {
                                const speedSeconds = Math.round(result.totalSeconds / item.speed);
                                const savedSeconds = Math.max(0, result.totalSeconds - speedSeconds);
                                return (
                                    <div key={item.speed} className={`border rounded-xl p-5 ${item.cardClass}`}>
                                        <div className={`flex items-center gap-2 mb-2 ${item.titleClass}`}>
                                            <FaForward className="w-4 h-4" />
                                            <span className="font-bold">{item.label}</span>
                                        </div>
                                        <div className="text-xl font-bold text-slate-900">
                                            {formatFullDuration(speedSeconds)}
                                        </div>
                                        <div className={`text-xs mt-1 font-medium ${item.subClass}`}>
                                            Save {formatConcise(savedSeconds)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Turn playlist binge duration into YPP watch hours or study transcripts."
                            actions={[
                                {
                                    href: "/tools/youtube-watch-hours-calculator",
                                    label: "Estimate YPP 4,000 Watch Hours",
                                    description: "Calculate how many views this playlist length needs to unlock YouTube Partner Program.",
                                },
                                {
                                    href: "/tools/youtube-transcript-downloader",
                                    label: "Extract Lecture Transcripts",
                                    description: "Pull searchable subtitles and study chapters from any playlist video.",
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
