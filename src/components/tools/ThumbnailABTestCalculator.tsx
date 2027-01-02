"use client";

import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { Input } from "@/components/ui/Input";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { toast } from "@/components/ui/Toast";
import {
  FaExclamationTriangle,
  FaQuestionCircle,
  FaCopy,
  FaLightbulb,
  FaTrophy,
} from "react-icons/fa";

type InputMode = "clicks" | "ctr" | "watchShare";

// Standard normal cumulative distribution function approximation
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return p;
}

export default function ThumbnailABTestCalculator() {
  const [inputMode, setInputMode] = useState<InputMode>("clicks");
  const [includeVariantC, setIncludeVariantC] = useState<boolean>(false);
  const [dailyImpressionsInput, setDailyImpressionsInput] = useState<string>("5000");

  // Variant A
  const [nameA, setNameA] = useState<string>("Thumbnail A (Expressive Face)");
  const [impAInput, setImpAInput] = useState<string>("24500");
  const [clicksAInput, setClicksAInput] = useState<string>("1180");
  const [ctrAInput, setCtrAInput] = useState<string>("4.8");
  const [shareAInput, setShareAInput] = useState<string>("36.8");

  // Variant B
  const [nameB, setNameB] = useState<string>("Thumbnail B (Bold Text Minimal)");
  const [impBInput, setImpBInput] = useState<string>("24200");
  const [clicksBInput, setClicksBInput] = useState<string>("1510");
  const [ctrBInput, setCtrBInput] = useState<string>("6.2");
  const [shareBInput, setShareBInput] = useState<string>("33.2");

  // Variant C
  const [nameC, setNameC] = useState<string>("Thumbnail C (Product Zoom)");
  const [impCInput, setImpCInput] = useState<string>("23800");
  const [clicksCInput, setClicksCInput] = useState<string>("1210");
  const [ctrCInput, setCtrCInput] = useState<string>("5.1");
  const [shareCInput, setShareCInput] = useState<string>("30.0");

  const [totalTestViewsInput, setTotalTestViewsInput] = useState<string>("15000");
  const [copied, setCopied] = useState<boolean>(false);

  const calculation = useMemo(() => {
    const dailyImps = parseCalculatorInput(dailyImpressionsInput);
    const totalTestViews = parseCalculatorInput(totalTestViewsInput);

    let activeInputs: Array<{ label: string; imp: number; clicks: number }>;

    if (inputMode === "watchShare") {
      const sA = parseCalculatorInput(shareAInput);
      const sB = parseCalculatorInput(shareBInput);
      const sC = includeVariantC ? parseCalculatorInput(shareCInput) : 0;
      const shareSum = sA + sB + (includeVariantC ? sC : 0);

      if (
        !Number.isFinite(totalTestViews) ||
        totalTestViews < 100 ||
        !Number.isFinite(sA) ||
        !Number.isFinite(sB) ||
        (includeVariantC && !Number.isFinite(sC)) ||
        sA <= 0 ||
        sB <= 0 ||
        (includeVariantC && sC <= 0)
      ) {
        return {
          error: "Enter positive YouTube Studio Watch-Time Share percentages and at least 100 total test views.",
          results: null,
        };
      }
      if (Math.abs(shareSum - 100) > 2.5) {
        return {
          error: `Watch-Time Share percentages currently sum to ${shareSum.toFixed(1)}% (they should add up to ~100%).`,
          results: null,
        };
      }
      // Convert YouTube Studio Test & Compare watch-time share into effective equal-exposure sample trials
      const nCount = includeVariantC ? 3 : 2;
      const perVariantExposure = Math.round(totalTestViews / nCount);
      activeInputs = [
        { label: nameA.trim() || "Variant A", imp: totalTestViews, clicks: Math.round((sA / 100) * totalTestViews) },
        { label: nameB.trim() || "Variant B", imp: totalTestViews, clicks: Math.round((sB / 100) * totalTestViews) },
        ...(includeVariantC
          ? [{ label: nameC.trim() || "Variant C", imp: totalTestViews, clicks: Math.round((sC / 100) * totalTestViews) }]
          : []),
      ];
      void perVariantExposure;
    } else if (inputMode === "ctr") {
      const impA = parseCalculatorInput(impAInput);
      const ctrA = parseCalculatorInput(ctrAInput);
      const impB = parseCalculatorInput(impBInput);
      const ctrB = parseCalculatorInput(ctrBInput);
      const impC = includeVariantC ? parseCalculatorInput(impCInput) : 0;
      const ctrC = includeVariantC ? parseCalculatorInput(ctrCInput) : 0;
      if (
        !Number.isFinite(ctrA) || ctrA < 0 || ctrA > 100 ||
        !Number.isFinite(ctrB) || ctrB < 0 || ctrB > 100 ||
        (includeVariantC && (!Number.isFinite(ctrC) || ctrC < 0 || ctrC > 100))
      ) {
        return {
          error: "Enter valid CTR percentages between 0% and 100%.",
          results: null,
        };
      }
      activeInputs = [
        { label: nameA.trim() || "Variant A", imp: impA, clicks: Math.round((ctrA / 100) * impA) },
        { label: nameB.trim() || "Variant B", imp: impB, clicks: Math.round((ctrB / 100) * impB) },
        ...(includeVariantC
          ? [{ label: nameC.trim() || "Variant C", imp: impC, clicks: Math.round((ctrC / 100) * impC) }]
          : []),
      ];
    } else {
      const impA = parseCalculatorInput(impAInput);
      const clicksA = parseCalculatorInput(clicksAInput);
      const impB = parseCalculatorInput(impBInput);
      const clicksB = parseCalculatorInput(clicksBInput);
      const impC = includeVariantC ? parseCalculatorInput(impCInput) : 0;
      const clicksC = includeVariantC ? parseCalculatorInput(clicksCInput) : 0;
      activeInputs = [
        { label: nameA.trim() || "Variant A", imp: impA, clicks: clicksA },
        { label: nameB.trim() || "Variant B", imp: impB, clicks: clicksB },
        ...(includeVariantC
          ? [{ label: nameC.trim() || "Variant C", imp: impC, clicks: clicksC }]
          : []),
      ];
    }

    const impA = activeInputs[0].imp;
    const clicksA = activeInputs[0].clicks;
    const impB = activeInputs[1].imp;
    const clicksB = activeInputs[1].clicks;
    const impC = activeInputs[2]?.imp ?? 0;
    const clicksC = activeInputs[2]?.clicks ?? 0;

    for (const v of activeInputs) {
      if (!Number.isFinite(v.imp) || !Number.isFinite(v.clicks)) {
        return {
          error: `Enter valid numeric impressions and clicks for ${v.label} (e.g., 25000 or 25k).`,
          results: null,
        };
      }
      if (v.imp <= 0) {
        return {
          error: `Impressions must be greater than 0 for ${v.label}.`,
          results: null,
        };
      }
      if (v.clicks < 0) {
        return {
          error: `Clicks cannot be negative for ${v.label}.`,
          results: null,
        };
      }
      if (v.clicks > v.imp) {
        return {
          error: `Clicks (${v.clicks.toLocaleString()}) cannot exceed impressions (${v.imp.toLocaleString()}) for ${v.label}.`,
          results: null,
        };
      }
    }

    const variantsWithCtr = activeInputs.map((v) => ({
      ...v,
      ctr: (v.clicks / v.imp) * 100,
    }));

    const ranked = [...variantsWithCtr].sort((a, b) => b.ctr - a.ctr);
    const leader = ranked[0];
    const runnerUp = ranked[1];

    // Two-proportion Z-test between leader and runner-up across all active variants
    const pRunner = runnerUp.clicks / runnerUp.imp;
    const pLeader = leader.clicks / leader.imp;
    const pooledP = (runnerUp.clicks + leader.clicks) / (runnerUp.imp + leader.imp);
    const se = Math.sqrt(
      Math.max(0, pooledP * (1 - pooledP) * (1 / runnerUp.imp + 1 / leader.imp)),
    );

    let zScore = 0;
    let pValue = 1;
    let confidence = 0;
    let bayesianProbBest = 50;

    if (se > 0) {
      zScore = (pLeader - pRunner) / se;
      const oneTailed = Math.max(0, 1 - normalCdf(Math.abs(zScore)));
      // Apply Bonferroni adjustment when comparing 3 variants to prevent false positives
      const pairwiseTests = includeVariantC ? 3 : 1;
      pValue = Math.min(1, oneTailed * 2 * pairwiseTests);
      confidence = +((1 - pValue) * 100).toFixed(1);
      // Normal approximation to Bayesian P(leader > runner-up)
      const unpooledSe = Math.sqrt(
        (pLeader * (1 - pLeader)) / leader.imp + (pRunner * (1 - pRunner)) / runnerUp.imp,
      );
      bayesianProbBest =
        unpooledSe > 0 ? +(normalCdf((pLeader - pRunner) / unpooledSe) * 100).toFixed(1) : 50;
    }

    const ctrDiff = +(leader.ctr - runnerUp.ctr).toFixed(2);
    const relativeLift =
      runnerUp.ctr > 0 ? +(((leader.ctr - runnerUp.ctr) / runnerUp.ctr) * 100).toFixed(1) : 0;

    // Estimated sample size required for 95% confidence (alpha 0.05, power 0.80)
    const delta = Math.abs(pLeader - pRunner);
    let sampleSizeNeededPerVariant = 0;
    let impressionsRemaining = 0;

    if (delta > 0.0001) {
      sampleSizeNeededPerVariant = Math.round((16 * pooledP * (1 - pooledP)) / (delta * delta));
      const currentMin = Math.min(leader.imp, runnerUp.imp);
      impressionsRemaining = Math.max(0, sampleSizeNeededPerVariant - currentMin);
    }

    const variantCount = includeVariantC ? 3 : 2;
    const daysTo95Pct =
      impressionsRemaining > 0 && Number.isFinite(dailyImps) && dailyImps > 0
        ? Math.ceil((impressionsRemaining * variantCount) / dailyImps)
        : 0;

    // Verdict determination
    let verdict: "WINNER" | "TRENDING" | "INCONCLUSIVE" = "INCONCLUSIVE";
    if (confidence >= 95) {
      verdict = "WINNER";
    } else if (confidence >= 80) {
      verdict = "TRENDING";
    }

    // Extra views per 100k impressions
    const extraViewsPer100k = Math.round(((leader.ctr - runnerUp.ctr) / 100) * 100000);

    return {
      error: null,
      results: {
        impA,
        clicksA,
        ctrA: +variantsWithCtr[0].ctr.toFixed(2),
        impB,
        clicksB,
        ctrB: +variantsWithCtr[1].ctr.toFixed(2),
        impC,
        clicksC,
        ctrC: includeVariantC && variantsWithCtr[2] ? +variantsWithCtr[2].ctr.toFixed(2) : 0,
        ctrDiff,
        relativeLift,
        zScore: +zScore.toFixed(3),
        pValue: +pValue.toFixed(4),
        confidence,
        bayesianProbBest,
        daysTo95Pct,
        winnerName: leader.label,
        runnerUpName: runnerUp.label,
        verdict,
        sampleSizeNeededPerVariant,
        impressionsRemaining,
        extraViewsPer100k,
      },
    };
  }, [
    inputMode,
    impAInput,
    clicksAInput,
    ctrAInput,
    shareAInput,
    impBInput,
    clicksBInput,
    ctrBInput,
    shareBInput,
    impCInput,
    clicksCInput,
    ctrCInput,
    shareCInput,
    totalTestViewsInput,
    dailyImpressionsInput,
    nameA,
    nameB,
    nameC,
    includeVariantC,
  ]);

  const results = calculation.results;
  const validationError = calculation.error;

  const handleCopySummary = async () => {
    if (!results) return;
    const variantLines = [
      `- ${nameA}: ${results.ctrA}% CTR (${results.clicksA.toLocaleString()} / ${results.impA.toLocaleString()})`,
      `- ${nameB}: ${results.ctrB}% CTR (${results.clicksB.toLocaleString()} / ${results.impB.toLocaleString()})`,
      ...(includeVariantC
        ? [`- ${nameC}: ${results.ctrC}% CTR (${results.clicksC.toLocaleString()} / ${results.impC.toLocaleString()})`]
        : []),
    ].join("\n");

    const liftDisplay =
      results.relativeLift > 0
        ? `+${results.relativeLift}%`
        : results.ctrDiff > 0
          ? `+${results.ctrDiff} pts`
          : "0%";

    const summary = `🎯 YouTube Thumbnail A/B Test Verdict:
${variantLines}
- Confidence Level: ${results.confidence}% vs ${results.runnerUpName} (Z: ${results.zScore}, p: ${results.pValue})
- Verdict: ${results.verdict === "WINNER" ? `Clear Winner: ${results.winnerName}` : `Needs more data (~${results.impressionsRemaining.toLocaleString()} impressions)`}
- Incremental Lift: ${liftDisplay} vs ${results.runnerUpName} (${results.extraViewsPer100k.toLocaleString()} extra views / 100k views)
Calculated on youtubetoolshub.com`;

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Copy failed — your browser blocked clipboard access.");
    }
  };

  return (
    <ToolPageLayout
      title="YouTube Thumbnail A/B Test Statistical Significance Calculator"
      slug="youtube-thumbnail-ab-test-calculator"
      description="Calculate statistical confidence, p-value, and sample size requirements for YouTube Studio Test & Compare thumbnail experiments."
    >
      <form
        toolname="calculate_thumbnail_ab_significance"
        tooldescription="Calculate statistical confidence and winner significance for YouTube thumbnail A/B tests"
        className="space-y-8"
        onSubmit={(e) => e.preventDefault()}
      >
        {/* Input Mode Switcher + 3-Way Toggle */}
        <div className="flex flex-col gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["clicks", "Clicks + Impressions"],
                  ["ctr", "CTR % + Impressions"],
                  ["watchShare", "YouTube Studio Watch-Time Share %"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setInputMode(mode);
                    if (mode === "watchShare") setIncludeVariantC(true);
                  }}
                  className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                    inputMode === mode
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-700 hover:border-purple-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIncludeVariantC(!includeVariantC)}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                includeVariantC
                  ? "bg-purple-600 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {includeVariantC ? "3 Variants Active (Bonferroni-Adjusted)" : "+ Add Variant C"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70">
            {inputMode === "watchShare" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Total Video Views During Test
                </label>
                <Input
                  value={totalTestViewsInput}
                  onChange={(e) => setTotalTestViewsInput(e.target.value)}
                  placeholder="15000"
                  className="text-xs font-bold"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Daily Video Impressions (For Days-to-95% ETA)
              </label>
              <Input
                value={dailyImpressionsInput}
                onChange={(e) => setDailyImpressionsInput(e.target.value)}
                placeholder="5000"
                className="text-xs font-bold"
              />
            </div>
          </div>
        </div>

        {/* Input Cards Grid */}
        <div className={`grid grid-cols-1 ${includeVariantC ? "md:grid-cols-3" : "md:grid-cols-2"} gap-5`}>
          {/* Variant A */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-purple-600">Variant A</span>
              <span className="text-xs font-bold text-slate-500">
                {results ? `${results.ctrA}% ${inputMode === "watchShare" ? "Share" : "CTR"}` : "--"}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Variant Name</label>
              <Input value={nameA} onChange={(e) => setNameA(e.target.value)} className="text-xs font-semibold" />
            </div>
            {inputMode === "watchShare" ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Watch-Time Share (%)</label>
                <Input value={shareAInput} onChange={(e) => setShareAInput(e.target.value)} placeholder="36.8" className="font-bold text-slate-900" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Impressions</label>
                  <Input value={impAInput} onChange={(e) => setImpAInput(e.target.value)} placeholder="24500" className="font-bold text-slate-900" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {inputMode === "ctr" ? "CTR (%)" : "Clicks"}
                  </label>
                  <Input
                    value={inputMode === "ctr" ? ctrAInput : clicksAInput}
                    onChange={(e) => (inputMode === "ctr" ? setCtrAInput(e.target.value) : setClicksAInput(e.target.value))}
                    placeholder={inputMode === "ctr" ? "4.8" : "1180"}
                    className="font-bold text-slate-900"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Variant B */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600">Variant B</span>
              <span className="text-xs font-bold text-slate-500">
                {results ? `${results.ctrB}% ${inputMode === "watchShare" ? "Share" : "CTR"}` : "--"}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Variant Name</label>
              <Input value={nameB} onChange={(e) => setNameB(e.target.value)} className="text-xs font-semibold" />
            </div>
            {inputMode === "watchShare" ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Watch-Time Share (%)</label>
                <Input value={shareBInput} onChange={(e) => setShareBInput(e.target.value)} placeholder="33.2" className="font-bold text-slate-900" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Impressions</label>
                  <Input value={impBInput} onChange={(e) => setImpBInput(e.target.value)} placeholder="24200" className="font-bold text-slate-900" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {inputMode === "ctr" ? "CTR (%)" : "Clicks"}
                  </label>
                  <Input
                    value={inputMode === "ctr" ? ctrBInput : clicksBInput}
                    onChange={(e) => (inputMode === "ctr" ? setCtrBInput(e.target.value) : setClicksBInput(e.target.value))}
                    placeholder={inputMode === "ctr" ? "6.2" : "1510"}
                    className="font-bold text-slate-900"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Optional Variant C */}
          {includeVariantC && (
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600">Variant C</span>
                <span className="text-xs font-bold text-slate-500">
                  {results ? `${results.ctrC}% ${inputMode === "watchShare" ? "Share" : "CTR"}` : "--"}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Variant Name</label>
                <Input value={nameC} onChange={(e) => setNameC(e.target.value)} className="text-xs font-semibold" />
              </div>
              {inputMode === "watchShare" ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Watch-Time Share (%)</label>
                  <Input value={shareCInput} onChange={(e) => setShareCInput(e.target.value)} placeholder="30.0" className="font-bold text-slate-900" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Impressions</label>
                    <Input value={impCInput} onChange={(e) => setImpCInput(e.target.value)} placeholder="23800" className="font-bold text-slate-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {inputMode === "ctr" ? "CTR (%)" : "Clicks"}
                    </label>
                    <Input
                      value={inputMode === "ctr" ? ctrCInput : clicksCInput}
                      onChange={(e) => (inputMode === "ctr" ? setCtrCInput(e.target.value) : setClicksCInput(e.target.value))}
                      placeholder={inputMode === "ctr" ? "5.1" : "1210"}
                      className="font-bold text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Statistical Verdict Showcase */}
        {validationError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 flex items-center gap-2.5"
          >
            <FaExclamationTriangle className="shrink-0 text-red-500" />
            <span>{validationError}</span>
          </div>
        )}

        {results && (
          <div className="space-y-5">
            {/* Verdict Header Banner */}
            <div
              className={`p-6 rounded-2xl border shadow-sm ${
                results.verdict === "WINNER"
                  ?"bg-emerald-50 border-emerald-300"
                  : results.verdict === "TRENDING"
                  ?"bg-amber-50 border-amber-300"
                  :"bg-slate-50 border-slate-300"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <span className="p-3 rounded-xl bg-white shadow-2xs shrink-0 mt-0.5">
                    {results.verdict === "WINNER" ? (
                      <FaTrophy className="w-6 h-6 text-emerald-600" />
                    ) : results.verdict === "TRENDING" ? (
                      <FaExclamationTriangle className="w-6 h-6 text-amber-600" />
                    ) : (
                      <FaQuestionCircle className="w-6 h-6 text-slate-500" />
                    )}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                          results.verdict === "WINNER"
                            ? "bg-emerald-600 text-white"
                            : results.verdict === "TRENDING"
                            ? "bg-amber-600 text-white"
                            : "bg-slate-600 text-white"
                        }`}
                      >
                        {results.verdict === "WINNER"
                          ? "Statistically Significant Winner"
                          : results.verdict === "TRENDING"
                          ? "Trending Result (Need More Views)"
                          : "Inconclusive Difference"}
                      </span>
                      <span className="text-xs font-bold text-slate-600">
                        {results.confidence}% Statistical Confidence
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {results.verdict === "WINNER"
                        ? results.relativeLift > 0
                          ? `${results.winnerName} wins with +${results.relativeLift}% higher CTR than ${results.runnerUpName}`
                          : `${results.winnerName} wins with +${results.ctrDiff} percentage points higher CTR than ${results.runnerUpName}`
                        : results.verdict === "TRENDING"
                        ? `${results.winnerName} is currently leading ${results.runnerUpName}, but needs ~${results.impressionsRemaining.toLocaleString()} more impressions`
                        : "Neither thumbnail has a statistically detectable edge yet"}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                  <ShareResultCardButton
                    badgeText="Thumbnail A/B Significance"
                    headline={`${results.winnerName} (${results.confidence}% Conf.)`}
                    subtitle={`Bayesian Prob. Best: ${results.bayesianProbBest}% · p = ${results.pValue}`}
                    accent={results.verdict === "WINNER" ? "emerald" : "amber"}
                    filename="thumbnail-ab-significance.png"
                    buttonLabel="PNG Card"
                    metrics={[
                      { label: "Relative Lift", value: `+${results.relativeLift}%` },
                      { label: "Bayesian Prob.", value: `${results.bayesianProbBest}%` },
                      { label: "Extra / 100K", value: `+${results.extraViewsPer100k.toLocaleString()}` },
                    ]}
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-50 transition-colors shadow-2xs"
                  >
                    <FaCopy className="w-3.5 h-3.5" />
                    {copied ? "Copied Verdict!" : "Copy Report"}
                  </button>
                </div>
              </div>
            </div>

            {/* Metrics Breakdown Grid */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <span className="text-xs font-medium text-slate-500 block mb-1">Relative Lift</span>
                <span className="text-2xl font-extrabold text-purple-600">
                  {results.relativeLift > 0
                    ? `+${results.relativeLift}%`
                    : results.ctrDiff > 0
                      ? `+${results.ctrDiff} pts`
                      : "0%"}
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  vs {results.runnerUpName}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <span className="text-xs font-medium text-slate-500 block mb-1">Bayesian Prob. Best</span>
                <span className="text-2xl font-extrabold text-indigo-600">
                  {results.bayesianProbBest}%
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Chance leader is true winner
                </span>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <span className="text-xs font-medium text-slate-500 block mb-1">Extra Views / 100k</span>
                <span className="text-2xl font-extrabold text-emerald-600">
                  +{results.extraViewsPer100k.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Incremental viewers
                </span>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <span className="text-xs font-medium text-slate-500 block mb-1">
                  {includeVariantC ? "Adj. P-Value" : "P-Value"}
                </span>
                <span className="text-2xl font-extrabold text-slate-900">
                  {results.pValue}
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  {results.pValue < 0.05 ? "p < 0.05 (Rigorous)" : "p >= 0.05"}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <span className="text-xs font-medium text-slate-500 block mb-1">Days to 95% ETA</span>
                <span className="text-2xl font-extrabold text-sky-600">
                  {results.verdict === "WINNER"
                    ? "Done"
                    : results.daysTo95Pct > 0
                      ? `~${results.daysTo95Pct}d`
                      : "—"}
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  {results.sampleSizeNeededPerVariant.toLocaleString()} / variant
                </span>
              </div>
            </div>

            {/* Recommendations Advice */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <FaLightbulb className="text-amber-500 shrink-0" />
                Actionable Recommendation
              </p>
              <p>
                {results.verdict === "WINNER"
                  ? `Lock in "${results.winnerName}" as your permanent thumbnail immediately in YouTube Studio. The ${results.confidence}% confidence score confirms this isn't random variance.`
                  : results.verdict === "TRENDING"
                  ? `Keep the test running. You need approximately ${results.impressionsRemaining.toLocaleString()} more impressions per variant before declaring a permanent winner with 95% statistical confidence.`
                  : "Both thumbnails perform virtually identically. Pick the one that better represents your branding and overall video tone."}
              </p>
            </div>
          </div>
        )}
      </form>
    </ToolPageLayout>
  );
}
