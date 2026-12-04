"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { FaCalendarAlt, FaDownload } from "react-icons/fa";
import { downloadAsFile, generateCSV } from "@/lib/utils";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { saveHistory } from "@/lib/history";

interface CalendarEntry {
    day: number;
    title: string;
    type: "Tutorial" | "Vlog" | "Short" | "Review" | "Other";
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
    const [frequency, setFrequency] = useState("weekly");
    const [days, setDays] = useState("30");
    const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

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
                .map((item: unknown, idx: number) => {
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

    const handleDownloadCSV = () => {
        const csvData = calendar.map(entry => ({
            Day: entry.day,
            Title: entry.title,
            Type: entry.type
        }));
        const csv = generateCSV(csvData, ["Day", "Title", "Type"]);
        downloadAsFile(csv, "content-calendar.csv", "text/csv");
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
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                            type="number"
                            label="Number of Days"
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
                {calendar.length > 0 && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-slate-900">
                                Content Calendar
                            </h3>
                            <Button variant="secondary" onClick={handleDownloadCSV}>
                                <FaDownload className="mr-2" />
                                Download as CSV
                            </Button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse">
                                <thead>
                                    <tr className="bg-slate-100">
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900 rounded-tl-lg">
                                            Day
                                        </th>
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                                            Video Title
                                        </th>
                                        <th scope="col" className="px-4 py-3 text-left text-sm font-semibold text-slate-900 rounded-tr-lg">
                                            Type
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {calendar.map((entry, i) => (
                                        <tr
                                            key={i}
                                            className="border-b border-slate-100 hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 text-slate-900 font-medium">
                                                Day {entry.day}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                                {entry.title}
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
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
