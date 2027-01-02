"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaBolt,
  FaCheckCircle,
  FaClock,
  FaExclamationTriangle,
  FaFileAlt,
  FaSearch,
  FaStopwatch,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useVideoPack } from "@/context/VideoPackContext";
import { extractVideoId } from "@/lib/utils";

const WPM_PRESETS = [
  { id: "doc", label: "Documentary (130 WPM)", wpm: 130 },
  { id: "standard", label: "Standard YouTube (155 WPM)", wpm: 155 },
  { id: "fast", label: "High-Energy / MrBeast (185 WPM)", wpm: 185 },
] as const;

const FILLER_PHRASES = [
  "hey guys",
  "welcome back to my channel",
  "welcome back to the channel",
  "in today's video",
  "without further ado",
  "don't forget to subscribe",
  "hit that subscribe button",
  "smash the like button",
  "before we get started",
  "let's jump right into it",
  "basically",
  "actually",
  "literally",
  "honestly",
  "to be honest",
  "kind of",
  "sort of",
  "you know",
  "at the end of the day",
  "as you can see",
];

const SAMPLE_SCRIPT = `Most YouTube creators lose 45% of their viewers before the 30-second mark, and it almost never happens because the video topic is bad. [B-ROLL: YouTube Studio retention graph dropping sharply]

Wait—before you blame the algorithm, look at the first three sentences of your last upload. Did you confirm the thumbnail promise immediately, or did you spend twenty seconds saying hey guys, welcome back to my channel, in today's video we're basically going to talk about editing?

Here is what changed when we audited 100 high-retention channels across finance and tech. [GRAPHIC: 3-Pillar Retention Framework]

Every single channel holding above 55% average view duration inserts a clear visual or narrative pattern interrupt every 20 to 30 seconds. They ask a sharp question, reveal a concrete number, or switch camera angles before the viewer's brain shifts into autopilot.

Now let's examine a long uninterrupted explanation paragraph to see how pacing breaks down when sentences stretch past twenty-five words without any visual transitions, concrete examples, open questions, or structural signposts because when a speaker reads dense multi-clause textbook prose continuously for forty seconds straight on a static talking-head camera shot without breaking rhythm or introducing fresh curiosity stakes, mobile viewers instinctively swipe back to the Home feed even if the underlying advice is technically accurate and useful.

So how do you fix a flat section in under five minutes? [CUT: Tight Punch-In]

Step one: split every sentence longer than 20 words into two punchy statements. Step two: cut every filler phrase like literally, basically, and without further ado. Step three: drop a [B-ROLL] cue or curiosity question before every 30-second block finishes.`;

interface PacingBlock {
  index: number;
  startSec: number;
  endSec: number;
  wordCount: number;
  avgSentenceWords: number;
  interruptCount: number;
  fillerCount: number;
  status: "tight" | "dense" | "dropoff";
  tip: string;
  preview: string;
}

