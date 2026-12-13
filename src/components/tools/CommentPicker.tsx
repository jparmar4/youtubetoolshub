"use client";

import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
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
    text: string
): Comment[] {
    let result = [...comments];

    if (text) {
        const lowerFilter = text.toLowerCase();
        result = result.filter((c) => (c.text ?? "").toLowerCase().includes(lowerFilter));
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
    const [winner, setWinner] = useState<Comment | null>(null);

    // Settings
    const [filterDuplicates, setFilterDuplicates] = useState(true);
    const [filterText, setFilterText] = useState("");
    const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { downloadCsv } = useExport();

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
        downloadCsv(csv, `giveaway-entries-${loadedVideoId || "youtube"}.csv`);
    };

    useEffect(() => {
        return () => {
            if (pickTimerRef.current) {
                clearTimeout(pickTimerRef.current);
            }
        };
    }, []);

    const handleLoadComments = async (overrideUrl?: string) => {
        const targetUrl = (overrideUrl ?? url).trim();
        if (pickTimerRef.current) {
            clearTimeout(pickTimerRef.current);
            pickTimerRef.current = null;
        }
        setLoading(false);
        setError("");
        setWinner(null);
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
            setOriginalComments(data.comments);
            setFilteredComments(
                computeFilteredComments(data.comments, filterDuplicates, filterText)
            );
        } catch (err) {
            console.error("Comment load error:", err);
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setFetching(false);
        }
    };

    // Re-apply filters when settings change
    const handleSettingChange = (duplicates: boolean, text: string) => {
        setFilterDuplicates(duplicates);
        setFilterText(text);
        setFilteredComments(computeFilteredComments(originalComments, duplicates, text));
        setWinner(null);
    };

    const pickWinner = () => {
        if (filteredComments.length === 0) return;

        if (pickTimerRef.current) {
            clearTimeout(pickTimerRef.current);
        }

        setAvatarError(false);
        setLoading(true);
        // Simulate "rolling" effect
        pickTimerRef.current = setTimeout(async () => {
            pickTimerRef.current = null;
            const randomIndex = getSecureRandomIndex(filteredComments.length);
            const luckyWinner = filteredComments[randomIndex];
            setWinner(luckyWinner);
            setLoading(false);

            // Save to Cloud History
            try {
                await saveHistory('youtube-comment-picker', {
                    url: loadedUrl || url,
                    videoId: loadedVideoId,
                    winnerName: luckyWinner.authorDisplayName,
                    winnerComment: luckyWinner.text
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }

            // Confetti without blob: Web Worker so strict CSP script-src stays clean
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
        }, 800);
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

                        <div className="flex flex-col sm:flex-row gap-6">
                            <label className="flex items-center gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={filterDuplicates}
                                    onChange={(e) => handleSettingChange(e.target.checked, filterText)}
                                    className="w-5 h-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <span className="text-slate-700">Filter Duplicates</span>
                            </label>

                            <div className="flex-1">
                                <input
                                    type="text"
                                    aria-label="Filter comments containing text"
                                    placeholder="Must contain text (e.g. #giveaway)"
                                    value={filterText}
                                    onChange={(e) => handleSettingChange(filterDuplicates, e.target.value)}
                                    className="w-full px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 rounded-xl border border-slate-300 bg-white shadow-2xs focus:outline-none focus:border-purple-600 focus:ring-4 focus:ring-purple-500/10 transition-all"
                                />
                            </div>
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
                                <Button onClick={pickWinner} isLoading={loading} disabled={loading || filteredComments.length === 0} variant="primary">
                                    <FaTrophy className="mr-2" />
                                    Pick a Winner
                                </Button>
                            </div>
                        </div>
                        <p className="text-sm text-blue-700">The draw uses the currently loaded qualified entries. This tool loads up to 2,000 public top-level comments from the YouTube Data API and does not verify subscriptions.</p>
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
                                    <CopyButton
                                        text={`🎉 Giveaway Winner (${filteredComments.length} qualified entries):\n• Winner: ${winner.authorDisplayName}\n• Comment: "${winner.text}"\n• Proof Link: https://www.youtube.com/watch?v=${loadedVideoId}&lc=${winner.id}\nPicked fairly with YouTube Tools Hub: https://www.youtubetoolshub.com/tools/youtube-comment-picker`}
                                        variant="button"
                                        label="Copy Winner Proof"
                                    />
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
