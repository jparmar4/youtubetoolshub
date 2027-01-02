"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FaBolt, FaFilm, FaMagic, FaSpinner } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { Input } from "@/components/ui/Input";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import { useUsage } from "@/hooks/useUsage";
import { useVideoPack } from "@/context/VideoPackContext";
import { saveHistory } from "@/lib/history";

function ShortsScriptSearchSync({ onSyncTopic }: { onSyncTopic: (t: string) => void }) {
  const sp = useSearchParams();
  const initial = sp.get("topic") || "";
  useEffect(() => {
    if (!initial) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) onSyncTopic(initial);
    });
    return () => {
      cancelled = true;
    };
  }, [initial, onSyncTopic]);
  return null;
}

interface ScriptBeat {
  timing: string;
  visual: string;
  spoken: string;
}

interface AiShortsScript {
  title: string;
  estimatedDuration: string;
  hook: ScriptBeat;
  beats: ScriptBeat[];
  loopCta: ScriptBeat;
  hashtags: string[];
  swipeFixTip: string;
}

const DURATION_MODES = [
  { value: "25-35s Ultra-Short Loop", label: "25–35s Ultra-Short Loop (100%+ Rewatch)" },
  { value: "35-55s Core Punchy Short", label: "35–55s Punchy Value Short" },
  { value: "90-150s 3-Minute Story Short", label: "90–150s 3-Min Narrative Short (2027)" },
];

const TONES = [
  { value: "Direct & Punchy Educational", label: "Direct Educational" },
  { value: "High-Energy Fast Cuts", label: "Energetic / Fast Cuts" },
  { value: "Contrarian Hook & Proof", label: "Contrarian Mythbuster" },
  { value: "First-Person Creator Story", label: "Story-Led Breakdown" },
];

function formatPlainText(script: AiShortsScript): string {
  return [
    `TITLE: ${script.title} (${script.estimatedDuration})`,
    "",
    `[HOOK ${script.hook.timing}]`,
    `Visual: ${script.hook.visual}`,
    `Spoken: "${script.hook.spoken}"`,
    "",
    ...script.beats.flatMap((b, i) => [
      `[BEAT ${i + 1} ${b.timing}]`,
      `Visual: ${b.visual}`,
      `Spoken: "${b.spoken}"`,
      "",
    ]),
    `[LOOP / CTA ${script.loopCta.timing}]`,
    `Visual: ${script.loopCta.visual}`,
    `Spoken: "${script.loopCta.spoken}"`,
    "",
    `Hashtags: ${script.hashtags.join(" ")}`,
    `Viewed-vs-Swiped Tip: ${script.swipeFixTip}`,
  ].join("\n");
}

