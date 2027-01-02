"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { useExport } from "@/hooks/useExport";
import { generateCSV } from "@/lib/utils";
import { FaSpinner, FaListUl, FaPlayCircle, FaForward, FaDownload, FaClock } from "react-icons/fa";

import Image from "next/image";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";

interface PlaylistVideoItem {
    index: number;
    videoId: string;
    title: string;
    durationSeconds: number;
}

interface PlaylistResult {
    playlistInfo: {
        title: string;
        thumbnail?: string;
        channelTitle?: string;
    };
    videoCount: number;
    totalSeconds: number;
    averageSeconds: number;
    videos: PlaylistVideoItem[];
    unavailableCount: number;
    partial: boolean;
}

function PlaylistUrlSync({ onList }: { onList: (q: string) => void }) {
    const sp = useSearchParams();
    const listParam = (sp.get("list") || sp.get("url") || "").trim();
    const lastRef = useRef("");
    useEffect(() => {
        if (!listParam || lastRef.current === listParam) return;
        lastRef.current = listParam;
        onList(listParam.includes("http") ? listParam : `https://www.youtube.com/playlist?list=${listParam}`);
    }, [listParam, onList]);
    return null;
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
    const [rangeFrom, setRangeFrom] = useState<number>(1);
    const [rangeTo, setRangeTo] = useState<number>(500);
    const [watchedIndices, setWatchedIndices] = useState<Set<number>>(new Set());
    const [customSpeed, setCustomSpeed] = useState<number>(1.5);
    const [dailyStudyMins, setDailyStudyMins] = useState<number>(60);
    const { downloadCsv } = useExport();

    const handleCalculate = useCallback(async (overrideQuery?: string) => {
        const target = normalizePlaylistQuery(overrideQuery ?? query);
        setError("");
        setResult(null);
        setThumbError(false);
        setWatchedIndices(new Set());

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

            const videos: PlaylistVideoItem[] = Array.isArray(data.videos)
                ? data.videos.map((v: Record<string, unknown>, idx: number) => ({
                      index: Number(v.index) || idx + 1,
                      videoId: typeof v.videoId === "string" ? v.videoId : "",
                      title: typeof v.title === "string" && v.title.trim() ? v.title.trim() : `Video #${idx + 1}`,
                      durationSeconds: Math.max(0, Math.round(Number(v.durationSeconds) || 0)),
                  }))
                : [];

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
                videoCount: Number.isFinite(Number(data.videoCount)) ? Number(data.videoCount) : videos.length,
                totalSeconds: Math.max(0, Math.round(Number(data.totalSeconds))),
                averageSeconds: Number.isFinite(Number(data.averageSeconds))
                    ? Math.max(0, Math.round(Number(data.averageSeconds)))
                    : 0,
                videos,
                unavailableCount: Number.isFinite(Number(data.unavailableCount)) ? Number(data.unavailableCount) : 0,
                partial: Boolean(data.partial),
            };

            setResult(normalized);
            setRangeFrom(1);
            setRangeTo(Math.max(1, normalized.videos.length || normalized.videoCount));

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
    }, [query]);

    const handleUrlAuto = useCallback((urlVal: string) => {
        setQuery(urlVal);
        void handleCalculate(urlVal);
    }, [handleCalculate]);

    const slicedStats = useMemo(() => {
        if (!result) return null;
        if (result.videos.length === 0) {
            return {
                activeVideos: [] as PlaylistVideoItem[],
                remainingSeconds: result.totalSeconds,
                activeCount: result.videoCount,
                avgSeconds: result.averageSeconds,
            };
        }
        const safeFrom = Math.max(1, Math.min(rangeFrom, result.videos.length));
        const safeTo = Math.max(safeFrom, Math.min(rangeTo, result.videos.length));
        const activeVideos = result.videos.slice(safeFrom - 1, safeTo);
        const remainingVideos = activeVideos.filter((v) => !watchedIndices.has(v.index));
        const remainingSeconds = remainingVideos.reduce((acc, v) => acc + v.durationSeconds, 0);
        const avgSeconds = remainingVideos.length > 0 ? Math.round(remainingSeconds / remainingVideos.length) : 0;
        return {
            activeVideos,
            remainingSeconds,
            activeCount: remainingVideos.length,
            avgSeconds,
        };
    }, [result, rangeFrom, rangeTo, watchedIndices]);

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
                <Suspense fallback={null}>
                    <PlaylistUrlSync onList={handleUrlAuto} />
                </Suspense>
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
                {result && slicedStats && !loading && (() => {
                    const effectiveSeconds = slicedStats.remainingSeconds;
                    const customSpeedSeconds = Math.round(effectiveSeconds / Math.max(0.5, customSpeed));
                    const studyDaysNeeded = Math.max(1, Math.ceil((customSpeedSeconds / 60) / Math.max(5, dailyStudyMins)));
                    const finishDate = new Date();
                    finishDate.setDate(finishDate.getDate() + studyDaysNeeded);
                    const finishLabel = finishDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

                    return (
                    <div className="animate-fade-in space-y-6">
                        {(result.partial || result.unavailableCount > 0) && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-900">
                                {result.partial && "Large playlist capped at first 500 videos. "}
                                {result.unavailableCount > 0 &&
                                    `${result.unavailableCount} private or deleted video(s) skipped.`}
                            </div>
                        )}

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
                                            by {result.playlistInfo.channelTitle || "YouTube Creator"} • {slicedStats.activeCount} remaining of {result.videoCount} videos
                                        </div>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {result.videos.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const csv = generateCSV(
                                                    slicedStats.activeVideos.map((v) => ({
                                                        Index: v.index,
                                                        Title: v.title,
                                                        Duration: formatConcise(v.durationSeconds),
                                                        Seconds: v.durationSeconds,
                                                        Status: watchedIndices.has(v.index) ? "Watched" : "Unwatched",
                                                        URL: v.videoId ? `https://www.youtube.com/watch?v=${v.videoId}` : "",
                                                    })),
                                                    ["Index", "Title", "Duration", "Seconds", "Status", "URL"],
                                                );
                                                downloadCsv("youtube-playlist-study-plan.csv", csv);
                                            }}
                                            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-purple-300"
                                        >
                                            <FaDownload className="w-3 h-3" /> CSV
                                        </button>
                                    )}
                                    <CopyButton
                                        text={`YouTube Playlist: ${result.playlistInfo.title}\n• Active Videos: ${slicedStats.activeCount} (Avg ${formatFullDuration(slicedStats.avgSeconds)})\n• 1.00x: ${formatFullDuration(effectiveSeconds)}\n• ${customSpeed.toFixed(2)}x: ${formatConcise(customSpeedSeconds)}\n• At ${dailyStudyMins}m/day: Finish in ${studyDaysNeeded} day(s) (${finishLabel})`}
                                        variant="button"
                                        label="Copy Watch Plan"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Range Slicer + Custom Speed + Study Pace Planner */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                            {result.videos.length > 1 && (
                                <div className="space-y-1.5">
                                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 block">
                                        Range Slicer (Video # to #)
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min={1}
                                            max={result.videos.length}
                                            value={rangeFrom}
                                            onChange={(e) => setRangeFrom(Math.max(1, Number(e.target.value) || 1))}
                                            aria-label="From video index"
                                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                                        />
                                        <span className="text-xs font-bold text-slate-500">to</span>
                                        <input
                                            type="number"
                                            min={rangeFrom}
                                            max={result.videos.length}
                                            value={rangeTo}
                                            onChange={(e) => setRangeTo(Math.min(result.videos.length, Number(e.target.value) || result.videos.length))}
                                            aria-label="To video index"
                                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-extrabold text-slate-700">
                                    <span>Custom Speed</span>
                                    <span className="text-purple-700">{customSpeed.toFixed(2)}x ({formatConcise(customSpeedSeconds)})</span>
                                </div>
                                <input
                                    type="range"
                                    min={0.5}
                                    max={3}
                                    step={0.05}
                                    value={customSpeed}
                                    onChange={(e) => setCustomSpeed(Number(e.target.value))}
                                    className="w-full accent-purple-600 cursor-pointer"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-extrabold text-slate-700">
                                    <span className="inline-flex items-center gap-1"><FaClock className="w-3 h-3 text-emerald-600" /> Daily Study Pace</span>
                                    <span className="text-emerald-700">{dailyStudyMins} min/day → {finishLabel}</span>
                                </div>
                                <input
                                    type="range"
                                    min={15}
                                    max={240}
                                    step={15}
                                    value={dailyStudyMins}
                                    onChange={(e) => setDailyStudyMins(Number(e.target.value))}
                                    className="w-full accent-emerald-600 cursor-pointer"
                                />
                            </div>
                        </div>

                        {/* Main Result */}
                        <div className="bg-gradient-to-br from-emerald-700 to-emerald-800 rounded-2xl p-8 text-center text-white shadow-lg shadow-emerald-500/20">
                            <div className="text-emerald-50 mb-2 font-medium">
                                {watchedIndices.size > 0 || rangeFrom > 1 || rangeTo < result.videos.length
                                    ? "Selected Remaining Watch Time"
                                    : "Total Duration"}
                            </div>
                            <div className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 tracking-tight">
                                {formatFullDuration(effectiveSeconds)}
                            </div>
                            <div className="inline-flex flex-wrap items-center justify-center gap-2 bg-white/20 px-4 py-1.5 rounded-full text-sm backdrop-blur-sm">
                                <span className="text-white/95">Average video length:</span>
                                <span className="font-bold">{formatFullDuration(slicedStats.avgSeconds)}</span>
                                <span className="opacity-60">•</span>
                                <span className="font-bold">{studyDaysNeeded} day(s) at {dailyStudyMins}m/day ({customSpeed.toFixed(2)}x)</span>
                            </div>
                        </div>

                        {/* Speed Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {SPEED_OPTIONS.map((item) => {
                                const speedSeconds = Math.round(effectiveSeconds / item.speed);
                                const savedSeconds = Math.max(0, effectiveSeconds - speedSeconds);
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

                        {/* Interactive Watched-Video Progress Checklist */}
                        {slicedStats.activeVideos.length > 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                                        Interactive Course Progress Checklist ({watchedIndices.size} checked off)
                                    </span>
                                    {watchedIndices.size > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setWatchedIndices(new Set())}
                                            className="cursor-pointer text-xs font-bold text-purple-700 hover:underline"
                                        >
                                            Reset Checked
                                        </button>
                                    )}
                                </div>
                                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                                    {slicedStats.activeVideos.map((v) => {
                                        const isDone = watchedIndices.has(v.index);
                                        return (
                                            <label
                                                key={`${v.index}-${v.videoId}`}
                                                className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs cursor-pointer hover:bg-slate-50 ${
                                                    isDone ? "opacity-55 line-through" : ""
                                                }`}
                                            >
                                                <span className="flex items-center gap-2.5 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isDone}
                                                        onChange={() => {
                                                            setWatchedIndices((prev) => {
                                                                const next = new Set(prev);
                                                                if (next.has(v.index)) next.delete(v.index);
                                                                else next.add(v.index);
                                                                return next;
                                                            });
                                                        }}
                                                        className="rounded accent-emerald-600"
                                                    />
                                                    <span className="font-mono text-slate-400 w-7 shrink-0">#{v.index}</span>
                                                    <span className="font-semibold text-slate-800 truncate">{v.title}</span>
                                                </span>
                                                <span className="font-mono font-bold text-slate-600 shrink-0">
                                                    {formatConcise(v.durationSeconds)}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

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
                    );
                })()}

                <YouTubeApiAttribution />
            </div>
        </ToolPageLayout>
    );
}
