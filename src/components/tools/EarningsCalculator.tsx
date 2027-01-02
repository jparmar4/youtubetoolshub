"use client";

import { memo, useState, useEffect } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import {
  FaCalculator,
  FaDollarSign,
  FaChartLine,
  FaCopy,
  FaCheck,
  FaHandshake,
  FaCoins,
  FaBolt,
  FaPrint,
  FaGlobeAmericas,
  FaRedditAlien,
} from "react-icons/fa";
import { formatCurrency, calculateEarnings } from "@/lib/utils";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { CURRENCY_CONFIG, isSupportedCurrency, type SupportedCurrency } from "@/lib/currency-data";
import { usePreferredCurrency } from "@/lib/currency";
import { saveHistory } from "@/lib/history";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import CreatorFinanceWorkflowBar from "@/components/tools/CreatorFinanceWorkflowBar";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import MethodologyLinkBar from "@/components/tools/MethodologyLinkBar";
import ShareResultCard from "@/components/tools/ShareResultCard";
import RevenueTrajectoryChart from "@/components/ui/RevenueTrajectoryChart";
import { inferCountryCodeFromCurrency } from "@/lib/calculator-query";
import { trackToolCompleted } from "@/lib/analytics";
import Link from "next/link";



const ChannelQuickFillForm = memo(function ChannelQuickFillForm({
  seedValue,
  loading,
  onSubmit,
}: {
  seedValue: string;
  loading: boolean;
  onSubmit: (query: string) => void;
}) {
  const [draft, setDraft] = useState(seedValue);

  return (
    <div className="flex flex-col sm:flex-row gap-2.5">
      <input
        id="channel-quick-fill"
        type="text"
        placeholder="e.g., @MrBeast or youtube.com/@veritasium"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit(draft);
          }
        }}
        className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
      />
      <button
        type="button"
        onClick={() => onSubmit(draft)}
        disabled={loading || !draft.trim()}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Scanning..." : "Auto-Fill Views"}
      </button>
    </div>
  );
});

const VIEW_PRESETS = [
  { label: "25K", value: 25000 },
  { label: "50K", value: 50000 },
  { label: "100K", value: 100000 },
  { label: "500K", value: 500000 },
  { label: "1M", value: 1000000 },
];

const RPM_PRESETS = [
  { label: "US Finance / Tech ($14.00)", value: 14.0 },
  { label: "US · Long-Form ($8.50)", value: 8.5 },
  { label: "CH · Switzerland ($7.80)", value: 7.8 },
  { label: "AU · Australia ($7.20)", value: 7.2 },
  { label: "CA · Canada ($7.00)", value: 7.0 },
  { label: "NZ · New Zealand ($6.80)", value: 6.8 },
  { label: "UK · Long-Form ($6.50)", value: 6.5 },
  { label: "DE · Germany ($6.20)", value: 6.2 },
  { label: "NO · Norway ($6.00)", value: 6.0 },
  { label: "FR · France ($4.80)", value: 4.8 },
  { label: "AE · UAE ($4.00)", value: 4.0 },
  { label: "JP · Japan ($3.50)", value: 3.5 },
  { label: "Global Long-Form ($2.50)", value: 2.5 },
  { label: "IN · India Long-Form ($0.80)", value: 0.8 },
  { label: "US Shorts ($0.05)", value: 0.05 },
  { label: "Global Shorts ($0.02)", value: 0.02 },
];

const QUICK_CURRENCY_CODES: SupportedCurrency[] = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "CHF",
  "SGD",
  "AED",
  "JPY",
  "INR",
];

const NICHE_MULTIPLIERS = [
  { id: "balanced", label: "Balanced Mix (1.0x)", factor: 1.0 },
  { id: "finance", label: "Finance & Investing (2.2x)", factor: 2.2 },
  { id: "b2b", label: "B2B SaaS & Software (1.9x)", factor: 1.9 },
  { id: "tech", label: "Tech & AI Reviews (1.4x)", factor: 1.4 },
  { id: "education", label: "Education & Career (1.15x)", factor: 1.15 },
  { id: "gaming", label: "Gaming & Shorts Mix (0.65x)", factor: 0.65 },
];

interface ChannelEstimateSummary {
  title: string;
  handle: string;
  subscribers: number | null;
  estMonthlyViews: number;
  medianViewsPerVideo: number;
  uploadsPerMonth: number;
  shortsShare: number;
  sampleCount: number;
  dataSource: "youtube-api" | "rss-fallback";
  methodLabel: string;
}

