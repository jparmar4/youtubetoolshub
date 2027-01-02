"use client";

import { useState, useMemo, useEffect } from "react";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { readClampedQueryNumber } from "@/lib/calculator-query";

function QuerySyncProfit({
  onApply,
  onApplyState,
}: {
  onApply: (profit: string) => void;
  onApplyState?: (stateCode: string) => void;
}) {
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const directProfit = readClampedQueryNumber(
      params,
      ["annualRevenue", "profit"],
      100,
      MAX_SEARCH_PROFIT,
    );
    const monthlyRev =
      directProfit === null
        ? readClampedQueryNumber(
            params,
            ["monthlyRevenue"],
            1,
            Math.floor(MAX_SEARCH_PROFIT / 12),
          )
        : null;
    const nextProfit =
      directProfit ??
      (monthlyRev !== null
        ? Math.min(MAX_SEARCH_PROFIT, Math.max(100, monthlyRev * 12))
        : null);

    const stateParam = params.get("state")?.trim().toUpperCase();
    const validState = stateParam && US_STATES[stateParam] ? stateParam : null;

    if (nextProfit === null && validState === null) return;

    void Promise.resolve().then(() => {
      if (nextProfit !== null) onApply(nextProfit.toString());
      if (validState !== null && onApplyState) onApplyState(validState);
    });
  }, [onApply, onApplyState]);
  return null;
}
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import MethodologyLinkBar from "@/components/tools/MethodologyLinkBar";
import ShareResultCard from "@/components/tools/ShareResultCard";
import { trackToolCompleted } from "@/lib/analytics";
import Link from "next/link";
import {
  IRS_2027_CONSTANTS,
  US_STATE_CREATOR_TAXES,
} from "@/data/usStateCreatorTaxes";
import {
  FaFileInvoiceDollar,
  FaBuilding,
  FaUserTie,
  FaCopy,
  FaCheck } from "react-icons/fa";

interface StateTaxRule {
  name: string;
  minFranchiseTax: number;
  note: string;
}

const US_STATES: Record<string, StateTaxRule> = Object.fromEntries([
  ...US_STATE_CREATOR_TAXES.map((state) => [
    state.stateCode,
    {
      name: state.stateName,
      minFranchiseTax: state.llcAnnualFee,
      note:
        state.taxStructure === "none"
          ? `0% state income tax; ${state.annualFeeSchedule}`
          : state.taxStructure === "capital-gains-only"
          ? `0% wage/business income tax; ${state.annualFeeSchedule}`
          : `${state.topIncomeTaxRate}% top state rate; ${state.annualFeeSchedule}`,
    },
  ]),
  ["OTHER", { name: "Other / Custom Benchmark", minFranchiseTax: 100, note: "Average state filing/annual fee" }],
]);

const MAX_SEARCH_PROFIT = 10_000_000;

/** Incremental state S-Corp entity-level surtax above what a disregarded LLC already pays */
const STATE_SCORP_ENTITY_SURTAX_RATE: Record<string, { rate: number; minExtra: number; label: string }> = {
  CA: { rate: 0.015, minExtra: 0, label: "CA 1.5% S-Corp Net Income Tax (above $800 base)" },
  DC: { rate: 0.0825, minExtra: 0, label: "DC 8.25% Corporate Franchise Tax (DC ignores S-Corp)" },
  TN: { rate: 0.065, minExtra: 0, label: "TN 6.5% Excise Tax on S-Corp Net Earnings" },
  IL: { rate: 0.015, minExtra: 0, label: "IL 1.5% Personal Property Replacement Tax" },
  NH: { rate: 0.075, minExtra: 0, label: "NH 7.5% Business Profits Tax" },
  NY: { rate: 0.0, minExtra: 25, label: "NY Fixed-Dollar Minimum S-Corp Fee (+NYC 8.85% if in NYC)" },
};

