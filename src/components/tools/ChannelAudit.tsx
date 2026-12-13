"use client";

import { useState } from "react";
import { FaBookmark, FaCheckCircle, FaClipboardCheck, FaDownload, FaShareAlt, FaUndo } from "react-icons/fa";
import ShareModal from "@/components/ui/ShareModal";
import CopyButton from "@/components/ui/CopyButton";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { useExport } from "@/hooks/useExport";
import { toast } from "@/components/ui/Toast";
import { saveHistory } from "@/lib/history";
import { siteConfig } from "@/config/site";

const ITEM_TOOL_ACTIONS: Record<string, { href: string; label: string; description: string }> = {
    "channel-promise": {
        href: "/tools/channel-outlier-scanner",
        label: "Scan Channel Outliers",
        description: "See which recent topics outperformed your channel baseline by 2x or more.",
    },
    "thumbnail-system": {
        href: "/tools/youtube-thumbnail-feed-previewer",
        label: "Preview Mobile Thumbnails",
        description: "Test thumbnail readability side-by-side in dark mode and mobile feeds.",
    },
    "title-quality": {
        href: "/tools/youtube-title-ab-tester",
        label: "A/B Test Title Hooks",
        description: "Compare title variants for CTR clarity before publishing.",
    },
    "publishing-rhythm": {
        href: "/tools/youtube-content-calendar-generator",
        label: "Build Upload Calendar",
        description: "Plan a sustainable weekly upload cadence tailored to your niche.",
    },
    "retention-review": {
        href: "/tools/hook-auditor",
        label: "Audit 30-Second Intro Hooks",
        description: "Spot early fluff phrases and sharpen your first 30 seconds.",
    },
    "comment-learning": {
        href: "/tools/youtube-comment-picker",
        label: "Filter & Engage Comments",
        description: "Inspect audience feedback and run community giveaways.",
    },
};

interface ChecklistItem {
    id: string;
    title: string;
    description: string;
    points: number;
}

const checklist: ChecklistItem[] = [
    { id: "channel-promise", title: "Clear channel promise", description: "A new viewer can understand your topic and audience from your channel page.", points: 15 },
    { id: "thumbnail-system", title: "Readable thumbnail system", description: "Recent thumbnails stay legible on mobile and use a consistent visual approach.", points: 20 },
    { id: "title-quality", title: "Specific video titles", description: "Titles describe a useful outcome, question, comparison, or story without misleading viewers.", points: 20 },
    { id: "publishing-rhythm", title: "Sustainable publishing rhythm", description: "Your current schedule is realistic enough to maintain without reducing quality.", points: 15 },
    { id: "retention-review", title: "Regular retention review", description: "You review audience retention and use the drop-off points to improve future videos.", points: 15 },
    { id: "comment-learning", title: "Audience feedback loop", description: "You use comments and viewer questions to choose or refine future topics.", points: 15 },
];

function getSummary(score: number) {
    if (score >= 85) return "Your fundamentals look strong. Pick one experiment for your next three uploads and compare the result in YouTube Studio.";
    if (score >= 60) return "You have a useful base. Focus on the unchecked items before adding more publishing volume.";
    return "Start with packaging and a clear audience promise. A smaller, repeatable workflow will make later improvements easier to measure.";
}