function buildChannelEstimate(
  query: string,
  data: Record<string, unknown>,
): { estimate: ChannelEstimateSummary } | { error: string } {
  const rawVideos = Array.isArray(data?.videos) ? data.videos : [];
  const videos = rawVideos as Array<{ views?: unknown; publishedAt?: unknown; isShort?: unknown }>;

  const positiveViews = videos
    .map((v) => Number(v.views))
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  let medianViews = 0;
  if (positiveViews.length > 0) {
    const mid = Math.floor(positiveViews.length / 2);
    medianViews =
      positiveViews.length % 2 === 0
        ? Math.round((positiveViews[mid - 1] + positiveViews[mid]) / 2)
        : positiveViews[mid];
  }

  const timestamps = videos
    .map((v) => (typeof v.publishedAt === "string" ? Date.parse(v.publishedAt) : NaN))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);

  const now = Date.now();
  const recent30Count = timestamps.filter((t) => now - t <= 30 * 86_400_000).length;
  let uploadsPerMonth = 4;
  if (timestamps.length >= 2) {
    const spanDays = Math.max(7, (timestamps[timestamps.length - 1] - timestamps[0]) / 86_400_000);
    const rawRate = (timestamps.length / spanDays) * 30;
    const blendedRate = recent30Count > 0 ? Math.max(recent30Count, rawRate) : rawRate;
    uploadsPerMonth = Math.min(60, Math.max(1, Math.round(blendedRate * 10) / 10));
  } else if (recent30Count > 0) {
    uploadsPerMonth = recent30Count;
  }

  const shortsCount = videos.filter((v) => Boolean(v.isShort)).length;
  const shortsShare = videos.length > 0 ? shortsCount / videos.length : 0;

  let estMonthlyViews = Math.round(medianViews * uploadsPerMonth);
  let methodLabel = "Median recent views × observed cadence";

  const channel = (data?.channel && typeof data.channel === "object"
    ? data.channel
    : {}) as Record<string, unknown>;
  const totalViews = typeof channel.totalViews === "number" ? channel.totalViews : null;
  const totalVideos = typeof channel.totalVideos === "number" ? channel.totalVideos : null;
  if (estMonthlyViews <= 0 && totalViews && totalVideos && totalVideos > 0) {
    estMonthlyViews = Math.max(1000, Math.round((totalViews / totalVideos) * uploadsPerMonth));
    methodLabel = "Lifetime channel average × upload cadence";
  }

  if (estMonthlyViews <= 0) {
    return { error: "No public view metrics were returned for that channel yet." };
  }

  return {
    estimate: {
      title: typeof channel.title === "string" && channel.title ? channel.title : query,
      handle: typeof channel.handle === "string" ? channel.handle : "",
      subscribers: typeof channel.subscribers === "number" ? channel.subscribers : null,
      estMonthlyViews,
      medianViewsPerVideo: medianViews,
      uploadsPerMonth,
      shortsShare,
      sampleCount: videos.length,
      dataSource: data?.dataSource === "rss-fallback" ? "rss-fallback" : "youtube-api",
      methodLabel,
    },
  };
}

interface EarningsCalculatorProps {
  initialRPM?: number;
  currency?: string;
  countryName?: string;
  countryCode?: string;
  showFinanceWorkflow?: boolean;
}