function computeSCorpTaxComparison(
  profit: number,
  clampedSalaryRatio: number,
  totalSCorpOverhead: number,
  stateCode = "OTHER",
) {
  const SS_CAP = IRS_2027_CONSTANTS.socialSecurityWageBase;
  const ADDL_MED_THRESHOLD = IRS_2027_CONSTANTS.additionalMedicareThresholdSingle;

  // --- LLC Sole Proprietorship Taxation (Disregarded Entity) ---
  const seEarnings = profit * 0.9235;
  const llcSocialSecurity = Math.min(seEarnings, SS_CAP) * 0.124;
  const llcMedicare = seEarnings * 0.029;
  const llcAddlMedicare = seEarnings > ADDL_MED_THRESHOLD ? (seEarnings - ADDL_MED_THRESHOLD) * 0.009 : 0;
  const llcTotalSeTax = llcSocialSecurity + llcMedicare + llcAddlMedicare;

  // --- S-Corporation Election (Form 2553) ---
  const w2Salary = Math.round(profit * clampedSalaryRatio);
  const shareholderDistribution = Math.max(0, profit - w2Salary);

  const scorpSocialSecurity = Math.min(w2Salary, SS_CAP) * 0.124;
  const scorpMedicare = w2Salary * 0.029;
  const scorpAddlMedicare = w2Salary > ADDL_MED_THRESHOLD ? (w2Salary - ADDL_MED_THRESHOLD) * 0.009 : 0;
  const scorpFicaTax = scorpSocialSecurity + scorpMedicare + scorpAddlMedicare;

  // Realistic federal income-tax offsets:
  // 1) W-2 wages reduce Section 199A QBI-eligible pass-through income (only distributions qualify for 20% QBI)
  // 2) Lower employer FICA deduction vs 1/2 SE-tax deduction (~22-24% marginal bracket)
  const marginalRate = profit > 190000 ? 0.32 : profit > 100000 ? 0.24 : 0.22;
  const llcQbi = Math.max(0, (profit - llcTotalSeTax * 0.5) * 0.2);
  const scorpQbi = Math.max(0, shareholderDistribution * 0.2);
  const qbiTaxOffset = Math.max(0, (llcQbi - scorpQbi) * marginalRate);
  const seDeductionOffset = Math.max(0, (llcTotalSeTax * 0.5 - scorpFicaTax * 0.5) * marginalRate);
  // Modest FUTA/SUTA payroll tax (~$420/yr typical single-owner W-2)
  const futaSutaCost = w2Salary > 0 ? 420 : 0;

  // Incremental state S-Corp entity-level surtax (excluding base LLC annual fee paid by BOTH entities)
  const surtax = STATE_SCORP_ENTITY_SURTAX_RATE[stateCode];
  const stateEntitySurtax = surtax
    ? Math.round(Math.max(surtax.minExtra, shareholderDistribution * surtax.rate))
    : 0;

  const grossTaxSavings = llcTotalSeTax - scorpFicaTax;
  const netAnnualSavings = Math.round(
    grossTaxSavings - totalSCorpOverhead - futaSutaCost - stateEntitySurtax - qbiTaxOffset - seDeductionOffset,
  );

  return {
    w2Salary,
    shareholderDistribution,
    llcTotalSeTax,
    scorpFicaTax,
    grossTaxSavings,
    stateEntitySurtax,
    qbiTaxOffset: Math.round(qbiTaxOffset),
    netAnnualSavings,
  };
}

function computeNetAnnualSavings(
  profit: number,
  clampedSalaryRatio: number,
  totalSCorpOverhead: number,
  stateCode = "OTHER",
): number {
  return computeSCorpTaxComparison(
    profit,
    clampedSalaryRatio,
    totalSCorpOverhead,
    stateCode,
  ).netAnnualSavings;
}

function findFirstProfitableInRange(
  loInit: number,
  hiInit: number,
  clampedSalaryRatio: number,
  totalSCorpOverhead: number,
  stateCode = "OTHER",
): number | null {
  if (loInit > hiInit) return null;

  let hi: number | null = null;
  for (let p = hiInit; p >= Math.max(loInit, hiInit - 25); p--) {
    if (computeNetAnnualSavings(p, clampedSalaryRatio, totalSCorpOverhead, stateCode) > 0) {
      hi = p;
      break;
    }
  }
  if (hi === null) return null;

  let lo = loInit;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (computeNetAnnualSavings(mid, clampedSalaryRatio, totalSCorpOverhead, stateCode) > 0) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }

  let best = lo;
  for (let p = Math.max(loInit, lo - 25); p < lo; p++) {
    if (computeNetAnnualSavings(p, clampedSalaryRatio, totalSCorpOverhead, stateCode) > 0) {
      best = p;
      break;
    }
  }
  return best;
}