function formatTimestamp(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!cleaned) return 0;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function analyzeScript(rawText: string, wpm: number) {
  const clean = rawText.trim();
  if (!clean) return null;

  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const totalSeconds = Math.round((wordCount / wpm) * 60);

  let sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  // Auto-generated YouTube ASR captions often omit periods; segment long unpunctuated
  // streams into realistic ~16-word spoken breath clauses so pacing metrics stay accurate.
  if (wordCount >= 60 && sentences.length <= 2) {
    const synthetic: string[] = [];
    for (let i = 0; i < words.length; i += 16) {
      synthetic.push(words.slice(i, i + 16).join(" "));
    }
    sentences = synthetic;
  }
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceLength = Number((wordCount / sentenceCount).toFixed(1));

  // Flesch-Kincaid Grade Level
  const totalSyllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const rawGrade = 0.39 * (wordCount / sentenceCount) + 11.8 * (totalSyllables / Math.max(1, wordCount)) - 15.59;
  const readingGrade = Number(Math.max(1, Math.min(18, rawGrade)).toFixed(1));

  // Count filler phrases
  const lower = clean.toLowerCase();
  const fillerHits: { phrase: string; count: number }[] = [];
  let totalFillerWords = 0;
  for (const phrase of FILLER_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      fillerHits.push({ phrase, count: matches.length });
      totalFillerWords += matches.length * phrase.split(/\s+/).length;
    }
  }
  fillerHits.sort((a, b) => b.count - a.count);
  const deadAirSeconds = Math.round((totalFillerWords / wpm) * 60);

  // Pattern interrupts across whole script
  const cueMatches = clean.match(/\[(?:b-?roll|cut|graphic|zoom|sfx|text|chart|screen|clip)[^\]]*\]/gi) || [];
  const questionMatches = clean.match(/\?/g) || [];
  const totalInterrupts = cueMatches.length + questionMatches.length;

  // Opening 30-second hook audit (~first wpm/2 words)
  const first30Words = words.slice(0, Math.round(wpm / 2)).join(" ").toLowerCase();
  const openingHasThroatClearing = [
    "hey guys",
    "welcome back",
    "in today's video",
    "without further ado",
    "don't forget to subscribe",
  ].some((p) => first30Words.includes(p));

  // Split into 30-second pacing blocks (~wpm/2 words per block)
  const blockSize = Math.max(45, Math.round(wpm / 2));
  const blocks: PacingBlock[] = [];
  for (let i = 0; i < words.length; i += blockSize) {
    const sliceWords = words.slice(i, i + blockSize);
    const chunkText = sliceWords.join(" ");
    let chunkSentences = chunkText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sliceWords.length >= 45 && chunkSentences.length <= 1 && !/[.!?]/.test(chunkText)) {
      chunkSentences = Array.from({ length: Math.ceil(sliceWords.length / 16) }, () => "clause");
    }
    const chunkAvgSentence = Number(
      (sliceWords.length / Math.max(1, chunkSentences.length)).toFixed(1),
    );
    const chunkCues = (
      chunkText.match(/\[(?:b-?roll|cut|graphic|zoom|sfx|text|chart|screen|clip)[^\]]*\]/gi) || []
    ).length;
    const chunkQuestions = (chunkText.match(/\?/g) || []).length;
    const interruptCount = chunkCues + chunkQuestions;

    const chunkLower = chunkText.toLowerCase();
    let fillerCount = 0;
    for (const phrase of FILLER_PHRASES) {
      if (chunkLower.includes(phrase)) fillerCount++;
    }

    const startSec = Math.round((i / wpm) * 60);
    const endSec = Math.round(((i + sliceWords.length) / wpm) * 60);

    let status: PacingBlock["status"] = "tight";
    let tip = "Strong conversational rhythm with active viewer engagement.";
    if (interruptCount === 0 && (chunkAvgSentence >= 24 || fillerCount >= 2)) {
      status = "dropoff";
      tip = `Drop-off zone at ${formatTimestamp(startSec)}–${formatTimestamp(endSec)}: long uninterrupted monologue (${chunkAvgSentence} words/sentence, 0 visual cues or questions). Insert a [B-ROLL] cut or break into 2 crisp sentences.`;
    } else if (interruptCount === 0 && sliceWords.length >= blockSize * 0.7) {
      status = "dense";
      tip = `Moderate pacing risk at ${formatTimestamp(startSec)}: add a pattern interrupt (question, proof graphic, or angle cut) to reset attention.`;
    } else if (fillerCount >= 2) {
      status = "dense";
      tip = `Trim ${fillerCount} filler phrases in this block to speed up delivery.`;
    }

    blocks.push({
      index: blocks.length + 1,
      startSec,
      endSec,
      wordCount: sliceWords.length,
      avgSentenceWords: chunkAvgSentence,
      interruptCount,
      fillerCount,
      status,
      tip,
      preview: chunkText.slice(0, 140) + (chunkText.length > 140 ? "..." : ""),
    });
  }

  const dropOffZones = blocks.filter((b) => b.status === "dropoff");
  const denseZones = blocks.filter((b) => b.status === "dense");

  // Compute Pacing & Retention Score (0–100)
  let score = 94;
  if (openingHasThroatClearing) score -= 14;
  if (avgSentenceLength > 22) score -= Math.min(20, Math.round((avgSentenceLength - 20) * 1.8));
  if (readingGrade > 10) score -= Math.min(12, Math.round((readingGrade - 9) * 2.5));
  score -= Math.min(28, dropOffZones.length * 10);
  score -= Math.min(12, denseZones.length * 4);
  score -= Math.min(14, fillerHits.reduce((s, f) => s + f.count, 0) * 2);
  const retentionScore = Math.max(22, Math.min(99, Math.round(score)));

  const interruptsPerMin = totalSeconds > 0 ? Number(((totalInterrupts / totalSeconds) * 60).toFixed(1)) : 0;
  const cutDensityScore = Math.max(
    18,
    Math.min(98, Math.round(Math.min(1, interruptsPerMin / 2.4) * 85 + (openingHasThroatClearing ? 0 : 13))),
  );

  return {
    wordCount,
    totalSeconds,
    avgSentenceLength,
    readingGrade,
    fillerHits,
    deadAirSeconds,
    totalInterrupts,
    interruptsPerMin,
    openingHasThroatClearing,
    blocks,
    dropOffZones,
    retentionScore,
    cutDensityScore,
  };
}

