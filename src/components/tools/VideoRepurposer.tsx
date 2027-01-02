"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  FaCheck,
  FaCopy,
  FaDownload,
  FaEnvelope,
  FaFileAlt,
  FaLinkedin,
  FaMagic,
  FaMobileAlt,
  FaTwitter,
  FaYoutube,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useUsage } from "@/hooks/useUsage";
import { useExport } from "@/hooks/useExport";
import { useVideoPack } from "@/context/VideoPackContext";
import { extractVideoId, safeJSONParse } from "@/lib/utils";

interface RepurposedPack {
  blogPost: {
    seoTitle: string;
    metaDescription: string;
    intro: string;
    sections: Array<{ heading: string; bullets: string[] }>;
    outlineMarkdown?: string;
  };
  xThread: string[];
  linkedinPost: string;
  newsletter: {
    subject: string;
    previewText: string;
    body: string;
  };
  shortsHooks: Array<{
    timestamp: string;
    hook: string;
    angle: string;
  }>;
}

type OutputTab = "blog" | "x" | "linkedin" | "newsletter" | "shorts";

const REPURPOSE_PRESETS = [
  {
    id: "ai-workflow",
    label: "AI Creator Workflow Notes",
    title: "How I Cut YouTube Editing Time by 60% Using Automated Workflows",
    notes:
      "[0:00] Most creators spend 14 hours editing every 10-minute upload because they treat rough cuts, captions, and packaging as separate chaotic projects. [0:45] Step 1: batch A-roll selects using silence-removal rules so dead air drops by 22% before you touch a single B-roll layer. [2:30] Step 2: lock your thumbnail and title BEFORE filming—channels that script to a tested packaging promise average 2.1x higher Browse CTR. [5:10] Step 3: repurpose the timestamped transcript immediately into a 5-tweet thread, LinkedIn breakdown, and 3 vertical Shorts clips targeting viewers outside YouTube.",
  },
  {
    id: "finance-cpm",
    label: "Creator Finance Case Study",
    title: "Why 100K Views Made $1,850 in Finance vs $180 in Gaming",
    notes:
      "[0:00] Same 100,000 views, ten times the AdSense payout—here is the exact CPM breakdown from 52 global markets. [1:15] Advertiser intent drives RPM: software, credit cards, and B2B SaaS bid $25–$45 CPM in the US, Switzerland, and Australia, while broad entertainment sits near $2–$5. [4:05] Adding just one 60-second mid-roll sponsorship lifts total monthly revenue by 2.4x without waiting on AdSense fluctuations.",
  },
];

