"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { formatMoneyRounded } from "@/lib/currency-data";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import {
  FaUniversity,
  FaCheckCircle,
  FaCopy,
  FaCheck } from "react-icons/fa";

interface CountryFeeProfile {
  id: string;
  name: string;
  currency: string;
  currencyCode: string;
  countrySlug: string;
  w8benRate: number; // Treaty withholding % on US-viewer revenue share
  avgWireFeeUsd: number;
  bankFxMarkupPercent: number; // Traditional bank FX markup %
  wiseFxMarkupPercent: number; // Transparent multi-currency FX fee %
}

const COUNTRY_PROFILES: CountryFeeProfile[] = [
  { id: "uk", name: "United Kingdom (GBP)", currency: "£", currencyCode: "GBP", countrySlug: "uk", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 3.2, wiseFxMarkupPercent: 0.42 },
  { id: "canada", name: "Canada (CAD) — 0% Other / 10% Motion Picture", currency: "CA$", currencyCode: "CAD", countrySlug: "canada", w8benRate: 10, avgWireFeeUsd: 15, bankFxMarkupPercent: 3.0, wiseFxMarkupPercent: 0.45 },
  { id: "australia", name: "Australia (AUD) — 5% US Royalty Treaty", currency: "AU$", currencyCode: "AUD", countrySlug: "australia", w8benRate: 5, avgWireFeeUsd: 20, bankFxMarkupPercent: 3.4, wiseFxMarkupPercent: 0.45 },
  { id: "switzerland", name: "Switzerland (CHF)", currency: "CHF", currencyCode: "CHF", countrySlug: "switzerland", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 2.9, wiseFxMarkupPercent: 0.42 },
  { id: "germany", name: "Germany / EU (EUR)", currency: "€", currencyCode: "EUR", countrySlug: "germany", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 2.8, wiseFxMarkupPercent: 0.40 },
  { id: "netherlands", name: "Netherlands / EU (EUR)", currency: "€", currencyCode: "EUR", countrySlug: "netherlands", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 2.8, wiseFxMarkupPercent: 0.40 },
  { id: "france", name: "France / EU (EUR)", currency: "€", currencyCode: "EUR", countrySlug: "france", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 2.9, wiseFxMarkupPercent: 0.40 },
  { id: "norway", name: "Norway (NOK)", currency: "NOK", currencyCode: "NOK", countrySlug: "norway", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 3.1, wiseFxMarkupPercent: 0.45 },
  { id: "sweden", name: "Sweden (SEK)", currency: "SEK", currencyCode: "SEK", countrySlug: "sweden", w8benRate: 0, avgWireFeeUsd: 20, bankFxMarkupPercent: 3.1, wiseFxMarkupPercent: 0.45 },
  { id: "new-zealand", name: "New Zealand (NZD)", currency: "NZ$", currencyCode: "NZD", countrySlug: "new-zealand", w8benRate: 10, avgWireFeeUsd: 22, bankFxMarkupPercent: 3.5, wiseFxMarkupPercent: 0.48 },
  { id: "singapore", name: "Singapore (SGD)", currency: "S$", currencyCode: "SGD", countrySlug: "singapore", w8benRate: 30, avgWireFeeUsd: 22, bankFxMarkupPercent: 3.2, wiseFxMarkupPercent: 0.45 },
  { id: "uae", name: "United Arab Emirates (AED)", currency: "AED", currencyCode: "AED", countrySlug: "uae", w8benRate: 30, avgWireFeeUsd: 25, bankFxMarkupPercent: 3.4, wiseFxMarkupPercent: 0.50 },
  { id: "japan", name: "Japan (JPY)", currency: "¥", currencyCode: "JPY", countrySlug: "japan", w8benRate: 0, avgWireFeeUsd: 22, bankFxMarkupPercent: 3.0, wiseFxMarkupPercent: 0.45 },
  { id: "south-korea", name: "South Korea (KRW)", currency: "₩", currencyCode: "KRW", countrySlug: "south-korea", w8benRate: 10, avgWireFeeUsd: 22, bankFxMarkupPercent: 3.2, wiseFxMarkupPercent: 0.48 },
  { id: "poland", name: "Poland (PLN)", currency: "zł", currencyCode: "PLN", countrySlug: "poland", w8benRate: 10, avgWireFeeUsd: 20, bankFxMarkupPercent: 3.4, wiseFxMarkupPercent: 0.50 },
  { id: "india", name: "India (INR)", currency: "₹", currencyCode: "INR", countrySlug: "india", w8benRate: 15, avgWireFeeUsd: 25, bankFxMarkupPercent: 3.8, wiseFxMarkupPercent: 0.55 },
  { id: "philippines", name: "Philippines (PHP)", currency: "₱", currencyCode: "PHP", countrySlug: "philippines", w8benRate: 15, avgWireFeeUsd: 25, bankFxMarkupPercent: 4.2, wiseFxMarkupPercent: 0.65 },
  { id: "brazil", name: "Brazil (BRL) — 30% (No US Tax Treaty)", currency: "R$", currencyCode: "BRL", countrySlug: "brazil", w8benRate: 30, avgWireFeeUsd: 30, bankFxMarkupPercent: 4.5, wiseFxMarkupPercent: 0.70 },
  { id: "mexico", name: "Mexico (MXN)", currency: "MX$", currencyCode: "MXN", countrySlug: "mexico", w8benRate: 10, avgWireFeeUsd: 25, bankFxMarkupPercent: 4.0, wiseFxMarkupPercent: 0.58 },
  { id: "other", name: "Other Global Countries (SWIFT Wire)", currency: "$", currencyCode: "USD", countrySlug: "", w8benRate: 15, avgWireFeeUsd: 30, bankFxMarkupPercent: 4.0, wiseFxMarkupPercent: 0.60 },
];

