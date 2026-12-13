"use client";

import Link from "next/link";
import {
  FaArrowRight,
  FaCheck,
  FaImage,
  FaLightbulb,
  FaMagic,
  FaRedo,
  FaRocket,
  FaStar,
  FaTags,
} from "react-icons/fa";
import { Card } from "@/components/ui/Card";
import { PRE_PUBLISH_STEPS } from "@/lib/creator-workspace";

interface UploadLaunchpadProps {
  draftTopic: string;
  completedChecklist: string[];
  onChangeTopic: (value: string) => void;
  onToggleStep: (stepId: string) => void;
  onReset: () => void;
}

/**
 * Interactive next-upload studio banner and 6-step pre-publish checklist that
 * dynamically deep-links the creator's working topic/title into each tool.
 */
export default function UploadLaunchpad({
  draftTopic,
  completedChecklist,
  onChangeTopic,
  onToggleStep,
  onReset,
}: UploadLaunchpadProps) {
  const topicParam = draftTopic.trim()
    ? `?topic=${encodeURIComponent(draftTopic.trim())}`
    : "";
  const titleParam = draftTopic.trim()
    ? `?title=${encodeURIComponent(draftTopic.trim())}`
    : "";
  const doneCount = completedChecklist.length;
  const totalCount = PRE_PUBLISH_STEPS.length;
  const pct = Math.round((doneCount / totalCount) * 100);

  return (
    <div className="space-y-6">
      {/* Studio Workflow Hero with Live Working Topic */}
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-700 via-indigo-700 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -top-12 -right-12 w-56 h-56 rounded-full bg-fuchsia-400/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-full px-3.5 py-1 text-xs font-bold border border-white/20">
              <FaStar className="text-yellow-300" />
              <span>Next Video Launchpad</span>
            </div>
            <span className="text-xs font-semibold text-purple-200">
              Pre-fills all workflow tools automatically
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-black font-outfit tracking-tight mb-2">
              Ship Your Next Breakout Video Faster
            </h2>
            <p className="text-sm sm:text-base text-purple-100/90 max-w-2xl">
              Enter your working video topic or title below, then jump straight into pre-filled titles, thumbnails, hooks, and SEO packaging.
            </p>
          </div>

          {/* Working Draft Topic Input */}
          <div className="bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/20 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={draftTopic}
              onChange={(e) => onChangeTopic(e.target.value)}
              placeholder="e.g. How I Built a Faceless Automation Workflow in 2027..."
              aria-label="Working video topic or title draft"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <Link
              href={`/tools/youtube-title-generator${topicParam}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition-colors shrink-0 shadow-sm"
            >
              <FaMagic className="w-3.5 h-3.5" />
              <span>Generate Titles</span>
              <FaArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* 4-Step Pipeline Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <Link
              href={`/tools/youtube-video-ideas-generator${topicParam}`}
              className="flex items-center gap-2 bg-black/25 hover:bg-black/40 rounded-xl px-3 py-2.5 border border-white/15 transition-colors text-xs font-bold"
            >
              <FaLightbulb className="text-yellow-300 shrink-0" />
              <span className="truncate">1. Ideas</span>
            </Link>
            <Link
              href={`/tools/youtube-title-ab-tester${titleParam}`}
              className="flex items-center gap-2 bg-black/25 hover:bg-black/40 rounded-xl px-3 py-2.5 border border-white/15 transition-colors text-xs font-bold"
            >
              <FaRocket className="text-purple-300 shrink-0" />
              <span className="truncate">2. A/B Titles</span>
            </Link>
            <Link
              href={`/tools/youtube-ai-thumbnail-prompt${topicParam}`}
              className="flex items-center gap-2 bg-black/25 hover:bg-black/40 rounded-xl px-3 py-2.5 border border-white/15 transition-colors text-xs font-bold"
            >
              <FaImage className="text-pink-300 shrink-0" />
              <span className="truncate">3. Thumb AI</span>
            </Link>
            <Link
              href={`/tools/youtube-description-generator${topicParam}`}
              className="flex items-center gap-2 bg-black/25 hover:bg-black/40 rounded-xl px-3 py-2.5 border border-white/15 transition-colors text-xs font-bold"
            >
              <FaTags className="text-emerald-300 shrink-0" />
              <span className="truncate">4. SEO Pack</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Interactive Pre-Publish Checklist */}
      <Card className="p-6 bg-white border border-slate-200/80 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900 font-outfit">
              Pre-Publish Quality Checklist
            </h3>
            <p className="text-xs text-slate-500">
              {doneCount} of {totalCount} packaging checks ready ({pct}%)
            </p>
          </div>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
            >
              <FaRedo className="w-3 h-3" />
              <span>New Video</span>
            </button>
          )}
        </div>

        <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-5">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PRE_PUBLISH_STEPS.map((step) => {
            const checked = completedChecklist.includes(step.id);
            const launchHref =
              step.toolSlug === "hook-auditor" || step.toolSlug === "youtube-title-ab-tester"
                ? `/tools/${step.toolSlug}${titleParam}`
                : step.toolSlug === "youtube-description-generator"
                ? `/tools/${step.toolSlug}${topicParam}`
                : `/tools/${step.toolSlug}`;

            return (
              <div
                key={step.id}
                className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-colors ${
                  checked
                    ? "bg-emerald-50/60 border-emerald-200"
                    : "bg-slate-50/70 border-slate-200/80 hover:border-purple-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleStep(step.id)}
                  aria-label={`Mark "${step.label}" as ${checked ? "incomplete" : "complete"}`}
                  className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    checked
                      ? "bg-emerald-600 text-white"
                      : "bg-white border-2 border-slate-300 hover:border-purple-500"
                  }`}
                >
                  {checked ? <FaCheck className="w-2.5 h-2.5" /> : null}
                </button>

                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm font-bold leading-snug ${
                      checked ? "text-emerald-950 line-through decoration-emerald-500/60" : "text-slate-900"
                    }`}
                  >
                    {step.label}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    {step.description}
                  </p>
                  <Link
                    href={launchHref}
                    className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-purple-700 hover:underline"
                  >
                    <span>Open {step.toolLabel}</span>
                    <FaArrowRight className="w-2.5 h-2.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
