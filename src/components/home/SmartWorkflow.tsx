"use client";

import { useState } from "react";
import Link from "next/link";
import { FaRocket, FaArrowRight, FaBolt, FaCheck, FaBriefcase } from "react-icons/fa";
import { useVideoPack } from "@/context/VideoPackContext";

const QUICK_PIPELINE_TOPICS = [
  "AI Video Editing 2027",
  "Personal Finance Strategy",
  "Faceless Shorts Engine",
] as const;

interface WorkflowStep {
  id: number;
  title: string;
  description: string;
  tool: string;
  toolSlug: string;
  color: "amber" | "sky" | "purple" | "emerald" | "pink" | "indigo";
  paramKey?: string;
}

const workflowSteps: WorkflowStep[] = [
  {
    id: 1,
    title: "Spot Breakout Outliers",
    description: "Find proven 3x–10x viral formats in your niche before filming.",
    tool: "Niche Outlier Explorer",
    toolSlug: "youtube-niche-outlier-explorer",
    color: "amber",
    paramKey: "q",
  },
  {
    id: 2,
    title: "Check Live SERP",
    description: "Score 0–100 keyword difficulty & small-channel openings.",
    tool: "Keyword Difficulty Checker",
    toolSlug: "youtube-keyword-difficulty-checker",
    color: "sky",
    paramKey: "q",
  },
  {
    id: 3,
    title: "3-Way A/B Packaging",
    description: "Generate 3 matched Title + Thumbnail + Hook bundles at once.",
    tool: "A/B Packaging Studio",
    toolSlug: "ab-packaging-studio",
    color: "purple",
    paramKey: "topic",
  },
  {
    id: 4,
    title: "Pace & Hook Audit",
    description: "Eliminate 30s drop-off zones and fluff words before recording.",
    tool: "Script Pacing Analyzer",
    toolSlug: "youtube-script-pacing-analyzer",
    color: "emerald",
    paramKey: "topic",
  },
  {
    id: 5,
    title: "1.5s Blind Thumb Test",
    description: "Compare 3 thumbnail variants side-by-side in YouTube's real feed.",
    tool: "Thumbnail A/B Studio",
    toolSlug: "youtube-thumbnail-comparator",
    color: "pink",
    paramKey: "title",
  },
  {
    id: 6,
    title: "5-Platform Repurpose",
    description: "Turn one upload into X threads, LinkedIn carousels & Shorts clips.",
    tool: "Multi-Platform Repurposer",
    toolSlug: "youtube-repurposer",
    color: "indigo",
    paramKey: "topic",
  },
];

const colorClasses: Record<
  WorkflowStep["color"],
  { cube: string; text: string; pill: string; rim: string }
> = {
  amber: {
    cube: "from-amber-500 to-orange-500 shadow-amber-500/30",
    text: "text-amber-700",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
    rim: "from-amber-400 to-orange-500",
  },
  sky: {
    cube: "from-sky-500 to-blue-600 shadow-sky-500/30",
    text: "text-sky-700",
    pill: "bg-sky-50 text-sky-700 border-sky-200",
    rim: "from-sky-400 to-blue-500",
  },
  purple: {
    cube: "from-purple-600 to-violet-700 shadow-purple-500/30",
    text: "text-purple-700",
    pill: "bg-purple-50 text-purple-700 border-purple-200",
    rim: "from-purple-500 to-violet-600",
  },
  emerald: {
    cube: "from-emerald-500 to-teal-600 shadow-emerald-500/30",
    text: "text-emerald-700",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rim: "from-emerald-400 to-teal-500",
  },
  pink: {
    cube: "from-fuchsia-600 to-pink-600 shadow-pink-500/30",
    text: "text-pink-700",
    pill: "bg-pink-50 text-pink-700 border-pink-200",
    rim: "from-fuchsia-500 to-pink-600",
  },
  indigo: {
    cube: "from-indigo-500 to-violet-600 shadow-indigo-500/30",
    text: "text-indigo-700",
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
    rim: "from-indigo-400 to-violet-500",
  },
};