function findBreakEvenProfit(
  clampedSalaryRatio: number,
  totalSCorpOverhead: number,
  stateCode = "OTHER",
): number | null {
  const SS_CAP = IRS_2027_CONSTANTS.socialSecurityWageBase;
  const p1 = Math.min(MAX_SEARCH_PROFIT, Math.floor(SS_CAP / 0.9235));
  const seg1 = findFirstProfitableInRange(
    1,
    p1,
    clampedSalaryRatio,
    totalSCorpOverhead,
    stateCode,
  );
  if (seg1 !== null) return seg1;

  const p2 = Math.min(MAX_SEARCH_PROFIT, Math.ceil(SS_CAP / clampedSalaryRatio));
  return findFirstProfitableInRange(
    p2,
    MAX_SEARCH_PROFIT,
    clampedSalaryRatio,
    totalSCorpOverhead,
    stateCode,
  );
}

export default function LLCvsSCorpCalculator(props: {
  initialStateCode?: string;
  initialNetProfit?: string;
}) {
  const initialStateCode = props?.initialStateCode ?? "CA";
  const initialNetProfit = props?.initialNetProfit ?? "120000";
  const normalizedInitialCode = US_STATES[initialStateCode.toUpperCase()]
    ? initialStateCode.toUpperCase()
    : "CA";
  const [netProfitInput, setNetProfitInput] = useState<string>(initialNetProfit);
  const [salaryPercent, setSalaryPercent] = useState<string>("50");
  const [complianceOverhead, setComplianceOverhead] = useState<string>("1800");
  const [selectedState, setSelectedState] = useState<string>(normalizedInitialCode);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string>("");

  const calculations = useMemo(() => {
    const profit = parseCalculatorInput(netProfitInput);
    const rawSalaryPct = parseCalculatorInput(salaryPercent);
    const overhead = parseCalculatorInput(complianceOverhead);
    if (
      netProfitInput.trim() === "" ||
      !Number.isFinite(profit) ||
      profit <= 0 ||
      salaryPercent.trim() === "" ||
      !Number.isFinite(rawSalaryPct) ||
      rawSalaryPct <= 0 ||
      !Number.isFinite(overhead) ||
      overhead < 0
    ) {
      return null;
    }

    const validOverhead = overhead;
    const stateRule = US_STATES[selectedState] || US_STATES.OTHER;
    const isSalaryClamped = rawSalaryPct < 30 || rawSalaryPct > 85;
    const clampedSalaryRatio = Math.min(0.85, Math.max(0.3, rawSalaryPct / 100));
    // Base LLC franchise fee is paid by BOTH a default LLC and an S-Corp, so only
    // incremental payroll/CPA compliance overhead + state S-Corp entity surtaxes count against S-Corp savings.
    const totalSCorpOverhead = validOverhead;

    const {
      w2Salary,
      shareholderDistribution,
      llcTotalSeTax,
      scorpFicaTax,
      grossTaxSavings,
      netAnnualSavings,
    } = computeSCorpTaxComparison(profit, clampedSalaryRatio, totalSCorpOverhead, selectedState);

    const initialBreakEven = findBreakEvenProfit(clampedSalaryRatio, totalSCorpOverhead, selectedState);
    const SS_CAP = IRS_2027_CONSTANTS.socialSecurityWageBase;
    const p2 = Math.min(MAX_SEARCH_PROFIT, Math.ceil(SS_CAP / clampedSalaryRatio));
    const breakEvenProfit =
      netAnnualSavings <= 0 &&
      initialBreakEven !== null &&
      profit >= initialBreakEven
        ? findFirstProfitableInRange(
            Math.max(p2, Math.ceil(profit) + 1),
            MAX_SEARCH_PROFIT,
            clampedSalaryRatio,
            totalSCorpOverhead
          )
        : initialBreakEven;

    return {
      profit,
      w2Salary,
      shareholderDistribution,
      isSalaryClamped,
      llcTotalSeTax: Math.round(llcTotalSeTax),
      scorpFicaTax: Math.round(scorpFicaTax),
      grossTaxSavings: Math.round(grossTaxSavings),
      totalSCorpOverhead: Math.round(totalSCorpOverhead),
      netAnnualSavings,
      breakEvenProfit,
      isProfitable: netAnnualSavings > 0,
      stateRule };
  }, [netProfitInput, salaryPercent, complianceOverhead, selectedState]);

  return (
    <ToolPageLayout
      title="YouTube LLC vs S-Corp Tax Savings Calculator"
      slug="youtube-llc-vs-s-corp-tax-savings-calculator"
      description="Compare IRS Self-Employment taxes vs S-Corp shareholder distributions to calculate your exact creator tax savings."
    >
      <QuerySyncProfit onApply={setNetProfitInput} onApplyState={setSelectedState} />
      <div className="space-y-8">
        {/* Top Header Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 text-xs font-black text-purple-800">
                <FaFileInvoiceDollar /> Full-Time Creator FinTech Guide (IRS Form 2553)
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                Should You Elect S-Corp Status for Your YouTube Business?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                As a sole-proprietor LLC, you pay a steep 15.3% Self-Employment tax on 100% of your AdSense, sponsorship, and affiliate profits. With an S-Corp, you only pay FICA on your salary.
              </p>
            </div>
            <Link
              href="/tools/youtube-tax-deduction-calculator"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-blue-700 transition-all"
            >
              <span>Creator Write-Offs Tool →</span>
            </Link>
          </div>
        </div>

        {/* Input Parameters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Creator Profit Benchmarks:</span>
            {["75000", "120000", "200000", "350000", "500000"].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setNetProfitInput(val);
                  trackToolCompleted({
                    tool_slug: "youtube-llc-vs-s-corp-tax-savings-calculator",
                    country: "US",
                  });
                }}
                className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                  netProfitInput === val
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400"
                }`}
              >
                ${(parseInt(val, 10) / 1000).toLocaleString()}K
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Annual Creator Net Profit ($)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={netProfitInput}
                onChange={(e) => setNetProfitInput(e.target.value)}
                placeholder="e.g. 120000"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Gross revenue minus gear, editor &amp; software expenses.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                W-2 Reasonable Salary Ratio (%)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={salaryPercent}
                onChange={(e) => setSalaryPercent(e.target.value)}
                placeholder="e.g. 50"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                IRS requires reasonable pay (typically 40%–60% for creators).
              </p>
              {calculations?.isSalaryClamped && (
                <p role="status" className="mt-1 text-[11px] font-semibold text-amber-700">
                  Reasonable salary ratio is clamped between 30% and 85% for S-Corp modeling.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Annual S-Corp CPA &amp; Payroll Cost
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={complianceOverhead}
                onChange={(e) => setComplianceOverhead(e.target.value)}
                placeholder="e.g. 1800"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Gusto ($480/yr) + Form 1120-S corporate tax return ($1,200).
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                State of Residence
              </label>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800"
              >
                {Object.entries(US_STATES).map(([code, s]) => (
                  <option key={code} value={code}>
                    {s.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {US_STATES[selectedState]?.note}
              </p>
            </div>
          </div>
        </div>

        {/* Calculations Display */}
        {!calculations && (
          <p role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            Enter valid positive numbers for Annual Creator Net Profit and W-2 Salary Ratio, plus a non-negative CPA &amp; Payroll Cost.
          </p>
        )}
        {calculations && (
          <div className="space-y-6">
            {/* Big Headline Summary Box */}
            <div
              className={`rounded-2xl border p-6 text-center shadow-sm transition-all bg-white ${
                calculations.isProfitable
                  ?"border-emerald-300"
                  :"border-amber-300"
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Annual Creator Take-Home Decision
              </span>
              <div
                className={`mt-2 text-4xl sm:text-5xl font-black font-outfit tabular-nums ${
                  calculations.isProfitable
                    ?"text-emerald-700"
                    :"text-amber-700"
                }`}
              >
                {calculations.isProfitable
                  ? `+$${calculations.netAnnualSavings.toLocaleString()}/yr Saved`
                  : `Stay Default LLC (Save $${Math.abs(calculations.netAnnualSavings).toLocaleString()})`}
              </div>
              <p className="mt-2 text-sm text-slate-700 max-w-xl mx-auto">
                {calculations.isProfitable
                  ? `By electing S-Corporation tax status with IRS Form 2553, you pocket an estimated $${calculations.netAnnualSavings.toLocaleString()} extra in cash after paying for Gusto payroll and CPA tax filing.`
                  : calculations.breakEvenProfit !== null
                  ? `At your current profit of $${calculations.profit.toLocaleString()}, S-Corporation overhead ($${calculations.totalSCorpOverhead.toLocaleString()}) exceeds the self-employment tax savings. We recommend waiting until you reach $${calculations.breakEvenProfit.toLocaleString()}/year in profit.`
                  : `At your current profit of $${calculations.profit.toLocaleString()}, S-Corporation overhead ($${calculations.totalSCorpOverhead.toLocaleString()}) exceeds the self-employment tax savings. S-Corp rarely breaks even at this salary ratio and overhead.`}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setCopyError("");
                    const breakEvenLine =
                      calculations.breakEvenProfit !== null
                        ? `~$${calculations.breakEvenProfit.toLocaleString()}`
                        : "Not reached up to $10,000,000 at this salary ratio & overhead";
                    const summary = `YouTube LLC vs S-Corp Tax Analysis (${calculations.stateRule.name})\n• Net Profit: $${calculations.profit.toLocaleString()}\n• Standard LLC SE Tax: $${calculations.llcTotalSeTax.toLocaleString()}\n• S-Corp W-2 Salary: $${calculations.w2Salary.toLocaleString()} (FICA Tax: $${calculations.scorpFicaTax.toLocaleString()})\n• Shareholder Distribution: $${calculations.shareholderDistribution.toLocaleString()}\n• Compliance + State Overhead: $${calculations.totalSCorpOverhead.toLocaleString()}\n• Net Annual Savings: ${calculations.isProfitable ? `+$${calculations.netAnnualSavings.toLocaleString()}` : `-$${Math.abs(calculations.netAnnualSavings).toLocaleString()}`}/yr\n• Break-Even Profit: ${breakEvenLine}\nSource: https://www.youtubetoolshub.com/tools/youtube-llc-vs-s-corp-tax-savings-calculator`;
                    try {
                      await navigator.clipboard.writeText(summary);
                      setCopiedSummary(true);
                      setTimeout(() => setCopiedSummary(false), 2500);
                      trackToolCompleted({
                        tool_slug: "youtube-llc-vs-s-corp-tax-savings-calculator",
                        country: "US",
                      });
                    } catch {
                      setCopiedSummary(false);
                      setCopyError("Could not copy CPA summary. Please copy the breakdown numbers manually.");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white transition-all shadow-xs"
                >
                  {copiedSummary ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                  <span>{copiedSummary ? "CPA Summary Copied!" : "Copy CPA Summary"}</span>
                </button>
                <Link
                  href="/tools/youtube-adsense-fee-calculator"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors"
                >
                  <span>Audit AdSense Wire Fees →</span>
                </Link>
              </div>
              {copyError && (
                <p role="alert" className="mt-2 text-xs font-medium text-amber-800">
                  {copyError}
                </p>
              )}
            </div>

            {/* Side-by-Side Comparison Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Option 1: Standard LLC Sole Proprietorship */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2 text-slate-800 font-black text-lg mb-4">
                  <FaBuilding className="text-slate-500" />
                  <span>Standard LLC (Disregarded Entity)</span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Net Business Profit</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ${calculations.profit.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Profit Subject to 15.3% SE Tax</span>
                    <span className="font-bold text-rose-600 tabular-nums">
                      100% (${Math.round(calculations.profit * 0.9235).toLocaleString()})
                    </span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Total Self-Employment Tax</span>
                    <span className="font-bold text-rose-600 tabular-nums">
                      ${calculations.llcTotalSeTax.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Corporate Compliance Cost</span>
                    <span className="font-bold text-emerald-700 tabular-nums">$0 (Schedule C)</span>
                  </div>
                </div>

                <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  ⚠️ <strong>The SE Tax Trap:</strong> Every single dollar from AdSense or brand deals is hit with 15.3% Social Security &amp; Medicare taxes before income taxes even begin.
                </div>
              </div>

              {/* Option 2: S-Corporation Election */}
              <div className="rounded-2xl border-2 border-purple-700 bg-white p-6 shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 text-slate-900 font-black text-lg">
                    <FaUserTie className="text-purple-700" />
                    <span>S-Corp Election (Form 2553)</span>
                  </div>
                  <span className="rounded-full bg-purple-700 px-2.5 py-0.5 text-[11px] font-bold text-white uppercase">
                    Tax Optimizer
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">W-2 Reasonable Salary (FICA)</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ${calculations.w2Salary.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Shareholder Distribution (0% SE Tax)</span>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      ${calculations.shareholderDistribution.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Total FICA Payroll Tax</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ${calculations.scorpFicaTax.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Gusto &amp; CPA Overhead</span>
                    <span className="font-bold text-slate-700 tabular-nums">
                      -${calculations.totalSCorpOverhead.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  ✨ <strong>The S-Corp Advantage:</strong> Your ${calculations.shareholderDistribution.toLocaleString()} distribution avoids 15.3% SE tax completely, saving you ${calculations.grossTaxSavings.toLocaleString()} in raw tax liability!
                </div>
              </div>
            </div>

            <ShareResultCard
              toolSlug="youtube-llc-vs-s-corp-tax-savings-calculator"
              calculatorTitle="YouTube LLC vs S-Corp Tax Calculator"
              badgeText={`${calculations.stateRule.name} · IRS Form 2553`}
              accent="blue"
              primaryMetric={{
                label: calculations.isProfitable
                  ? "Annual S-Corp Net Savings"
                  : "Annual LLC Comparison",
                value: calculations.isProfitable
                  ? `+$${calculations.netAnnualSavings.toLocaleString()}/yr`
                  : `-$${Math.abs(calculations.netAnnualSavings).toLocaleString()}/yr`,
              }}
              supportingMetrics={[
                {
                  label: "Net Business Profit",
                  value: `$${calculations.profit.toLocaleString()}`,
                },
                {
                  label: "Standard LLC SE Tax",
                  value: `$${calculations.llcTotalSeTax.toLocaleString()}`,
                },
                {
                  label: "S-Corp FICA Tax",
                  value: `$${calculations.scorpFicaTax.toLocaleString()}`,
                },
              ]}
              shareParams={{
                annualRevenue: Math.round(calculations.profit),
                state: selectedState,
              }}
            />

            <MethodologyLinkBar context="2026 IRS 15.3% Self-Employment tax (92.35% net factor, $184,500 SS wage base), Form 2553 S-Corp payroll splits, and 51 state entity fees" />

            {/* S-Corp Educational Checklist */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                IRS Guidelines for Full-Time YouTube Creators
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 leading-relaxed">
                <div>
                  <h4 className="font-bold text-slate-800 mb-1">
                    1. The Reasonable Salary Rule
                  </h4>
                  <p>
                    The IRS requires S-Corp shareholder-employees to pay themselves a fair market salary based on their duties. For YouTubers, 40%–50% of net profits is common practice among CPAs.
                  </p>
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 mb-1">
                    2. Automated Payroll (Gusto)
                  </h4>
                  <p>
                    You cannot just write yourself a personal check for salary. You must run official W-2 payroll with federal/state tax withholdings using software like Gusto or OnPay.
                  </p>
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 mb-1">
                    3. Corporate Tax Return (Form 1120-S)
                  </h4>
                  <p>
                    S-Corps file their own informational return by March 15th each year and issue you a Schedule K-1, which flows through to your personal Form 1040.
                  </p>
                </div>
              </div>
            </div>

            {/* International Creator Payout Callout */}
            <InternationalPayoutCallout monthlyUsdEstimate={calculations.profit / 12} />
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
