"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { extractVideoId, getThumbnailUrls } from "@/lib/utils";
import { FaDownload, FaImage, FaEye } from "react-icons/fa";
import { saveHistory } from "@/lib/history";
import CreatorSoftwareCard from "@/components/ads/CreatorSoftwareCard";
import Link from "next/link";

const thumbnailPresets = [
    { label: "Sample Travel Video", url: "https://www.youtube.com/watch?v=Bey4XXJAqS8" },
    { label: "Sample Popular Video", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    { label: "Sample Shorts", url: "https://www.youtube.com/shorts/LXb3EKWsInQ" },
];

export default function ThumbnailDownloader() {
    const [url, setUrl] = useState("");
    const [thumbnails, setThumbnails] = useState<ReturnType<typeof getThumbnailUrls> | null>(null);
    const [failedQualities, setFailedQualities] = useState<Set<string>>(new Set());
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const handleFetch = () => {
        setError("");
        setThumbnails(null);
        setFailedQualities(new Set());
        setLoading(true);

        const videoId = extractVideoId(url);

        if (!videoId) {
            setError(
                "Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)",
            );
            setLoading(false);
            return;
        }

        const thumbs = getThumbnailUrls(videoId);
        setThumbnails(thumbs);
        setLoading(false);

        // Save to Cloud History
        try {
            saveHistory("youtube-thumbnail-downloader", {
                url,
                videoId,
                thumbnailCount: thumbs.length,
            });
        } catch (error) {
            console.error("Failed to save to cloud history:", error);
        }
    };

    const handlePresetClick = (sampleUrl: string) => {
        setUrl(sampleUrl);
        setError("");
        setFailedQualities(new Set());
        const videoId = extractVideoId(sampleUrl);
        if (videoId) {
            const thumbs = getThumbnailUrls(videoId);
            setThumbnails(thumbs);
        }
    };

    return (
        <ToolPageLayout
            title="YouTube Thumbnail Downloader"
            slug="youtube-thumbnail-downloader"
            description="Download high-quality thumbnails from any YouTube video in multiple resolutions"
        >
            <div className="space-y-6">
                {/* Quick Presets Pills */}
                <PresetPills
                    label="Try sample URL"
                    options={thumbnailPresets.map((preset, i) => ({ id: `preset-${i}`, label: preset.label }))}
                    activeId={activePreset}
                    onSelect={(id) => {
                        const preset = thumbnailPresets[Number(id.replace("preset-", ""))];
                        if (!preset) return;
                        setActivePreset(id);
                        handlePresetClick(preset.url);
                    }}
                />

                {/* This browser-only utility is genuinely free and needs no account. */}
                <form
                    toolname="get_youtube_thumbnail_urls"
                    tooldescription="Download high-quality thumbnails from any YouTube video in multiple resolutions"
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleFetch();
                    }}
                    className="flex flex-col sm:flex-row gap-4"
                >
                    <div className="flex-1">
                        <Input
                            label="YouTube Video or Shorts URL"
                            placeholder="https://www.youtube.com/watch?v=... or /shorts/..."
                            value={url}
                            onChange={(e) => {
                                setUrl(e.target.value);
                                setActivePreset(null);
                            }}
                            error={error}
                        />
                    </div>
                    <div className="sm:pt-7">
                        <Button type="submit" isLoading={loading}>
                            <FaImage className="mr-2" />
                            Fetch Thumbnails
                        </Button>
                    </div>
                </form>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600">
                    <p>
                        Supports regular videos, Shorts, youtu.be links, and live replays. Downloads
                        public thumbnail images YouTube already hosts — no account required.
                    </p>
                    <Link
                        href="/tools/youtube-thumbnail-feed-previewer"
                        className="inline-flex shrink-0 items-center gap-1.5 font-bold text-red-600 hover:text-red-700"
                    >
                        <FaEye />
                        <span>Preview in YouTube Feed →</span>
                    </Link>
                </div>

                {/* Empty state before first fetch */}
                {!thumbnails && !error && (
                    <ToolEmptyState
                        icon={<FaImage aria-hidden="true" className="text-xl" />}
                        title="Thumbnails will appear here"
                        description="Paste any YouTube video or Shorts link above — all available resolutions up to HD MaxRes (1280×720) are fetched instantly, right in your browser."
                    />
                )}

                {/* Results Section */}
                {thumbnails && (
                    <div className="space-y-6">
                        <h3 className="text-lg font-semibold text-slate-900">
                            Available Thumbnails
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {thumbnails.map((thumb) => {
                                const isUnavailable = failedQualities.has(thumb.quality);
                                return (
                                    <div
                                        key={thumb.quality}
                                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:shadow-md transition-shadow"
                                    >
                                        <div className="aspect-video mb-4 rounded-lg overflow-hidden bg-slate-200">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                key={thumb.url}
                                                src={thumb.url}
                                                alt={`YouTube video thumbnail in ${thumb.quality} quality (${thumb.dimension})`}
                                                className="w-full h-full object-cover"
                                                onError={(e) => {
                                                    const target = e.currentTarget;
                                                    if (target.dataset.fallbackApplied === "1") return;
                                                    target.dataset.fallbackApplied = "1";
                                                    target.src = "/placeholder-thumbnail.svg";
                                                    setFailedQualities((prev) => {
                                                        if (prev.has(thumb.quality)) return prev;
                                                        const next = new Set(prev);
                                                        next.add(thumb.quality);
                                                        return next;
                                                    });
                                                }}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-slate-900">
                                                    {thumb.quality}
                                                </p>
                                                <p className="text-sm text-slate-600">
                                                    {isUnavailable
                                                        ? `${thumb.dimension} (Not provided for this video)`
                                                        : thumb.dimension}
                                                </p>
                                            </div>
                                            {isUnavailable ? (
                                                <button
                                                    type="button"
                                                    disabled
                                                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-200 text-slate-500 font-semibold rounded-lg cursor-not-allowed"
                                                >
                                                    Unavailable
                                                </button>
                                            ) : (
                                                <a
                                                    href={`/api/download-image?url=${encodeURIComponent(thumb.url)}&filename=${encodeURIComponent(`youtube-thumbnail-${thumb.quality.toLowerCase().replace(/\s+/g, "-")}.jpg`)}`}
                                                    download={`youtube-thumbnail-${thumb.quality.toLowerCase().replace(/\s+/g, "-")}.jpg`}
                                                    rel="nofollow"
                                                    className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg transition-colors shadow-sm"
                                                >
                                                    <FaDownload />
                                                    Download
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Creator Software Comparison Card (OpusClip, ElevenLabs, Epidemic) */}
                <CreatorSoftwareCard defaultCategory="video" />
            </div>
        </ToolPageLayout>
    );
}
