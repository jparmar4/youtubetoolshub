"use client";

import { useState } from "react";
import Link from "next/link";
import {
    FaCheckCircle,
    FaClosedCaptioning,
    FaCode,
    FaExternalLinkAlt,
    FaImage,
    FaLink,
    FaLock,
    FaPlayCircle,
    FaSearch,
    FaShieldAlt,
    FaSpinner,
    FaUserCheck,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import { Input } from "@/components/ui/Input";
import { extractVideoId } from "@/lib/utils";
import type { VideoXRayResponse } from "@/app/api/video-xray/route";

type Intent = "own-video" | "offline" | "reuse" | "share";

const options: Record<Intent, {
    title: string;
    summary: string;
    steps: string[];
    href: string;
    linkLabel: string;
}> = {
    "own-video": {
        title: "Download your own upload from YouTube Studio",
        summary: "For a video you uploaded, use the official MP4 download option inside YouTube Studio (or Google Takeout for original lossless archives).",
        steps: ["Open YouTube Studio", "Choose Content", "Open the video's options menu (⋮)", "Select Download"],
        href: "https://studio.youtube.com/",
        linkLabel: "Open YouTube Studio",
    },
    offline: {
        title: "Use YouTube's official offline viewing options",
        summary: "For offline watching, use the YouTube app's official download feature where it is available. Availability depends on location, device, and plan.",
        steps: ["Open the video in the YouTube app", "Look for the Download button", "Choose a quality option", "Watch it from Downloads in the app"],
        href: "https://support.google.com/youtube/answer/11977233?hl=en",
        linkLabel: "Read YouTube offline viewing help",
    },
    reuse: {
        title: "Verify license & credit before reusing someone else's video",
        summary: "Only Creative Commons (CC BY) videos allow reuse with attribution without prior written permission. Standard YouTube License uploads require explicit creator consent.",
        steps: ["Inspect the video's live license below", "If Standard License, contact the rights holder for written clearance", "If CC BY, copy the generated attribution snippet into your description", "Link back to the original creator's YouTube watch URL"],
        href: "https://support.google.com/youtube/answer/2797466?hl=en",
        linkLabel: "Read YouTube copyright basics",
    },
    share: {
        title: "Share or embed the original YouTube video",
        summary: "If your goal is to feature a video on a blog, course, or newsletter, embed the official privacy-enhanced player or link directly to YouTube.",
        steps: ["Paste the video URL above", "Open our Responsive CWV Embed Code Generator", "Copy the zero-JS click-to-load embed snippet", "Publish cleanly with full creator credit"],
        href: "https://support.google.com/youtube/answer/171780?hl=en",
        linkLabel: "Read YouTube embed help",
    },
};

const intentButtons: { id: Intent; icon: React.ReactNode; label: string; description: string }[] = [
    { id: "own-video", icon: <FaUserCheck />, label: "My own upload", description: "Download a video you uploaded in Studio" },
    { id: "offline", icon: <FaPlayCircle />, label: "Offline viewing", description: "Watch a video later in the YouTube app" },
    { id: "reuse", icon: <FaLock />, label: "Check license / reuse", description: "Verify CC BY vs Standard License & cite" },
    { id: "share", icon: <FaLink />, label: "Share or embed", description: "Embed cleanly or grab HD thumbnail & captions" },
];


export default function VideoDownloadOptionsGuide() {
    const [intent, setIntent] = useState<Intent>("own-video");
    const [revealedIntent, setRevealedIntent] = useState<Intent | null>(null);
    const [videoUrl, setVideoUrl] = useState("");
    const [checkingRights, setCheckingRights] = useState(false);
    const [rightsError, setRightsError] = useState("");
    const [inspected, setInspected] = useState<{
        videoId: string;
        title: string;
        channelTitle: string;
        publishedAt: string | null;
        license: string | null;
    } | null>(null);

    const selected = revealedIntent ? options[revealedIntent] : null;

    const handleInspectVideo = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const vid = extractVideoId(videoUrl);
        if (!vid) {
            setRightsError("Paste a valid YouTube watch URL, Shorts URL, or 11-character ID.");
            return;
        }
        setRightsError("");
        setCheckingRights(true);
        setInspected(null);
        try {
            const res = await fetch(`/api/video-xray?v=${encodeURIComponent(vid)}`);
            const data = (await res.json().catch(() => null)) as (VideoXRayResponse & { error?: string }) | null;
            if (!res.ok || !data?.success || !data.video) {
                setRightsError(data?.error || "Could not verify public video license right now.");
                return;
            }
            setInspected({
                videoId: data.videoId,
                title: data.video.title,
                channelTitle: data.video.channelTitle,
                publishedAt: data.video.publishedAt,
                license: data.video.license,
            });
        } catch {
            setRightsError("Network error while checking video license.");
        } finally {
            setCheckingRights(false);
        }
    };

    const yearStr = inspected?.publishedAt
        ? String(new Date(inspected.publishedAt).getFullYear())
        : String(new Date().getFullYear());
    const watchLink = inspected ? `https://www.youtube.com/watch?v=${inspected.videoId}` : "";
    const ccAttribution = inspected
        ? `Clip credit: "${inspected.title}" by ${inspected.channelTitle} (${watchLink}), licensed under ${inspected.license === "creativeCommon" ? "CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/)" : "Standard YouTube License (used with permission)"}.`
        : "";
    const apaCitation = inspected
        ? `${inspected.channelTitle}. (${yearStr}). ${inspected.title} [Video]. YouTube. ${watchLink}`
        : "";

    const revealOption = () => {
        setRevealedIntent(intent);
    };

    return (
        <ToolPageLayout
            title="YouTube Policy-Safe Asset, License & Download Options Hub"
            slug="youtube-video-download-options"
            description="Verify CC BY vs Standard License live, generate official citations, jump to your YouTube Studio download link, and extract policy-safe thumbnails, captions & embeds."
        >
            <div className="space-y-8">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950 flex items-start gap-2.5">
                    <FaShieldAlt className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
                    <span>
                        <strong>Policy-Safe Creator Hub:</strong> This tool does not scrape or redistribute YouTube video streams. Instead, it checks official rights/licenses, links directly to your YouTube Studio download panel, generates proper citations, and gives 1-click access to legal assets (HD thumbnails, SRT captions &amp; embeds).
                    </span>
                </div>

                {/* Live Video License & Official Assets Inspector */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
                    <div>
                        <h2 className="text-lg font-black text-slate-900 font-outfit">
                            Live License Checker &amp; Legal Asset Toolkit
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5">
                            Paste any YouTube URL to check whether it carries a Creative Commons (CC BY) or Standard License, generate citations, or open YouTube Studio / legal asset tools.
                        </p>
                    </div>
                    <form onSubmit={(e) => void handleInspectVideo(e)} className="flex flex-col sm:flex-row gap-3">
                        <div className="flex-1">
                            <Input
                                value={videoUrl}
                                onChange={(e) => setVideoUrl(e.target.value)}
                                placeholder="https://www.youtube.com/watch?v=..."
                                error={rightsError}
                            />
                        </div>
                        <Button type="submit" isLoading={checkingRights} disabled={checkingRights} className="shrink-0">
                            {checkingRights ? <FaSpinner className="mr-2 animate-spin" /> : <FaSearch className="mr-2" />}
                            Inspect License &amp; Assets
                        </Button>
                    </form>

                    {inspected && (
                        <div className="space-y-4 pt-2 border-t border-slate-100">
                            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
                                <div className="min-w-0 flex-1">
                                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">{inspected.title}</h3>
                                    <p className="text-xs text-slate-600 mt-0.5">{inspected.channelTitle}</p>
                                </div>
                                <span
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                                        inspected.license === "creativeCommon"
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : "bg-amber-50 text-amber-900 border-amber-200"
                                    }`}
                                >
                                    {inspected.license === "creativeCommon" ? (
                                        <>
                                            <FaCheckCircle /> Creative Commons (CC BY)
                                        </>
                                    ) : (
                                        <>
                                            <FaLock /> Standard YouTube License
                                        </>
                                    )}
                                </span>
                            </div>

                            {/* Legal 1-Click Asset & Studio Links */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs font-bold">
                                <a
                                    href={`https://studio.youtube.com/video/${encodeURIComponent(inspected.videoId)}/edit`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3 rounded-xl border border-slate-200 bg-white hover:border-purple-400 text-slate-800 flex items-center justify-between gap-2"
                                >
                                    <span>Owner Studio Download</span>
                                    <FaExternalLinkAlt className="w-3 h-3 text-purple-600 shrink-0" />
                                </a>
                                <Link
                                    href={`/tools/youtube-thumbnail-downloader?v=${encodeURIComponent(inspected.videoId)}`}
                                    className="p-3 rounded-xl border border-slate-200 bg-white hover:border-purple-400 text-slate-800 flex items-center gap-2"
                                >
                                    <FaImage className="text-pink-600 shrink-0" /> HD Thumbnail Files
                                </Link>
                                <Link
                                    href={`/tools/youtube-transcript-downloader?v=${encodeURIComponent(inspected.videoId)}`}
                                    className="p-3 rounded-xl border border-slate-200 bg-white hover:border-purple-400 text-slate-800 flex items-center gap-2"
                                >
                                    <FaClosedCaptioning className="text-indigo-600 shrink-0" /> Transcript / SRT
                                </Link>
                                <Link
                                    href={`/tools/youtube-embed-code-generator`}
                                    className="p-3 rounded-xl border border-slate-200 bg-white hover:border-purple-400 text-slate-800 flex items-center gap-2"
                                >
                                    <FaCode className="text-blue-600 shrink-0" /> Responsive Embed
                                </Link>
                            </div>

                            {/* Attribution & Citation Snippets */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                                            Description Attribution Credit
                                        </span>
                                        <CopyButton text={ccAttribution} variant="button" label="Copy Credit" />
                                    </div>
                                    <p className="text-xs text-slate-700 leading-relaxed">{ccAttribution}</p>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                                            APA Reference Citation
                                        </span>
                                        <CopyButton text={apaCitation} variant="button" label="Copy APA" />
                                    </div>
                                    <p className="text-xs text-slate-700 leading-relaxed">{apaCitation}</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div>
                    <h2 className="mb-4 text-lg font-bold text-slate-900">Official YouTube Workflows by Goal</h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {intentButtons.map((button) => (
                            <button
                                key={button.id}
                                type="button"
                                aria-pressed={intent === button.id}
                                onClick={() => setIntent(button.id)}
                                className={`cursor-pointer rounded-lg border p-4 text-left transition-colors ${intent === button.id ? "border-red-500 bg-red-50" : "border-slate-200 bg-white hover:border-slate-400"}`}
                            >
                                <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">{button.icon}</span>
                                <span className="block font-semibold text-slate-900">{button.label}</span>
                                <span className={`mt-1 block text-sm ${intent === button.id ? "text-slate-700" : "text-slate-600"}`}>{button.description}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <Button onClick={revealOption}>Show Official Option</Button>

                {selected && (
                    <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-xl font-bold text-slate-900">{selected.title}</h2>
                        <p className="mt-3 leading-relaxed text-slate-600">{selected.summary}</p>
                        <ol className="mt-5 space-y-3">
                            {selected.steps.map((step, index) => (
                                <li key={step} className="flex gap-3 text-slate-700">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-bold text-red-700">{index + 1}</span>
                                    <span className="pt-0.5">{step}</span>
                                </li>
                            ))}
                        </ol>
                        <a
                            href={selected.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-700"
                        >
                            {selected.linkLabel}
                            <FaExternalLinkAlt className="text-xs" />
                        </a>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
