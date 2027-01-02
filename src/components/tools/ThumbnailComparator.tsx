"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaBolt,
  FaCheck,
  FaDownload,
  FaEye,
  FaFlask,
  FaImages,
  FaMoon,
  FaPlay,
  FaRedo,
  FaSearch,
  FaSun,
  FaTrash,
  FaTrophy,
  FaUpload,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useVideoPack } from "@/context/VideoPackContext";
import { extractVideoId } from "@/lib/utils";

interface ThumbVariant {
  id: "A" | "B" | "C";
  label: string;
  dataUrl: string;
  contrastScore: number;
  saturationScore: number;
  simplicityScore: number;
  overallVisualScore: number;
  votes: number;
}

const COMPETITOR_DISTRACTORS = [
  {
    title: "I Built a Full SaaS Product in 48 Hours Using Only AI Agents",
    channel: "Dev Velocity",
    meta: "312K views · 5 days ago",
    duration: "18:42",
    grad: "from-sky-900 via-indigo-900 to-slate-900",
    badge: "48 HRS",
  },
  {
    title: "Why Your Videos Stop Getting Views After 24 Hours (Algorithm Breakdown)",
    channel: "Creator Signals",
    meta: "189K views · 2 weeks ago",
    duration: "12:15",
    grad: "from-emerald-950 via-teal-900 to-slate-900",
    badge: "FIXED",
  },
  {
    title: "The Camera Setting 90% of YouTubers Get Wrong",
    channel: "Cinema Frame",
    meta: "445K views · 1 month ago",
    duration: "10:04",
    grad: "from-amber-950 via-orange-900 to-slate-900",
    badge: "90% MISS",
  },
];

function computeCanvasMetrics(img: HTMLImageElement): {
  contrastScore: number;
  saturationScore: number;
  simplicityScore: number;
  overallVisualScore: number;
} {
  try {
    const W = 160;
    const H = 90;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { contrastScore: 76, saturationScore: 74, simplicityScore: 78, overallVisualScore: 76 };
    }
    ctx.drawImage(img, 0, 0, W, H);
    const { data } = ctx.getImageData(0, 0, W, H);

    const lumas: number[] = [];
    let satSum = 0;
    let edgeSum = 0;
    const total = W * H;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumas.push(luma);
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      satSum += maxC > 0 ? (maxC - minC) / maxC : 0;
    }

    const meanLuma = lumas.reduce((s, v) => s + v, 0) / total;
    const variance = lumas.reduce((s, v) => s + (v - meanLuma) ** 2, 0) / total;
    const stdDev = Math.sqrt(variance);

    // Measure horizontal luminance gradient density (proxy for visual clutter)
    for (let y = 0; y < H; y++) {
      for (let x = 1; x < W; x++) {
        const diff = Math.abs(lumas[y * W + x] - lumas[y * W + x - 1]);
        if (diff > 28) edgeSum++;
      }
    }
    const edgeRatio = edgeSum / total;

    const contrastScore = Math.max(25, Math.min(99, Math.round((stdDev / 78) * 100)));
    const avgSat = satSum / total;
    const saturationScore = Math.max(30, Math.min(98, Math.round(avgSat * 145)));
    // Ideal thumbnail has moderate bold edges (0.06–0.18), not cluttered static (>0.35)
    const simplicityScore = Math.max(
      32,
      Math.min(98, Math.round(100 - Math.max(0, edgeRatio - 0.14) * 260)),
    );
    const overallVisualScore = Math.round(
      contrastScore * 0.45 + saturationScore * 0.25 + simplicityScore * 0.3,
    );

    return { contrastScore, saturationScore, simplicityScore, overallVisualScore };
  } catch {
    return { contrastScore: 76, saturationScore: 74, simplicityScore: 78, overallVisualScore: 76 };
  }
}

