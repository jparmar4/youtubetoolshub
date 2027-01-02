"use client";

import { useState } from "react";
import {
  FaCheck,
  FaCopy,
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
import ErrorNotice from "@/components/ui/ErrorNotice";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useUsage } from "@/hooks/useUsage";
import { useVideoPack } from "@/context/VideoPackContext";
import { extractVideoId } from "@/lib/utils";

interface RepurposedPack {
  blogPost: {
    seoTitle: string;
    metaDescription: string;
    intro: string;
    sections: Array<{ heading: string; bullets: string[] }>;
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

export default function VideoRepurposer() {
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [tone, setTone] = useState("Insightful & Practical");
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [pack, setPack] = useState<RepurposedPack | null>(null);
  const [activeTab, setActiveTab] = useState<OutputTab>("blog");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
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

  const fetchTranscriptFromUrl = async (): Promise<{ text: string; title: string } | null> => {
    const id = extractVideoId(videoUrl.trim());
    if (!id) {
      setError("Enter a valid YouTube video URL or paste your script/transcript below.");
      return null;
    }

    setLoadingTranscript(true);
    try {
      const resp = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: videoUrl.trim() }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || !Array.isArray(data.transcript) || data.transcript.length === 0) {
        setError(
          data?.error ||
            "No public captions were found for this video. Paste your notes or script directly below instead.",
        );
        return null;
      }

      const formatted = (data.transcript as Array<{ text: string; offset?: number }>)
        .map((seg) => {
          const secs = Math.floor((seg.offset || 0) / 1000);
          const mins = Math.floor(secs / 60);
          const rem = String(secs % 60).padStart(2, "0");
          return `[${mins}:${rem}] ${seg.text}`;
        })
        .join(" ");

      const resolvedTitle =
        typeof data.title === "string" && data.title.trim() ? data.title.trim() : videoTitle;
      setSourceText(formatted.slice(0, 32_000));
      if (resolvedTitle) setVideoTitle(resolvedTitle);
      return { text: formatted.slice(0, 32_000), title: resolvedTitle };
    } catch {
      setError("Could not fetch YouTube captions. Paste your transcript or video notes manually.");
      return null;
    } finally {
      setLoadingTranscript(false);
    }
  };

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
          data: {
            transcript: textToUse.slice(0, 30_000),
            videoTitle: titleToUse || "YouTube Video",
            tone,
          },
        }),
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.result) {
        setError(json?.error || "Failed to repurpose video content. Please try again.");
        return;
      }

      const raw = json.result as Partial<RepurposedPack>;
      setPack({
        blogPost: {
          seoTitle: raw.blogPost?.seoTitle || titleToUse || "Video Breakdown",
          metaDescription: raw.blogPost?.metaDescription || "",
          intro: raw.blogPost?.intro || "",
          sections: Array.isArray(raw.blogPost?.sections) ? raw.blogPost.sections : [],
        },
        xThread: Array.isArray(raw.xThread) ? raw.xThread.map(String) : [],
        linkedinPost: typeof raw.linkedinPost === "string" ? raw.linkedinPost : "",
        newsletter: {
          subject: raw.newsletter?.subject || "",
          previewText: raw.newsletter?.previewText || "",
          body: raw.newsletter?.body || "",
        },
        shortsHooks: Array.isArray(raw.shortsHooks) ? raw.shortsHooks : [],
      });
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
      `> Meta: ${data.blogPost.metaDescription}`,
      "",
      data.blogPost.intro,
      "",
      ...data.blogPost.sections.flatMap((s) => [
        `## ${s.heading}`,
        ...s.bullets.map((b) => `- ${b}`),
        "",
      ]),
    ];
    const xLines = ["## X / Twitter Thread", ...data.xThread.map((t, i) => `${i + 1}. ${t}`), ""];
    const liLines = ["## LinkedIn Post", data.linkedinPost, ""];
    const nlLines = [
      "## Newsletter Blurb",
      `**Subject:** ${data.newsletter.subject}`,
      `**Preview:** ${data.newsletter.previewText}`,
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
        <UsageBanner type="ai" toolSlug="youtube-repurposer" />
        <LimitReachedModal
          isOpen={!!limitReachedTool}
          onClose={closeLimitModal}
          toolSlug={limitReachedTool}
        />

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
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

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText("all", buildFullMarkdown(pack))}
                >
                  {copiedKey === "all" ? <FaCheck className="mr-1.5 text-emerald-600" /> : <FaCopy className="mr-1.5" />}
                  {copiedKey === "all" ? "Copied All" : "Copy All Markdown"}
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
                  <p className="text-xs text-slate-600">{pack.blogPost.metaDescription}</p>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{pack.blogPost.intro}</p>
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
                        `Subject: ${pack.newsletter.subject}\nPreview: ${pack.newsletter.previewText}\n\n${pack.newsletter.body}`,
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
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Preview Text
                    </span>
                    <p className="text-xs text-slate-600">{pack.newsletter.previewText}</p>
                  </div>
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
                      Clip #{idx + 1} · {item.timestamp || "00:00"}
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
