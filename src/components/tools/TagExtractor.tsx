"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { useExport } from "@/hooks/useExport";
import { useVideoPack } from "@/context/VideoPackContext";
import { extractVideoId, generateCSV } from "@/lib/utils";
import { FaSearch, FaExclamationTriangle, FaSpinner, FaVideo, FaUser, FaCalendar, FaDownload, FaFileAlt } from "react-icons/fa";
import Link from "next/link";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";

interface VideoInfo {
    videoTitle: string;
    channelTitle: string;
    publishedAt: string;
}




const TAG_EXTRACT_PRESETS = [
    { label: "🎵 Popular Music Video", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    { label: "🌍 8K Nature Video", url: "https://www.youtube.com/watch?v=LXb3EKWsInQ" },
    { label: "⚡ YouTube Dev Demo", url: "https://www.youtube.com/watch?v=M7lc1UVf-VE" },
];

function TagExtractorUrlSync({ onVideoUrl }: { onVideoUrl: (u: string) => void }) {
    const sp = useSearchParams();
    const v = (sp.get("v") || sp.get("url") || "").trim();
    const lastRef = useRef("");
    useEffect(() => {
        if (!v || lastRef.current === v) return;
        lastRef.current = v;
        const normalized = v.includes("http") ? v : `https://www.youtube.com/watch?v=${v}`;
        onVideoUrl(normalized);
    }, [v, onVideoUrl]);
    return null;
}

export default function TagExtractor() {
    const [url, setUrl] = useState("");
    const [tags, setTags] = useState<string[]>([]);
    const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [fallbackNotice, setFallbackNotice] = useState("");
    const [extractedVideoId, setExtractedVideoId] = useState("");
    const [noTagsFound, setNoTagsFound] = useState(false);
    const [isDemo, setIsDemo] = useState(false);
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { downloadText, downloadCsv } = useExport();
    const { pack, saveTags } = useVideoPack();

    const handleExtract = useCallback(async (overrideUrl?: string) => {
        const targetUrl = (overrideUrl ?? url).trim();
        setError("");
        setFallbackNotice("");
        setExtractedVideoId("");
        setTags([]);
        setVideoInfo(null);
        setNoTagsFound(false);
        setIsDemo(false);

        const videoId = extractVideoId(targetUrl);
        if (!videoId) {
            setError(
                "Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)",
            );
            return;
        }

        if (!checkLimit("youtube-tag-extractor")) {
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/extract-tags", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ videoUrl: targetUrl, videoId }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error || data.success === false) {
                const isDemoMode = Boolean(data?.isDemo || data?.demo);
                if (isDemoMode) {
                    setIsDemo(true);
                    setError("");
                } else {
                    const rawMsg =
                        (data && typeof data.error === "string" && data.error.trim()) ||
                        (data && typeof data.message === "string" && data.message.trim()) ||
                        `Failed to extract tags (${response.status}). Please try again.`;
                    setError(
                        /\.env\.local|youtube_api_key/i.test(rawMsg)
                            ? "Live tag lookup is temporarily unavailable. Please try again later."
                            : rawMsg,
                    );
                }
                return;
            }

            const info: VideoInfo | null =
                data.videoInfo ||
                (data.videoTitle
                    ? {
                          videoTitle: data.videoTitle,
                          channelTitle: data.channelTitle || "",
                          publishedAt: data.publishedAt || "",
                      }
                    : null);

            setVideoInfo(info);
            setExtractedVideoId(videoId);

            const extractedTags = Array.isArray(data.tags)
                ? data.tags
                      .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
                      .map((t: string) => t.trim())
                : [];

            if (data.fallback === true && extractedTags.length === 0) {
                setTags([]);
                setNoTagsFound(false);
                setFallbackNotice(
                    "Public video preview loaded, but this video has no public tags exposed or live API lookup is temporarily rate-limited. Generate fresh SEO tags for this topic below.",
                );
                return;
            }

            increment("youtube-tag-extractor");
            setTags(extractedTags);
            setNoTagsFound(extractedTags.length === 0);

            if (extractedTags.length > 0) {
                try {
                    await saveHistory("youtube-tag-extractor", {
                        videoUrl: targetUrl,
                        videoId,
                        videoInfo: info,
                        tags: extractedTags,
                    });
                } catch (error) {
                    console.error("Failed to save to cloud history:", error);
                }
            }
        } catch (err) {
            console.error("Extraction error:", err);
            setError("Failed to extract tags. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [checkLimit, increment, url]);

    const handleUrlAuto = useCallback((normalizedUrl: string) => {
        setUrl(normalizedUrl);
        void handleExtract(normalizedUrl);
    }, [handleExtract]);
    const csvFormat = tags.join(", ");
    const lineFormat = tags.join("\n");
    const hasResults = tags.length > 0 || noTagsFound || Boolean(fallbackNotice);

    const handleDownloadCSV = () => {
        const id = extractedVideoId || extractVideoId(url) || "youtube";
        const csv = generateCSV(
            tags.map((tag, i) => ({ Index: i + 1, Tag: tag })),
            ["Index", "Tag"],
        );
        downloadCsv(`extracted-tags-${id}.csv`, csv);
    };

    const handleDownloadTXT = () => {
        const id = extractedVideoId || extractVideoId(url) || "youtube";
        downloadText(`extracted-tags-${id}.txt`, lineFormat);
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    };
    // ... (existing functions)

    return (
        <ToolPageLayout
            title="YouTube Tag Extractor"
            slug="youtube-tag-extractor"
            description="Extract real tags from any YouTube video using the official API"
        >
            <div className="space-y-6">
                <Suspense fallback={null}>
                    <TagExtractorUrlSync onVideoUrl={handleUrlAuto} />
                </Suspense>
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <PresetPills
                    label="Try sample YouTube video"
                    options={TAG_EXTRACT_PRESETS.map((p, idx) => ({
                        id: `preset-${idx}`,
                        label: p.label.replace(/^\S+\s/, ""),
                        icon: p.label.match(/^\S+/)?.[0],
                    }))}
                    activeId={activePreset}
                    onSelect={(id) => {
                        const preset = TAG_EXTRACT_PRESETS[Number(id.replace("preset-", ""))];
                        if (!preset) return;
                        setActivePreset(id);
                        setUrl(preset.url);
                        void handleExtract(preset.url);
                    }}
                />
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleExtract();
                    }}
                    className="flex flex-col sm:flex-row gap-4"
                >
                    <div className="flex-1">
                        <Input
                            label="YouTube Video URL"
                            placeholder="https://www.youtube.com/watch?v=..."
                            value={url}
                            onChange={(e) => {
                                setUrl(e.target.value);
                                setActivePreset(null);
                            }}
                            error={error && !isDemo ? error : undefined}
                        />
                    </div>
                    <div className="sm:pt-7">
                        <Button type="submit" isLoading={loading} disabled={loading}>
                            {loading ? (
                                <>
                                    <FaSpinner className="mr-2 animate-spin" />
                                    Extracting...
                                </>
                            ) : (
                                <>
                                    <FaSearch className="mr-2" />
                                    Extract Tags
                                </>
                            )}
                        </Button>
                    </div>
                </form>


                {/* Temporary Lookup Unavailable Notice */}
                {isDemo && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3" role="status">
                        <h4 className="font-bold text-amber-900">
                            Live Tag Lookup Temporarily Unavailable
                        </h4>
                        <p className="text-sm text-amber-800">
                            Live YouTube tag extraction is currently unavailable for this request. Please try again in a moment, or generate fresh SEO tags and keyword insights with our free tools below.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Link href="/tools/youtube-tag-generator">
                                <Button variant="outline">Generate SEO Tags →</Button>
                            </Link>
                            <Link href="/tools/youtube-transcript-downloader">
                                <Button variant="outline">Extract Video Transcript →</Button>
                            </Link>
                        </div>
                    </div>
                )}

                {/* Loading State */}
                {loading && (
                    <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-8 text-center" role="status" aria-live="polite">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center animate-pulse">
                            <FaSearch className="w-8 h-8 text-white" />
                        </div>
                        <p className="text-slate-600">
                            Fetching video data from YouTube API...
                        </p>
                    </div>
                )}

                {/* Empty state before first extraction */}
                {!loading && !error && !hasResults && (
                    <ToolEmptyState
                        title="Extracted tags will appear here"
                        description="Paste a YouTube video URL above — the video's official tags are fetched from the YouTube Data API along with its title, channel, and publish date."
                    />
                )}

                {/* Video Info */}
                {videoInfo && !loading && (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-red-100 text-red-600 rounded-xl">
                                <FaVideo className="w-6 h-6" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-slate-900 truncate text-base">
                                    {videoInfo.videoTitle}
                                </h3>
                                <div className="flex flex-wrap gap-4 mt-2 text-sm text-slate-600">
                                    <span className="flex items-center gap-1.5 font-medium">
                                        <FaUser className="w-3.5 h-3.5 text-slate-500" />
                                        {videoInfo.channelTitle}
                                    </span>
                                    {videoInfo.publishedAt && (
                                        <span className="flex items-center gap-1.5">
                                            <FaCalendar className="w-3.5 h-3.5 text-slate-500" />
                                            {formatDate(videoInfo.publishedAt)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Public oEmbed Fallback Banner */}
                {fallbackNotice && !loading && (
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 text-center space-y-3" role="status">
                        <h3 className="text-base font-bold text-slate-900">
                            Video Details Loaded (Tag Lookup Unavailable)
                        </h3>
                        <p className="text-slate-700 max-w-lg mx-auto text-sm">
                            {fallbackNotice}
                        </p>
                        <Link
                            href={`/tools/youtube-tag-generator${videoInfo?.videoTitle ? `?topic=${encodeURIComponent(videoInfo.videoTitle)}` : ""}`}
                        >
                            <Button variant="outline">
                                Generate SEO Tags Instead →
                            </Button>
                        </Link>
                    </div>
                )}

                {/* No Tags Found Message */}
                {noTagsFound && !fallbackNotice && !loading && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
                        <FaExclamationTriangle className="w-12 h-12 mx-auto text-amber-500 mb-4" />
                        <h3 className="text-lg font-bold text-slate-900 mb-2">
                            No Tags Found
                        </h3>
                        <p className="text-slate-600 mb-4 max-w-md mx-auto text-sm">
                            This video doesn&apos;t have any tags attached. Many creators rely purely on title and description metadata.
                        </p>
                        <Link href="/tools/youtube-tag-generator">
                            <Button variant="outline">
                                Generate SEO Tags Instead →
                            </Button>
                        </Link>
                    </div>
                )}

                {/* Results Section */}
                {tags.length > 0 && !loading && (
                    <div className="space-y-5">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-slate-50 border border-slate-200 rounded-2xl shadow-sm">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Extracted Tags <span className="text-purple-600 font-semibold">({tags.length})</span>
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {csvFormat.length} / 500 YouTube Studio characters used
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <SaveToVideoPackButton
                                    compact
                                    toastMessage={`Saved ${tags.length} competitor tags to Active Video Pack!`}
                                    isAlreadySaved={tags.length > 0 && tags.every((t) => pack.tags.includes(t))}
                                    onSave={() => saveTags(tags, videoInfo?.videoTitle || "")}
                                />
                                <CopyButton text={csvFormat} variant="button" label="Copy CSV" />
                                <button
                                    type="button"
                                    onClick={handleDownloadCSV}
                                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm"
                                    title="Download tags as CSV"
                                >
                                    <FaDownload className="text-[11px]" />
                                    <span>CSV</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadTXT}
                                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-colors shadow-sm"
                                    title="Download tags as Plain Text"
                                >
                                    <FaFileAlt className="text-[11px]" />
                                    <span>TXT</span>
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {tags.map((tag, i) => (
                                <span
                                    key={i}
                                    className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-sm font-medium"
                                >
                                    {tag}
                                    <CopyButton text={tag} className="!p-0.5 opacity-60 hover:opacity-100" />
                                    <Link
                                        href={`/tools/youtube-keyword-difficulty-checker?q=${encodeURIComponent(tag)}`}
                                        className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white text-purple-700 border border-purple-200 hover:bg-purple-600 hover:text-white transition-colors"
                                        title={`Inspect live SERP difficulty for "${tag}"`}
                                    >
                                        SERP
                                    </Link>
                                </span>
                            ))}
                        </div>

                        {/* Tips */}
                        <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 rounded-2xl p-5">
                            <h4 className="font-bold text-slate-900 mb-2 text-sm">
                                How to Use Competitor Tags
                            </h4>
                            <ul className="text-xs text-slate-600 space-y-1.5">
                                <li>• <strong>Analyze Keyword Grouping</strong>: Note which broad and niche phrases this video prioritizes.</li>
                                <li>• <strong>Never Direct Copy Blindly</strong>: Ensure all tags you adapt are 100% relevant to your actual video.</li>
                                <li>• <strong>Scale With AI</strong>: Use our <Link href="/tools/youtube-tag-generator" className="underline font-semibold text-purple-600">Tag Generator</Link> to generate fresh 500-character sets.</li>
                            </ul>
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Generate custom 500-character tags or test click-worthy titles for this video topic."
                            actions={[
                                {
                                    href: `/tools/youtube-tag-generator?topic=${encodeURIComponent(videoInfo?.videoTitle || tags[0] || "")}`,
                                    label: "Generate Custom Tags",
                                    description: "Create categorized primary, search, and broad tags around this topic.",
                                },
                                {
                                    href: `/tools/youtube-title-generator?topic=${encodeURIComponent(videoInfo?.videoTitle || tags[0] || "")}`,
                                    label: "Craft High-CTR Titles",
                                    description: "Turn these target keywords into 10 scored YouTube title angles.",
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