export default function ShortsScriptPlanner() {
  const [topic, setTopic] = useState("Why 80% of YouTube thumbnails fail on mobile screens");
  const handleSyncTopic = useCallback((t: string) => setTopic(t), []);
  const [audience, setAudience] = useState("small YouTube creators");
  const [tone, setTone] = useState(TONES[0].value);
  const [durationMode, setDurationMode] = useState(DURATION_MODES[1].value);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [script, setScript] = useState<AiShortsScript | null>(null);

  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
  const { pack, updatePack } = useVideoPack();

  const generateAiScript = async () => {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError("Enter a Shorts topic to generate a retention script.");
      return;
    }

    if (!checkLimit("youtube-shorts-script-planner")) return;

    setError("");
    setLoading(true);
    setScript(null);

    try {
      const resp = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: "shorts-script",
          topic: cleanTopic,
          targetAudience: audience.trim() || "YouTube Shorts viewers",
          tone,
          durationMode,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.result) {
        setError(data?.error || "Could not generate Shorts script. Please try again.");
        return;
      }

      const raw = String(data.result)
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        setError("AI returned an unexpected format. Please retry.");
        return;
      }

      const parsed = JSON.parse(jsonMatch[0]) as Partial<AiShortsScript>;
      if (!parsed.hook || !Array.isArray(parsed.beats)) {
        setError("Incomplete Shorts script returned. Please retry.");
        return;
      }

      const normalized: AiShortsScript = {
        title: String(parsed.title || cleanTopic).slice(0, 80),
        estimatedDuration: String(parsed.estimatedDuration || durationMode),
        hook: {
          timing: String(parsed.hook.timing || "0:00 - 0:03"),
          visual: String(parsed.hook.visual || "Close-up pattern interrupt on frame 1"),
          spoken: String(parsed.hook.spoken || ""),
        },
        beats: parsed.beats.map((b, i) => ({
          timing: String(b?.timing || `Beat ${i + 1}`),
          visual: String(b?.visual || "Tight B-roll cut"),
          spoken: String(b?.spoken || ""),
        })),
        loopCta: {
          timing: String(parsed.loopCta?.timing || "Final 4s"),
          visual: String(parsed.loopCta?.visual || "Match opening frame for loop"),
          spoken: String(parsed.loopCta?.spoken || ""),
        },
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map((h) => String(h))
          : ["#Shorts", "#YouTubeTips"],
        swipeFixTip: String(
          parsed.swipeFixTip ||
            "Open mid-motion on frame 1 with zero silence so viewers stay past the 2-second swipe window.",
        ),
      };

      setScript(normalized);
      increment("youtube-shorts-script-planner");

      try {
        await saveHistory("youtube-shorts-script-planner", {
          title: normalized.title,
          script: formatPlainText(normalized),
        });
      } catch {
        // non-fatal
      }
    } catch {
      setError("Network error while generating Shorts script. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolPageLayout
      title="AI YouTube Shorts Script & Shot Retention Planner (2027)"
      slug="youtube-shorts-script-planner"
      description="Generate frame-by-frame YouTube Shorts scripts with 0:01–0:03 swipe-stop hooks, visual B-roll cues, and 25s loop or 3-minute story pacing."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <ShortsScriptSearchSync onSyncTopic={handleSyncTopic} />
        </Suspense>
        <UsageBanner type="ai" toolSlug="youtube-shorts-script-planner" />
        <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

        <div className="grid gap-5 md:grid-cols-2">
          <Input
            label="Shorts Topic or Angle"
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              if (error) setError("");
            }}
            placeholder="e.g., 1 lighting mistake ruining desk videos"
          />
          <Input
            label="Target Audience"
            value={audience}
            onChange={(event) => setAudience(event.target.value)}
            placeholder="e.g., solo tech YouTubers"
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">
            Format &amp; Pacing Mode
            <select
              value={durationMode}
              onChange={(event) => setDurationMode(event.target.value)}
              className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              {DURATION_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Voice / Energy Style
            <select
              value={tone}
              onChange={(event) => setTone(event.target.value)}
              className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              {TONES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <Button onClick={() => void generateAiScript()} isLoading={loading} disabled={loading || !topic.trim()}>
          {loading ? <FaSpinner className="mr-2 animate-spin" /> : <FaMagic className="mr-2" />}
          {loading ? "Writing Retention Script..." : "Generate AI Shorts Script"}
        </Button>

        {error && <ErrorNotice message={error} onRetry={() => void generateAiScript()} />}

        {script && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  {(() => {
                    const spokenAll = [script.hook.spoken, ...script.beats.map((b) => b.spoken), script.loopCta.spoken].join(" ");
                    const words = spokenAll.trim().split(/\s+/).filter(Boolean).length;
                    const estSec = Math.max(5, Math.round((words / 155) * 60));
                    return (
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-purple-700">
                        <FaBolt className="text-amber-500" /> {script.estimatedDuration} · {words} words (~{estSec}s @ 155 WPM)
                      </span>
                    );
                  })()}
                  <h2 className="text-xl font-black text-slate-900 font-outfit mt-0.5">{script.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SaveToVideoPackButton
                    compact
                    label="Save to Pack"
                    toastMessage="Saved Shorts script to Active Video Pack!"
                    onSave={() =>
                      updatePack({
                        topic: topic.trim() || script.title,
                        notes: [pack.notes, formatPlainText(script)].filter(Boolean).join("\n\n"),
                      })
                    }
                  />
                  <CopyButton text={formatPlainText(script)} variant="button" label="Copy Full Script" />
                </div>
              </div>

              {/* Shot-by-Shot Timeline */}
              <div className="space-y-3">
                {[
                  { label: "0:00 HOOK (STOP THE SWIPE)", beat: script.hook, accent: "border-rose-200 bg-rose-50/50" },
                  ...script.beats.map((b, idx) => ({
                    label: `BEAT ${idx + 1}`,
                    beat: b,
                    accent: "border-slate-200 bg-slate-50/70",
                  })),
                  { label: "LOOP / BRIDGE CTA", beat: script.loopCta, accent: "border-emerald-200 bg-emerald-50/50" },
                ].map((row, idx) => (
                  <div key={idx} className={`rounded-xl border p-4 space-y-1.5 ${row.accent}`}>
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      <span>{row.label}</span>
                      <span className="font-mono text-purple-700">{row.beat.timing}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-600 flex items-start gap-1.5">
                      <FaFilm className="mt-0.5 text-purple-500 shrink-0" />
                      <span>Visual: {row.beat.visual}</span>
                    </p>
                    <p className="text-sm font-bold text-slate-900 leading-relaxed">&ldquo;{row.beat.spoken}&rdquo;</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950">
                <strong>Viewed-vs-Swiped Tip:</strong> {script.swipeFixTip}
              </div>

              <div className="flex flex-wrap gap-2">
                {script.hashtags.map((tag) => (
                  <span key={tag} className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <WorkflowBridgeCard
              subtitle="Expand this Shorts hook into a connected multi-part series or verify audio loudness before uploading."
              actions={[
                {
                  href: `/tools/shorts-series-planner?topic=${encodeURIComponent(topic)}`,
                  label: "Plan Multi-Part Shorts Series",
                  description: "Chain connected Watch Series Shorts episodes with loop continuity.",
                },
                {
                  href: `/tools/youtube-title-generator?topic=${encodeURIComponent(topic)}`,
                  label: "Generate Viral Shorts Titles",
                  description: "Test high-CTR headline angles sized cleanly for mobile feeds.",
                },
                {
                  href: "/tools/youtube-loudness-checker",
                  label: "Check -14 LUFS Loudness",
                  description: "Verify your voiceover audio hits YouTube loudness specs in browser.",
                },
              ]}
            />
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