function createDemoThumbnail(
  headline: string,
  sub: string,
  bgA: string,
  bgB: string,
  accent: string,
): Promise<string> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return resolve("");

    const grad = ctx.createLinearGradient(0, 0, 1280, 720);
    grad.addColorStop(0, bgA);
    grad.addColorStop(1, bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    // Dramatic spotlight circle
    const rad = ctx.createRadialGradient(930, 340, 40, 930, 340, 440);
    rad.addColorStop(0, accent);
    rad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 1280, 720);

    // Subject silhouette / graphic card on right
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(760, 140, 430, 430, 48);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Big bold arrow/metric inside right card
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 130px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sub, 975, 355);

    // Left massive punchy words
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 24;
    ctx.font = "900 124px system-ui, -apple-system, sans-serif";
    const lines = headline.split("\n");
    lines.forEach((line, idx) => {
      ctx.fillText(line, 76, 285 + idx * 142);
    });

    resolve(canvas.toDataURL("image/jpeg", 0.9));
  });
}

function TitleParamSync({ onTitle }: { onTitle: (t: string) => void }) {
  const sp = useSearchParams();
  const t = (sp.get("title") || sp.get("topic") || "").trim();
  const seenRef = useRef("");
  useEffect(() => {
    if (!t || seenRef.current === t) return;
    seenRef.current = t;
    onTitle(t);
  }, [t, onTitle]);
  return null;
}