function parseRepurposedResult(rawResult: unknown, fallbackTitle: string): RepurposedPack | null {
  let obj: Record<string, unknown> | null = null;
  if (rawResult && typeof rawResult === "object" && !Array.isArray(rawResult)) {
    obj = rawResult as Record<string, unknown>;
  } else if (typeof rawResult === "string") {
    const cleaned = rawResult
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const candidate = match ? match[0] : cleaned;
    const parsed = safeJSONParse<Record<string, unknown> | null>(candidate, null);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      obj = parsed;
    }
  }
  if (!obj) return null;

  const blogRaw = (obj.blogPost && typeof obj.blogPost === "object"
    ? obj.blogPost
    : {}) as Record<string, unknown>;
  const nlRaw = ((obj.newsletter && typeof obj.newsletter === "object"
    ? obj.newsletter
    : obj.newsletterBlurbs && typeof obj.newsletterBlurbs === "object"
      ? obj.newsletterBlurbs
      : {}) as Record<string, unknown>);

  // Support either structured sections[] or outlineMarkdown fallback
  let sections: Array<{ heading: string; bullets: string[] }> = [];
  if (Array.isArray(blogRaw.sections)) {
    sections = blogRaw.sections
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
      .map((s) => ({
        heading: String(s.heading || s.title || "Key Takeaway"),
        bullets: Array.isArray(s.bullets)
          ? s.bullets.map(String).filter(Boolean)
          : typeof s.content === "string"
            ? [s.content]
            : [],
      }));
  } else if (typeof blogRaw.outlineMarkdown === "string" && blogRaw.outlineMarkdown.trim()) {
    const mdBlocks = blogRaw.outlineMarkdown.split(/\n##\s+/).filter(Boolean);
    sections = mdBlocks.map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      const heading = (lines[0] || "Key Section").replace(/^#+\s*/, "");
      const bullets = lines
        .slice(1)
        .map((l) => l.replace(/^[-*•]\s*/, ""))
        .filter(Boolean);
      return { heading, bullets };
    });
  }

  const xThread = Array.isArray(obj.xThread)
    ? obj.xThread.map(String).filter(Boolean)
    : [];
  const linkedinPost = typeof obj.linkedinPost === "string" ? obj.linkedinPost.trim() : "";
  const shortsRaw = Array.isArray(obj.shortsHooks) ? obj.shortsHooks : [];
  const shortsHooks = shortsRaw
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === "object"))
    .map((h) => ({
      timestamp: String(h.timestamp || h.timestampHint || "0:00"),
      hook: String(h.hook || ""),
      angle: String(h.angle || "Short-form clip"),
    }))
    .filter((h) => h.hook.trim().length > 0);

  if (
    sections.length === 0 &&
    xThread.length === 0 &&
    !linkedinPost &&
    shortsHooks.length === 0
  ) {
    return null;
  }

  return {
    blogPost: {
      seoTitle: String(blogRaw.seoTitle || blogRaw.title || fallbackTitle || "Video Breakdown"),
      metaDescription: String(blogRaw.metaDescription || ""),
      intro: String(blogRaw.intro || ""),
      sections,
      outlineMarkdown:
        typeof blogRaw.outlineMarkdown === "string" ? blogRaw.outlineMarkdown : undefined,
    },
    xThread,
    linkedinPost,
    newsletter: {
      subject: String(nlRaw.subject || nlRaw.subjectLine || ""),
      previewText: String(nlRaw.previewText || ""),
      body: String(nlRaw.body || ""),
    },
    shortsHooks,
  };
}

function RepurposerUrlSync({
  onVideoUrl,
  onTopic,
}: {
  onVideoUrl: (v: string) => void;
  onTopic: (t: string) => void;
}) {
  const sp = useSearchParams();
  const v = (sp.get("v") || sp.get("url") || "").trim();
  const t = (sp.get("topic") || "").trim();
  const seenRef = useRef("");
  useEffect(() => {
    const key = `${v}|${t}`;
    if ((!v && !t) || seenRef.current === key) return;
    seenRef.current = key;
    if (v) onVideoUrl(v);
    else if (t) onTopic(t);
  }, [v, t, onVideoUrl, onTopic]);
  return null;
}

