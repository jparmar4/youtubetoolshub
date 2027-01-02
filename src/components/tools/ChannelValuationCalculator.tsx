"use client";

import { useState, useMemo, useEffect } from "react";
import { parseCalculatorInput } from "@/lib/calculator-input";
import {
    readClampedQueryNumber,
    resolveFinanceCurrencyFromCountry,
} from "@/lib/calculator-query";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ShareResultCard from "@/components/tools/ShareResultCard";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { trackToolCompleted } from "@/lib/analytics";
import { Input } from "@/components/ui/Input";
import { 
    FaCoins, FaCheckCircle, FaExchangeAlt, FaLightbulb 
} from "react-icons/fa";

function QuerySyncValuation({
    onApply,
    onApplyCurrency,
}: {
    onApply: (monthlyNet: string) => void;
    onApplyCurrency: (currency: Currency) => void;
}) {
    useEffect(() => {
        if (typeof window === "undefined" || !window.location.search) return;
        const params = new URLSearchParams(window.location.search);
        const directMonthly = readClampedQueryNumber(
            params,
            ["monthlyRevenue", "monthlyNet", "monthly"],
            1,
            100_000_000,
        );
        const annualRev =
            directMonthly === null
                ? readClampedQueryNumber(params, ["annualRevenue"], 12, 1_000_000_000)
                : null;
        const nextMonthly =
            directMonthly ?? (annualRev !== null ? Math.max(1, Math.round(annualRev / 12)) : null);
        const nextCurrency = resolveFinanceCurrencyFromCountry(params.get("country"));

        if (nextMonthly === null && nextCurrency === null) return;

        void Promise.resolve().then(() => {
            if (nextMonthly !== null) {
                onApply(nextMonthly.toString());
            }
            if (nextCurrency !== null && nextCurrency in CURRENCY_MAP) {
                onApplyCurrency(nextCurrency as Currency);
            }
        });
    }, [onApply, onApplyCurrency]);
    return null;
}

type Currency =
    | "USD"
    | "EUR"
    | "GBP"
    | "CAD"
    | "AUD"
    | "CHF"
    | "NZD"
    | "SGD"
    | "NOK"
    | "SEK"
    | "DKK"
    | "AED"
    | "JPY"
    | "KRW"
    | "INR";

const CURRENCY_MAP: Record<Currency, { symbol: string; rate: number; label: string }> = {
    USD: { symbol: "$", rate: 1.0, label: "USD ($)" },
    GBP: { symbol: "£", rate: 0.79, label: "GBP (£)" },
    EUR: { symbol: "€", rate: 0.92, label: "EUR (€)" },
    CAD: { symbol: "CA$", rate: 1.36, label: "CAD ($)" },
    AUD: { symbol: "AU$", rate: 1.52, label: "AUD ($)" },
    CHF: { symbol: "CHF ", rate: 0.88, label: "CHF (Fr)" },
    NZD: { symbol: "NZ$", rate: 1.66, label: "NZD ($)" },
    SGD: { symbol: "S$", rate: 1.34, label: "SGD ($)" },
    NOK: { symbol: "NOK ", rate: 10.75, label: "NOK (kr)" },
    SEK: { symbol: "SEK ", rate: 10.55, label: "SEK (kr)" },
    DKK: { symbol: "DKK ", rate: 6.86, label: "DKK (kr)" },
    AED: { symbol: "AED ", rate: 3.67, label: "AED" },
    JPY: { symbol: "¥", rate: 152, label: "JPY (¥)" },
    KRW: { symbol: "₩", rate: 1380, label: "KRW (₩)" },
    INR: { symbol: "₹", rate: 86.5, label: "INR (₹)" },
};

const QUICK_CURRENCIES: Currency[] = ["USD", "GBP", "EUR", "CAD", "AUD", "CHF"];