function TopicParamSync({
  onTopic,
  onDraftScript,
}: {
  onTopic: (t: string) => void;
  onDraftScript: (draft: string, title?: string) => void;
}) {
  const sp = useSearchParams();
  const t = (sp.get("topic") || sp.get("v") || "").trim();
  const directScript = (sp.get("script") || "").trim();
  const fromSource = (sp.get("from") || "").trim();
  const seenRef = useRef("");
  const seenDraftRef = useRef(false);

  useEffect(() => {
    if (!t || seenRef.current === t) return;
    seenRef.current = t;
    onTopic(t);
  }, [t, onTopic]);

  useEffect(() => {
    if (seenDraftRef.current) return;
    if (directScript) {
      seenDraftRef.current = true;
      onDraftScript(directScript);
      return;
    }
    if (fromSource === "xray" && typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem("yth_draft_script_handoff");
        const storedTitle = sessionStorage.getItem("yth_draft_script_title") || "";
        if (stored && stored.trim()) {
          seenDraftRef.current = true;
          onDraftScript(stored.trim(), storedTitle);
          sessionStorage.removeItem("yth_draft_script_handoff");
          sessionStorage.removeItem("yth_draft_script_title");
        }
      } catch {
        /* ignore */
      }
    }
  }, [directScript, fromSource, onDraftScript]);

  return null;
}