export default function VideoRepurposer() {
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [tone, setTone] = useState("Insightful & Practical");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [pack, setPack] = useState<RepurposedPack | null>(null);
  const [activeTab, setActiveTab] = useState<OutputTab>("blog");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
  const { downloadText } = useExport();
  const { updatePack, pack: videoPack } = useVideoPack();

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const fetchTranscriptFromUrl = useCallback(
    async (overrideUrl?: string): Promise<{ text: string; title: string } | null> => {
      const target = (overrideUrl ?? videoUrl).trim();
      const id = extractVideoId(target);
      if (!id) {
        setError("Enter a valid YouTube video URL or paste your script/transcript below.");
        return null;
      }

      setError("");
      setLoadingTranscript(true);
      try {
        const resp = await fetch("/api/transcript", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: target }),
        });
        const data = await resp.json().catch(() => null);
        const lines = Array.isArray(data?.lines)
          ? (data.lines as Array<{ text?: string; timestamp?: string; seconds?: number }>)
          : [];

        if (!resp.ok || !data || lines.length === 0) {
          setError(
            data?.error ||
              "No public captions were found for this video. Paste your notes or script directly below instead.",
          );
          return null;
        }

        const formatted = lines
          .map((seg) => {
            const label =
              seg.timestamp ||
              (() => {
                const secs = Math.max(0, Math.floor(seg.seconds || 0));
                const mins = Math.floor(secs / 60);
                const rem = String(secs % 60).padStart(2, "0");
                return `${mins}:${rem}`;
              })();
            return `[${label}] ${(seg.text || "").trim()}`;
          })
          .join("\n");

        const resolvedTitle =
          typeof data.title === "string" && data.title.trim() ? data.title.trim() : videoTitle;
        const clipped = formatted.slice(0, 90_000);
        setSourceText(clipped);
        if (resolvedTitle) setVideoTitle(resolvedTitle);
        return { text: clipped, title: resolvedTitle };
      } catch {
        setError("Could not fetch YouTube captions. Paste your transcript or video notes manually.");
        return null;
      } finally {
        setLoadingTranscript(false);
      }
    },
    [videoUrl, videoTitle],
  );

  const handleUrlAuto = useCallback(
    (v: string) => {
      const normalized = v.includes("http") ? v : `https://www.youtube.com/watch?v=${v}`;
      setVideoUrl(normalized);
      void fetchTranscriptFromUrl(normalized);
    },
    [fetchTranscriptFromUrl],
  );

  const handleTopicAuto = useCallback((t: string) => {
    setVideoTitle(t);
  }, []);

  const handleRepurpose = async () => {
    setError("");
    let textToUse = sourceText.trim();
    let titleToUse = videoTitle.trim();

    if (!textToUse && videoUrl.trim()) {
      const fetched = await fetchTranscriptFromUrl();
      if (!fetched) return;
      textToUse = fetched.text;
      titleToUse = fetched.title || titleToUse;
    }

    if (textToUse.length < 40) {
      setError("Paste a YouTube video URL with captions, or enter at least 40 characters of script/notes.");
      return;
    }

    if (!checkLimit("youtube-repurposer")) return;

    setGenerating(true);
    try {
      const resp = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: "video-repurposer",
          transcriptText: textToUse.slice(0, 90_000),
          videoTitle: titleToUse || "YouTube Video",
          tone,
        }),
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.result) {
        setError(json?.error || "Failed to repurpose video content. Please try again.");
        return;
      }

      const parsed = parseRepurposedResult(json.result, titleToUse || "Video Breakdown");
      if (!parsed) {
        setError("Received an unexpected format from AI. Please click Repurpose again.");
        return;
      }

      setPack(parsed);
      increment("youtube-repurposer");
    } catch {
      setError("Network error while repurposing video. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const buildFullMarkdown = (data: RepurposedPack) => {
    const blogLines = [
      `# ${data.blogPost.seoTitle}`,
      data.blogPost.metaDescription ? `> Meta: ${data.blogPost.metaDescription}` : "",
      "",
      data.blogPost.intro,
      "",
      ...data.blogPost.sections.flatMap((s) => [
        `## ${s.heading}`,
        ...s.bullets.map((b) => `- ${b}`),
        "",
      ]),
    ].filter((l) => l !== undefined);
    const xLines = ["## X / Twitter Thread", ...data.xThread.map((t, i) => `${i + 1}. ${t}`), ""];
    const liLines = ["## LinkedIn Post", data.linkedinPost, ""];
    const nlLines = [
      "## Newsletter Blurb",
      `**Subject:** ${data.newsletter.subject}`,
      data.newsletter.previewText ? `**Preview:** ${data.newsletter.previewText}` : "",
      "",
      data.newsletter.body,
      "",
    ];
    const shortsLines = [
      "## Shorts / Reels Hooks",
      ...data.shortsHooks.map((h) => `- [${h.timestamp}] ${h.hook} (${h.angle})`),
    ];
    return [...blogLines, ...xLines, ...liLines, ...nlLines, ...shortsLines].join("\n");
  };

  return (
    <ToolPageLayout
      title="YouTube-to-Multi-Platform Content Repurposer"
      slug="youtube-repurposer"
      description="Turn any YouTube video URL or script into 5 publish-ready assets in one click: an SEO blog outline, X/Twitter thread, LinkedIn authority post, newsletter blurb, and 3 vertical Shorts hooks."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <RepurposerUrlSync onVideoUrl={handleUrlAuto} onTopic={handleTopicAuto} />
        </Suspense>
        <UsageBanner type="ai" toolSlug="youtube-repurposer" />
        <LimitReachedModal
          isOpen={!!limitReachedTool}
          onClose={closeLimitModal}
          toolSlug={limitReachedTool}
        />

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
          <PresetPills
            label="Quick sample transcripts"
            options={REPURPOSE_PRESETS.map((p) => ({ id: p.id, label: p.label }))}
            activeId={activePreset}
            onSelect={(id) => {
              const found = REPURPOSE_PRESETS.find((p) => p.id === id);
              if (!found) return;
              setActivePreset(id);
              setVideoTitle(found.title);
              setSourceText(found.notes);
              setError("");
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                1. YouTube Video URL (Auto-Extracts Transcript)
              </label>
              <div className="flex gap-2">
                <Input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  aria-label="YouTube video URL to repurpose"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void fetchTranscriptFromUrl()}
                  isLoading={loadingTranscript}
                  className="shrink-0"
                >
                  <FaYoutube className="mr-1.5 text-red-600" /> Load Captions
                </Button>
              </div>
            </div>

            <label className="block text-sm font-semibold text-slate-800">
              Brand Voice / Tone
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
              >
                <option value="Insightful & Practical">Insightful &amp; Practical</option>
                <option value="Punchy & Direct">Punchy &amp; Direct</option>
                <option value="Founder / Executive Authority">Founder / Executive Authority</option>
                <option value="Friendly Creator Story">Friendly Creator Story</option>
              </select>
            </label>
          </div>

          <Input
            label="Video Title / Topic (Optional)"
            value={videoTitle}
            onChange={(e) => setVideoTitle(e.target.value)}
            placeholder="Auto-filled from YouTube or enter your video headline..."
          />

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              2. Transcript, Script, or Video Notes
            </label>
            <textarea
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste a transcript or script here—or click 'Load Captions' / 'Repurpose Into 5 Channels' directly with a YouTube URL above."
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 focus:border-purple-500 focus:bg-white focus:outline-none"
            />
          </div>

          <Button
            type="button"
            variant="cta"
            onClick={() => void handleRepurpose()}
            isLoading={generating || loadingTranscript}
            className="w-full py-4 text-base"
          >
            <FaMagic className="mr-2" />
            {generating ? "Generating 5-Platform Content Pack..." : "Repurpose Into 5 Channels"}
          </Button>
        </div>

        {error && <ErrorNotice message={error} onRetry={() => void handleRepurpose()} />}

        {pack && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "blog" as OutputTab, label: "SEO Blog Outline", icon: FaFileAlt },
                  { id: "x" as OutputTab, label: `X Thread (${pack.xThread.length})`, icon: FaTwitter },
                  { id: "linkedin" as OutputTab, label: "LinkedIn Post", icon: FaLinkedin },
                  { id: "newsletter" as OutputTab, label: "Newsletter", icon: FaEnvelope },
                  { id: "shorts" as OutputTab, label: `Shorts Hooks (${pack.shortsHooks.length})`, icon: FaMobileAlt },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                        activeTab === tab.id
                          ? "bg-purple-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText("all", buildFullMarkdown(pack))}
                >
                  {copiedKey === "all" ? <FaCheck className="mr-1.5 text-emerald-600" /> : <FaCopy className="mr-1.5" />}
                  {copiedKey === "all" ? "Copied All" : "Copy All MD"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(
                      `repurposed-pack-${(pack.blogPost.seoTitle || "video").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}.md`,
                      buildFullMarkdown(pack),
                    )
                  }
                >
                  <FaDownload className="mr-1.5" /> .MD
                </Button>
                <SaveToVideoPackButton
                  toastMessage="Saved 5-channel repurposed pack to Active Video Pack!"
                  onSave={() =>
                    updatePack({
                      selectedTitle: pack.blogPost.seoTitle || videoPack.selectedTitle,
                      notes: [videoPack.notes, buildFullMarkdown(pack)].filter(Boolean).join("\n\n"),
                    })
                  }
                />
              </div>
            </div>

            {activeTab === "blog" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-purple-700">
                    SEO Article Title &amp; Meta
                  </div>
                  <h3 className="text-xl font-black text-slate-900 font-outfit">
                    {pack.blogPost.seoTitle}
                  </h3>
                  {pack.blogPost.metaDescription && (
                    <p className="text-xs text-slate-600">{pack.blogPost.metaDescription}</p>
                  )}
                </div>
                {pack.blogPost.intro && (
                  <p className="text-sm text-slate-700 leading-relaxed">{pack.blogPost.intro}</p>
                )}
                <div className="space-y-3">
                  {pack.blogPost.sections.map((sec, idx) => (
                    <div key={idx} className="rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h4 className="font-extrabold text-slate-900 text-base">
                        H2: {sec.heading}
                      </h4>
                      <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                        {sec.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "x" && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copyText("x", pack.xThread.join("\n\n---\n\n"))}
                  >
                    {copiedKey === "x" ? <FaCheck className="mr-1.5 text-emerald-600" /> : <FaCopy className="mr-1.5" />}
                    {copiedKey === "x" ? "Copied Thread" : "Copy Full Thread"}
                  </Button>
                </div>
                {pack.xThread.map((tweet, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 p-4 bg-slate-50/70 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                      <span>
                        Tweet {idx + 1}/{pack.xThread.length}
                      </span>
                      <span className={tweet.length > 280 ? "text-rose-600" : "text-emerald-700"}>
                        {tweet.length}/280 chars
                      </span>
                    </div>
                    <p className="text-sm text-slate-900 whitespace-pre-line leading-relaxed">
                      {tweet}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "linkedin" && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copyText("linkedin", pack.linkedinPost)}
                  >
                    {copiedKey === "linkedin" ? <FaCheck className="mr-1.5 text-emerald-600" /> : <FaCopy className="mr-1.5" />}
                    {copiedKey === "linkedin" ? "Copied Post" : "Copy LinkedIn Post"}
                  </Button>
                </div>
                <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/70 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {pack.linkedinPost}
                </div>
              </div>
            )}

            {activeTab === "newsletter" && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void copyText(
                        "newsletter",
                        `Subject: ${pack.newsletter.subject}${pack.newsletter.previewText ? `\nPreview: ${pack.newsletter.previewText}` : ""}\n\n${pack.newsletter.body}`,
                      )
                    }
                  >
                    {copiedKey === "newsletter" ? <FaCheck className="mr-1.5 text-emerald-600" /> : <FaCopy className="mr-1.5" />}
                    {copiedKey === "newsletter" ? "Copied Email" : "Copy Newsletter"}
                  </Button>
                </div>
                <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/70 space-y-3">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Subject Line
                    </span>
                    <p className="text-base font-black text-slate-900">{pack.newsletter.subject}</p>
                  </div>
                  {pack.newsletter.previewText && (
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        Preview Text
                      </span>
                      <p className="text-xs text-slate-600">{pack.newsletter.previewText}</p>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                    {pack.newsletter.body}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "shorts" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {pack.shortsHooks.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 space-y-2"
                  >
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-extrabold">
                      Clip #{idx + 1} · {item.timestamp || "0:00"}
                    </span>
                    <p className="text-sm font-extrabold text-slate-900 leading-snug">
                      &ldquo;{item.hook}&rdquo;
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.angle}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