export default function EarningsCalculator({
  initialRPM = 2.5,
  currency = "USD",
  countryName,
  countryCode,
  showFinanceWorkflow = false,
}: EarningsCalculatorProps) {
  const [views, setViews] = useState("100000");
  const [rpm, setRpm] = useState(initialRPM.toString());
  const [baseRpm, setBaseRpm] = useState<number>(initialRPM);
  const [nicheId, setNicheId] = useState<string>("balanced");
  const { currency: activeCurrency, setCurrency: setPreferredCurrency, rate: currentRate } =
    usePreferredCurrency(currency);
  const [adError, setAdError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedReddit, setCopiedReddit] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [channelInput, setChannelInput] = useState("");
  const [channelLoading, setChannelLoading] = useState(false);
  const [channelError, setChannelError] = useState("");
  const [channelEstimate, setChannelEstimate] = useState<ChannelEstimateSummary | null>(null);
  const [adResult, setAdResult] = useState<{
    monthly: number;
    yearly: number;
    viewsNum: number;
    rpmNum: number;
    sponsorEstMin: number;
    sponsorEstMax: number;
    channelValuationMin: number;
    channelValuationMax: number;
  } | null>(() => {
    const monthlyViews = 100000;
    const rpmValue = initialRPM;
    const res = calculateEarnings(monthlyViews, rpmValue);
    const estPerVideoViews = Math.max(1000, Math.round(monthlyViews / 4));
    const sponsorMin = Math.round((estPerVideoViews / 1000) * 18);
    const sponsorMax = Math.round((estPerVideoViews / 1000) * 38);
    return {
      monthly: res.monthly,
      yearly: res.yearly,
      viewsNum: monthlyViews,
      rpmNum: rpmValue,
      sponsorEstMin: sponsorMin,
      sponsorEstMax: sponsorMax,
      channelValuationMin: Math.round(res.monthly * 24),
      channelValuationMax: Math.round(res.monthly * 36),
    };
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const viewsParam = params.get("views");
    const rpmParam = params.get("rpm");
    const handleParam = (params.get("handle") || params.get("channel") || "").trim();
    const parsedViews = viewsParam?.trim() ? parseCalculatorInput(viewsParam) : NaN;
    const parsedRpm = rpmParam?.trim() ? parseCalculatorInput(rpmParam) : NaN;

    const hasCustomViews = Boolean(viewsParam && Number.isFinite(parsedViews) && parsedViews > 0);
    const hasCustomRpm = Boolean(rpmParam && Number.isFinite(parsedRpm) && parsedRpm >= 0);
    const validViews = hasCustomViews ? parsedViews : 100000;
    const validRpm = hasCustomRpm ? parsedRpm : initialRPM;

    if (!hasCustomViews && !hasCustomRpm && !handleParam) return;

    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      if (hasCustomViews || hasCustomRpm) {
        setViews(validViews.toString());
        setRpm(validRpm.toString());
        setBaseRpm(validRpm);
        setNicheId("balanced");
        const res = calculateEarnings(validViews, validRpm);
        const perVid = Math.max(1000, Math.round(validViews / 4));
        setAdResult({
          monthly: res.monthly,
          yearly: res.yearly,
          viewsNum: validViews,
          rpmNum: validRpm,
          sponsorEstMin: Math.round((perVid / 1000) * 18),
          sponsorEstMax: Math.round((perVid / 1000) * 38),
          channelValuationMin: Math.round(res.monthly * 24),
          channelValuationMax: Math.round(res.monthly * 36),
        });
      }

      if (handleParam && !hasCustomViews) {
        setChannelInput(handleParam);
        setChannelLoading(true);
        setChannelError("");
        try {
          const response = await fetch(
            `/api/channel-outlier-scanner?handle=${encodeURIComponent(handleParam)}`,
          );
          const data = (await response.json()) as Record<string, unknown>;
          if (cancelled) return;
          if (!response.ok) {
            setChannelError(
              typeof data?.error === "string"
                ? data.error
                : "Could not look up that channel. Try @handle or channel URL.",
            );
            setChannelEstimate(null);
            return;
          }
          const built = buildChannelEstimate(handleParam, data);
          if ("error" in built) {
            setChannelError(built.error);
            setChannelEstimate(null);
            return;
          }
          const { estimate } = built;
          const res = calculateEarnings(estimate.estMonthlyViews, validRpm);
          setViews(estimate.estMonthlyViews.toString());
          setRpm(validRpm.toString());
          setBaseRpm(validRpm);
          setNicheId("balanced");
          setAdError("");
          const perVideoSponsorViews = Math.max(
            1000,
            estimate.medianViewsPerVideo || Math.round(estimate.estMonthlyViews / Math.max(1, estimate.uploadsPerMonth)),
          );
          setAdResult({
            monthly: res.monthly,
            yearly: res.yearly,
            viewsNum: estimate.estMonthlyViews,
            rpmNum: validRpm,
            sponsorEstMin: Math.round((perVideoSponsorViews / 1000) * 18),
            sponsorEstMax: Math.round((perVideoSponsorViews / 1000) * 38),
            channelValuationMin: Math.round(res.monthly * 24),
            channelValuationMax: Math.round(res.monthly * 36),
          });
          setChannelEstimate(estimate);
        } catch {
          if (!cancelled) {
            setChannelError("Network error while fetching public channel stats. Please try again.");
            setChannelEstimate(null);
          }
        } finally {
          if (!cancelled) setChannelLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialRPM]);

  const handleCalculateWithValues = (viewsStr: string, rpmStr: string) => {
    const monthlyViews = parseCalculatorInput(viewsStr);
    const rpmValue = parseCalculatorInput(rpmStr);
    if (viewsStr.trim() === "" || !Number.isFinite(monthlyViews) || monthlyViews <= 0) {
      setAdError("Enter monthly views greater than zero (e.g. 100000 or 100k)");
      setAdResult(null);
      return;
    }
    if (rpmStr.trim() === "" || !Number.isFinite(rpmValue) || rpmValue < 0) {
      setAdError("Enter a valid RPM (e.g. 2.5 or 0.05 for Shorts)");
      setAdResult(null);
      return;
    }
    setAdError("");
    const result = calculateEarnings(monthlyViews, rpmValue);
    const estPerVideoViews = Math.max(
      1000,
      channelEstimate && channelEstimate.estMonthlyViews === monthlyViews && channelEstimate.medianViewsPerVideo > 0
        ? channelEstimate.medianViewsPerVideo
        : Math.round(monthlyViews / 4),
    );
    const sponsorMin = Math.round((estPerVideoViews / 1000) * 18);
    const sponsorMax = Math.round((estPerVideoViews / 1000) * 38);

    setAdResult({
      monthly: result.monthly,
      yearly: result.yearly,
      viewsNum: monthlyViews,
      rpmNum: rpmValue,
      sponsorEstMin: sponsorMin,
      sponsorEstMax: sponsorMax,
      channelValuationMin: Math.round(result.monthly * 24),
      channelValuationMax: Math.round(result.monthly * 36),
    });

    void saveHistory("youtube-earnings-calculator", {
      type: "ads",
      monthlyViews,
      rpm: rpmValue,
      currency: activeCurrency,
      countryName,
      result,
    }).catch(() => {});

    trackToolCompleted({
      tool_slug: "youtube-earnings-calculator",
      country: countryCode || inferCountryCodeFromCurrency(activeCurrency),
    });
  };

  const handleCalculateAds = () => {
    handleCalculateWithValues(views, rpm);
  };

  const formatCompactMetric = (n: number): string => {
    if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toLocaleString();
  };

  const handleChannelLookup = async (rawQuery?: string) => {
    const query = (rawQuery ?? channelInput).trim();
    if (!query || channelLoading) return;
    setChannelInput(query);
    setChannelLoading(true);
    setChannelError("");

    try {
      const response = await fetch(
        `/api/channel-outlier-scanner?handle=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        setChannelError(
          typeof data?.error === "string"
            ? data.error
            : "Could not look up that channel. Try @handle or channel URL.",
        );
        setChannelEstimate(null);
        return;
      }

      const built = buildChannelEstimate(query, data);
      if ("error" in built) {
        setChannelError(built.error);
        setChannelEstimate(null);
        return;
      }

      const { estimate } = built;
      const nextViewsStr = estimate.estMonthlyViews.toString();
      setViews(nextViewsStr);
      handleCalculateWithValues(nextViewsStr, rpm);
      setChannelEstimate(estimate);
    } catch {
      setChannelError("Network error while fetching public channel stats. Please try again.");
      setChannelEstimate(null);
    } finally {
      setChannelLoading(false);
    }
  };

  const handleViewPreset = (val: number) => {
    const str = val.toString();
    setViews(str);
    handleCalculateWithValues(str, rpm);
  };

  const handleRpmPreset = (val: number) => {
    setBaseRpm(val);
    setNicheId("balanced");
    const str = val.toString();
    setRpm(str);
    handleCalculateWithValues(views, str);
  };

  const handleNicheMultiplier = (id: string, factor: number) => {
    setNicheId(id);
    const scaled = baseRpm === 0 ? 0 : Math.max(0.02, Number((baseRpm * factor).toFixed(2)));
    const str = scaled.toString();
    setRpm(str);
    handleCalculateWithValues(views, str);
  };

  const writeSummaryToClipboard = async (
    textToCopy: string,
    setSuccess: (value: boolean) => void,
  ) => {
    if (!adResult) return;
    setCopyError("");
    try {
      await navigator.clipboard.writeText(textToCopy);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2500);
      trackToolCompleted({
        tool_slug: "youtube-earnings-calculator",
        country: countryCode || inferCountryCodeFromCurrency(activeCurrency),
      });
    } catch {
      setSuccess(false);
      setCopyError("Could not copy summary. Please copy the revenue figures manually.");
    }
  };

  const handleCopySummary = async () => {
    if (!adResult) return;
    const summary = `📊 YouTube Earnings Estimate (2026–2027):
• Monthly Views: ${adResult.viewsNum.toLocaleString()}
• Effective RPM: ${formatCurrency(adResult.rpmNum * currentRate, activeCurrency)}
• Monthly AdSense: ${formatCurrency(adResult.monthly * currentRate, activeCurrency)}
• Yearly Run Rate: ${formatCurrency(adResult.yearly * currentRate, activeCurrency)}
• Brand Deal Potential: ${formatCurrency(adResult.sponsorEstMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.sponsorEstMax * currentRate, activeCurrency)} / video
• Estimated Channel Asset Value: ${formatCurrency(adResult.channelValuationMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.channelValuationMax * currentRate, activeCurrency)}
Calculated via YouTube Tools Hub: https://www.youtubetoolshub.com/tools/youtube-earnings-calculator`;

    await writeSummaryToClipboard(summary, setCopied);
  };

  const handleCopyRedditMarkdown = async () => {
    if (!adResult) return;
    const md = `| Metric | 2026–2027 Estimate |
|---|---|
| Monthly Views | ${adResult.viewsNum.toLocaleString()} |
| Effective RPM | ${formatCurrency(adResult.rpmNum * currentRate, activeCurrency)} |
| Monthly AdSense | ${formatCurrency(adResult.monthly * currentRate, activeCurrency)} |
| Yearly Run Rate | ${formatCurrency(adResult.yearly * currentRate, activeCurrency)} |
| Brand Deal Range | ${formatCurrency(adResult.sponsorEstMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.sponsorEstMax * currentRate, activeCurrency)} / video |
| Channel Valuation | ${formatCurrency(adResult.channelValuationMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.channelValuationMax * currentRate, activeCurrency)} |

*Calculated via [YouTube Earnings Calculator](https://www.youtubetoolshub.com/tools/youtube-earnings-calculator)*`;

    await writeSummaryToClipboard(md, setCopiedReddit);
  };

  const handlePrintMediaKit = () => {
    if (!adResult || typeof window === "undefined") return;
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>YouTube Creator Media Kit &amp; Valuation — ${adResult.viewsNum.toLocaleString()} Views</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 24px; color: #7e22ce; margin-bottom: 4px; }
            .badge { display: inline-block; padding: 4px 10px; background: #f3e8ff; color: #7e22ce; border-radius: 999px; font-size: 12px; font-weight: bold; margin-bottom: 24px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
            .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; background: #f8fafc; }
            .card h3 { font-size: 11px; text-transform: uppercase; color: #64748b; margin: 0 0 8px; }
            .card p { font-size: 22px; font-weight: 800; margin: 0; color: #0f172a; }
            .highlight { border: 2px solid #7e22ce; background: #faf5ff; }
            .highlight p { color: #7e22ce; font-size: 26px; }
            .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #94a3b8; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <h1>Official YouTube Creator Media Kit &amp; Revenue Projection</h1>
          <div class="badge">Verified 2026–2027 Industry Benchmark · YouTubeToolsHub.com</div>
          
          <div class="grid">
            <div class="card highlight">
              <h3>Monthly AdSense Revenue</h3>
              <p>${formatCurrency(adResult.monthly * currentRate, activeCurrency)} / mo</p>
            </div>
            <div class="card">
              <h3>Annualized Run Rate</h3>
              <p>${formatCurrency(adResult.yearly * currentRate, activeCurrency)} / yr</p>
            </div>
            <div class="card">
              <h3>Sponsorship Rate (60s Mid-Roll)</h3>
              <p>${formatCurrency(adResult.sponsorEstMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.sponsorEstMax * currentRate, activeCurrency)}</p>
            </div>
            <div class="card">
              <h3>Channel Asset Sale Valuation (24x-36x)</h3>
              <p>${formatCurrency(adResult.channelValuationMin * currentRate, activeCurrency)} – ${formatCurrency(adResult.channelValuationMax * currentRate, activeCurrency)}</p>
            </div>
          </div>

          <div class="card">
            <h3>Audience &amp; Production Parameters</h3>
            <p style="font-size: 14px; font-weight: normal; color: #475569; line-height: 1.6;">
              • Monthly View Benchmark: <strong>${adResult.viewsNum.toLocaleString()}</strong> views<br/>
              • Baseline Audience RPM: <strong>${formatCurrency(adResult.rpmNum * currentRate, activeCurrency)}</strong> per 1,000 views<br/>
              • Display Currency: <strong>${activeCurrency}</strong><br/>
              • Asset Valuation Multiple: 24x to 36x monthly net cash flow
            </p>
          </div>

          <div class="footer">
            <span>Generated on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</span>
            <span>https://www.youtubetoolshub.com/tools/youtube-earnings-calculator</span>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `;
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
    }
  };

  return (
    <ToolPageLayout
      title="YouTube Earnings Calculator"
      slug="youtube-earnings-calculator"
      description="Estimate monthly and yearly AdSense revenue, brand deal sponsorships, and channel value from views and RPM."
    >
      <div className="space-y-6">
        {countryName && (
          <p className="text-sm text-slate-600">
            Estimating for <strong>{countryName}</strong> ({currency}). Adjust
            RPM to match your Studio Analytics.
          </p>
        )}

        {/* Live @Handle / Channel URL Quick-Fill */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label
              htmlFor="channel-quick-fill"
              className="text-xs font-bold uppercase tracking-wider text-slate-700"
            >
              Auto-Estimate from @Handle or Channel URL
            </label>
            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Public stats · No login required
            </span>
          </div>
          <ChannelQuickFillForm
            key={channelInput}
            seedValue={channelInput}
            loading={channelLoading}
            onSubmit={(q) => void handleChannelLookup(q)}
          />
          {channelError && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-600">
              {channelError}
            </p>
          )}
          {channelEstimate && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{channelEstimate.title}</span>
                  {channelEstimate.handle && (
                    <span className="text-slate-500">{channelEstimate.handle}</span>
                  )}
                  {channelEstimate.subscribers !== null && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {formatCompactMetric(channelEstimate.subscribers)} subs
                    </span>
                  )}
                </div>
                <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                  {channelEstimate.dataSource === "rss-fallback" ? "Public RSS Fallback" : "YouTube Data API"}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                <span>
                  {channelEstimate.methodLabel}:{" "}
                  <strong>{formatCompactMetric(channelEstimate.medianViewsPerVideo)}</strong> views ×{" "}
                  <strong>{channelEstimate.uploadsPerMonth}</strong>/mo ≈{" "}
                  <strong className="text-slate-900">
                    {channelEstimate.estMonthlyViews.toLocaleString()} monthly views
                  </strong>{" "}
                  ({channelEstimate.sampleCount} recent uploads)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {channelEstimate.shortsShare >= 0.7 && (
                    <button
                      type="button"
                      onClick={() => handleRpmPreset(0.07)}
                      className="inline-flex items-center rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors"
                    >
                      Shorts-heavy ({Math.round(channelEstimate.shortsShare * 100)}%) · Apply $0.07 Shorts RPM
                    </button>
                  )}
                  {channelEstimate.shortsShare > 0 && (
                    <Link
                      href="/tools/youtube-shorts-vs-long-form-calculator"
                      className="inline-flex items-center rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-800 hover:bg-purple-100 transition-colors"
                    >
                      {channelEstimate.shortsShare < 0.7
                        ? `${Math.round(channelEstimate.shortsShare * 100)}% Shorts · `
                        : ""}
                      Compare Shorts vs Long-Form →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input Controls */}
        <form
          toolname="estimate_youtube_earnings"
          tooldescription="Calculate estimated YouTube AdSense revenue (RPM and CPM) for any view count and country."
          onSubmit={(e) => {
            e.preventDefault();
            handleCalculateAds();
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          <div className="md:col-span-5">
            <Input
              label="Monthly Views"
              placeholder="e.g., 100000"
              value={views}
              onChange={(e) => setViews(e.target.value)}
            />
            {/* Quick View Presets */}
            <div className="flex flex-wrap items-center gap-1 mt-2">
              <span className="text-[11px] font-bold text-slate-600 mr-0.5">Presets:</span>
              {VIEW_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={parseCalculatorInput(views) === p.value}
                  onClick={() => handleViewPreset(p.value)}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    parseCalculatorInput(views) === p.value
                      ? "bg-purple-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-4">
            <Input
              label="Est. RPM ($ USD Base)"
              type="text"
              inputMode="decimal"
              placeholder="2.5"
              value={rpm}
              onChange={(e) => {
                const next = e.target.value;
                setRpm(next);
                const parsed = next.trim() === "" ? NaN : parseCalculatorInput(next);
                if (Number.isFinite(parsed) && parsed >= 0) {
                  setBaseRpm(parsed);
                  setNicheId("balanced");
                }
              }}
            />
            <div className="text-[11px] text-slate-600 mt-2">
              USD per 1,000 views (converted to {activeCurrency} below)
            </div>
          </div>

          <div className="md:col-span-3 flex items-start md:pt-6">
            <Button type="submit" className="w-full h-[46px] !px-3.5 text-sm whitespace-nowrap shadow-md shadow-purple-500/20">
              <FaCalculator className="mr-1.5 shrink-0" />
              Calculate Revenue
            </Button>
          </div>
        </form>

        {/* Quick RPM Presets */}
        <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/80 space-y-3">
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
              <FaBolt className="text-amber-500" />
              <span>Select Benchmark RPM by Country &amp; Format:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {RPM_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={rpm.trim() !== "" && parseCalculatorInput(rpm) === p.value && nicheId === "balanced"}
                  onClick={() => handleRpmPreset(p.value)}
                  className={`cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                    rpm.trim() !== "" && parseCalculatorInput(rpm) === p.value && nicheId === "balanced"
                      ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                      : "bg-white border-slate-200 text-slate-700 hover:border-purple-400 hover:bg-purple-50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-200/80">
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center justify-between gap-2">
              <span>Apply Content Niche Multiplier ({countryName ? `${countryName} Base` : `$${baseRpm.toFixed(2)} Base`}):</span>
              <span className="text-[11px] font-semibold text-emerald-700">High-intent niches boost Tier-1 RPM up to 2.2x</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NICHE_MULTIPLIERS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  aria-pressed={nicheId === n.id}
                  onClick={() => handleNicheMultiplier(n.id, n.factor)}
                  className={`cursor-pointer px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all ${
                    nicheId === n.id
                      ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                      : "bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {adError && <ErrorNotice message={adError} />}

        {/* Calculation Results Grid */}
        {adResult && (
          <div className="space-y-6 pt-2">
              {/* Currency Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/90">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <FaGlobeAmericas className="text-purple-600"/>
                  <span>Display Currency:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_CURRENCY_CODES.map((code) => {
                    const conf = CURRENCY_CONFIG[code];
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setPreferredCurrency(code)}
                        className={`cursor-pointer px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                          activeCurrency === code
                            ? "bg-purple-600 text-white shadow-xs"
                            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                        }`}
                      >
                        {conf.label}
                      </button>
                    );
                  })}
                  <select
                    aria-label="All supported currencies"
                    value={activeCurrency}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isSupportedCurrency(val)) setPreferredCurrency(val);
                    }}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white text-slate-700 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                  >
                    {(Object.keys(CURRENCY_CONFIG) as SupportedCurrency[]).map((code) => (
                      <option key={code} value={code}>
                        {CURRENCY_CONFIG[code].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Primary Result Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Monthly AdSense */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <FaDollarSign className="w-20 h-20" />
                  </div>
                  <div>
                    <p className="text-xs uppercase font-extrabold tracking-wider text-slate-300 mb-1">
                      Monthly AdSense
                    </p>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight mb-2 tabular-nums">
                      {formatCurrency(adResult.monthly * currentRate, activeCurrency)}
                    </p>
                  </div>
                  <div className="bg-white/10 border border-white/10 rounded-lg p-2.5 text-xs mt-3">
                    <div className="flex justify-between items-center text-slate-200">
                      <span>10% Monthly Growth:</span>
                      <span className="font-bold text-emerald-300 tabular-nums">
                        {formatCurrency(adResult.monthly * 1.1 * currentRate, activeCurrency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Yearly Projection */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="text-xs uppercase font-extrabold tracking-wider text-slate-600 mb-1 flex items-center">
                      <FaChartLine className="mr-1.5 text-purple-700" /> Yearly AdSense Run Rate
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mb-1 tabular-nums">
                      {formatCurrency(adResult.yearly * currentRate, activeCurrency)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">
                    12-month baseline (excluding seasonal Q4 advertiser surges of +20–50%).
                  </p>
                </div>

                {/* Brand Deal Sponsor Value */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="text-xs uppercase font-extrabold tracking-wider text-slate-600 mb-1 flex items-center">
                      <FaHandshake className="mr-1.5 text-slate-700" /> Sponsor Rate / Video
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-slate-900 mb-1 tabular-nums">
                      {formatCurrency(adResult.sponsorEstMin * currentRate, activeCurrency)} – {formatCurrency(adResult.sponsorEstMax * currentRate, activeCurrency)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">
                    Typical 60s mid-roll brand deal rate in Tier 1 niches for {adResult.viewsNum.toLocaleString()} views.
                  </p>
                </div>

                {/* Estimated Channel Asset Value */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="text-xs uppercase font-extrabold tracking-wider text-slate-600 mb-1 flex items-center">
                      <FaCoins className="mr-1.5 text-slate-700" /> Channel Asset Value
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-slate-900 mb-1 tabular-nums">
                      {formatCurrency(adResult.channelValuationMin * currentRate, activeCurrency)} – {formatCurrency(adResult.channelValuationMax * currentRate, activeCurrency)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">
                    24x–36x monthly net multiple based on broker transaction multiples.
                  </p>
                </div>
              </div>

              {/* 12-Month Compounding Revenue Trajectory Chart */}
              <RevenueTrajectoryChart
                title="12-Month Compounding Revenue Trajectory"
                subtitle="Projected monthly income assuming +6%/mo organic channel growth (AdSense vs AdSense + 1 monthly mid-roll sponsor)."
                primaryLabel="AdSense Only"
                secondaryLabel="AdSense + 1 Sponsor"
                primaryColor="#7c3aed"
                secondaryColor="#10b981"
                formatValue={(val) => formatCurrency(val, activeCurrency)}
                points={Array.from({ length: 12 }, (_, idx) => {
                  const growth = Math.pow(1.06, idx);
                  const monthAds = Math.round(adResult.monthly * growth * currentRate);
                  const monthWithSponsor = Math.round(
                    (adResult.monthly * growth + adResult.sponsorEstMin * 0.55 * growth) * currentRate,
                  );
                  return {
                    label: `M${idx + 1}`,
                    primary: monthAds,
                    secondary: monthWithSponsor,
                  };
                })}
              />

              {/* Action Toolbar: Copy Summary & Print CTA */}
              <div className="space-y-2 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-800 tabular-nums">
                    Formula: ({adResult.viewsNum.toLocaleString()} views ÷ 1,000) × {formatCurrency(adResult.rpmNum * currentRate, activeCurrency)} RPM = {formatCurrency(adResult.monthly * currentRate, activeCurrency)}/mo
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      {copied ? <FaCheck className="w-3.5 h-3.5" /> : <FaCopy className="w-3.5 h-3.5" />}
                      <span>{copied ? "Copied!" : "Copy Summary"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyRedditMarkdown}
                      className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 hover:bg-orange-100 text-xs font-bold transition-colors shadow-xs"
                    >
                      {copiedReddit ? <FaCheck className="w-3.5 h-3.5 text-orange-700" /> : <FaRedditAlien className="w-3.5 h-3.5 text-orange-600" />}
                      <span>{copiedReddit ? "Copied MD!" : "Copy Reddit Table"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintMediaKit}
                      className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-purple-300 text-purple-800 hover:bg-purple-100 text-xs font-bold transition-colors shadow-xs"
                    >
                      <FaPrint className="w-3.5 h-3.5 text-purple-600" />
                      <span>Print Media Kit</span>
                    </button>
                    <Link
                      href={`/tools/youtube-sponsorship-calculator?views=${Math.max(1000, Math.round(adResult.viewsNum / 4))}`}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-purple-600 text-xs font-bold transition-colors"
                    >
                      <span>Build Media Kit →</span>
                    </Link>
                  </div>
                </div>
                {copyError && (
                  <p role="alert" className="text-xs font-medium text-amber-800">
                    {copyError}
                  </p>
                )}
              </div>

              <ShareResultCard
                toolSlug="youtube-earnings-calculator"
                calculatorTitle={
                  channelEstimate?.handle
                    ? `${channelEstimate.title} (${channelEstimate.handle})`
                    : countryName
                      ? `${countryName} YouTube Earnings Calculator`
                      : "YouTube Earnings Calculator"
                }
                badgeText={countryName ? `${countryName} RPM Estimate` : "2026–2027 AdSense Estimate"}
                accent="emerald"
                primaryMetric={{
                  label: "Monthly AdSense Earnings",
                  value: formatCurrency(adResult.monthly * currentRate, activeCurrency),
                }}
                supportingMetrics={[
                  {
                    label: "Yearly Run Rate",
                    value: formatCurrency(adResult.yearly * currentRate, activeCurrency),
                  },
                  {
                    label: "Monthly Views & RPM",
                    value: `${adResult.viewsNum.toLocaleString()} @ ${formatCurrency(adResult.rpmNum * currentRate, activeCurrency)}`,
                  },
                  {
                    label: "Sponsor Estimate",
                    value: `${formatCurrency(adResult.sponsorEstMin * currentRate, activeCurrency)}–${formatCurrency(adResult.sponsorEstMax * currentRate, activeCurrency)}`,
                  },
                ]}
                shareParams={{
                  ...(channelEstimate?.handle ? { handle: channelEstimate.handle } : {}),
                  views: adResult.viewsNum,
                  rpm: adResult.rpmNum.toFixed(2),
                  monthlyRevenue: Math.round(adResult.monthly),
                  country: countryCode || inferCountryCodeFromCurrency(activeCurrency),
                }}
              />

              {showFinanceWorkflow && (
                <CreatorFinanceWorkflowBar
                  monthlyRevenueUsd={adResult.monthly}
                  annualRevenueUsd={adResult.yearly}
                  localizedMonthlyRevenue={adResult.monthly * currentRate}
                  localizedAnnualRevenue={adResult.yearly * currentRate}
                  views={adResult.viewsNum}
                  countryCode={countryCode || inferCountryCodeFromCurrency(activeCurrency)}
                  formattedMonthly={formatCurrency(adResult.monthly * currentRate, activeCurrency)}
                  formattedAnnual={formatCurrency(adResult.yearly * currentRate, activeCurrency)}
                />
              )}

              <MethodologyLinkBar context="52-country CPM/RPM ranges, YouTube's 55% Watch Page share, and Q4 seasonality adjustments" />

              <WorkflowBridgeCard
                subtitle={`Turn ${adResult.viewsNum.toLocaleString()} monthly views and ${formatCurrency(adResult.monthly * currentRate, activeCurrency)}/mo into exact sponsorship rates, exit valuation & S-Corp tax savings:`}
                actions={[
                  {
                    href: `/tools/youtube-sponsorship-calculator?views=${Math.max(1000, Math.round(adResult.viewsNum / 4))}`,
                    label: "Calculate Per-Video Brand Deal Quote",
                    description: `Pre-fills ~${Math.max(1000, Math.round(adResult.viewsNum / 4)).toLocaleString()} views/video (~4 uploads/mo) into our Sponsorship Calculator.`,
                  },
                  {
                    href: `/tools/creator-partnership-boost-calculator?views=${Math.max(1000, Math.round(adResult.viewsNum / 4))}`,
                    label: "Price Paid Ad Boost & Whitelisting",
                    description: `Model base sponsorship + 30/60/90-day YouTube Creator Partnerships ad boost rights.`,
                  },
                  {
                    href: `/tools/youtube-channel-valuation-calculator?monthlyNet=${Math.max(100, Math.round(adResult.monthly))}`,
                    label: "Value Your Channel Asset (24x–45x)",
                    description: `Pre-fills $${Math.max(100, Math.round(adResult.monthly)).toLocaleString()}/mo cash flow to model fair-market buyout offers.`,
                  },
                  {
                    href: `/tools/youtube-llc-vs-s-corp-tax-savings-calculator?profit=${Math.max(10000, Math.round(adResult.yearly))}`,
                    label: "Check 2027 S-Corp Tax Savings",
                    description: `Pre-fills $${Math.max(10000, Math.round(adResult.yearly)).toLocaleString()}/yr profit to test IRS Form 2553 savings.`,
                  },
                ]}
              />
          </div>
        )}

        {/* High-CPC FinTech Comparisons & International Payout Callout */}
        <div className="pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <Link
              href="/tools/youtube-llc-vs-s-corp-tax-savings-calculator"
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-purple-300 transition-all text-xs"
            >
              <span className="font-bold text-slate-900 block mb-1">
                LLC vs. S-Corp Calculator →
              </span>
              <span className="text-slate-600">
                See how electing S-Corp saves $4k–$12k in self-employment tax.
              </span>
            </Link>

            <Link
              href="/tools/patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator"
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-purple-300 transition-all text-xs"
            >
              <span className="font-bold text-slate-900 block mb-1">
                Platform Fee Calculator →
              </span>
              <span className="text-slate-600">
                Compare YouTube 30% take vs Patreon and Fourthwall 0% fee.
              </span>
            </Link>

            <Link
              href="/tools/youtube-shorts-music-royalty-split-calculator"
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-purple-300 transition-all text-xs"
            >
              <span className="font-bold text-slate-900 block mb-1">
                Shorts Music Split Calculator →
              </span>
              <span className="text-slate-600">
                Model how licensed songs impact Creator Pool RPM.
              </span>
            </Link>
          </div>

          <InternationalPayoutCallout
            monthlyUsdEstimate={adResult ? adResult.monthly : 2500}
          />
        </div>
      </div>
    </ToolPageLayout>
  );
}