export default function ChannelAudit() {
    const [channelLabel, setChannelLabel] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [score, setScore] = useState<number | null>(null);
    const [saved, setSaved] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);
    const { downloadText } = useExport();

    const applyStarterPreset = () => {
        setChannelLabel("@DemoCreator");
        setSelected(["channel-promise", "title-quality", "publishing-rhythm"]);
        setScore(null);
        setSaved(false);
    };

    const resetChecklist = () => {
        setSelected([]);
        setScore(null);
        setSaved(false);
    };

    const handleDownloadPlan = () => {
        if (score === null) return;
        const lines = [
            `YouTube Channel Workflow Self-Audit${channelLabel.trim() ? ` (${channelLabel.trim()})` : ""}`,
            `Score: ${score}/100`,
            `Summary: ${getSummary(score)}`,
            "",
            "Priority Next Improvements:",
            ...(recommendations.length > 0
                ? recommendations.map((item, idx) => `${idx + 1}. ${item.title}: ${item.description}`)
                : ["All checklist items covered."]),
            "",
            `Generated via ${siteConfig.url}/tools/youtube-channel-audit`,
        ];
        downloadText(lines.join("\n"), "youtube-channel-audit-plan.txt");
    };

    const toggleItem = (id: string) => {
        setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
        setScore(null);
        setSaved(false);
    };

    const runAudit = async () => {
        const nextScore = checklist
            .filter((item) => selected.includes(item.id))
            .reduce((total, item) => total + item.points, 0);

        setScore(nextScore);
        setSaved(false);

        const summary = getSummary(nextScore);
        const label = channelLabel.trim();

        try {
            await saveHistory("youtube-channel-audit", {
                title: label ? `${label} (${nextScore}/100)` : `Channel Audit (${nextScore}/100)`,
                description: summary,
                channelLabel: label,
                score: nextScore,
                completedItems: selected,
            });
            setSaved(true);
        } catch (error) {
            console.error("Failed to save audit history:", error);
        }
    };

    const recommendations = checklist.filter((item) => !selected.includes(item.id));
    const shareText = score === null
        ? ""
        : `YouTube Channel Workflow Self-Audit${channelLabel.trim() ? ` (${channelLabel.trim()})` : ""}: ${score}/100 — ${getSummary(score)}`;

    const handleSave = async () => {
        if (score === null || saved) return;
        const summary = getSummary(score);
        const label = channelLabel.trim();

        try {
            await saveHistory("youtube-channel-audit", {
                title: label ? `${label} (${score}/100)` : `Channel Audit (${score}/100)`,
                description: summary,
                channelLabel: label,
                score,
                completedItems: selected,
            });
            setSaved(true);
            toast.success("Audit saved to your history!");
        } catch {
            toast.error("Could not save audit to history. Please try again.");
        }
    };

    return (
        <ToolPageLayout
            title="Free YouTube Channel Audit Checklist"
            slug="youtube-channel-audit"
            description="Score your creator workflow with an honest self-assessment. This free channel audit does not scan YouTube, access private analytics, or invent algorithm scores."
        >
        <div className="mx-auto w-full max-w-4xl space-y-8">
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                <label className="block text-sm font-medium text-slate-700">
                    Channel name or handle <span className="text-slate-500">(optional)</span>
                    <input
                        value={channelLabel}
                        onChange={(event) => setChannelLabel(event.target.value)}
                        placeholder="@yourchannel"
                        className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                    />
                </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                {checklist.map((item) => {
                    const checked = selected.includes(item.id);
                    return (
                        <label key={item.id} className={`cursor-pointer rounded-lg border p-5 transition-colors ${checked ? "border-green-500 bg-green-50" : "border-slate-200 bg-white hover:border-slate-400"}`}>
                            <span className="flex gap-3">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleItem(item.id)}
                                    className="mt-1 h-4 w-4 accent-green-600"
                                />
                                <span>
                                    <span className="block font-bold text-slate-900">{item.title}</span>
                                    <span className="mt-1 block text-sm leading-relaxed text-slate-600">{item.description}</span>
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                    type="button"
                    onClick={applyStarterPreset}
                    className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                    Load Starter Sample
                </button>
                <button
                    type="button"
                    onClick={() => void runAudit()}
                    className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-slate-900 px-6 py-3 font-bold text-white transition-colors hover:bg-slate-700"
                >
                    <FaClipboardCheck />
                    Review Checklist
                </button>
                {selected.length > 0 && (
                    <button
                        type="button"
                        onClick={resetChecklist}
                        className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        <FaUndo className="w-3.5 h-3.5" />
                        Reset
                    </button>
                )}
            </div>


            {score !== null && (
                <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="text-sm font-bold uppercase text-slate-500">Self-assessment score</div>
                            <div className="mt-1 text-4xl font-black text-slate-900">{score}<span className="text-xl text-slate-500">/100</span></div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={() => void handleSave()}
                                disabled={saved}
                                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-default"
                            >
                                {saved ? <FaCheckCircle className="text-green-600" /> : <FaBookmark />}
                                {saved ? "Saved to History" : "Save"}
                            </button>
                            <CopyButton text={shareText} variant="button" label="Copy Summary" />
                            <button
                                type="button"
                                onClick={handleDownloadPlan}
                                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <FaDownload className="w-3.5 h-3.5" />
                                Export Plan
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowShareModal(true)}
                                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <FaShareAlt />
                                Share
                            </button>
                        </div>
                    </div>

                    <p className="leading-relaxed text-slate-700">{getSummary(score)}</p>

                    {recommendations.length > 0 ? (
                        <div>
                            <h2 className="mb-3 font-bold text-slate-900">Next improvements</h2>
                            <ul className="space-y-3">
                                {recommendations.slice(0, 3).map((item) => (
                                    <li key={item.id} className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
                                        <strong>{item.title}:</strong> {item.description}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">All checklist items are covered. Choose one measurable experiment for your next upload batch.</p>
                    )}

                    <WorkflowBridgeCard
                        subtitle="Use these focused free tools to execute your highest-priority improvements next:"
                        actions={(recommendations.length > 0 ? recommendations.slice(0, 3) : checklist.slice(0, 2))
                            .map((item) => ITEM_TOOL_ACTIONS[item.id])
                            .filter(Boolean)}
                    />
                </div>
            )}

            <ShareModal
                isOpen={showShareModal}
                onClose={() => setShowShareModal(false)}
                title="YouTube Channel Workflow Self-Audit"
                text={shareText}
                url={`${siteConfig.url}/tools/youtube-channel-audit`}
            />
        </div>
        </ToolPageLayout>
    );
}
