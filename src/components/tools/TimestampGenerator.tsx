"use client";

import { useMemo, useState } from "react";
import { FaClock, FaExclamationTriangle, FaMagic } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import { Input, Textarea } from "@/components/ui/Input";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import { useUsage } from "@/hooks/useUsage";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";


const timestampPattern = /^((?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/;

function parseTimestampToSeconds(ts: string): number | null {
    const parts = ts.split(":").map((part) => Number(part));
    if (parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
    if (parts.length === 2) {
        const [mm, ss] = parts;
        if (ss >= 60) return null;
        return mm * 60 + ss;
    }
    if (parts.length === 3) {
        const [hh, mm, ss] = parts;
        if (mm >= 60 || ss >= 60) return null;
        return hh * 3600 + mm * 60 + ss;
    }
    return null;
}

function formatSeconds(totalSeconds: number) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
        ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
        : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function TimestampGenerator() {
    const [chapters, setChapters] = useState("Intro\nMain idea\nStep-by-step walkthrough\nCommon mistakes\nFinal tips");
    const [intervalInput, setIntervalInput] = useState("2");
    const [output, setOutput] = useState("");
    const [error, setError] = useState("");
    const [warnings, setWarnings] = useState<string[]>([]);
    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, saveChapters } = useVideoPack();

    const chapterCount = useMemo(() => chapters.split("\n").filter((line) => line.trim()).length, [chapters]);

    const generate = () => {
        const cleanedLines = chapters
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);

        if (cleanedLines.length === 0) {
            setError("Enter at least one chapter title before generating timestamps.");
            setOutput("");
            setWarnings([]);
            return;
        }

        if (!checkLimit("youtube-timestamp-generator")) return;

        setError("");
        const parsedInterval = parseInt(intervalInput, 10);
        const clampedMinutes = Number.isFinite(parsedInterval)
            ? Math.min(120, Math.max(1, parsedInterval))
            : 2;
        const intervalSeconds = clampedMinutes * 60;

        const entries = cleanedLines.map((line, index) => {
            const existing = line.match(timestampPattern);
            if (existing) {
                const parsedSeconds = parseTimestampToSeconds(existing[1]);
                if (parsedSeconds !== null) {
                    return {
                        seconds: parsedSeconds,
                        label: existing[1],
                        title: existing[2].trim(),
                        originalIndex: index,
                    };
                }
            }
            const autoSeconds = index * intervalSeconds;
            return {
                seconds: autoSeconds,
                label: formatSeconds(autoSeconds),
                title: line,
                originalIndex: index,
            };
        });

        let wasReordered = false;
        for (let i = 1; i < entries.length; i++) {
            if (entries[i].seconds < entries[i - 1].seconds) {
                wasReordered = true;
                break;
            }
        }

        const sorted = [...entries].sort(
            (a, b) => a.seconds - b.seconds || a.originalIndex - b.originalIndex,
        );

        const nextWarnings: string[] = [];
        if (wasReordered) {
            nextWarnings.push(
                "Mixed or out-of-order timestamps were automatically sorted chronologically so YouTube recognizes Key Moments.",
            );
        }
        if (sorted[0].seconds !== 0) {
            nextWarnings.push(
                "YouTube requires the first chapter to start at 00:00 for clickable chapters to activate.",
            );
        }
        if (sorted.length < 3) {
            nextWarnings.push(
                "YouTube requires at least 3 chapters in ascending order for clickable chapters.",
            );
        }
        if (sorted.some((entry, idx) => idx > 0 && entry.seconds - sorted[idx - 1].seconds < 10)) {
            nextWarnings.push(
                "Adjacent chapters must be at least 10 seconds apart for YouTube to display them.",
            );
        }

        const result = sorted
            .map((entry) => `${formatSeconds(entry.seconds)} ${entry.title}`)
            .join("\n");

        setWarnings(nextWarnings);
        setOutput(result);
        increment("youtube-timestamp-generator");
    };

    return (
        <ToolPageLayout
            title="YouTube Timestamp Generator"
            slug="youtube-timestamp-generator"
            description="Turn a chapter outline into clean YouTube timestamps for your video description. Formatting runs locally in your browser."
        >
            <div className="space-y-6">
                <UsageBanner toolSlug="youtube-timestamp-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                <div className="grid gap-6 md:grid-cols-[1fr_180px]">
                    <Textarea
                        label="Chapter titles"
                        value={chapters}
                        onChange={(event) => {
                            setChapters(event.target.value);
                            if (error) setError("");
                        }}
                        helperText="Enter one chapter title per line. Existing timestamps are preserved and sorted chronologically."
                        className="min-h-[220px]"
                    />
                    <Input
                        label="Default interval (minutes)"
                        type="number"
                        min={1}
                        max={120}
                        value={intervalInput}
                        onChange={(event) => setIntervalInput(event.target.value)}
                        onBlur={() => {
                            const parsed = parseInt(intervalInput, 10);
                            if (!Number.isFinite(parsed) || intervalInput.trim() === "") {
                                setIntervalInput("2");
                            } else {
                                setIntervalInput(String(Math.min(120, Math.max(1, parsed))));
                            }
                        }}
                    />
                </div>

                {error && <ErrorNotice message={error} />}

                <div className="flex flex-wrap items-center gap-3">
                    <Button onClick={generate}>
                        <FaMagic className="mr-2" />
                        Generate Timestamps
                    </Button>
                    <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                        <FaClock />
                        {chapterCount} chapter{chapterCount === 1 ? "" : "s"}
                    </span>
                </div>

                {warnings.length > 0 && (
                    <div
                        role="status"
                        className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5"
                    >
                        <p className="font-bold flex items-center gap-2 text-amber-950">
                            <FaExclamationTriangle className="text-amber-600 shrink-0" />
                            <span>YouTube Chapter Check</span>
                        </p>
                        <ul className="list-disc pl-5 space-y-1">
                            {warnings.map((w, i) => (
                                <li key={i}>{w}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {output && (
                    <div className="rounded-lg border border-slate-200 bg-slate-950 p-5 text-white">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-semibold">Description-ready chapters</h2>
                            <div className="flex flex-wrap items-center gap-2">
                                <SaveToVideoPackButton
                                    compact
                                    toastMessage="Chapters saved to Active Video Pack!"
                                    isAlreadySaved={
                                        pack.chapters.length > 0 &&
                                        pack.chapters.join("\n") === output.trim()
                                    }
                                    onSave={() =>
                                        saveChapters(
                                            output
                                                .split("\n")
                                                .map((line) => line.trim())
                                                .filter(Boolean),
                                        )
                                    }
                                />
                                <CopyButton text={output} variant="button" label="Copy timestamps" />
                            </div>
                        </div>
                        <pre className="whitespace-pre-wrap font-mono text-sm leading-7 text-slate-100">{output}</pre>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