export default function ThumbnailComparator() {
  const { updatePack } = useVideoPack();
  const [title, setTitle] = useState("I Tested 3 Viral Thumbnail Styles for 30 Days — Real CTR Results");
  const [channelName, setChannelName] = useState("Your Creator Studio");
  const [variants, setVariants] = useState<Partial<Record<"A" | "B" | "C", ThumbVariant>>>({});
  const [ytUrlInput, setYtUrlInput] = useState("");
  const [loadingSlot, setLoadingSlot] = useState<"A" | "B" | "C" | null>(null);
  const [statusError, setStatusError] = useState("");

  // Diagnostic controls
  const [viewMode, setViewMode] = useState<"home" | "mobile" | "faceoff">("home");
  const [feedDark, setFeedDark] = useState(true);
  const [grayscale, setGrayscale] = useState(false);
  const [squintBlur, setSquintBlur] = useState(false);
  const [showTimestamp, setShowTimestamp] = useState(true);

  // Blind 1.5s Flash Glance Test
  const [blindActive, setBlindActive] = useState(false);
  const [blindOrder, setBlindOrder] = useState<Array<"A" | "B" | "C">>([]);
  const [blindFlashIdx, setBlindFlashIdx] = useState<number | null>(null);
  const [blindRevealed, setBlindRevealed] = useState(false);
  const [exportedSheet, setExportedSheet] = useState(false);
  const blindTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearBlindTimers = useCallback(() => {
    for (const t of blindTimersRef.current) clearTimeout(t);
    blindTimersRef.current = [];
  }, []);

  useEffect(() => () => clearBlindTimers(), [clearBlindTimers]);

  const loadedList = (["A", "B", "C"] as const)
    .map((id) => variants[id])
    .filter((v): v is ThumbVariant => Boolean(v));

  const analyzeAndSetSlot = useCallback((slot: "A" | "B" | "C", dataUrl: string, label: string) => {
    const img = new window.Image();
    img.onload = () => {
      const metrics = computeCanvasMetrics(img);
      setVariants((prev) => ({
        ...prev,
        [slot]: {
          id: slot,
          label,
          dataUrl,
          ...metrics,
          votes: prev[slot]?.votes ?? 0,
        },
      }));
    };
    img.src = dataUrl;
  }, []);

  const handleFileUpload = (slot: "A" | "B" | "C", file: File) => {
    if (!file.type.startsWith("image/")) {
      setStatusError("Please upload PNG, JPG, or WebP images.");
      return;
    }
    setStatusError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        analyzeAndSetSlot(slot, reader.result, file.name.slice(0, 28));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadFromYouTubeUrl = async (slot: "A" | "B" | "C") => {
    const id = extractVideoId(ytUrlInput.trim());
    if (!id) {
      setStatusError("Paste a valid YouTube video URL first to load its thumbnail into a slot.");
      return;
    }
    setStatusError("");
    setLoadingSlot(slot);
    try {
      const urls = [
        `https://img.youtube.com/vi/${id}/maxresdefault.jpg`,
        `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      ];
      let loaded = false;
      for (const target of urls) {
        const resp = await fetch(`/api/download-image?url=${encodeURIComponent(target)}`);
        if (!resp.ok) continue;
        const blob = await resp.blob();
        if (blob.size < 1200) continue;
        const dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.readAsDataURL(blob);
        });
        if (dataUrl) {
          analyzeAndSetSlot(slot, dataUrl, `YT: ${id}`);
          loaded = true;
          break;
        }
      }
      if (!loaded) setStatusError("Could not fetch that YouTube video's thumbnail.");
    } catch {
      setStatusError("Network error while loading YouTube thumbnail.");
    } finally {
      setLoadingSlot(null);
    }
  };

  const loadDemoSet = async () => {
    setStatusError("");
    const [a, b, c] = await Promise.all([
      createDemoThumbnail("3X YOUR\nCTR FAST", "+11.4%", "#1e1b4b", "#581c87", "rgba(236,72,153,0.75)"),
      createDemoThumbnail("STOP DOING\nTHIS NOW", "0.9%", "#0f172a", "#7f1d1d", "rgba(245,158,11,0.7)"),
      createDemoThumbnail("THE 2027\nSECRET", "#1", "#064e3b", "#0f172a", "rgba(16,185,129,0.75)"),
    ]);
    analyzeAndSetSlot("A", a, "Curiosity Outcome");
    analyzeAndSetSlot("B", b, "Contrarian Warning");
    analyzeAndSetSlot("C", c, "Authority Proof");
  };

  const startBlindFlashTest = () => {
    if (loadedList.length < 2) {
      setStatusError("Upload at least 2 thumbnails (or load the Demo Comparison) to run the 1.5s Blind Test.");
      return;
    }
    clearBlindTimers();
    setStatusError("");
    const ids = loadedList.map((v) => v.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setBlindOrder(ids);
    setBlindRevealed(false);
    setBlindActive(true);
    setBlindFlashIdx(0);

    ids.forEach((_, idx) => {
      if (idx > 0) {
        blindTimersRef.current.push(setTimeout(() => setBlindFlashIdx(idx), idx * 1500));
      }
    });
    blindTimersRef.current.push(
      setTimeout(() => {
        setBlindFlashIdx(null);
      }, ids.length * 1500),
    );
  };

  const voteBlindVariant = (id: "A" | "B" | "C") => {
    setVariants((prev) => {
      const target = prev[id];
      if (!target) return prev;
      return {
        ...prev,
        [id]: { ...target, votes: target.votes + 1 },
      };
    });
    setBlindRevealed(true);
  };

  const exportComparisonPng = async () => {
    if (loadedList.length === 0) return;
    const W = 2400;
    const H = 1260;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Deep 4K studio background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#070812");
    bg.addColorStop(1, "#12152a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = "#c4b5fd";
    ctx.font = "800 28px system-ui, -apple-system, sans-serif";
    ctx.fillText("YOUTUBE THUMBNAIL A/B COMPARISON SHEET · 4K STUDIO", 96, 98);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 48px system-ui, -apple-system, sans-serif";
    const safeTitle = title.trim().slice(0, 66) + (title.trim().length > 66 ? "..." : "");
    ctx.fillText(safeTitle, 96, 168);

    // Draw cards side by side
    const count = loadedList.length;
    const gap = 48;
    const totalW = W - 192;
    const cardW = (totalW - gap * (count - 1)) / count;
    const thumbH = Math.round((cardW * 9) / 16);

    for (let i = 0; i < count; i++) {
      const v = loadedList[i];
      const x = 96 + i * (cardW + gap);
      const y = 240;

      ctx.fillStyle = "#111528";
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 16, cardW + 32, thumbH + 260, 32);
      ctx.fill();
      ctx.strokeStyle = "rgba(167,139,250,0.35)";
      ctx.lineWidth = 3;
      ctx.stroke();

      await new Promise<void>((resolve) => {
        const im = new window.Image();
        im.onload = () => {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, cardW, thumbH, 20);
          ctx.clip();
          ctx.drawImage(im, x, y, cardW, thumbH);
          ctx.restore();
          resolve();
        };
        im.onerror = () => resolve();
        im.src = v.dataUrl;
      });

      ctx.fillStyle = "#a78bfa";
      ctx.font = "900 34px system-ui, -apple-system, sans-serif";
      ctx.fillText(`VARIANT ${v.id}`, x + 8, y + thumbH + 58);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Visual Score: ${v.overallVisualScore}/100  ·  Contrast: ${v.contrastScore}`,
        x + 8,
        y + thumbH + 114,
      );

      ctx.fillStyle = "#34d399";
      ctx.font = "800 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Blind Votes: ${v.votes}  ·  Simplicity: ${v.simplicityScore}/100`,
        x + 8,
        y + thumbH + 168,
      );
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("Tested free at YouTubeToolsHub.com/tools/youtube-thumbnail-comparator", 96, H - 64);

    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = "youtube-thumbnail-ab-comparison-4k.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportedSheet(true);
    setTimeout(() => setExportedSheet(false), 2500);
  };

  const topVariant = [...loadedList].sort(
    (a, b) => b.votes * 15 + b.overallVisualScore - (a.votes * 15 + a.overallVisualScore),
  )[0];

  const filterStyle = [
    grayscale ? "grayscale(100%)" : "",
    squintBlur ? "blur(3.5px)" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ToolPageLayout
      title="Side-by-Side Thumbnail A/B Blind Test Studio"
      slug="youtube-thumbnail-comparator"
      description="Upload up to 3 thumbnail variants, test them side-by-side inside realistic YouTube Home & 168px mobile feeds, run a 1.5-second blind flash glance test, check grayscale contrast, and export a 4K PNG comparison sheet."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <TitleParamSync onTitle={setTitle} />
        </Suspense>

        {/* Top Control & Upload Studio Card */}
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 font-outfit">
                1. Load 2 or 3 Thumbnail Candidates (A / B / C)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                100% private client-side canvas analysis — your unreleased thumbnails never leave your browser.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadDemoSet()}>
              <FaBolt className="mr-1.5 text-purple-600" />
              Load 3 Demo Variants
            </Button>
          </div>

          {/* 3 Upload Slots */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(["A", "B", "C"] as const).map((slot) => {
              const v = variants[slot];
              return (
                <div
                  key={slot}
                  className="rounded-2xl border-2 border-dashed border-slate-200 hover:border-purple-400 bg-slate-50/70 p-3.5 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-black">
                      Variant {slot}
                    </span>
                    {v && (
                      <button
                        type="button"
                        onClick={() =>
                          setVariants((prev) => {
                            const next = { ...prev };
                            delete next[slot];
                            return next;
                          })
                        }
                        className="cursor-pointer text-xs text-slate-400 hover:text-rose-600 p-1"
                        aria-label={`Remove Variant ${slot}`}
                      >
                        <FaTrash className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {v ? (
                    <div className="space-y-2">
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={v.dataUrl}
                          alt={`Thumbnail Variant ${slot}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span className="truncate">{v.label}</span>
                        <span className="text-purple-700 shrink-0 tabular-figures">
                          Score {v.overallVisualScore}/100
                        </span>
                      </div>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex flex-col items-center justify-center py-6 px-3 text-center rounded-xl bg-white border border-slate-200 hover:bg-purple-50/50 transition-colors">
                      <FaUpload className="w-5 h-5 text-purple-600 mb-2" />
                      <span className="text-xs font-bold text-slate-800">
                        Upload Variant {slot}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5">PNG, JPG, WebP</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(slot, file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}

                  {v && (
                    <label className="cursor-pointer text-center text-[11px] font-bold text-purple-700 hover:underline">
                      Replace image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(slot, file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>

          {/* Optional YouTube URL Loader + Title/Channel Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <Input
              label="Video Title (Displayed under all variants)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter your working video title..."
            />
            <Input
              label="Channel Name (Simulated Feed)"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="Your Channel Name"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 pt-1">
            <div className="flex-1">
              <Input
                label="Or Import Existing YouTube Thumbnail from Video URL"
                value={ytUrlInput}
                onChange={(e) => setYtUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(["A", "B", "C"] as const).map((slot) => (
                <Button
                  key={slot}
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={loadingSlot === slot}
                  onClick={() => void handleLoadFromYouTubeUrl(slot)}
                >
                  <FaSearch className="mr-1 w-3 h-3" />
                  Load {slot}
                </Button>
              ))}
            </div>
          </div>

          {statusError && (
            <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
              {statusError}
            </p>
          )}
        </div>

        {/* 1.5-Second Blind Flash Test Modal/Stage */}
        {blindActive && blindOrder.length >= 2 && (
          <div className="rounded-3xl bg-slate-950 text-white border border-purple-500/40 p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-600/30 border border-purple-400/40 text-purple-200 text-[11px] font-black uppercase">
                  <FaFlask className="w-3 h-3" /> 1.5-Second Blind Glance Protocol
                </span>
                <h3 className="text-xl font-black font-outfit mt-1">
                  {blindFlashIdx !== null
                    ? `Flashing Option #${blindFlashIdx + 1} of ${blindOrder.length}...`
                    : blindRevealed
                      ? "Blind Vote Recorded — Labels Revealed!"
                      : "Which Option Grabbed Your Eye Instantly?"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearBlindTimers();
                  setBlindActive(false);
                }}
                className="cursor-pointer px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                Exit Blind Test
              </button>
            </div>

            {blindFlashIdx !== null ? (
              <div className="max-w-xl mx-auto">
                <div className="relative aspect-video rounded-2xl overflow-hidden border-2 border-purple-400 shadow-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={variants[blindOrder[blindFlashIdx]]?.dataUrl}
                    alt={`Blind Option ${blindFlashIdx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/80 text-white text-xs font-black">
                    Option #{blindFlashIdx + 1} · 1.5s Glance
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {blindOrder.map((id, idx) => {
                    const v = variants[id];
                    if (!v) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => !blindRevealed && voteBlindVariant(id)}
                        className={`cursor-pointer text-left rounded-2xl p-3 border transition-all ${
                          blindRevealed
                            ? "bg-white/5 border-white/15"
                            : "bg-white/10 hover:bg-purple-600/30 border-white/20 hover:border-purple-400"
                        }`}
                      >
                        <div className="relative aspect-video rounded-xl overflow-hidden mb-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={v.dataUrl} alt={`Option ${idx + 1}`} className="w-full h-full object-cover" />
                          <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-black/80 text-white text-[11px] font-black">
                            {blindRevealed ? `Variant ${v.id} (${v.votes} votes)` : `Pick Option #${idx + 1}`}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-200">
                          {blindRevealed
                            ? `Visual Contrast ${v.contrastScore} · Overall ${v.overallVisualScore}/100`
                            : "Click to vote for instant eye-pull →"}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {blindRevealed && (
                  <div className="flex justify-center">
                    <Button type="button" variant="cta" onClick={startBlindFlashTest}>
                      <FaRedo className="mr-2" /> Run Another Shuffled Round
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Live Feed Comparison Stage */}
        {loadedList.length > 0 ? (
          <div className="space-y-6">
            {/* Toolbar */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "home", label: "Home Feed vs Competitors" },
                      { id: "mobile", label: "168px Mobile Feed" },
                      { id: "faceoff", label: "A / B / C Side-by-Side" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        viewMode === tab.id
                          ? "bg-purple-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFeedDark((d) => !d)}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:border-purple-300"
                  >
                    {feedDark ? <FaMoon className="text-indigo-500" /> : <FaSun className="text-amber-500" />}
                    <span>{feedDark ? "YT Dark" : "YT Light"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGrayscale((g) => !g)}
                    className={`cursor-pointer px-3 py-1.5 rounded-xl border text-xs font-bold ${
                      grayscale
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    Grayscale Check
                  </button>
                  <button
                    type="button"
                    onClick={() => setSquintBlur((b) => !b)}
                    className={`cursor-pointer px-3 py-1.5 rounded-xl border text-xs font-bold ${
                      squintBlur
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    Squint Blur
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTimestamp((s) => !s)}
                    className={`cursor-pointer px-3 py-1.5 rounded-xl border text-xs font-bold ${
                      showTimestamp
                        ? "bg-purple-50 text-purple-800 border-purple-200"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    14:28 Overlay
                  </button>
                </div>
              </div>

              {/* Simulated YouTube Feed Canvas */}
              <div
                className={`rounded-2xl p-4 sm:p-6 border transition-colors ${
                  feedDark
                    ? "bg-[#0f0f0f] border-slate-800 text-white"
                    : "keep-light bg-white border-slate-200 text-slate-900"
                }`}
              >
                {viewMode === "mobile" ? (
                  <div className="max-w-sm mx-auto space-y-4">
                    {loadedList.map((v) => (
                      <div key={v.id} className="flex items-start gap-3">
                        <div className="relative w-[168px] aspect-video rounded-lg overflow-hidden shrink-0 bg-slate-900">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={v.dataUrl}
                            alt={`Variant ${v.id}`}
                            style={{ filter: filterStyle || undefined }}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-purple-600 text-white text-[10px] font-black">
                            {v.id}
                          </span>
                          {showTimestamp && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/85 text-white text-[10px] font-mono font-bold">
                              14:28
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold leading-snug line-clamp-2">{title}</div>
                          <div className={`text-[11px] mt-1 ${feedDark ? "text-slate-400" : "text-slate-600"}`}>
                            {channelName} · 48K views · 2h ago
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`grid gap-5 ${
                      viewMode === "faceoff"
                        ? loadedList.length === 2
                          ? "grid-cols-1 md:grid-cols-2"
                          : "grid-cols-1 md:grid-cols-3"
                        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    }`}
                  >
                    {loadedList.map((v) => (
                      <div key={v.id} className="space-y-2.5">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 ring-2 ring-purple-500/70">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={v.dataUrl}
                            alt={`Variant ${v.id}`}
                            style={{ filter: filterStyle || undefined }}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-purple-600 text-white text-[11px] font-black shadow">
                            Variant {v.id}
                          </span>
                          {showTimestamp && (
                            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-white text-[11px] font-mono font-bold">
                              14:28
                            </span>
                          )}
                        </div>
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                            {v.id}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold leading-snug line-clamp-2">{title}</div>
                            <div className={`text-xs mt-0.5 ${feedDark ? "text-slate-400" : "text-slate-600"}`}>
                              {channelName} · 84K views · 3 hours ago
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {viewMode === "home" &&
                      COMPETITOR_DISTRACTORS.slice(0, Math.max(1, 6 - loadedList.length)).map(
                        (comp) => (
                          <div key={comp.title} className="space-y-2.5 opacity-90">
                            <div
                              style={{ filter: filterStyle || undefined }}
                              className={`relative aspect-video rounded-xl overflow-hidden bg-gradient-to-br ${comp.grad} p-4 flex flex-col justify-between`}
                            >
                              <span className="self-start px-2 py-0.5 rounded bg-white/15 text-white text-[10px] font-extrabold uppercase">
                                Competitor Feed Card
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center text-white">
                                  <FaPlay className="w-3 h-3 ml-0.5" />
                                </span>
                                <span className="text-xl font-black text-white tracking-tight">
                                  {comp.badge}
                                </span>
                              </div>
                              {showTimestamp && (
                                <span className="self-end px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono font-bold">
                                  {comp.duration}
                                </span>
                              )}
                            </div>
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-700 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-sm font-bold leading-snug line-clamp-2">
                                  {comp.title}
                                </div>
                                <div className={`text-xs mt-0.5 ${feedDark ? "text-slate-400" : "text-slate-600"}`}>
                                  {comp.channel} · {comp.meta}
                                </div>
                              </div>
                            </div>
                          </div>
                        ),
                      )}
                  </div>
                )}
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="cta" onClick={startBlindFlashTest}>
                    <FaEye className="mr-2" />
                    Start 1.5s Blind Flash Test
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void exportComparisonPng()}>
                    {exportedSheet ? (
                      <FaCheck className="mr-1.5 text-emerald-600" />
                    ) : (
                      <FaDownload className="mr-1.5 text-purple-600" />
                    )}
                    {exportedSheet ? "Downloaded 4K Sheet!" : "Export 4K Comparison PNG"}
                  </Button>
                </div>

                {topVariant && (
                  <SaveToVideoPackButton
                    toastMessage={`Saved Variant ${topVariant.id} winner to Active Video Pack!`}
                    onSave={() =>
                      updatePack({
                        selectedTitle: title.trim() || undefined,
                        notes: `Thumbnail A/B Studio Winner: Variant ${topVariant.id} (${topVariant.label}) — Visual Score ${topVariant.overallVisualScore}/100, Contrast ${topVariant.contrastScore}, Blind Votes: ${topVariant.votes}`,
                      })
                    }
                  />
                )}
              </div>
            </div>

            {/* Automated Pixel Contrast & Visual Hierarchy Breakdown */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-slate-900 font-outfit flex items-center gap-2">
                    <FaTrophy className="text-amber-500" />
                    Automated Pixel Contrast &amp; Mobile Clarity Scores
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Measured instantly via client-side luminance standard deviation, chroma punch, and edge-clutter density.
                  </p>
                </div>
                <Link
                  href="/tools/thumbnail-critique"
                  className="text-xs font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
                >
                  Run Full AI Vision Critique <FaArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {loadedList.map((v) => {
                  const isLeader = topVariant?.id === v.id;
                  return (
                    <div
                      key={v.id}
                      className={`rounded-2xl p-5 border flex flex-col items-center text-center gap-3 ${
                        isLeader
                          ? "bg-purple-50/70 border-purple-300"
                          : "bg-slate-50/70 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-black">
                          Variant {v.id}
                        </span>
                        {isLeader && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                            Current Leader
                          </span>
                        )}
                      </div>

                      <RadialScoreGauge
                        score={v.overallVisualScore}
                        max={100}
                        size={104}
                        strokeWidth={9}
                        label="Visual Punch"
                        sublabel={v.votes > 0 ? `${v.votes} blind vote${v.votes === 1 ? "" : "s"}` : v.label}
                      />

                      <div className="grid grid-cols-3 gap-2 w-full text-xs pt-2 border-t border-slate-200/80 tabular-figures">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500">Contrast</div>
                          <div className="font-black text-slate-900">{v.contrastScore}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500">Chroma</div>
                          <div className="font-black text-slate-900">{v.saturationScore}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500">Clarity</div>
                          <div className="font-black text-slate-900">{v.simplicityScore}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-10 text-center space-y-3">
            <FaImages className="w-10 h-10 text-purple-500 mx-auto" />
            <h3 className="text-lg font-black text-slate-900 font-outfit">
              Upload 2–3 Thumbnail Variants to Start Comparing
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Test your thumbnails side-by-side in YouTube&apos;s real Home &amp; 168px Mobile feeds, run a 1.5s blind flash test, or click &ldquo;Load 3 Demo Variants&rdquo; above to explore immediately.
            </p>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
