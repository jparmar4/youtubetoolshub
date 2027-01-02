"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaCheck,
  FaCheckCircle,
  FaDownload,
  FaExclamationTriangle,
  FaFire,
  FaLink,
  FaPrint,
  FaSearch,
  FaSpinner,
  FaUpload,
  FaYoutube,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import ErrorNotice from "@/components/ui/ErrorNotice";
import { Input } from "@/components/ui/Input";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { useExport } from "@/hooks/useExport";
import { useUsage } from "@/hooks/useUsage";
import { siteConfig } from "@/config/site";
import { saveHistory } from "@/lib/history";
import type { ChannelScanResult } from "@/app/api/channel-outlier-scanner/route";

interface AuditFinding {
  id: string;
  title: string;
  score: number;
  maxScore: number;
  status: "strong" | "watch" | "fix";
  detail: string;
  fix: string;
}

interface LiveAuditReport {
  channelTitle: string;
  handle: string;
  subscribers: number | null;
  dataSource: string;
  totalScore: number;
  grade: string;
  medianLongFormViews: number;
  outlierCount: number;
  longFormCount: number;
  shortsCount: number;
  avgUploadsPerMonth: number;
  findings: AuditFinding[];
  topVideos: ChannelScanResult["videos"];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function formatCompact(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return "—";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

function computeLiveAudit(scan: ChannelScanResult): LiveAuditReport {
  const videos = scan.videos || [];
  const longForm = videos.filter((v) => !v.isShort);
  const shorts = videos.filter((v) => v.isShort);
  const pool = longForm.length >= 3 ? longForm : videos;
  const medianLongFormViews = median(pool.map((v) => v.views));
  const outliers = pool.filter((v) => medianLongFormViews > 0 && v.views >= medianLongFormViews * 2.5);

  // Upload cadence across scanned timestamps
  const dates = videos
    .map((v) => new Date(v.publishedAt).getTime())
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => b - a);
  const spanDays =
    dates.length >= 2 ? Math.max(7, (dates[0] - dates[dates.length - 1]) / (1000 * 60 * 60 * 24)) : 30;
  const avgUploadsPerMonth = Number(((videos.length / spanDays) * 30).toFixed(1));

  // Title length economy (ideal 38–68 chars for mobile truncation safety)
  const idealTitles = videos.filter((v) => v.title.length >= 32 && v.title.length <= 68).length;
  const titleRatio = videos.length > 0 ? idealTitles / videos.length : 0;

  // Engagement ratio (likes + comments / views when API stats present)
  const withEngagement = videos.filter((v) => v.views > 0 && (v.likes > 0 || v.comments > 0));
  const avgEngagementPct =
    withEngagement.length > 0
      ? withEngagement.reduce((acc, v) => acc + ((v.likes + v.comments) / v.views) * 100, 0) /
        withEngagement.length
      : null;

  // Consistency of view floor (avoid boom-or-bust dead library)
  const aboveHalfMedian = pool.filter((v) => medianLongFormViews > 0 && v.views >= medianLongFormViews * 0.5).length;
  const floorRatio = pool.length > 0 ? aboveHalfMedian / pool.length : 0;

  const findings: AuditFinding[] = [];

  // 1. Breakout Outlier Velocity (25 pts)
  const outlierScore = outliers.length >= 3 ? 25 : outliers.length >= 1 ? 18 : 8;
  findings.push({
    id: "outliers",
    title: "Breakout Outlier Velocity (2.5x+ Median)",
    score: outlierScore,
    maxScore: 25,
    status: outlierScore >= 22 ? "strong" : outlierScore >= 15 ? "watch" : "fix",
    detail: `${outliers.length} of ${pool.length} recent uploads cleared 2.5x your ${formatCompact(medianLongFormViews)} median view baseline.`,
    fix: "Double down on the topic and packaging tension behind your highest outlier video—film 2 direct follow-ups.",
  });

  // 2. Title Mobile Economy (20 pts)
  const titleScore = titleRatio >= 0.7 ? 20 : titleRatio >= 0.45 ? 14 : 8;
  findings.push({
    id: "titles",
    title: "Title Length & Mobile Feed Economy",
    score: titleScore,
    maxScore: 20,
    status: titleScore >= 18 ? "strong" : titleScore >= 12 ? "watch" : "fix",
    detail: `${Math.round(titleRatio * 100)}% of recent titles sit in the 32–68 character mobile-safe sweet spot.`,
    fix: "Front-load the curiosity hook inside the first 55 characters and cut trailing filler brackets.",
  });

  // 3. Upload Cadence (20 pts)
  const cadenceScore = avgUploadsPerMonth >= 4 ? 20 : avgUploadsPerMonth >= 2 ? 15 : 9;
  findings.push({
    id: "cadence",
    title: "Publishing Consistency & Momentum",
    score: cadenceScore,
    maxScore: 20,
    status: cadenceScore >= 18 ? "strong" : cadenceScore >= 13 ? "watch" : "fix",
    detail: `Averaging ~${avgUploadsPerMonth} uploads/month across the last ${videos.length} videos (${longForm.length} Long-Form / ${shorts.length} Shorts).`,
    fix: "Lock a sustainable weekly or bi-weekly upload cadence so Home Browse keeps returning viewers warm.",
  });

  // 4. Audience Floor Consistency (20 pts)
  const floorScore = floorRatio >= 0.75 ? 20 : floorRatio >= 0.55 ? 14 : 8;
  findings.push({
    id: "floor",
    title: "Audience Consistency (View Floor)",
    score: floorScore,
    maxScore: 20,
    status: floorScore >= 18 ? "strong" : floorScore >= 12 ? "watch" : "fix",
    detail: `${Math.round(floorRatio * 100)}% of videos hold at least 50% of your median views—indicating ${floorRatio >= 0.7 ? "tight niche focus" : "mixed topic drift"}.`,
    fix: "Trim off-topic uploads that confuse Home Browse cohorts and connect series via end screens.",
  });

  // 5. Engagement & Community Signal (15 pts)
  const engagementScore =
    avgEngagementPct === null ? 11 : avgEngagementPct >= 4 ? 15 : avgEngagementPct >= 2 ? 11 : 6;
  findings.push({
    id: "engagement",
    title: "Viewer Engagement & Satisfaction Signal",
    score: engagementScore,
    maxScore: 15,
    status: engagementScore >= 13 ? "strong" : engagementScore >= 10 ? "watch" : "fix",
    detail:
      avgEngagementPct === null
        ? "Public RSS feed mode active (like/comment counts require full API response)."
        : `Average engagement rate is ${avgEngagementPct.toFixed(2)}% (likes + comments per view).`,
    fix: "Pin one specific debate question in comments right at publish and reply during the first 6 hours.",
  });

  const totalScore = findings.reduce((sum, f) => sum + f.score, 0);
  const grade =
    totalScore >= 85 ? "A" : totalScore >= 72 ? "B+" : totalScore >= 60 ? "B" : totalScore >= 48 ? "C" : "D";

  const topVideos = [...pool].sort((a, b) => b.views - a.views).slice(0, 4);

  return {
    channelTitle: scan.channel.title,
    handle: scan.channel.handle || scan.channel.id,
    subscribers: scan.channel.subscribers,
    dataSource: scan.dataSource,
    totalScore,
    grade,
    medianLongFormViews,
    outlierCount: outliers.length,
    longFormCount: longForm.length,
    shortsCount: shorts.length,
    avgUploadsPerMonth,
    findings,
    topVideos,
  };
}

const SAMPLE_HANDLES = ["@mkbhd", "@aliabdaal", "@MrBeast"];

const preLaunchChecklist = [
  { id: "niche", label: "Channel promise is obvious in 5 seconds (banner, avatar & About line)", points: 20 },
  { id: "packaging", label: "Titles (<=60 chars) & thumbnails complement each other without repeating words", points: 20 },
  { id: "hook", label: "First 30 seconds confirm the title promise with zero animated logo delay", points: 20 },
  { id: "chapters", label: "Descriptions include 0:00 chapters and clear links to related videos", points: 15 },
  { id: "playlists", label: "Videos are grouped into bingeable topic playlists with end-screen bridges", points: 15 },
  { id: "audio", label: "Dialogue loudness hits -14 LUFS with clean room sound", points: 10 },
];

function ChannelAuditUrlSync({ onHandle }: { onHandle: (h: string) => void }) {
  const sp = useSearchParams();
  const h = (sp.get("handle") || sp.get("channel") || "").trim();
  const ranRef = useRef("");
  useEffect(() => {
    if (!h || ranRef.current === h) return;
    ranRef.current = h;
    onHandle(h);
  }, [h, onHandle]);
  return null;
}

export default function ChannelAudit() {
  const [mode, setMode] = useState<"live" | "checklist">("live");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<LiveAuditReport | null>(null);

  // White-label agency branding for printable PDF & client exports
  const [agencyName, setAgencyName] = useState("");
  const [agencyLogo, setAgencyLogo] = useState<string | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Manual pre-launch checklist fallback
  const [checkedIds, setCheckedIds] = useState<string[]>(["niche", "packaging"]);

  const { limitReachedTool, closeLimitModal } = useUsage();
  const { downloadText } = useExport();

  const runLiveAudit = useCallback(async (override?: string) => {
    const target = (override ?? query).trim();
    if (!target) {
      setError("Enter a YouTube @handle, channel URL, or UC... Channel ID.");
      return;
    }

    setError("");
    setLoading(true);
    setReport(null);

    try {
      const res = await fetch(`/api/channel-outlier-scanner?handle=${encodeURIComponent(target)}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.channel) {
        setError(json?.error || "Could not scan that channel. Double-check the @handle or URL.");
        return;
      }

      const computed = computeLiveAudit(json as ChannelScanResult);
      setReport(computed);

      try {
        await saveHistory("youtube-channel-audit", {
          title: `Channel Audit: ${computed.channelTitle} (${computed.totalScore}/100)`,
          handle: computed.handle,
          score: computed.totalScore,
          grade: computed.grade,
        });
      } catch {
        // non-fatal
      }
    } catch {
      setError("Network error while auditing channel. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  const handleAutoHandle = useCallback((h: string) => {
    setQuery(h);
    void runLiveAudit(h);
  }, [runLiveAudit]);

  const handleAgencyLogoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setAgencyLogo(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const copyShareableAuditUrl = async () => {
    if (!report) return;
    const url = `${window.location.origin}/tools/youtube-channel-audit?handle=${encodeURIComponent(report.handle)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const buildReportText = (r: LiveAuditReport) =>
    [
      `YouTube Channel Audit Report — ${r.channelTitle} (${r.handle})`,
      `Overall Score: ${r.totalScore}/100 (Grade ${r.grade})`,
      `Subscribers: ${formatCompact(r.subscribers)} | Median Views: ${formatCompact(r.medianLongFormViews)} | 2.5x+ Outliers: ${r.outlierCount}`,
      `Format Mix: ${r.longFormCount} Long-Form / ${r.shortsCount} Shorts (~${r.avgUploadsPerMonth} uploads/mo)`,
      "",
      "Diagnostic Breakdown:",
      ...r.findings.map(
        (f, i) =>
          `${i + 1}. ${f.title} [${f.score}/${f.maxScore} — ${f.status.toUpperCase()}]\n   Finding: ${f.detail}\n   Fix: ${f.fix}`,
      ),
      "",
      `Generated via ${siteConfig.url}/tools/youtube-channel-audit`,
    ].join("\n");

  const checklistScore = preLaunchChecklist
    .filter((i) => checkedIds.includes(i.id))
    .reduce((sum, i) => sum + i.points, 0);

  return (
    <ToolPageLayout
      title="Live YouTube Channel Audit & Client Report Generator"
      slug="youtube-channel-audit"
      description="Scan any public YouTube @handle to score outlier velocity, title economy, upload cadence, and view floor—with printable PDF & TXT action reports."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <ChannelAuditUrlSync onHandle={handleAutoHandle} />
        </Suspense>
        <UsageBanner toolSlug="youtube-channel-audit" />
        <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 print:hidden">
          <button
            type="button"
            onClick={() => setMode("live")}
            className={`cursor-pointer px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              mode === "live" ? "bg-white text-purple-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Live @Handle Audit (Data-Backed)
          </button>
          <button
            type="button"
            onClick={() => setMode("checklist")}
            className={`cursor-pointer px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              mode === "checklist" ? "bg-white text-purple-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Pre-Launch Self-Audit Checklist
          </button>
        </div>

        {mode === "live" ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runLiveAudit();
              }}
              className="space-y-3 print:hidden"
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <Input
                    label="YouTube @Handle, Channel URL, or UC... ID"
                    placeholder="e.g., @mkbhd or https://www.youtube.com/@aliabdaal"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      if (error) setError("");
                    }}
                  />
                </div>
                <div className="sm:pt-7">
                  <Button type="submit" isLoading={loading} disabled={loading} className="w-full sm:w-auto">
                    {loading ? <FaSpinner className="mr-2 animate-spin" /> : <FaSearch className="mr-2" />}
                    {loading ? "Auditing..." : "Run Live Audit"}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">Try sample channel:</span>
                {SAMPLE_HANDLES.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setQuery(h);
                      void runLiveAudit(h);
                    }}
                    className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700"
                  >
                    {h}
                  </button>
                ))}
              </div>
            </form>

            {error && <ErrorNotice message={error} onRetry={() => void runLiveAudit()} />}

            {report && (
              <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                {/* White-Label Client PDF Customization Strip (hidden on print, applies custom brand header to print) */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 print:hidden">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      White-Label PDF Header (Optional Agency / Studio Name)
                    </label>
                    <input
                      type="text"
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder="e.g., Acme Creator Agency — Prepared for Client"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-purple-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0 sm:pt-4">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-purple-400 text-xs font-bold text-slate-700">
                      <FaUpload className="w-3 h-3 text-purple-600" />
                      <span>{agencyLogo ? "Change Logo" : "Upload Logo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAgencyLogoUpload(f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyShareableAuditUrl()}
                      className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                    >
                      {copiedShareLink ? <FaCheck className="w-3 h-3" /> : <FaLink className="w-3 h-3" />}
                      <span>{copiedShareLink ? "Link Copied!" : "Share Audit URL"}</span>
                    </button>
                  </div>
                </div>

                {(agencyName.trim() || agencyLogo) && (
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                      {agencyLogo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={agencyLogo}
                          alt={agencyName || "Agency logo"}
                          className="h-10 w-auto max-w-[140px] object-contain rounded"
                        />
                      )}
                      {agencyName.trim() && (
                        <span className="text-sm font-black text-slate-900 tracking-tight">
                          {agencyName.trim()}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      YouTube Channel Growth Audit · 2027
                    </span>
                  </div>
                )}

                {/* Report Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                  <div className="flex items-center gap-4">
                    <RadialScoreGauge
                      score={report.totalScore}
                      max={100}
                      size={88}
                      strokeWidth={8}
                      label="Audit Score"
                      sublabel={`Grade ${report.grade}`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black text-slate-900 font-outfit">{report.channelTitle}</h2>
                        <span className="text-xs font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                          {report.handle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Source: {report.dataSource === "youtube-api" ? "Live YouTube Data API" : "Public Channel Feed"} · Audited via YouTube Tools Hub
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <ShareResultCardButton
                      badgeText={agencyName.trim() || "YouTube Channel Growth Audit"}
                      headline={`${report.channelTitle} — Grade ${report.grade} (${report.totalScore}/100)`}
                      subtitle={`Median ${formatCompact(report.medianLongFormViews)} views · ${report.outlierCount} breakout outliers · ${report.avgUploadsPerMonth} uploads/mo`}
                      accent={report.totalScore >= 75 ? "emerald" : "purple"}
                      filename={`channel-audit-${report.handle.replace(/[^a-z0-9]/gi, "")}.png`}
                      buttonLabel="Share Score PNG"
                      metrics={[
                        { label: "Audit Score", value: `${report.totalScore}/100 (${report.grade})` },
                        { label: "Median Views", value: formatCompact(report.medianLongFormViews) },
                        { label: "2.5x+ Outliers", value: `${report.outlierCount} videos` },
                      ]}
                    />
                    <CopyButton text={buildReportText(report)} variant="button" label="Copy Plan" />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        downloadText(
                          `channel-audit-${report.handle.replace(/[^a-z0-9]/gi, "")}.txt`,
                          buildReportText(report),
                        )
                      }
                    >
                      <FaDownload className="mr-1.5" />
                      Export TXT
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => window.print()}
                    >
                      <FaPrint className="mr-1.5" />
                      Print / Save PDF
                    </Button>
                  </div>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Subscribers</div>
                    <div className="text-lg font-black text-slate-900 mt-0.5">{formatCompact(report.subscribers)}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Median Views</div>
                    <div className="text-lg font-black text-slate-900 mt-0.5">{formatCompact(report.medianLongFormViews)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-emerald-700">2.5x+ Outliers</div>
                    <div className="text-lg font-black text-emerald-800 mt-0.5">{report.outlierCount}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Cadence</div>
                    <div className="text-lg font-black text-slate-900 mt-0.5">{report.avgUploadsPerMonth}/mo</div>
                  </div>
                </div>

                {/* 5 Diagnostic Pillars */}
                <div className="space-y-3">
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-500">
                    5-Pillar Channel Health Breakdown
                  </h3>
                  {report.findings.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                          {f.status === "strong" ? (
                            <FaCheckCircle className="text-emerald-600 shrink-0" />
                          ) : (
                            <FaExclamationTriangle
                              className={f.status === "watch" ? "text-amber-500 shrink-0" : "text-rose-500 shrink-0"}
                            />
                          )}
                          <span>{f.title}</span>
                        </div>
                        <span
                          className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                            f.status === "strong"
                              ? "bg-emerald-100 text-emerald-800"
                              : f.status === "watch"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {f.score} / {f.maxScore}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700">{f.detail}</p>
                      <p className="text-xs font-semibold text-purple-800 bg-purple-50 border border-purple-100 rounded-lg px-3 py-2">
                        Next Action: {f.fix}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Top Performing Uploads */}
                {report.topVideos.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FaFire className="text-orange-500" /> Top Performing Uploads to Model
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {report.topVideos.map((v) => {
                        const mult =
                          report.medianLongFormViews > 0 ? v.views / report.medianLongFormViews : 1;
                        return (
                          <div
                            key={v.id}
                            className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-2"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900 line-clamp-2">{v.title}</p>
                              <p className="text-xs text-slate-500 mt-1">
                                {formatCompact(v.views)} views ·{" "}
                                <span className="font-bold text-emerald-700">{mult.toFixed(1)}x median</span>
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs font-bold print:hidden">
                              <Link
                                href={`/watch?v=${encodeURIComponent(v.id)}`}
                                className="text-purple-700 hover:underline inline-flex items-center gap-1"
                              >
                                Video X-Ray <FaArrowRight className="w-2.5 h-2.5" />
                              </Link>
                              <Link
                                href={`/tools/thumbnail-critique?v=${encodeURIComponent(v.id)}&title=${encodeURIComponent(v.title)}`}
                                className="text-slate-600 hover:text-purple-700 hover:underline"
                              >
                                Audit Thumbnail
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 text-xs print:hidden">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <FaYoutube className="text-rose-600" /> Want deeper outlier filters or revenue modeling?
                  </span>
                  <div className="flex flex-wrap gap-4 font-bold">
                    <Link
                      href={`/tools/channel-outlier-scanner?handle=${encodeURIComponent(report.handle)}`}
                      className="text-purple-700 hover:underline"
                    >
                      Open Outlier Scanner →
                    </Link>
                    <Link
                      href={`/tools/youtube-earnings-calculator?handle=${encodeURIComponent(report.handle)}`}
                      className="text-emerald-700 hover:underline"
                    >
                      Estimate Channel Revenue →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">Pre-Launch Self-Audit Checklist</h2>
                <p className="text-xs text-slate-600">Check off every workflow standard your channel consistently executes.</p>
              </div>
              <div className="px-4 py-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-800 font-black text-xl">
                {checklistScore}/100
              </div>
            </div>
            <div className="space-y-2.5">
              {preLaunchChecklist.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      checked ? "bg-emerald-50/60 border-emerald-300" : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedIds((prev) =>
                          prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id],
                        )
                      }
                      className="mt-1 rounded text-purple-600"
                    />
                    <div className="flex-1 text-sm font-semibold text-slate-800">{item.label}</div>
                    <span className="text-xs font-bold text-slate-500">+{item.points}</span>
                  </label>
                );
              })}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadText(
                  "youtube-channel-audit-plan.txt",
                  `YouTube Pre-Launch Audit Score: ${checklistScore}/100\nMissing items:\n${preLaunchChecklist
                    .filter((i) => !checkedIds.includes(i.id))
                    .map((i) => `- ${i.label}`)
                    .join("\n")}`,
                )
              }
            >
              <FaDownload className="mr-2" /> Download Action Plan (.txt)
            </Button>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
