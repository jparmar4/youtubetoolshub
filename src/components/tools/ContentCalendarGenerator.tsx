"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { FaCalendarAlt, FaDownload, FaTable, FaTh, FaCopy } from "react-icons/fa";
import { downloadAsFile, generateCSV } from "@/lib/utils";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { useVideoPack } from "@/context/VideoPackContext";
import { toast } from "@/components/ui/Toast";
import { saveHistory } from "@/lib/history";

interface CalendarEntry {
    day: number;
    title: string;
    type: "Tutorial" | "Vlog" | "Short" | "Review" | "Other";
    hook?: string;
    thumbnailText?: string;
}

function getScheduledDate(startDateIso: string, index: number, frequency: string): Date {
    const base = new Date(`${startDateIso}T14:00:00`);
    const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
    let offsetDays = index;
    if (frequency === "weekly") {
        offsetDays = index * 7;
    } else if (frequency === "biweekly") {
        // Alternate +3 / +4 days (e.g. Tue & Fri cadence)
        offsetDays = Math.floor(index / 2) * 7 + (index % 2 === 1 ? 3 : 0);
    } else if (frequency === "triweekly") {
        // Mon / Wed / Fri cadence (+0, +2, +4 per week)
        const week = Math.floor(index / 3);
        const slot = index % 3;
        offsetDays = week * 7 + slot * 2;
    }
    const result = new Date(safeBase);
    result.setDate(safeBase.getDate() + offsetDays);
    return result;
}

function formatIcsDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}${m}${day}`;
}

function extractCalendarJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        // Fallback: scan balanced JSON object or array blocks (skipping prose brackets like "[1]")
    }

    const isCalendarCandidate = (val: unknown): boolean => {
        if (Array.isArray(val)) {
            return val.some((item) => typeof item === "object" && item !== null && !Array.isArray(item));
        }
        if (typeof val === "object" && val !== null) {
            const record = val as Record<string, unknown>;
            return Array.isArray(record.calendar);
        }
        return false;
    };

    for (let start = 0; start < text.length; start++) {
        const ch = text[start];
        if (ch !== "{" && ch !== "[") continue;

        const stack: string[] = [];
        let inString = false;
        let escaped = false;

        for (let i = start; i < text.length; i++) {
            const cur = text[i];
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (cur === "\\") {
                    escaped = true;
                } else if (cur === '"') {
                    inString = false;
                }
                continue;
            }
            if (cur === '"') {
                inString = true;
            } else if (cur === "{" || cur === "[") {
                stack.push(cur === "{" ? "}" : "]");
            } else if (cur === "}" || cur === "]") {
                const expected = stack.pop();
                if (cur !== expected) {
                    break;
                }
                if (stack.length === 0) {
                    try {
                        const candidate: unknown = JSON.parse(text.slice(start, i + 1));
                        if (isCalendarCandidate(candidate)) {
                            return candidate;
                        }
                    } catch {
                        // Continue scanning later candidates
                    }
                    break;
                }
            }
        }
    }

    throw new SyntaxError("No valid calendar JSON found in response");
}

const frequencyOptions = [
    { value: "daily", label: "Daily (7 videos/week)" },
    { value: "weekly", label: "Weekly (1 video/week)" },
    { value: "biweekly", label: "Bi-Weekly (2 videos/week)" },
    { value: "triweekly", label: "Tri-Weekly (3 videos/week)" },
];

export default function ContentCalendarGenerator() {
    const [niche, setNiche] = useState("");
    const [frequency, setFrequency] = useState("biweekly");
    const [days, setDays] = useState("30");
    const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
    const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
    const { pack, saveIdea } = useVideoPack();

    const handleGenerate = async () => {
        if (!niche.trim()) {
            setError("Please enter your niche or channel topic");
            return;
        }

        if (!checkLimit("youtube-content-calendar-generator")) {
            return;
        }

        setLoading(true);
        setCalendar([]);
        setError("");

        let timeoutId: ReturnType<typeof setTimeout> | undefined;

        try {
            const controller = new AbortController();
            timeoutId = setTimeout(() => controller.abort(), 45000);
            const parsedDays = parseInt(days, 10);
            const dayCount = Math.min(90, Math.max(7, Number.isFinite(parsedDays) ? parsedDays : 30));

            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    // API expects calendar-generator (aliases also accepted server-side)
                    tool: "calendar-generator",
                    niche: niche.trim(),
                    topic: niche.trim(),
                    frequency:
                        frequencyOptions.find((f) => f.value === frequency)
                            ?.label || "Weekly",
                    days: dayCount,
                    duration: dayCount,
                }),
                signal: controller.signal,
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(data?.error || "Failed to generate calendar. Please try again.");
                return;
            }

            const resultStr = typeof data.result === "string"
                ? data.result
                : data.result && typeof data.result === "object"
                    ? JSON.stringify(data.result)
                    : "";
            const cleaned = resultStr.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();

            let parsed: unknown;
            try {
                parsed = extractCalendarJson(cleaned);
            } catch (e) {
                console.error("Parsing error", e);
                setError("Could not parse the calendar response. Please try generating again.");
                return;
            }

            const rawItems = Array.isArray(parsed)
                ? parsed
                : parsed && typeof parsed === "object" && Array.isArray((parsed as Record<string, unknown>).calendar)
                    ? (parsed as { calendar: unknown[] }).calendar
                    : null;

            if (!rawItems) {
                setError("Could not parse the calendar response. Please try generating again.");
                return;
            }

            const normalizeType = (val: unknown): CalendarEntry["type"] => {
                if (typeof val !== "string") return "Other";
                const lower = val.trim().toLowerCase();
                if (lower === "tutorial") return "Tutorial";
                if (lower === "vlog") return "Vlog";
                if (lower === "short" || lower === "shorts") return "Short";
                if (lower === "review") return "Review";
                return "Other";
            };

            const normalized: CalendarEntry[] = rawItems
                .map((item: unknown, idx: number): CalendarEntry | null => {
                    const obj = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
                    const title = typeof obj.title === "string" ? obj.title.trim() : "";
                    const rawDay =
                        typeof obj.day === "number" || (typeof obj.day === "string" && obj.day.trim() !== "")
                            ? Number(obj.day)
                            : NaN;
                    const hasValidDay = Number.isFinite(rawDay) && rawDay >= 1;
                    const hasValidType = typeof obj.type === "string" && obj.type.trim().length > 0;
                    if (!title || (!hasValidDay && !hasValidType)) {
                        return null;
                    }
                    const day = hasValidDay ? Math.round(rawDay) : idx + 1;
                    return {
                        day,
                        title,
                        type: normalizeType(obj.type),
                        hook: typeof obj.hook === "string" && obj.hook.trim() ? obj.hook.trim() : undefined,
                        thumbnailText:
                            typeof obj.thumbnailText === "string" && obj.thumbnailText.trim()
                                ? obj.thumbnailText.trim()
                                : undefined,
                    };
                })
                .filter((entry): entry is CalendarEntry => entry !== null);

            if (normalized.length === 0) {
                setError("No valid calendar entries were returned. Please try generating again.");
                return;
            }

            setCalendar(normalized);
            // Increment strictly AFTER verified parsing and non-empty validation
            increment("youtube-content-calendar-generator");

            // Save to Cloud History
            try {
                await saveHistory("youtube-content-calendar-generator", {
                    niche: niche.trim(),
                    frequency,
                    days: String(dayCount),
                    result: { calendar: normalized },
                });
            } catch (histError) {
                console.error("Failed to save to cloud history:", histError);
            }
        } catch (err) {
            console.error("Generation error:", err);
            setError(
                err instanceof Error && err.name === "AbortError"
                    ? "Request timed out. Please try again."
                    : "Failed to generate calendar. Please try again.",
            );
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
            setLoading(false);
        }
    };

    const scheduledEntries = useMemo(
        () =>
            calendar.map((entry, idx) => {
                const dateObj = getScheduledDate(startDate, idx, frequency);
                return {
                    ...entry,
                    dateObj,
                    dateLabel: dateObj.toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                    }),
                    isoDate: dateObj.toISOString().slice(0, 10),
                };
            }),
        [calendar, startDate, frequency],
    );

    const handleDownloadCSV = () => {
        const csvData = scheduledEntries.map((entry, idx) => ({
            Slot: idx + 1,
            PublishDate: entry.isoDate,
            Title: entry.title,
            Type: entry.type,
            ThumbnailText: entry.thumbnailText || "",
            Hook: entry.hook || "",
        }));
        const csv = generateCSV(csvData, ["Slot", "PublishDate", "Title", "Type", "ThumbnailText", "Hook"]);
        downloadAsFile(csv, "youtube-content-calendar.csv", "text/csv");
    };

    const handleDownloadICS = () => {
        const lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//YouTubeToolsHub//ContentCalendar//EN",
            ...scheduledEntries.flatMap((entry, idx) => {
                const startStr = formatIcsDate(entry.dateObj);
                const nextDay = new Date(entry.dateObj);
                nextDay.setDate(nextDay.getDate() + 1);
                const endStr = formatIcsDate(nextDay);
                const desc = [
                    `Format: ${entry.type}`,
                    entry.thumbnailText ? `Thumbnail Text: ${entry.thumbnailText}` : "",
                    entry.hook ? `Opening Hook: ${entry.hook}` : "",
                ]
                    .filter(Boolean)
                    .join("\\n");
                return [
                    "BEGIN:VEVENT",
                    `UID:yth-cal-${idx + 1}-${startStr}@youtubetoolshub.com`,
                    `DTSTART;VALUE=DATE:${startStr}`,
                    `DTEND;VALUE=DATE:${endStr}`,
                    `SUMMARY:[YouTube ${entry.type}] ${entry.title.replace(/[\r\n,;]/g, " ")}`,
                    `DESCRIPTION:${desc}`,
                    "END:VEVENT",
                ];
            }),
            "END:VCALENDAR",
        ].join("\r\n");
        downloadAsFile(lines, "youtube-content-calendar.ics", "text/calendar;charset=utf-8");
    };

    const handleCopyNotionMarkdown = async () => {
        const md = [
            `| Publish Date | Format | Video Title | Thumbnail Text | Opening Hook |`,
            `| --- | --- | --- | --- | --- |`,
            ...scheduledEntries.map(
                (e) =>
                    `| ${e.dateLabel} | ${e.type} | ${e.title.replace(/\|/g, "/")} | ${e.thumbnailText || "—"} | ${(e.hook || "—").replace(/\|/g, "/")} |`,
            ),
        ].join("\n");
        try {
            await navigator.clipboard.writeText(md);
            toast.success("Copied Notion / Markdown schedule table!");
        } catch {
            toast.error("Clipboard blocked by browser.");
        }
    };

    return (
        <ToolPageLayout
            title="YouTube Content Calendar Generator"
            slug="youtube-content-calendar-generator"
            description="Plan your content schedule with AI-generated video ideas"
        >
            <div className="space-y-6">
                <UsageBanner type="ai" toolSlug="youtube-content-calendar-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <form
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleGenerate();
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        <div className="md:col-span-2">
                            <Input
                                label="Channel Niche"
                                placeholder="e.g., Tech tutorials, Travel vlogs"
                                value={niche}
                                onChange={(e) => setNiche(e.target.value)}
                            />
                        </div>
                        <Select
                            label="Posting Frequency"
                            options={frequencyOptions}
                            value={frequency}
                            onChange={(e) => setFrequency(e.target.value)}
                        />
                        <Input
                            type="date"
                            label="Start Date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <Input
                            type="number"
                            label="Horizon (Days)"
                            placeholder="30"
                            value={days}
                            onChange={(e) => setDays(e.target.value)}
                            min={7}
                            max={90}
                        />
                    </div>

                    <Button type="submit" isLoading={loading} disabled={loading}>
                        <FaCalendarAlt className="mr-2" />
                        Generate Calendar
                    </Button>
                </form>

                {error && <ErrorNotice message={error} onRetry={() => void handleGenerate()} />}


                {/* Empty state before first run */}
                {!loading && !error && calendar.length === 0 && (
                    <ToolEmptyState
                        title="Your content calendar will appear here"
                        description="Enter your niche and posting frequency above to generate a day-by-day schedule of video ideas."
                    />
                )}

                {/* Results Section */}
                {scheduledEntries.length > 0 && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <h3 className="text-lg font-bold text-slate-900">
                                    Publishing Schedule ({scheduledEntries.length} Uploads)
                                </h3>
                                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("grid")}
                                        className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${viewMode === "grid" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`}
                                    >
                                        <FaTh className="w-3 h-3" /> Cards
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("table")}
                                        className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${viewMode === "table" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`}
                                    >
                                        <FaTable className="w-3 h-3" /> Table
                                    </button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button variant="primary" onClick={handleDownloadICS}>
                                    <FaCalendarAlt className="mr-1.5" />
                                    Add to Google / Apple (.ics)
                                </Button>
                                <Button variant="outline" onClick={() => void handleCopyNotionMarkdown()}>
                                    <FaCopy className="mr-1.5" />
                                    Notion Markdown
                                </Button>
                                <Button variant="secondary" onClick={handleDownloadCSV}>
                                    <FaDownload className="mr-1.5" />
                                    CSV
                                </Button>
                            </div>
                        </div>

                        {viewMode === "grid" ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {scheduledEntries.map((entry, i) => (
                                    <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3">
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-extrabold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
                                                    {entry.dateLabel}
                                                </span>
                                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold
                                                    ${entry.type === "Tutorial" ? "bg-blue-100 text-blue-700" :
                                                        entry.type === "Vlog" ? "bg-purple-100 text-purple-700" :
                                                            entry.type === "Short" ? "bg-rose-100 text-rose-700" :
                                                                entry.type === "Review" ? "bg-green-100 text-green-700" :
                                                                    "bg-slate-100 text-slate-700"
                                                    }`}
                                                >
                                                    {entry.type}
                                                </span>
                                            </div>
                                            <h4 className="font-bold text-slate-900 text-sm leading-snug">
                                                {entry.title}
                                            </h4>
                                            {entry.thumbnailText && (
                                                <p className="text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-block">
                                                    Thumb Text: {entry.thumbnailText}
                                                </p>
                                            )}
                                            {entry.hook && (
                                                <p className="text-xs text-slate-600 leading-relaxed">
                                                    <strong>Hook:</strong> {entry.hook}
                                                </p>
                                            )}
                                        </div>
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                                            <SaveToVideoPackButton
                                                compact
                                                label="Save to Pack"
                                                isAlreadySaved={pack.titleVariants.includes(entry.title)}
                                                toastMessage="Saved scheduled video to Active Video Pack!"
                                                onSave={() =>
                                                    saveIdea({
                                                        title: entry.title,
                                                        topic: niche.trim() || entry.title,
                                                        notes: `[${entry.dateLabel} · ${entry.type}] ${entry.hook || ""}`,
                                                    })
                                                }
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse">
                                <thead>
                                    <tr className="bg-slate-100">
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900 rounded-tl-lg">
                                            Publish Date
                                        </th>
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                                            Video Title &amp; Hook
                                        </th>
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900 rounded-tr-lg">
                                            Type
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {scheduledEntries.map((entry, i) => (
                                        <tr
                                            key={i}
                                            className="border-b border-slate-100 hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 text-slate-900 font-semibold whitespace-nowrap text-xs">
                                                {entry.dateLabel}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                                <div className="font-bold text-slate-900 text-sm">{entry.title}</div>
                                                {entry.hook && <div className="text-xs text-slate-500 mt-0.5">{entry.hook}</div>}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-3 py-1 rounded-full text-xs font-medium
                          ${entry.type === "Tutorial" ? "bg-blue-100 text-blue-700" :
                                                        entry.type === "Vlog" ? "bg-purple-100 text-purple-700" :
                                                            entry.type === "Short" ? "bg-rose-100 text-rose-700" :
                                                                entry.type === "Review" ? "bg-green-100 text-green-700" :
                                                                    "bg-slate-100 text-slate-700"
                                                    }
                        `}>
                                                    {entry.type}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        )}
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
