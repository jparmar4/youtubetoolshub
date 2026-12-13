"use client";

import { useState } from "react";
import Link from "next/link";
import { FaRocket, FaArrowRight, FaBolt } from "react-icons/fa";
import { useVideoPack } from "@/context/VideoPackContext";

const QUICK_PIPELINE_TOPICS = [
  "AI Tools 2027",
  "Personal Finance",
  "Faceless Shorts Engine",
] as const;

interface WorkflowStep {
  id: number;
  title: string;
  description: string;
  tool: string;
  toolSlug: string;
  color: "yellow" | "blue" | "purple" | "pink";
  paramKey?: string;
}

const workflowSteps: WorkflowStep[] = [
  {
    id: 1,
    title: "Find an Idea",
    description: "Use Video Ideas Generator to find a high-potential topic.",
    tool: "Video Ideas Generator",
    toolSlug: "youtube-video-ideas-generator",
    color: "yellow",
  },
  {
    id: 2,
    title: "Get a Title",
    description: "Generate viral title options for your idea.",
    tool: "Title Generator",
    toolSlug: "youtube-title-generator",
    color: "blue",
    paramKey: "topic",
  },
  {
    id: 3,
    title: "Write Description",
    description: "Create SEO-optimized description text.",
    tool: "Description Generator",
    toolSlug: "youtube-description-generator",
    color: "purple",
    paramKey: "topic",
  },
  {
    id: 4,
    title: "Create Thumbnail",
    description: "Get the perfect AI prompt for your thumbnail.",
    tool: "AI Thumbnail Prompt",
    toolSlug: "youtube-ai-thumbnail-prompt",
    color: "pink",
    paramKey: "topic",
  },
];

const colorClasses: Record<
  WorkflowStep["color"],
  { cube: string; text: string; pill: string; rim: string }
> = {
  yellow: {
    cube: "from-amber-500 to-orange-500 shadow-amber-500/30",
    text: "text-amber-800",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
    rim: "from-amber-400 to-orange-500",
  },
  blue: {
    cube: "from-sky-500 to-indigo-600 shadow-sky-500/30",
    text: "text-sky-700",
    pill: "bg-sky-50 text-sky-700 border-sky-200",
    rim: "from-sky-400 to-indigo-500",
  },
  purple: {
    cube: "from-purple-600 to-violet-700 shadow-purple-500/30",
    text: "text-purple-600",
    pill: "bg-purple-50 text-purple-700 border-purple-200",
    rim: "from-purple-500 to-violet-600",
  },
  pink: {
    cube: "from-fuchsia-600 to-pink-600 shadow-pink-500/30",
    text: "text-pink-600",
    pill: "bg-pink-50 text-pink-700 border-pink-200",
    rim: "from-fuchsia-500 to-pink-600",
  },
};

export default function SmartWorkflow() {
  const [pipelineTopic, setPipelineTopic] = useState("");
  const { updatePack } = useVideoPack();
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

  return (
    <section className="py-20 relative overflow-hidden bg-slate-50 cv-auto">
      <div className="nebula-bg opacity-70" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-10">
          <span className="inline-block py-1.5 px-4 rounded-full bg-white border border-purple-200 text-purple-700 text-xs font-extrabold uppercase tracking-widest mb-4 shadow-2xs">
            Smart Context Pipeline
          </span>
          <h2 className="text-3xl md:text-4xl font-black text-slate-900 mb-4 font-outfit tracking-tight">
            From Idea to Upload in{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-fuchsia-600">
              5 Minutes
            </span>
          </h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Our tools utilize{" "}
            <span className="font-bold text-purple-700">Smart Context Passing</span>.
            Enter a video topic below and all 4 workflow tools pre-fill automatically.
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
                <button
                  type="button"
                  onClick={() => setPipelineTopic("")}
                  className="cursor-pointer px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Clear
                </button>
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
              {trimmedTopic && (
                <span className="text-[11px] font-bold text-emerald-700">
                  All 4 steps synced!
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative">
          {/* 3D Glowing Connector Beam (Desktop) */}
          <div className="hidden lg:block absolute top-[32%] left-[12%] w-[76%] h-1.5 rounded-full bg-gradient-to-r from-amber-300 via-purple-400 to-pink-400 opacity-50 -translate-y-1/2 z-0" />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 relative z-10">
            {workflowSteps.map((step) => {
              const colors = colorClasses[step.color];

              return (
                <Link
                  key={step.id}
                  href={buildStepHref(step)}
                  onClick={syncTopicToPack}
                  className="group card-3d rounded-3xl p-7 block overflow-hidden text-center"
                >
                  {/* Top Specular Color Rim */}
                  <div
                    className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${colors.rim}`}
                  />

                  <div className="relative z-10">
                    <div
                      className={`w-15 h-15 rounded-2xl bg-gradient-to-br ${colors.cube} text-white flex items-center justify-center text-xl font-black mb-6 mx-auto shadow-lg group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300`}
                    >
                      0{step.id}
                    </div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border mb-2.5 ${colors.pill}`}
                    >
                      {step.tool}
                    </span>
                    <h3 className="font-black text-xl text-slate-900 mb-2.5 group-hover:text-purple-700 transition-colors font-outfit">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {step.description}
                    </p>

                    <div className="mt-5 pt-3 border-t border-slate-200/60 flex justify-center">
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider ${colors.text} flex items-center gap-1.5 group-hover:translate-x-1 transition-transform`}
                      >
                        Launch Step <FaArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="text-center mt-14">
            <Link
              href={buildStepHref(workflowSteps[0])}
              onClick={syncTopicToPack}
              className="btn-3d-primary inline-flex items-center gap-2.5 px-9 py-4 rounded-2xl text-base sm:text-lg font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
            >
              <FaRocket aria-hidden="true" className="text-pink-400" />{" "}
              {trimmedTopic
                ? `Launch Pipeline: "${trimmedTopic.slice(0, 32)}${trimmedTopic.length > 32 ? "..." : ""}"`
                : "Start Your Workflow"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
