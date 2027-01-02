"use client";

import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { useExport } from "@/hooks/useExport";
import { FaSearch, FaSpinner, FaTrophy, FaFilter, FaQuoteLeft, FaUser, FaDownload } from "react-icons/fa";
import Image from "next/image";
import confetti from "canvas-confetti";
import { saveHistory } from "@/lib/history";
import { extractVideoId, generateCSV } from "@/lib/utils";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";



interface Comment {
    id: string;
    text: string;
    authorDisplayName: string;
    authorProfileImageUrl?: string;
    authorChannelUrl?: string;
    publishedAt?: string;
    likeCount?: number;
}

const ALLOWED_AVATAR_HOSTS = new Set([
    "yt3.ggpht.com",
    "yt3.googleusercontent.com",
    "lh3.googleusercontent.com",
    "i.ytimg.com",
    "img.youtube.com",
    "avatars.githubusercontent.com",
    "placehold.co",
]);

function isAllowedAvatarUrl(url?: string | null): url is string {
    if (!url || typeof url !== "string" || !url.trim()) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && ALLOWED_AVATAR_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
        return false;
    }
}

function isSafeHttpUrl(url?: string | null): url is string {
    if (!url || typeof url !== "string" || !url.trim()) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

function formatPublishedDate(dateStr?: string): string {
    if (!dateStr) return "Unknown date";
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? "Unknown date" : parsed.toLocaleDateString();
}

function computeFilteredComments(
    comments: Comment[],
    duplicates: boolean,
    text: string,
    cutoffDate: string,
    excludeAuthor: string,
): Comment[] {
    let result = [...comments];

    if (text) {
        const lowerFilter = text.toLowerCase();
        result = result.filter((c) => (c.text ?? "").toLowerCase().includes(lowerFilter));
    }

    if (cutoffDate) {
        const cutoffMs = Date.parse(`${cutoffDate}T23:59:59Z`);
        if (Number.isFinite(cutoffMs)) {
            result = result.filter((c) => {
                if (!c.publishedAt) return true;
                const ts = Date.parse(c.publishedAt);
                return !Number.isFinite(ts) || ts <= cutoffMs;
            });
        }
    }

    if (excludeAuthor.trim()) {
        const lowerEx = excludeAuthor.trim().toLowerCase().replace(/^@/, "");
        result = result.filter((c) => {
            const name = (c.authorDisplayName || "").toLowerCase().replace(/^@/, "");
            return !name.includes(lowerEx);
        });
    }

    if (duplicates) {
        const seen = new Set<string>();
        result = result.filter((c) => {
            const uniqueId = c.authorChannelUrl || c.authorDisplayName || c.id;
            if (seen.has(uniqueId)) return false;
            seen.add(uniqueId);
            return true;
        });
    }

    return result;
}

const COMMENT_PRESETS = [
    { label: "🏛️ Me at the Zoo (First Video)", url: "https://www.youtube.com/watch?v=jNQXAC9IVRw" },
    { label: "🎵 Popular Music Video", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    { label: "🌍 8K Nature HDR", url: "https://www.youtube.com/watch?v=LXb3EKWsInQ" },
];

export default function CommentPicker() {
    const [url, setUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(false);
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [hasFetched, setHasFetched] = useState(false);
    const [loadedVideoId, setLoadedVideoId] = useState("");
    const [loadedUrl, setLoadedUrl] = useState("");
    const [avatarError, setAvatarError] = useState(false);

    // Data
    const [originalComments, setOriginalComments] = useState<Comment[]>([]);
    const [filteredComments, setFilteredComments] = useState<Comment[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const [winners, setWinners] = useState<Comment[]>([]);
    const [rollingName, setRollingName] = useState<string>("");

    // Settings
    const [filterDuplicates, setFilterDuplicates] = useState(true);
    const [filterText, setFilterText] = useState("");
    const [cutoffDate, setCutoffDate] = useState("");
    const [excludeOwner, setExcludeOwner] = useState("");
    const [winnerCount, setWinnerCount] = useState<number>(1);
    const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const rollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const { downloadCsv } = useExport();
    const winner = winners[0] || null;

    const handleDownloadEntriesCsv = () => {
        if (filteredComments.length === 0) return;
        const headers = ["Entry", "Author", "Comment", "Likes", "Published At", "Comment URL"];
        const rows = filteredComments.map((c, idx) => ({
            Entry: idx + 1,
            Author: c.authorDisplayName,
            Comment: c.text.replace(/\s+/g, " "),
            Likes: c.likeCount ?? 0,
            "Published At": c.publishedAt || "",
            "Comment URL": `https://www.youtube.com/watch?v=${loadedVideoId}&lc=${c.id}`,
        }));
        const csv = generateCSV(rows, headers);
        downloadCsv(`giveaway-entries-${loadedVideoId || "youtube"}.csv`, csv);
    };

    useEffect(() => {
        return () => {
            if (pickTimerRef.current) clearTimeout(pickTimerRef.current);
            if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
        };
    }, []);

    const handleLoadComments = async (overrideUrl?: string) => {
        const targetUrl = (overrideUrl ?? url).trim();
        if (pickTimerRef.current) {
            clearTimeout(pickTimerRef.current);
            pickTimerRef.current = null;
        }
        if (rollIntervalRef.current) {
            clearInterval(rollIntervalRef.current);
            rollIntervalRef.current = null;
        }
        setLoading(false);
        setError("");
        setWinners([]);
        setRollingName("");
        setHasMore(false);
        setAvatarError(false);
        setHasFetched(false);
        setLoadedVideoId("");
        setLoadedUrl("");
        setOriginalComments([]);
        setFilteredComments([]);

        if (!targetUrl) {
            setError("Please enter a video URL");
            return;
        }

        setFetching(true);

        try {
            const response = await fetch("/api/comment-picker", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ url: targetUrl }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    data?.error ||
                        (response.status === 503
                            ? "YouTube comment lookup is temporarily unavailable. Please try again later."
                            : "Failed to load comments")
                );
                return;
            }

            if (!Array.isArray(data.comments)) {
                setError("Unexpected response from comment service. Please try again.");
                return;
            }

            const resolvedVideoId =
                typeof data.videoId === "string" && data.videoId.trim()
                    ? data.videoId.trim()
                    : extractVideoId(targetUrl) || "";

            setLoadedVideoId(resolvedVideoId);
            setLoadedUrl(targetUrl);
            setHasFetched(true);
            setHasMore(Boolean(data.hasMore));
            setOriginalComments(data.comments);
            setFilteredComments(
                computeFilteredComments(data.comments, filterDuplicates, filterText, cutoffDate, excludeOwner)
            );
        } catch (err) {
            console.error("Comment load error:", err);
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setFetching(false);
        }
    };

    // Re-apply filters when settings change
    const handleSettingChange = (
        duplicates: boolean,
        text: string,
        nextCutoff: string = cutoffDate,
        nextExclude: string = excludeOwner,
    ) => {
        setFilterDuplicates(duplicates);
        setFilterText(text);
        setCutoffDate(nextCutoff);
        setExcludeOwner(nextExclude);
        setFilteredComments(
            computeFilteredComments(originalComments, duplicates, text, nextCutoff, nextExclude)
        );
        setWinners([]);
    };

    const pickWinner = (appendBackup = false) => {
        const existingKeys = new Set(
            appendBackup ? winners.map((w) => w.authorChannelUrl || w.authorDisplayName || w.id) : [],
        );
        const pool = filteredComments.filter(
            (c) => !existingKeys.has(c.authorChannelUrl || c.authorDisplayName || c.id),
        );
        if (pool.length === 0) return;

        if (pickTimerRef.current) clearTimeout(pickTimerRef.current);
        if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);

        setAvatarError(false);
        setLoading(true);
        const drawTargetCount = appendBackup ? 1 : Math.min(winnerCount, pool.length);

        // Slot-reel live candidate flash animation
        rollIntervalRef.current = setInterval(() => {
            const sample = pool[Math.floor(Math.random() * pool.length)];
            if (sample) setRollingName(sample.authorDisplayName);
        }, 75);

        pickTimerRef.current = setTimeout(async () => {
            pickTimerRef.current = null;
            if (rollIntervalRef.current) {
                clearInterval(rollIntervalRef.current);
                rollIntervalRef.current = null;
            }
            setRollingName("");

            const working = [...pool];
            const drawn: Comment[] = [];
            for (let i = 0; i < drawTargetCount && working.length > 0; i++) {
                const idx = getSecureRandomIndex(working.length);
                drawn.push(working.splice(idx, 1)[0]);
            }

            const nextWinners = appendBackup ? [...winners, ...drawn] : drawn;
            setWinners(nextWinners);
            setLoading(false);

            const primary = drawn[0];
            if (primary) {
                try {
                    await saveHistory('youtube-comment-picker', {
                        url: loadedUrl || url,
                        videoId: loadedVideoId,
                        winnerName: primary.authorDisplayName,
                        winnerComment: primary.text
                    });
                } catch (error) {
                    console.error("Failed to save to cloud history:", error);
                }
            }

            try {
                const fireConfetti = confetti.create(undefined, {
                    resize: true,
                    useWorker: false,
                });
                fireConfetti({
                    particleCount: 150,
                    spread: 70,
                    origin: { y: 0.6 },
                });
            } catch {
                // Non-fatal in headless environments without canvas
            }
        }, 1100);
    };

    return (
        <ToolPageLayout
            title="YouTube Comment Picker"
            slug="youtube-comment-picker"
            description="Pick a random winner for your YouTube giveaway. Filter duplicates and find a fair winner instantly."
        >
            <div className="space-y-8">
                {/* Input Section */}
                <div className="max-w-2xl mx-auto space-y-4">
                    <PresetPills
                        label="Load sample giveaway video"
                        options={COMMENT_PRESETS.map((p, idx) => ({
                            id: `preset-${idx}`,
                            label: p.label.replace(/^\S+\s/, ""),
                            icon: p.label.match(/^\S+/)?.[0],
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const preset = COMMENT_PRESETS[Number(id.replace("preset-", ""))];
                            if (!preset) return;
                            setActivePreset(id);
                            setUrl(preset.url);
                            void handleLoadComments(preset.url);
                        }}
                    />
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1">
                            <Input
                                label="Video URL"
                                placeholder="https://youtube.com/watch?v=..."
                                value={url}
                                onChange={(e) => {
                                    setUrl(e.target.value);
                                    setActivePreset(null);
                                    if (error) setError("");
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !fetching) {
                                        void handleLoadComments();
                                    }
                                }}
                                error={error}
                            />
                        </div>
                        <div className="sm:pt-7">
                            <Button onClick={() => void handleLoadComments()} isLoading={fetching} disabled={fetching} className="w-full sm:w-auto">
                                {fetching ? (
                                    <>
                                        <FaSpinner className="mr-2 animate-spin" />
                                        Loading...
                                    </>
                                ) : (
                                    <>
                                        <FaSearch className="mr-2" />
                                        Load Comments
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>

                    {error && <ErrorNotice message={error} onRetry={() => void handleLoadComments()} />}

                    {/* Filters - Only show if we have comments or if we want to set them beforehand? Better to show always or after load? Show always for convenience */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-4">
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <FaFilter className="text-slate-500" /> Contest Rules
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
                            <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={filterDuplicates}
                                    onChange={(e) => handleSettingChange(e.target.checked, filterText)}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <span>Deduplicate Users</span>
                            </label>

                            <input
                                type="text"
                                aria-label="Filter comments containing text"
                                placeholder="Keyword (e.g. #giveaway)"
                                value={filterText}
                                onChange={(e) => handleSettingChange(filterDuplicates, e.target.value)}
                                className="w-full px-3 py-2 text-xs text-slate-900 placeholder-slate-400 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                            />

                            <input
                                type="date"
                                aria-label="Entry deadline cutoff date"
                                title="Only include comments posted on or before this date"
                                value={cutoffDate}
                                onChange={(e) => handleSettingChange(filterDuplicates, filterText, e.target.value, excludeOwner)}
                                className="w-full px-3 py-2 text-xs text-slate-900 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                            />

                            <input
                                type="text"
                                aria-label="Exclude channel owner handle"
                                placeholder="Exclude owner (@handle)"
                                value={excludeOwner}
                                onChange={(e) => handleSettingChange(filterDuplicates, filterText, cutoffDate, e.target.value)}
                                className="w-full px-3 py-2 text-xs text-slate-900 placeholder-slate-400 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold text-slate-600">
                            <span>Winners to draw:</span>
                            {[1, 2, 3, 5].map((cnt) => (
                                <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => setWinnerCount(cnt)}
                                    className={`cursor-pointer px-2.5 py-1 rounded-lg border ${
                                        winnerCount === cnt
                                            ? "bg-purple-600 text-white border-purple-600"
                                            : "bg-white text-slate-700 border-slate-200"
                                    }`}
                                >
                                    {cnt} {cnt === 1 ? "Winner" : "Winners"}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>


                {/* Empty state before first load or when 0 comments returned */}
                {!fetching && !error && !hasFetched && originalComments.length === 0 && (
                    <ToolEmptyState
                        title="Giveaway entries will appear here"
                        description="Paste a video URL above and load up to 2,000 public top-level comments — filter duplicates or keyword entries, then draw a random winner."
                    />
                )}

                {!fetching && !error && hasFetched && originalComments.length === 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm font-medium text-amber-900">
                        No public top-level comments were found on this video. Comments may be disabled or empty.
                    </div>
                )}

                {/* Status Bar */}
                {originalComments.length > 0 && (
                    <div className="space-y-2 bg-blue-50 p-4 rounded-xl text-blue-800">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="font-medium">
                                Loaded <span className="font-bold">{originalComments.length}</span> public top-level comments.
                                <span className="mx-2 opacity-50">|</span>
                                <span className="font-bold text-emerald-700">{filteredComments.length}</span> qualified entries.
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleDownloadEntriesCsv}
                                    disabled={filteredComments.length === 0}
                                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-100/60 transition-colors disabled:opacity-50"
                                >
                                    <FaDownload className="w-3.5 h-3.5" />
                                    Export Entries CSV
                                </button>
                                <Button onClick={() => pickWinner(false)} isLoading={loading} disabled={loading || filteredComments.length === 0} variant="primary">
                                    <FaTrophy className="mr-2" />
                                    {winnerCount > 1 ? `Pick ${winnerCount} Winners` : "Pick a Winner"}
                                </Button>
                            </div>
                        </div>
                        {hasMore && (
                            <p className="text-xs font-bold text-amber-800 bg-amber-100/80 border border-amber-200 rounded-lg px-3 py-1.5">
                                Note: This video has more than 2,000 top-level comments. Showing the first 2,000 loaded from the YouTube Data API.
                            </p>
                        )}
                        <p className="text-sm text-blue-700">The draw uses cryptographic `crypto.getRandomValues()` randomness across loaded qualified entries.</p>
                    </div>
                )}

                {/* Slot-Reel Live Countdown */}
                {loading && rollingName && (
                    <div className="rounded-3xl bg-slate-950 text-white p-8 text-center border-2 border-purple-500 shadow-2xl space-y-2">
                        <span className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
                            Drawing Cryptographic Winner...
                        </span>
                        <div className="text-3xl sm:text-4xl font-black font-outfit text-white animate-pulse truncate">
                            {rollingName}
                        </div>
                    </div>
                )}

                {/* Winner Card */}
                {winner && (
                    <div className="animate-scale-in bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-200 rounded-3xl p-8 relative overflow-hidden text-center">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <FaTrophy className="w-32 h-32 text-yellow-600" />
                        </div>

                        <div className="relative z-10">
                            <h2 className="text-2xl font-bold text-slate-900 mb-6">🎉 We have a Winner! 🎉</h2>

                            <div className="inline-block relative mb-4">
                                <div className="w-24 h-24 rounded-full border-4 border-yellow-400 shadow-xl overflow-hidden relative bg-amber-100 flex items-center justify-center">
                                    {isAllowedAvatarUrl(winner.authorProfileImageUrl) && !avatarError ? (
                                        <Image
                                            src={winner.authorProfileImageUrl}
                                            alt={`${winner.authorDisplayName} YouTube profile picture`}
                                            fill
                                            sizes="96px"
                                            className="object-cover"
                                            onError={() => setAvatarError(true)}
                                        />
                                    ) : (
                                        <FaUser aria-hidden="true" className="w-10 h-10 text-amber-800" />
                                    )}
                                </div>
                                <div className="absolute -bottom-2 -right-2 bg-yellow-400 text-yellow-900 p-2 rounded-full shadow-lg">
                                    <FaTrophy className="w-5 h-5" />
                                </div>
                            </div>

                            <h3 className="text-xl font-bold text-slate-900 mb-1">
                                {winner.authorDisplayName}
                            </h3>
                            {isSafeHttpUrl(winner.authorChannelUrl) && (
                                <a href={winner.authorChannelUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-slate-600 hover:text-emerald-700 underline mb-6 inline-block">
                                    View Channel
                                </a>
                            )}

                            <div className="bg-white/80 rounded-xl p-6 max-w-xl mx-auto backdrop-blur-sm relative">
                                <FaQuoteLeft className="absolute top-4 left-4 text-slate-300 w-6 h-6" />
                                <p className="text-lg text-slate-700 italic relative z-10 px-6">
                                    &quot;{winner.text}&quot;
                                </p>
                                <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-600">
                                    <span>❤️ {winner.likeCount ?? 0} likes</span>
                                    <span>📅 {formatPublishedDate(winner.publishedAt)}</span>
                                </div>
                            </div>

                            {loadedVideoId && (
                                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                                    <ShareResultCardButton
                                        badgeText="Verified Giveaway Proof Certificate"
                                        headline={`Winner: ${winner.authorDisplayName}`}
                                        subtitle={`"${winner.text.slice(0, 88)}${winner.text.length > 88 ? "..." : ""}"`}
                                        accent="amber"
                                        filename={`giveaway-proof-${loadedVideoId}.png`}
                                        buttonLabel="Download Proof Certificate (PNG)"
                                        metrics={[
                                            { label: "Qualified Entries", value: filteredComments.length.toLocaleString() },
                                            { label: "Video ID", value: loadedVideoId },
                                            { label: "Draw Method", value: "CSPRNG Fair" },
                                        ]}
                                    />
                                    <CopyButton
                                        text={`🎉 Giveaway Winner (${filteredComments.length} qualified entries):\n• Winner: ${winner.authorDisplayName}\n• Comment: "${winner.text}"\n• Proof Link: https://www.youtube.com/watch?v=${loadedVideoId}&lc=${winner.id}\nPicked fairly with YouTube Tools Hub: https://www.youtubetoolshub.com/tools/youtube-comment-picker`}
                                        variant="button"
                                        label="Copy Winner Proof"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => pickWinner(true)}
                                        disabled={loading || winners.length >= filteredComments.length}
                                        className="cursor-pointer inline-flex items-center justify-center font-bold rounded-xl border border-amber-400 bg-amber-100 hover:bg-amber-200 text-amber-950 px-4 py-2.5 text-sm disabled:opacity-50"
                                    >
                                        + Draw Backup Winner
                                    </button>
                                    <a
                                        href={`https://www.youtube.com/watch?v=${encodeURIComponent(loadedVideoId)}&lc=${encodeURIComponent(winner.id)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-purple-500/20 border border-purple-300 bg-white text-purple-700 hover:bg-purple-50 hover:border-purple-500 px-6 py-2.5 text-sm"
                                    >
                                        View Comment on YouTube
                                    </a>
                                </div>
                            )}

                            {winners.length > 1 && (
                                <div className="mt-8 pt-6 border-t border-yellow-200 text-left max-w-2xl mx-auto space-y-2.5">
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                                        Additional Winners &amp; Backups ({winners.length - 1})
                                    </h4>
                                    {winners.slice(1).map((extra, idx) => (
                                        <div key={extra.id} className="rounded-xl bg-white/90 border border-yellow-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <span className="text-xs font-black text-purple-700 mr-2">#{idx + 2}</span>
                                                <strong className="text-sm text-slate-900">{extra.authorDisplayName}</strong>
                                                <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">&ldquo;{extra.text}&rdquo;</p>
                                            </div>
                                            {loadedVideoId && (
                                                <a
                                                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(loadedVideoId)}&lc=${encodeURIComponent(extra.id)}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-xs font-bold text-purple-700 hover:underline shrink-0"
                                                >
                                                    Verify ↗
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                <YouTubeApiAttribution />
            </div>
        </ToolPageLayout>
    );
}

function getSecureRandomIndex(length: number) {
    if (length <= 1) return 0;
    const values = new Uint32Array(1);
    const maxUnbiasedValue = Math.floor(0x100000000 / length) * length;

    do {
        crypto.getRandomValues(values);
    } while (values[0] >= maxUnbiasedValue);

    return values[0] % length;
}