export default function AdSenseFeeCalculator() {
  const [monthlyEarnings, setMonthlyEarnings] = useState<string>("3000");
  const [selectedCountry, setSelectedCountry] = useState<string>("uk");
  const [usViewerPercent, setUsViewerPercent] = useState<string>("45");
  const [hasFiledW8Ben, setHasFiledW8Ben] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string>("");

  const results = useMemo(() => {
    const parsedGross = parseCalculatorInput(monthlyEarnings);
    if (monthlyEarnings.trim() === "" || !Number.isFinite(parsedGross) || parsedGross <= 0) {
      return null;
    }

    const grossMonthly = parsedGross;
    const country = COUNTRY_PROFILES.find((c) => c.id === selectedCountry) || COUNTRY_PROFILES[0];
    const parsedUs = parseCalculatorInput(usViewerPercent);
    const isUsEmpty = usViewerPercent.trim() === "";
    const isUsInvalid = !isUsEmpty && (!Number.isFinite(parsedUs) || parsedUs < 0 || parsedUs > 100);
    const usPercent = isUsEmpty || !Number.isFinite(parsedUs)
      ? 45
      : Math.min(100, Math.max(0, parsedUs));
    const usRatio = usPercent / 100;

    // 1. US Withholding Tax:
    // Filed W-8BEN: treaty rate applies ONLY to US-viewer revenue share.
    // Unfiled W-8BEN: IRS 24% worldwide backup withholding applies to 100% of global YouTube revenue!
    const usRevenue = grossMonthly * usRatio;
    const usWithholdingMonthly = hasFiledW8Ben
      ? usRevenue * (country.w8benRate / 100)
      : grossMonthly * 0.24;

    const postTaxMonthly = Math.max(0, grossMonthly - usWithholdingMonthly);

    // 2. Traditional Bank Wire Losses:
    // Fixed Intermediary & Inward Wire Fee ($15 - $30)
    const fixedWireFee = postTaxMonthly > 0 ? country.avgWireFeeUsd : 0;
    const wireFeeExceedsPayout = postTaxMonthly > 0 && postTaxMonthly <= fixedWireFee;
    // Hidden FX Spread on remaining payout after wire fee (clamped at $0)
    const feeSubjectAmount = Math.max(0, postTaxMonthly - fixedWireFee);
    const bankFxSpread = feeSubjectAmount * (country.bankFxMarkupPercent / 100);
    const traditionalNetMonthly = Math.max(0, postTaxMonthly - fixedWireFee - bankFxSpread);
    const totalTraditionalLossMonthly = Math.max(0, postTaxMonthly - traditionalNetMonthly);

    // 3. Multi-Currency Business Account (Wise / Relay / Mercury):
    // Zero wire receiving fee for USD ACH + transparent mid-market FX fee
    const modernFxSpread = postTaxMonthly * (country.wiseFxMarkupPercent / 100);
    const modernNetMonthly = Math.max(0, postTaxMonthly - modernFxSpread);

    const monthlySavings = Math.max(0, modernNetMonthly - traditionalNetMonthly);
    const annualSavings = monthlySavings * 12;

    return {
      grossMonthly,
      usPercent,
      isUsInvalid,
      usWithholdingMonthly: Math.round(usWithholdingMonthly),
      fixedWireFee,
      wireFeeExceedsPayout,
      postTaxMonthly: Math.round(postTaxMonthly),
      bankFxSpread: Math.round(bankFxSpread),
      totalTraditionalLossMonthly: Math.round(totalTraditionalLossMonthly),
      traditionalNetMonthly: Math.round(traditionalNetMonthly),
      modernNetMonthly: Math.round(modernNetMonthly),
      monthlySavings: Math.round(monthlySavings),
      annualSavings: Math.round(annualSavings),
      country };
  }, [monthlyEarnings, selectedCountry, usViewerPercent, hasFiledW8Ben]);

  const handleCopyBreakdown = async () => {
    if (!results) return;
    setCopyError("");
    const report = `💳 YouTube AdSense Bank Fee & Payout Audit (YouTube Tools Hub)
---------------------------------------------------------------
• Gross AdSense Earnings: $${results.grossMonthly.toLocaleString()}/mo
• Country Profile: ${results.country.name}
• Estimated US Audience Share: ${results.usPercent}%
${results.usWithholdingMonthly > 0 ? `• US Withholding Tax (W-8BEN): -$${results.usWithholdingMonthly.toLocaleString()}/mo
` : ''}• SWIFT Intermediary Wire Deductions: -$${results.fixedWireFee}/mo
• Bank Hidden FX Spread (${results.country.bankFxMarkupPercent}%): -$${results.bankFxSpread.toLocaleString()}/mo
---------------------------------------------------------------
• Traditional Bank Net Payout: ~$${results.traditionalNetMonthly.toLocaleString()}/mo
• Multi-Currency Account Net: ~$${results.modernNetMonthly.toLocaleString()}/mo
• Recoverable Annual Leakage: +$${results.annualSavings.toLocaleString()} / year

Audited with: https://www.youtubetoolshub.com/tools/youtube-adsense-fee-calculator`;

    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyError("Could not copy report. Please copy the payout numbers manually.");
    }
  };

  return (
    <ToolPageLayout
      title="YouTube AdSense Wire Transfer Fee & Creator Banking Calculator"
      slug="youtube-adsense-fee-calculator"
      description="Calculate hidden bank wire fees, FX currency conversion markups, and W-8BEN tax deductions on international YouTube AdSense payouts."
    >
      <div className="space-y-8">
        {/* Header Alert */}
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/80 via-white to-teal-50/60 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                <FaUniversity /> International Creator Payout Audit
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                YouTube AdSense Wire Fee &amp; FX Spread Calculator
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Uncover the hidden 3% to 5% foreign exchange spread and intermediary SWIFT wire deductions your bank charges on Google AdSense payouts.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-100 text-indigo-800 rounded-lg">
                High-CPC Fintech Model
              </span>
            </div>
          </div>
        </div>

        {/* Inputs & Calculation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls Panel */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Monthly YouTube AdSense Payout (USD)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-bold">$</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={monthlyEarnings}
                  onChange={(e) => setMonthlyEarnings(e.target.value)}
                  className="pl-8 text-lg font-bold"
                  placeholder="3000 or 3k"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Your Payout Receiving Country
              </label>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {COUNTRY_PROFILES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Estimated % of Views from United States
              </label>
              <div className="relative">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={usViewerPercent}
                  onChange={(e) => setUsViewerPercent(e.target.value)}
                  className="pr-8 text-base font-semibold"
                  placeholder="45"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-bold">%</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Google withholding tax (W-8BEN) applies strictly to income generated from viewers located in the US—unless you forget to file Form W-8BEN, which triggers 24% worldwide backup withholding.
              </p>
              {results?.isUsInvalid && (
                <p role="status" className="text-xs font-semibold text-amber-700 mt-1">
                  Enter a US view percentage between 0 and 100 ({results.usPercent}% applied until valid).
                </p>
              )}
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">
                Google AdSense Tax Form (W-8BEN) Filing Status
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setHasFiledW8Ben(true)}
                  className={`cursor-pointer flex-1 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    hasFiledW8Ben
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  W-8BEN Filed (Treaty Rate)
                </button>
                <button
                  type="button"
                  onClick={() => setHasFiledW8Ben(false)}
                  className={`cursor-pointer flex-1 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    !hasFiledW8Ben
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  Unfiled (24% Worldwide Cut!)
                </button>
              </div>
            </div>
          </div>

          {/* Results Summary Card */}
          <div className="lg:col-span-6 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 text-white shadow-lg flex flex-col justify-between space-y-6">
            {!results ? (
              <div className="my-auto rounded-xl bg-white/10 border border-amber-400/40 p-5 text-center">
                <p role="status" className="text-sm font-semibold text-amber-200">
                  Enter a valid monthly AdSense payout greater than $0 (such as 3000 or 3k) to audit wire fees and FX spread.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Hidden Banking Cost Audit
                  </span>

                  <div className="mt-4 p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10">
                    <p className="text-xs text-slate-300">You Can Recover Annually:</p>
                    <p className="text-4xl font-black text-emerald-400 mt-1">
                      +${results.annualSavings.toLocaleString()} / yr
                    </p>
                    {results.country.currencyCode !== "USD" && (
                      <p className="text-xs font-semibold text-emerald-200 mt-1">
                        Approx. {formatMoneyRounded(results.annualSavings, results.country.currencyCode)} / year in {results.country.currencyCode}
                      </p>
                    )}
                    <p className="text-xs text-slate-300 mt-1">
                      By switching from traditional SWIFT bank wires to modern multi-currency creator accounts.
                    </p>
                  </div>

                  {results.wireFeeExceedsPayout && (
                    <div role="status" className="mt-4 rounded-xl border border-amber-400/50 bg-amber-500/15 p-3 text-xs text-amber-200">
                      <strong>Wire Fee Exceeds Payout:</strong> Your post-tax payout (${results.postTaxMonthly.toLocaleString()}) is less than or equal to the ${results.fixedWireFee} SWIFT wire fee, leaving $0 net after traditional bank wire deductions.
                    </div>
                  )}

                  {/* Monthly Breakdown */}
                  <div className="mt-5 space-y-2.5 text-xs sm:text-sm divide-y divide-white/10">
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-300">Gross Monthly AdSense:</span>
                      <span className="font-bold text-white">${results.grossMonthly.toLocaleString()}</span>
                    </div>
                    {results.usWithholdingMonthly > 0 && (
                      <div className="flex justify-between pt-2 text-rose-300">
                        <span>US W-8BEN Tax Withholding:</span>
                        <span className="font-bold">-${results.usWithholdingMonthly.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 text-amber-300">
                      <span>SWIFT Intermediary Wire Fee:</span>
                      <span className="font-bold">-${results.fixedWireFee}</span>
                    </div>
                    <div className="flex justify-between pt-2 text-amber-300">
                      <span>Bank Hidden FX Spread ({results.country.bankFxMarkupPercent}%):</span>
                      <span className="font-bold">-${results.bankFxSpread.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between pt-2 font-bold text-white text-base">
                      <span>Traditional Bank Net Received:</span>
                      <span>~${results.traditionalNetMonthly.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between pt-2 font-bold text-emerald-400 text-base">
                      <span>Multi-Currency Account Net:</span>
                      <span>~${results.modernNetMonthly.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Copy Payout Audit & Share PNG Card */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyBreakdown}
                      className="cursor-pointer flex-1 py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white transition-all shadow-md shadow-emerald-600/30"
                    >
                      {copied ? (
                        <>
                          <FaCheck className="text-emerald-200" />
                          <span>Payout Audit Copied!</span>
                        </>
                      ) : (
                        <>
                          <FaCopy />
                          <span>Copy Payout Audit</span>
                        </>
                      )}
                    </button>
                    <ShareResultCardButton
                      badgeText="International AdSense Fee Audit"
                      headline={`Recover +$${results.annualSavings.toLocaleString()}/yr in FX & Wire Fees`}
                      subtitle={`${results.country.name} · ${hasFiledW8Ben ? `W-8BEN Filed (${results.country.w8benRate}%)` : "Unfiled W-8BEN (24% Global Cut)"}`}
                      accent="emerald"
                      filename="adsense-wire-fee-audit.png"
                      buttonLabel="Share PNG"
                      metrics={[
                        { label: "Bank Net / Mo", value: `$${results.traditionalNetMonthly.toLocaleString()}` },
                        { label: "Multi-Currency Net", value: `$${results.modernNetMonthly.toLocaleString()}` },
                        { label: "Annual Savings", value: `+$${results.annualSavings.toLocaleString()}` },
                      ]}
                    />
                  </div>
                  {copyError && (
                    <p role="alert" className="text-xs text-amber-300 text-center">
                      {copyError}
                    </p>
                  )}
                </div>

                <div className="bg-white/5 border border-white/10 p-3.5 rounded-xl text-xs text-slate-300">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5 mb-1">
                    <FaCheckCircle /> Creator Banking Pro-Tip:
                  </span>
                  Avoid direct USD wire transfers into non-USD accounts. Link an ACH multi-currency routing number (such as Wise or Relay) to AdSense to receive USD at zero fee, then convert at mid-market spot rates.
                  <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap gap-3">
                    <Link
                      href={results.country.countrySlug ? `/tools/youtube-earnings-calculator/${results.country.countrySlug}` : "/tools/youtube-earnings-calculator"}
                      className="font-bold text-emerald-300 hover:text-emerald-200 underline"
                    >
                      Model {results.country.name.split(" (")[0]} YouTube RPM →
                    </Link>
                    <Link
                      href="/tools/youtube-tax-deduction-calculator"
                      className="font-bold text-slate-200 hover:text-white underline"
                    >
                      Tax Write-Offs →
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