export default function SmartWorkflow() {
  const [pipelineTopic, setPipelineTopic] = useState("");
  const [savedToPack, setSavedToPack] = useState(false);
  const { updatePack, openDrawer } = useVideoPack();
  const trimmedTopic = pipelineTopic.trim();

  const buildStepHref = (step: WorkflowStep) => {
    if (!trimmedTopic) return `/tools/${step.toolSlug}`;
    const key = step.paramKey || "topic";
    return `/tools/${step.toolSlug}?${key}=${encodeURIComponent(trimmedTopic)}`;
  };

  const syncTopicToPack = () => {
    if (trimmedTopic) {
      updatePack({ topic: trimmedTopic });
    }
  };

  const handleSaveToPack = () => {
    if (!trimmedTopic) return;
    updatePack({ topic: trimmedTopic });
    setSavedToPack(true);
    setTimeout(() => setSavedToPack(false), 2200);
  };

  return (
    <section className="py-20 relative overflow-hidden bg-slate-50 cv-auto">
      <div className="nebula-bg opacity-70" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-10">
          <span className="inline-block py-1.5 px-4 rounded-full bg-white border border-purple-200 text-purple-700 text-xs font-extrabold uppercase tracking-widest mb-4 shadow-2xs">
            6-Step Smart Context Pipeline
          </span>
          <h2 className="text-3xl md:text-4xl font-black text-slate-900 mb-4 font-outfit tracking-tight">
            From Viral Idea to 5-Platform Publish in{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-fuchsia-600">
              One Connected Flow
            </span>
          </h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Type your next video topic once —{" "}
            <span className="font-bold text-purple-700">Smart Context Passing</span> pre-fills
            all 6 creator tools and syncs directly with your Active Video Pack.
          </p>

          {/* Interactive Topic Pre-Filler */}
          <div className="max-w-2xl mx-auto mt-6 bg-white/95 rounded-2xl border border-purple-200/90 p-3 shadow-sm">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <label htmlFor="pipeline-topic-input" className="sr-only">
                Video topic for Smart Context Pipeline
              </label>
              <input
                id="pipeline-topic-input"
                type="text"
                value={pipelineTopic}
                onChange={(e) => setPipelineTopic(e.target.value)}
                placeholder="Type your next video topic once (e.g., Best AI Editing Apps 2027)..."
                className="flex-1 h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white"
              />
              {trimmedTopic && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveToPack}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    {savedToPack ? <FaCheck className="w-3 h-3" /> : <FaBriefcase className="w-3 h-3" />}
                    <span>{savedToPack ? "Synced!" : "Sync to Pack"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPipelineTopic("")}
                    className="cursor-pointer px-2.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-slate-500 font-semibold inline-flex items-center gap-1">
                  <FaBolt className="w-3 h-3 text-purple-600" aria-hidden="true" />
                  Pre-fill:
                </span>
                {QUICK_PIPELINE_TOPICS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPipelineTopic(preset)}
                    className={`cursor-pointer px-2.5 py-1 rounded-full font-bold transition-colors border ${
                      trimmedTopic === preset
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-slate-50 hover:bg-purple-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              {trimmedTopic ? (
                <span className="text-[11px] font-bold text-emerald-700">
                  All 6 steps synced!
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openDrawer}
                  className="cursor-pointer text-[11px] font-bold text-purple-700 hover:underline"
                >
                  Open Active Video Pack →
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
            {workflowSteps.map((step) => {
              const colors = colorClasses[step.color];

              return (
                <Link
                  key={step.id}
                  href={buildStepHref(step)}
                  onClick={syncTopicToPack}
                  className="group card-3d rounded-3xl p-6 block overflow-hidden text-left"
                >
                  <div
                    className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${colors.rim}`}
                  />

                  <div className="relative z-10 flex flex-col h-full justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${colors.cube} text-white flex items-center justify-center text-base font-black shadow-lg group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300`}
                        >
                          0{step.id}
                        </div>
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border ${colors.pill}`}
                        >
                          {step.tool}
                        </span>
                      </div>

                      <h3 className="font-black text-lg text-slate-900 mb-2 group-hover:text-purple-700 transition-colors font-outfit">
                        {step.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {step.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Step {step.id} of 6
                      </span>
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider ${colors.text} flex items-center gap-1.5 group-hover:translate-x-1 transition-transform`}
                      >
                        Launch <FaArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="text-center mt-12">
            <Link
              href={buildStepHref(workflowSteps[0])}
              onClick={syncTopicToPack}
              className="btn-3d-primary inline-flex items-center gap-2.5 px-9 py-4 rounded-2xl text-base sm:text-lg font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
            >
              <FaRocket aria-hidden="true" className="text-pink-400" />{" "}
              {trimmedTopic
                ? `Start 6-Step Pipeline: "${trimmedTopic.slice(0, 28)}${trimmedTopic.length > 28 ? "..." : ""}"`
                : "Start Your 6-Step Pipeline"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