export default function ScriptPacingAnalyzer() {
  const { updatePack } = useVideoPack();
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [wpm, setWpm] = useState<number>(155);
  const [ytUrl, setYtUrl] = useState("");
  const [fetchingTranscript, setFetchingTranscript] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [loadedVideoTitle, setLoadedVideoTitle] = useState("");

  const analysis = useMemo(() => analyzeScript(script, wpm), [script, wpm]);

  const handleLoadYouTubeCaptions = useCallback(async (urlOverride?: string) => {
    const target = (urlOverride ?? ytUrl).trim();
    const vid = extractVideoId(target);
    if (!vid) {
      setFetchError("Paste a valid YouTube video URL to import its spoken transcript.");
      return;
    }
    setFetchError("");
    setFetchingTranscript(true);
    try {
      const resp = await fetch(`/api/transcript?url=${encodeURIComponent(target)}`);
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data) {
        setFetchError(data?.error || "Could not fetch captions for that video. Paste your script directly below.");
        return;
      }
      const plain =
        typeof data.fullText === "string" && data.fullText.trim()
          ? data.fullText
          : Array.isArray(data.lines)
            ? data.lines.map((s: { text?: string }) => s.text || "").join(" ")
            : Array.isArray(data.segments)
              ? data.segments.map((s: { text?: string }) => s.text || "").join(" ")
              : "";
      if (!plain.trim()) {
        setFetchError("This video has no public captions available. Paste your draft script below.");
        return;
      }
      setScript(plain.trim());
      if (typeof data.title === "string") setLoadedVideoTitle(data.title);
    } catch {
      setFetchError("Network error while fetching YouTube transcript.");
    } finally {
      setFetchingTranscript(false);
    }
  }, [ytUrl]);

  const handleDraftScript = useCallback((draft: string, title?: string) => {
    setScript(draft);
    if (title) setLoadedVideoTitle(title);
  }, []);

  const handleParamSync = useCallback(
    (param: string) => {
      if (extractVideoId(param)) {
        setYtUrl(param);
        void handleLoadYouTubeCaptions(param);
      }
    },
    [handleLoadYouTubeCaptions],
  );

  const actionPlanText = useMemo(() => {
    if (!analysis) return "";
    const lines = [
      `YouTube Script Pacing & Retention Audit (${wpm} WPM)`,
      `Retention Pacing Score: ${analysis.retentionScore}/100 | Spoken Runtime: ${formatTimestamp(analysis.totalSeconds)} | Words: ${analysis.wordCount}`,
      `Avg Sentence Length: ${analysis.avgSentenceLength} words | Reading Grade: ${analysis.readingGrade}`,
      `Opening 30s Hook: ${analysis.openingHasThroatClearing ? "WARNING — Throat-clearing filler detected" : "Clean direct hook"}`,
      "",
      "Drop-Off Zone Fixes:",
      ...(analysis.dropOffZones.length > 0
        ? analysis.dropOffZones.map((z) => `- ${z.tip}`)
        : ["- Zero high-risk monologue drop-off zones detected!"]),
      "",
      "Filler Words to Cut:",
      ...(analysis.fillerHits.length > 0
        ? analysis.fillerHits.map((f) => `- "${f.phrase}" (${f.count}x)`)
        : ["- No common filler phrases detected."]),
    ];
    return lines.join("\n");
  }, [analysis, wpm]);

  const stripFillerPhrases = useCallback(() => {
    let cleaned = script;
    for (const phrase of FILLER_PHRASES) {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b[,]?\\s*`, "gi"), "");
    }
    cleaned = cleaned.replace(/[ \t]{2,}/g, " ").replace(/\n[ \t]+/g, "\n").trim();
    setScript(cleaned);
  }, [script]);

  return (
    <ToolPageLayout
      title="YouTube Script Pacing & Retention Drop-Off Analyzer"
      slug="youtube-script-pacing-analyzer"
      description="Analyze your YouTube script or any live video transcript 100% locally in your browser. Measure exact runtime at 130–185 WPM, pinpoint 30-second monologue drop-off zones, strip filler words, and score retention pacing."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <TopicParamSync onTopic={handleParamSync} onDraftScript={handleDraftScript} />
        </Suspense>

        {/* Input Studio */}
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          {/* Optional YouTube Transcript Importer */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 pb-4 border-b border-slate-100">
            <div className="flex-1">
              <Input
                label="Import Live Spoken Captions from Any YouTube URL (Optional)"
                value={ytUrl}
                onChange={(e) => setYtUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleLoadYouTubeCaptions();
                  }
                }}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
            <Button
              type="button"
              variant="outline"
              isLoading={fetchingTranscript}
              onClick={() => void handleLoadYouTubeCaptions()}
              className="shrink-0 h-[44px]"
            >
              <FaSearch className="mr-1.5" />
              Import Captions
            </Button>
          </div>

          {fetchError && <ErrorNotice message={fetchError} />}
          {loadedVideoTitle && (
            <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
              Loaded transcript from: {loadedVideoTitle}
            </div>
          )}

          {/* Speaking Speed Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-600 mr-1 inline-flex items-center gap-1">
                <FaStopwatch className="text-purple-600" /> Delivery Pace:
              </span>
              {WPM_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setWpm(p.wpm)}
                  className={`cursor-pointer px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    wpm === p.wpm
                      ? "bg-purple-600 text-white border-purple-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-purple-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScript(SAMPLE_SCRIPT)}
                className="cursor-pointer text-xs font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
              >
                <FaBolt className="w-3 h-3" /> Load Sample Script
              </button>
              <button
                type="button"
                onClick={() => {
                  setScript("");
                  setLoadedVideoTitle("");
                }}
                className="cursor-pointer text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Clear
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="script-pacing-textarea"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              Paste Your Video Script (Include optional <code className="text-purple-700">[B-ROLL]</code> or <code className="text-purple-700">[CUT]</code> cues)
            </label>
            <textarea
              id="script-pacing-textarea"
              rows={9}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Paste your YouTube script here for instant real-time retention pacing & drop-off zone detection..."
              className="w-full rounded-2xl border border-slate-300 bg-slate-50/70 p-4 text-sm text-slate-900 leading-relaxed focus:bg-white focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>
        </div>

        {/* Live Telemetry & Retention Breakdown */}
        {analysis ? (
          <div className="space-y-6">
            {/* Top Retina Gauge + KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-center shadow-sm">
                <RadialScoreGauge
                  score={analysis.retentionScore}
                  max={100}
                  size={104}
                  strokeWidth={9}
                  label="Retention Pacing"
                  sublabel={
                    analysis.retentionScore >= 80
                      ? "Broadcast Tight"
                      : analysis.retentionScore >= 60
                        ? "Tighten Fluff"
                        : "High Drop-Off Risk"
                  }
                />
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-center shadow-sm">
                <RadialScoreGauge
                  score={analysis.cutDensityScore}
                  max={100}
                  tone="purple"
                  size={104}
                  strokeWidth={9}
                  label="Interrupt Density"
                  sublabel={`${analysis.interruptsPerMin} cues / min`}
                />
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between shadow-sm">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FaClock className="text-purple-600" /> Spoken Runtime ({wpm} WPM)
                </span>
                <div className="text-3xl font-black text-slate-900 font-outfit tabular-figures mt-1">
                  {formatTimestamp(analysis.totalSeconds)}
                </div>
                <span className="text-xs text-slate-500 tabular-figures">
                  {analysis.wordCount.toLocaleString()} words · {analysis.blocks.length} pacing blocks
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between shadow-sm">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FaFileAlt className="text-emerald-600" /> Conversational Grade
                </span>
                <div className="text-3xl font-black text-slate-900 font-outfit tabular-figures mt-1">
                  Grade {analysis.readingGrade}
                </div>
                <span className="text-xs text-slate-500 tabular-figures">
                  Avg {analysis.avgSentenceLength} words/sentence (ideal 11–17)
                </span>
              </div>
            </div>

            {/* First 30-Second Hook Check + Export Actions */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                {analysis.openingHasThroatClearing ? (
                  <FaExclamationTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <FaCheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-black text-slate-900">
                    {analysis.openingHasThroatClearing
                      ? "First 30s Warning: Throat-Clearing Intro Detected"
                      : "First 30s Opening Hook Passed"}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {analysis.openingHasThroatClearing
                      ? "Cut phrases like 'hey guys' or 'in today's video' from your first 30 seconds to stop immediate Browse-feed bounce."
                      : "Your intro jumps straight into viewer stakes without generic greeting filler."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <ShareResultCardButton
                  badgeText="Script Pacing & Retention Audit"
                  headline={`${analysis.retentionScore}/100 Retention Pacing (${formatTimestamp(analysis.totalSeconds)})`}
                  subtitle={`${analysis.wordCount.toLocaleString()} words at ${wpm} WPM · Grade ${analysis.readingGrade} readability`}
                  accent={analysis.retentionScore >= 80 ? "emerald" : "purple"}
                  filename="youtube-script-pacing-score.png"
                  buttonLabel="Share Score PNG"
                  metrics={[
                    { label: "Retention Score", value: `${analysis.retentionScore}/100` },
                    { label: "Spoken Runtime", value: formatTimestamp(analysis.totalSeconds) },
                    { label: "Drop-Off Zones", value: `${analysis.dropOffZones.length} flagged` },
                  ]}
                />
                <CopyButton text={actionPlanText} variant="button" label="Copy Audit" />
                <SaveToVideoPackButton
                  toastMessage="Saved script pacing audit to Active Video Pack!"
                  onSave={() =>
                    updatePack({
                      notes: actionPlanText,
                    })
                  }
                />
              </div>
            </div>

            {/* 30-Second Interactive Pacing Timeline */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-slate-900 font-outfit">
                    30-Second Retention Pacing Timeline &amp; Drop-Off Zones
                  </h3>
                  <p className="text-xs text-slate-500">
                    Each block spans ~30 seconds of spoken audio. Rose blocks flag high-risk unbroken monologues needing a visual cut or question.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Tight
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Dense
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Drop-Off Risk
                  </span>
                </div>
              </div>

              {/* Visual Bar Strip */}
              <div className="flex items-stretch gap-1.5 h-8 rounded-xl overflow-hidden bg-slate-100 p-1">
                {analysis.blocks.map((b) => (
                  <div
                    key={b.index}
                    title={`${formatTimestamp(b.startSec)}–${formatTimestamp(b.endSec)}: ${b.status.toUpperCase()} (${b.avgSentenceWords} w/sent, ${b.interruptCount} cues)`}
                    className={`flex-1 rounded-lg flex items-center justify-center text-[10px] font-black text-white tabular-figures ${
                      b.status === "tight"
                        ? "bg-emerald-500"
                        : b.status === "dense"
                          ? "bg-amber-500"
                          : "bg-rose-600"
                    }`}
                  >
                    {analysis.blocks.length <= 14 ? formatTimestamp(b.startSec) : ""}
                  </div>
                ))}
              </div>

              {/* Detailed Block Breakdown */}
              <div className="space-y-2.5">
                {analysis.blocks.map((b) => (
                  <div
                    key={b.index}
                    className={`rounded-2xl p-4 border ${
                      b.status === "dropoff"
                        ? "bg-rose-50/70 border-rose-200"
                        : b.status === "dense"
                          ? "bg-amber-50/60 border-amber-200"
                          : "bg-slate-50/70 border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-mono font-black tabular-figures">
                          {formatTimestamp(b.startSec)} – {formatTimestamp(b.endSec)}
                        </span>
                        <span
                          className={`text-xs font-extrabold uppercase ${
                            b.status === "dropoff"
                              ? "text-rose-700"
                              : b.status === "dense"
                                ? "text-amber-800"
                                : "text-emerald-700"
                          }`}
                        >
                          {b.status === "dropoff"
                            ? "Drop-Off Zone"
                            : b.status === "dense"
                              ? "Tighten Pacing"
                              : "Strong Pacing"}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-600 tabular-figures">
                        {b.avgSentenceWords} w/sentence · {b.interruptCount} interrupt{b.interruptCount === 1 ? "" : "s"}
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-slate-800">{b.tip}</p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 italic">&ldquo;{b.preview}&rdquo;</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Filler Word & Fluff Heatmap */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-slate-900 font-outfit">
                    Fluff &amp; Filler Phrase Detector
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cutting weak verbal crutches tightens authority and saves ~{analysis.deadAirSeconds} seconds of dead air.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {analysis.fillerHits.length > 0 && (
                    <button
                      type="button"
                      onClick={stripFillerPhrases}
                      className="cursor-pointer px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      Auto-Strip {analysis.fillerHits.reduce((s, h) => s + h.count, 0)} Fillers
                    </button>
                  )}
                  <Link
                    href="/tools/hook-auditor"
                    className="text-xs font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
                  >
                    Rewrite First 30s Hook with AI <FaArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {analysis.fillerHits.length === 0 ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-bold text-emerald-800 flex items-center gap-2">
                  <FaCheckCircle /> Zero common filler or throat-clearing phrases detected — crisp script!
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {analysis.fillerHits.map((hit) => (
                    <span
                      key={hit.phrase}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
                    >
                      <span>&ldquo;{hit.phrase}&rdquo;</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black tabular-figures">
                        {hit.count}×
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-10 text-center text-sm text-slate-600">
            Paste your script above or click &ldquo;Load Sample Script&rdquo; to inspect runtime, 30-second retention blocks, and filler phrases instantly.
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