const GROWTH_TIERS = [
    { id: "declining", name: "Declining (-10% or more YoY)", factor: 0.75, desc: "Audience retention or views waning" },
    { id: "flat", name: "Stable / Flat (0–5% YoY)", factor: 1.0, desc: "Consistent predictable cash flow" },
    { id: "moderate", name: "Steady Growth (10–25% YoY)", factor: 1.25, desc: "Healthy positive channel momentum" },
    { id: "hyper", name: "Hyper-Growth (50%+ YoY)", factor: 1.5, desc: "Surging organic algorithm distribution" },
];

const CHANNEL_MODELS = [
    { id: "faceless", name: "Faceless / Media Brand (Highest)", factor: 1.2, desc: "Video essays, tutorials, animation, software (turnkey operational transfer)" },
    { id: "hybrid", name: "Hybrid / Multi-Host / Podcast", factor: 1.0, desc: "Team-operated, guests, or rotating presenters" },
    { id: "personal", name: "Solo Personal Creator / Vlogger", factor: 0.8, desc: "Key-man risk discount (audience loyal primarily to your personal face)" },
];

export default function ChannelValuationCalculator() {
    const [adsense, setAdsense] = useState<string>("2500");
    const [sponsorships, setSponsorships] = useState<string>("1800");
    const [affiliates, setAffiliates] = useState<string>("700");
    const [growth, setGrowth] = useState<string>("moderate");
    const [model, setModel] = useState<string>("faceless");
    const [currency, setCurrency] = useState<Currency>("USD");

    const activeCurrency = CURRENCY_MAP[currency];
    const activeGrowth = GROWTH_TIERS.find(g => g.id === growth) || GROWTH_TIERS[2];
    const activeModel = CHANNEL_MODELS.find(m => m.id === model) || CHANNEL_MODELS[0];

    const calculations = useMemo(() => {
        const adsVal = parseCalculatorInput(adsense);
        const sponsorsVal = parseCalculatorInput(sponsorships);
        const affiliateVal = parseCalculatorInput(affiliates);

        const totalMonthlyNet = adsVal + sponsorsVal + affiliateVal;
        if (!Number.isFinite(totalMonthlyNet) || totalMonthlyNet <= 0) return null;

        const annualRunRate = totalMonthlyNet * 12;

        // Revenue diversification check
        const adsenseRatio = adsVal / totalMonthlyNet;
        let diversificationFactor = 1.0;
        if (adsenseRatio > 0.85) {
            diversificationFactor = 0.92; // Heavy platform single-point-of-failure risk
        } else if (sponsorsVal > 0 && affiliateVal > 0) {
            diversificationFactor = 1.12; // Healthy 3-legged stool
        }

        // Industry standard baseline multiple: 28x monthly earnings (~2.33x annual)
        const baseMultiple = 28.0;
        let effectiveMultiple = baseMultiple * activeGrowth.factor * activeModel.factor * diversificationFactor;
        
        // Bounded within realistic digital asset ranges (16x to 45x monthly)
        if (effectiveMultiple < 16) effectiveMultiple = 16;
        if (effectiveMultiple > 45) effectiveMultiple = 45;

        const fairMarketValue = totalMonthlyNet * effectiveMultiple;
        const conservativeValue = fairMarketValue * 0.78; // Quick cash offer / auction floor
        const strategicValue = fairMarketValue * 1.32; // Strategic buyer / media portfolio syndicate

        // Inputs and outputs are in the selected currency; no conversion is needed.
        const rate = 1;

        return {
            totalMonthlyNet: Math.round(totalMonthlyNet * rate),
            annualRunRate: Math.round(annualRunRate * rate),
            fairMarketValue: Math.round(fairMarketValue * rate),
            conservativeValue: Math.round(conservativeValue * rate),
            strategicValue: Math.round(strategicValue * rate),
            monthlyMultiple: effectiveMultiple.toFixed(1),
            annualMultiple: (effectiveMultiple / 12).toFixed(2),
            adsensePct: Math.round((adsVal / totalMonthlyNet) * 100),
            sponsorPct: Math.round((sponsorsVal / totalMonthlyNet) * 100),
            affiliatePct: Math.round((affiliateVal / totalMonthlyNet) * 100),
        };
    }, [adsense, sponsorships, affiliates, activeGrowth, activeModel]);

    return (
        <ToolPageLayout
            title="YouTube Channel Valuation Calculator"
            slug="youtube-channel-valuation-calculator"
            description="Estimate the market value, acquisition price, and net worth of any YouTube channel based on monthly net profit and creator multiples."
        >
            <QuerySyncValuation onApply={setAdsense} onApplyCurrency={setCurrency} />
            <div className="space-y-8">
                {!calculations && <p role="status" className="text-sm text-amber-700">Enter valid non-negative numbers up to 1 trillion, with a positive total. Use a decimal point and optional thousands commas.</p>}
                {/* Currency Selector Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                        <FaExchangeAlt className="text-emerald-600" />
                        <span className="text-sm font-semibold text-slate-700">Valuation Currency:</span>
                        <div className="flex flex-wrap rounded-lg overflow-hidden border border-slate-200 bg-white">
                            {QUICK_CURRENCIES.map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setCurrency(c)}
                                    className={`px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                                        currency === c
                                            ? "bg-emerald-600 text-white"
                                            : "text-slate-600 hover:bg-slate-100"
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                        <select
                            aria-label="Select valuation currency"
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value as Currency)}
                            className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            {(Object.keys(CURRENCY_MAP) as Currency[]).map((c) => (
                                <option key={c} value={c}>
                                    {CURRENCY_MAP[c].label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="text-xs text-slate-500">
                        Illustrative model: 28× monthly profit, adjusted by growth, model and income mix. Not a broker appraisal.
                    </div>
                </div>

                <p className="text-sm text-slate-500">Enter monthly profit after allocating operating costs across each income stream. All amounts use the selected currency; changing currency relabels amounts without converting them. This model supports profitable channels only.</p>
                {/* Financial Inputs */}
                <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <FaCoins className="text-emerald-600" />
                        1. Monthly Net Cash Flow Breakdown
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Input
                            label={`Monthly AdSense Net (${activeCurrency.symbol})`}
                            type="text"
                            inputMode="decimal"
                            placeholder="2500"
                            value={adsense}
                            onChange={(e) => setAdsense(e.target.value)}
                        />
                        <Input
                            label={`Monthly Sponsorship Net (${activeCurrency.symbol})`}
                            type="text"
                            inputMode="decimal"
                            placeholder="1800"
                            value={sponsorships}
                            onChange={(e) => setSponsorships(e.target.value)}
                        />
                        <Input
                            label={`Monthly Affiliates/Merch Net (${activeCurrency.symbol})`}
                            type="text"
                            inputMode="decimal"
                            placeholder="700"
                            value={affiliates}
                            onChange={(e) => setAffiliates(e.target.value)}
                        />
                    </div>
                </div>

                {/* Qualitative Drivers: Growth & Model */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-800 mb-2">
                            Year-Over-Year Channel Trajectory
                        </label>
                        <select
                            value={growth}
                            onChange={(e) => {
                                setGrowth(e.target.value);
                                trackToolCompleted({
                                    tool_slug: "youtube-channel-valuation-calculator",
                                    country: currency,
                                });
                            }}
                            className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            {GROWTH_TIERS.map((g) => (
                                <option key={g.id} value={g.id}>
                                    {g.name}
                                </option>
                            ))}
                        </select>
                        <p className="text-xs text-slate-500 mt-1.5">{activeGrowth.desc}</p>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-slate-800 mb-2">
                            Channel Model & Operational Transferability
                        </label>
                        <select
                            value={model}
                            onChange={(e) => {
                                setModel(e.target.value);
                                trackToolCompleted({
                                    tool_slug: "youtube-channel-valuation-calculator",
                                    country: currency,
                                });
                            }}
                            className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            {CHANNEL_MODELS.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                        <p className="text-xs text-slate-500 mt-1.5">{activeModel.desc}</p>
                    </div>
                </div>

                {/* Results Section */}
                {calculations && (
                    <div className="space-y-8 pt-4 border-t border-slate-200 animate-fade-in">
                        <div className="text-center">
                            <span className="inline-block text-xs font-black tracking-widest text-emerald-600 uppercase bg-emerald-100 px-3 py-1 rounded-full mb-2">
                                2027 Asset Valuation Estimate
                            </span>
                            <h3 className="text-2xl font-black text-slate-900 font-outfit">
                                Estimated Channel Enterprise Value
                            </h3>
                        </div>

                        {/* Valuation Tiers Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Conservative */}
                            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Liquidation / Quick Sale
                                </div>
                                <div className="text-3xl font-black text-slate-900 font-outfit tabular-nums">
                                    {activeCurrency.symbol}{calculations.conservativeValue.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    Immediate cash buyout from private equity aggregators.
                                </p>
                            </div>

                            {/* Fair Market */}
                            <div className="p-6 rounded-2xl bg-white border-2 border-purple-700 shadow-md text-center relative overflow-hidden">
                                <div className="absolute top-0 right-0 bg-purple-700 text-white text-[11px] font-black uppercase px-3 py-0.5 rounded-bl-lg">
                                    Fair Market Value
                                </div>
                                <div className="text-xs font-bold uppercase tracking-wider text-purple-700 mb-1">
                                    Estimated Broker Price
                                </div>
                                <div className="text-4xl font-black text-slate-950 font-outfit tabular-nums">
                                    {activeCurrency.symbol}{calculations.fairMarketValue.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-600 mt-2 font-medium">
                                    Standard list price on digital asset marketplaces (e.g. Empire Flippers).
                                </p>
                            </div>

                            {/* Strategic */}
                            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
                                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
                                    Strategic Buyer / M&A
                                </div>
                                <div className="text-3xl font-black text-slate-900 font-outfit tabular-nums">
                                    {activeCurrency.symbol}{calculations.strategicValue.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    Media companies cross-selling products to your specific audience.
                                </p>
                            </div>
                        </div>

                        {/* Revenue Diversification Bar & Metrics */}
                        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                                <span className="text-slate-700">
                                    Monthly Net Cash Flow: <strong>{activeCurrency.symbol}{calculations.totalMonthlyNet.toLocaleString()}</strong> ({activeCurrency.symbol}{calculations.annualRunRate.toLocaleString()}/yr)
                                </span>
                                <span className="text-emerald-600">
                                    Valuation Multiple: <strong>{calculations.monthlyMultiple}x Monthly</strong> ({calculations.annualMultiple}x Annual SDE)
                                </span>
                            </div>

                            <ShareResultCard
                                toolSlug="youtube-channel-valuation-calculator"
                                calculatorTitle="YouTube Channel Valuation Calculator"
                                badgeText={`${activeGrowth.name} · ${activeModel.name}`}
                                accent="emerald"
                                filename="youtube-channel-valuation-benchmark.png"
                                primaryMetric={{
                                    label: "Estimated Channel Valuation",
                                    value: `${activeCurrency.symbol}${calculations.fairMarketValue.toLocaleString()}`,
                                }}
                                supportingMetrics={[
                                    {
                                        label: "Monthly Net Cash Flow",
                                        value: `${activeCurrency.symbol}${calculations.totalMonthlyNet.toLocaleString()}/mo`,
                                    },
                                    {
                                        label: "Valuation Multiple",
                                        value: `${calculations.monthlyMultiple}x (${calculations.annualMultiple}x SDE)`,
                                    },
                                    {
                                        label: "Strategic Buyer Tier",
                                        value: `${activeCurrency.symbol}${calculations.strategicValue.toLocaleString()}`,
                                    },
                                ]}
                                shareParams={{
                                    monthlyNet: Math.round(calculations.totalMonthlyNet),
                                    country: currency,
                                }}
                                className="mt-2"
                            />

                            {/* Ratio Bar */}
                            <div className="space-y-1.5">
                                <div className="text-xs font-semibold text-slate-500 flex justify-between">
                                    <span>Revenue Stream Mix</span>
                                    <span>{calculations.adsensePct}% AdSense · {calculations.sponsorPct}% Sponsors · {calculations.affiliatePct}% Affiliates</span>
                                </div>
                                <div className="h-3 w-full bg-slate-200 rounded-full overflow-hidden flex">
                                    <div style={{ width: `${calculations.adsensePct}%` }} className="bg-red-500 h-full" title="AdSense" />
                                    <div style={{ width: `${calculations.sponsorPct}%` }} className="bg-purple-600 h-full" title="Sponsorships" />
                                    <div style={{ width: `${calculations.affiliatePct}%` }} className="bg-emerald-500 h-full" title="Affiliates" />
                                </div>
                            </div>
                        </div>

                        {/* Broker Exit Net Proceeds Comparison */}
                        <div className="p-6 bg-white rounded-2xl border border-slate-200 space-y-3">
                            <h4 className="font-bold text-sm text-slate-900">
                                Net Exit Proceeds After Marketplace Broker Fees
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                                        Direct Private Sale (0% Fee)
                                    </span>
                                    <span className="text-xl font-black text-emerald-900 font-outfit tabular-nums block mt-1">
                                        {activeCurrency.symbol}{calculations.fairMarketValue.toLocaleString()}
                                    </span>
                                    <span className="text-[11px] text-emerald-800">Use Escrow.com (~1–2%)</span>
                                </div>
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 block">
                                        Flippa Marketplace (10% Fee)
                                    </span>
                                    <span className="text-xl font-black text-slate-900 font-outfit tabular-nums block mt-1">
                                        {activeCurrency.symbol}{Math.round(calculations.fairMarketValue * 0.9).toLocaleString()}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        -{activeCurrency.symbol}{Math.round(calculations.fairMarketValue * 0.1).toLocaleString()} broker commission
                                    </span>
                                </div>
                                <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-200">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700 block">
                                        Empire Flippers (15% Fee)
                                    </span>
                                    <span className="text-xl font-black text-purple-900 font-outfit tabular-nums block mt-1">
                                        {activeCurrency.symbol}{Math.round(calculations.fairMarketValue * 0.85).toLocaleString()}
                                    </span>
                                    <span className="text-[11px] text-purple-800">
                                        -{activeCurrency.symbol}{Math.round(calculations.fairMarketValue * 0.15).toLocaleString()} vetted broker fee
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Value Drivers Checklist */}
                        <div className="p-6 bg-white rounded-2xl border border-slate-200 space-y-3">
                            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                <FaLightbulb className="text-amber-500" />
                                How to Increase Your Channel’s Selling Multiple
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Evergreen Backlog:</strong> Videos continuing to generate views 12+ months post-upload demand the highest multiples.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Build an Email List:</strong> Direct audience access outside YouTube can reduce platform dependence.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>SOP Documentation:</strong> Standard operating procedures for scripting, editing, and thumbnail design prove turnkey operations.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Clean Brand Standing:</strong> Zero active copyright strikes and verified Google Brand Account ownership.</span>
                                </div>
                            </div>
                        </div>

                        <WorkflowBridgeCard
                            subtitle="Optimize your pre-exit net profit with S-Corp tax strategy or benchmark sponsorship & AdSense upside."
                            actions={[
                                {
                                    href: `/tools/youtube-llc-vs-s-corp-tax-savings-calculator?monthlyRevenue=${Math.round(calculations.totalMonthlyNet)}`,
                                    label: "Compare LLC vs S-Corp Tax",
                                    description: "See how self-employment tax savings raise net Seller Discretionary Earnings.",
                                },
                                {
                                    href: "/tools/youtube-earnings-calculator",
                                    label: "Forecast Tier-1 AdSense RPM",
                                    description: "Model geographic audience mix and high-RPM niche upside.",
                                },
                                {
                                    href: "/tools/creator-tax-calculator",
                                    label: "50-State US Tax Breakdown",
                                    description: "Check federal and state take-home pay for your creator business.",
                                },
                            ]}
                        />
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
