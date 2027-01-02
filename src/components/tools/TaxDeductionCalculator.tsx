"use client";

import { useState, useMemo, useEffect } from "react";
import { parseCalculatorInput } from "@/lib/calculator-input";
import {
    readClampedQueryNumber,
    resolveTaxRegionFromCountry,
} from "@/lib/calculator-query";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import PresetPills from "@/components/ui/PresetPills";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import MethodologyLinkBar from "@/components/tools/MethodologyLinkBar";
import Link from "next/link";
import { 
    FaFileInvoiceDollar, 
    FaCheckCircle, FaDownload, FaExclamationTriangle, FaExchangeAlt, FaRegLightbulb 
} from "react-icons/fa";

type TaxRegion = "US" | "UK" | "CA" | "AU" | "EU" | "CH" | "SG";

interface RegionConfig {
    name: string;
    currency: string;
    symbol: string;
    taxAgency: string;
    formName: string;
}

const REGION_CONFIGS: Record<TaxRegion, RegionConfig> = {
    US: {
        name: "United States (IRS)",
        currency: "USD",
        symbol: "$",
        taxAgency: "IRS Schedule C & 1099-NEC",
        formName: "Schedule C (Form 1040)",
    },
    UK: {
        name: "United Kingdom (HMRC)",
        currency: "GBP",
        symbol: "£",
        taxAgency: "HMRC Self-Assessment",
        formName: "Self-Assessment SA100",
    },
    CA: {
        name: "Canada (CRA)",
        currency: "CAD",
        symbol: "CA$",
        taxAgency: "CRA Form T2125",
        formName: "T2125 Statement of Business Activities",
    },
    AU: {
        name: "Australia (ATO)",
        currency: "AUD",
        symbol: "AU$",
        taxAgency: "ATO Individual Tax Return",
        formName: "Business & Professional Items Schedule",
    },
    EU: {
        name: "Germany / EU (Finanzamt)",
        currency: "EUR",
        symbol: "€",
        taxAgency: "Finanzamt / EU Self-Employed",
        formName: "EÜR & Anlage S / G",
    },
    CH: {
        name: "Switzerland (ESTV)",
        currency: "CHF",
        symbol: "CHF ",
        taxAgency: "Cantonal Tax & AHV",
        formName: "Self-Employed Tax Schedule",
    },
    SG: {
        name: "Singapore (IRAS)",
        currency: "SGD",
        symbol: "S$",
        taxAgency: "IRAS Individual / Sole Proprietor",
        formName: "Form B (4-Line Trade Statement)",
    },
};

const REGION_RATE_PRESETS: Record<TaxRegion, { id: string; label: string; rate: string }[]> = {
    US: [
        { id: "us-baseline", label: "US Baseline (30%)", rate: "30" },
        { id: "us-california", label: "California (39% fed+state)", rate: "39" },
        { id: "us-newyork", label: "New York (37% fed+state)", rate: "37" },
        { id: "us-no-state", label: "TX / FL / WA (0% state tax ~28%)", rate: "28" },
    ],
    UK: [
        { id: "uk-basic", label: "Basic Rate (20% + NI ~29%)", rate: "29" },
        { id: "uk-higher", label: "Higher Rate (40% + NI ~42%)", rate: "42" },
    ],
    CA: [
        { id: "ca-moderate", label: "Ontario/BC Moderate (~31%)", rate: "31" },
        { id: "ca-high", label: "High Earner (~43%)", rate: "43" },
    ],
    AU: [
        { id: "au-middle", label: "Middle Bracket (32.5%)", rate: "32.5" },
        { id: "au-upper", label: "Upper Bracket (37%)", rate: "37" },
    ],
    EU: [
        { id: "eu-mid", label: "Mid Bracket (~28%)", rate: "28" },
        { id: "eu-top", label: "Spitzensteuersatz (42%)", rate: "42" },
    ],
    CH: [
        { id: "ch-low", label: "Low-Tax Canton (~18%)", rate: "18" },
        { id: "ch-urban", label: "Urban Canton (~28%)", rate: "28" },
    ],
    SG: [
        { id: "sg-resident", label: "Resident Tier (~11.5%)", rate: "11.5" },
        { id: "sg-high", label: "High Earner (~18%)", rate: "18" },
    ],
};

function QuerySyncTaxDeduction({
    hasInitialRate,
    onApplyGross,
    onApplyRegion,
    onApplyRate,
}: {
    hasInitialRate: boolean;
    onApplyGross: (gross: string) => void;
    onApplyRegion: (region: TaxRegion) => void;
    onApplyRate: (rate: string) => void;
}) {
    useEffect(() => {
        if (typeof window === "undefined" || !window.location.search) return;
        const params = new URLSearchParams(window.location.search);
        const directAnnual = readClampedQueryNumber(
            params,
            ["annualRevenue", "grossIncome", "revenue"],
            100,
            1_000_000_000,
        );
        const monthlyRev =
            directAnnual === null
                ? readClampedQueryNumber(params, ["monthlyRevenue"], 1, 80_000_000)
                : null;
        const nextGross =
            directAnnual ??
            (monthlyRev !== null
                ? Math.min(1_000_000_000, Math.max(100, monthlyRev * 12))
                : null);

        const nextRegion = resolveTaxRegionFromCountry(params.get("country"));

        if (nextGross === null && nextRegion === null) return;

        void Promise.resolve().then(() => {
            if (nextGross !== null) {
                onApplyGross(nextGross.toString());
            }
            if (nextRegion !== null) {
                onApplyRegion(nextRegion);
                if (!hasInitialRate) {
                    const defaultPreset = REGION_RATE_PRESETS[nextRegion]?.[0];
                    if (defaultPreset) {
                        onApplyRate(defaultPreset.rate);
                    }
                }
            }
        });
    }, [hasInitialRate, onApplyGross, onApplyRegion, onApplyRate]);

    return null;
}

export default function TaxDeductionCalculator(props: {
    initialAssumedRate?: string;
}) {
    const initialAssumedRate = props?.initialAssumedRate;
    const [region, setRegion] = useState<TaxRegion>("US");
    const [assumedRate, setAssumedRate] = useState(initialAssumedRate ?? "30");
    const [grossIncome, setGrossIncome] = useState<string>("45000");

    // Expense Categories
    const [camerasGear, setCamerasGear] = useState<string>("3500");
    const [computersTech, setComputersTech] = useState<string>("2400");
    const [softwareSubs, setSoftwareSubs] = useState<string>("1200");
    const [contractors, setContractors] = useState<string>("4800");
    const [homeStudio, setHomeStudio] = useState<string>("3000");
    const [internetMobile, setInternetMobile] = useState<string>("1500");
    const [propsWardrobe, setPropsWardrobe] = useState<string>("800");
    const [travelTraining, setTravelTraining] = useState<string>("1200");

    // Trailing state so the hook order stays stable for the regression tests
    // (scripts/test-commercial-calculators.cjs maps overrides by hook index).
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const currentRegion = REGION_CONFIGS[region];

    const handleRatePreset = (id: string) => {
        const preset = REGION_RATE_PRESETS[region].find((p) => p.id === id);
        if (!preset) return;
        setActivePreset(id);
        setAssumedRate(preset.rate);
    };

    const calculations = useMemo(() => {
        const gross = parseCalculatorInput(grossIncome);
        if (!Number.isFinite(gross) || gross <= 0) return null;

        const gearVal = parseCalculatorInput(camerasGear);
        const techVal = parseCalculatorInput(computersTech);
        const softVal = parseCalculatorInput(softwareSubs);
        const contrVal = parseCalculatorInput(contractors);
        const studioVal = parseCalculatorInput(homeStudio);
        const netMobVal = parseCalculatorInput(internetMobile);
        const propsVal = parseCalculatorInput(propsWardrobe);
        const travelVal = parseCalculatorInput(travelTraining);

        const totalDeductions = gearVal + techVal + softVal + contrVal + studioVal + netMobVal + propsVal + travelVal;
        const rate = parseCalculatorInput(assumedRate);
        if (!Number.isFinite(totalDeductions) || !Number.isFinite(rate) || rate > 100) return null;
        const taxableNetIncome = Math.max(0, gross - totalDeductions);
        const estimatedTaxSavings = Math.round(Math.min(gross, totalDeductions) * rate / 100);
        const deductionRatio = Math.min(100, Math.round((totalDeductions / gross) * 100));

        return {
            gross,
            totalDeductions,
            taxableNetIncome,
            estimatedTaxSavings,
            deductionRatio,
            marginalRatePercent: rate,
        };
    }, [grossIncome, camerasGear, computersTech, softwareSubs, contractors, homeStudio, internetMobile, propsWardrobe, travelTraining, assumedRate]);

    return (
        <ToolPageLayout
            title="YouTube Creator Tax & Write-Off Calculator"
            slug="youtube-tax-deduction-calculator"
            description="Explore an expense planning scenario using your own assumed tax rate. This tool does not determine deduction eligibility or tax owed."
        >
            <QuerySyncTaxDeduction
                hasInitialRate={Boolean(initialAssumedRate)}
                onApplyGross={setGrossIncome}
                onApplyRegion={setRegion}
                onApplyRate={setAssumedRate}
            />
            <div className="space-y-8">
                {!calculations && <p role="status" className="text-sm text-amber-700">Enter valid non-negative numbers up to 1 trillion, with a positive total. Use a decimal point and optional thousands commas.</p>}
                {/* Region Selector */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <div className="flex items-center gap-2">
                        <FaExchangeAlt className="text-emerald-600" />
                        <span className="text-sm font-semibold text-slate-700">Tax Jurisdiction:</span>
                        <div className="flex flex-wrap rounded-lg overflow-hidden border border-slate-200 bg-white">
                            {(Object.keys(REGION_CONFIGS) as TaxRegion[]).map((r) => (
                                <button
                                    key={r}
                                    type="button"
                                    onClick={() => setRegion(r)}
                                    className={`px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                                        region === r
                                            ? "bg-emerald-600 text-white"
                                            : "text-slate-600 hover:bg-slate-100"
                                    }`}
                                >
                                    {r} ({REGION_CONFIGS[r].symbol})
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                        Standard filing: <strong>{currentRegion.formName}</strong>
                    </div>
                </div>

                <div className="space-y-2">
                    <Input label="Assumed marginal tax rate (%)" type="text" inputMode="decimal" value={assumedRate} onChange={(e) => {
                        setAssumedRate(e.target.value);
                        setActivePreset(null);
                    }} />
                    {region === "US" && (
                        <div className="pt-1">
                            <PresetPills label="Quick US Presets" options={REGION_RATE_PRESETS.US} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "UK" && (
                        <div className="pt-1">
                            <PresetPills label="Quick UK Presets" options={REGION_RATE_PRESETS.UK} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "CA" && (
                        <div className="pt-1">
                            <PresetPills label="Quick Canada Presets" options={REGION_RATE_PRESETS.CA} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "AU" && (
                        <div className="pt-1">
                            <PresetPills label="Quick Australia Presets" options={REGION_RATE_PRESETS.AU} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "EU" && (
                        <div className="pt-1">
                            <PresetPills label="Quick EU / Germany Presets" options={REGION_RATE_PRESETS.EU} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "CH" && (
                        <div className="pt-1">
                            <PresetPills label="Quick Switzerland Presets" options={REGION_RATE_PRESETS.CH} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    {region === "SG" && (
                        <div className="pt-1">
                            <PresetPills label="Quick Singapore Presets" options={REGION_RATE_PRESETS.SG} activeId={activePreset} onSelect={handleRatePreset} />
                        </div>
                    )}
                    <p className="text-sm text-slate-500">Illustrative marginal rate assumption. Enter a rate from 0 to 100 for your scenario. Enter only the business portion you expect to deduct this year, including applicable depreciation rather than the full asset price.</p>
                </div>
                {/* Gross Creator Income Input */}
                <div className="p-6 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200">
                    <div className="max-w-md">
                        <Input
                            label={`Gross Annual Creator Revenue (${currentRegion.symbol})`}
                            type="text"
                            inputMode="decimal"
                            placeholder="e.g. 45000"
                            value={grossIncome}
                            onChange={(e) => setGrossIncome(e.target.value)}
                        />
                        <p className="text-xs text-slate-600 mt-2">
                            Total revenue from AdSense, sponsorships, affiliate commissions, and merchandise before expenses.
                        </p>
                    </div>
                </div>

                {/* Itemized Creator Expenses Form */}
                <div className="space-y-4">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        <FaFileInvoiceDollar className="text-emerald-600" />
                        Potential Creator Business Expenses (Annual Totals in {currentRegion.symbol})
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                            <Input
                                label="Cameras & Audio Gear"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={camerasGear}
                                onChange={(e) => setCamerasGear(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Mics, lights, tripods, lenses</span>
                        </div>

                        <div>
                            <Input
                                label="Computers & Storage"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={computersTech}
                                onChange={(e) => setComputersTech(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">PC/Mac, SSDs, monitors</span>
                        </div>

                        <div>
                            <Input
                                label="Software & Subscriptions"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={softwareSubs}
                                onChange={(e) => setSoftwareSubs(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Adobe, Epidemic, VidIQ, Canva</span>
                        </div>

                        <div>
                            <Input
                                label="Contractors & Editors"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={contractors}
                                onChange={(e) => setContractors(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Thumbnail artists, freelance editors</span>
                        </div>

                        <div>
                            <Input
                                label="Home Studio / Rent"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={homeStudio}
                                onChange={(e) => setHomeStudio(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Dedicated filming space allocation</span>
                        </div>

                        <div>
                            <Input
                                label="Internet & Mobile (Amount)"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={internetMobile}
                                onChange={(e) => setInternetMobile(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Business share of WiFi & phone bill</span>
                        </div>

                        <div>
                            <Input
                                label="Props, Wardrobe & Sets"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={propsWardrobe}
                                onChange={(e) => setPropsWardrobe(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">Items solely purchased for videos</span>
                        </div>

                        <div>
                            <Input
                                label="Conferences & Education"
                                type="text"
                            inputMode="decimal"
                                placeholder="0"
                                value={travelTraining}
                                onChange={(e) => setTravelTraining(e.target.value)}
                            />
                            <span className="text-[11px] text-slate-500">VidCon, travel to shoot, courses</span>
                        </div>
                    </div>
                </div>

                {/* Calculation Results Card */}
                {calculations && (
                    <div className="space-y-6 pt-4 border-t border-slate-200 animate-fade-in">
                        <div className="text-center">
                            <span className="inline-block text-xs font-black tracking-widest text-emerald-600 uppercase bg-emerald-100 px-3 py-1 rounded-full mb-2">
                                2027 Tax Deduction Summary
                            </span>
                            <h3 className="text-2xl font-black text-slate-900 font-outfit">
                                Estimated Tax Savings Breakdown
                            </h3>
                        </div>

                        {/* Top Highlights */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Total Write-Offs */}
                            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Expenses Entered
                                </div>
                                <div className="text-3xl font-black text-slate-900 font-outfit tabular-nums">
                                    {currentRegion.symbol}{calculations.totalDeductions.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    {calculations.deductionRatio}% of gross revenue represented by expenses (capped at 100%).
                                </p>
                            </div>

                            {/* Estimated Tax Savings */}
                            <div className="p-6 rounded-2xl bg-white border-2 border-purple-700 shadow-md text-center relative overflow-hidden">
                                <div className="absolute top-0 right-0 bg-purple-700 text-white text-[11px] font-black uppercase px-3 py-0.5 rounded-bl-lg">
                                    Estimated Savings
                                </div>
                                <div className="text-xs font-bold uppercase tracking-wider text-purple-700 mb-1">
                                    Illustrative Tax Reduction
                                </div>
                                <div className="text-4xl font-black text-slate-950 font-outfit tabular-nums">
                                    {currentRegion.symbol}{calculations.estimatedTaxSavings.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-600 mt-2 font-medium">
                                    Using your {calculations.marginalRatePercent}% rate assumption. Capped at revenue × rate; losses and carryovers are not modeled.
                                </p>
                            </div>

                            {/* Taxable Net Income */}
                            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                                    Revenue Less Expenses (Floor 0)
                                </div>
                                <div className="text-3xl font-black text-slate-900 font-outfit tabular-nums">
                                    {currentRegion.symbol}{calculations.taxableNetIncome.toLocaleString()}
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    Planning subtotal only; not a tax return figure.
                                </p>
                            </div>
                        </div>

                        {/* Schedule C CSV Export + 2027 IRS Quarterly Deadlines */}
                        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <h4 className="font-bold text-sm text-slate-900">
                                    2027 Quarterly Estimated Tax Deadlines ({currentRegion.formName})
                                </h4>
                                <p className="text-xs text-slate-600">
                                    {region === "US"
                                        ? "IRS Form 1040-ES 2027 Due Dates: Q1 Apr 15 · Q2 Jun 15 · Q3 Sep 15 · Q4 Jan 18, 2028."
                                        : `Export your itemized ${currentRegion.currency} expense worksheet for your ${currentRegion.taxAgency} bookkeeper or CPA.`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (typeof window === "undefined") return;
                                    const rows = [
                                        ["Category", `Amount (${currentRegion.currency})`],
                                        ["Gross Creator Revenue", String(calculations.gross)],
                                        ["Cameras & Audio Gear", String(parseCalculatorInput(camerasGear) || 0)],
                                        ["Computers & Storage", String(parseCalculatorInput(computersTech) || 0)],
                                        ["Software & Subscriptions", String(parseCalculatorInput(softwareSubs) || 0)],
                                        ["Contractors & Editors", String(parseCalculatorInput(contractors) || 0)],
                                        ["Home Studio / Rent", String(parseCalculatorInput(homeStudio) || 0)],
                                        ["Internet & Mobile", String(parseCalculatorInput(internetMobile) || 0)],
                                        ["Props & Wardrobe", String(parseCalculatorInput(propsWardrobe) || 0)],
                                        ["Conferences & Education", String(parseCalculatorInput(travelTraining) || 0)],
                                        ["Total Itemized Deductions", String(calculations.totalDeductions)],
                                        ["Estimated Net Taxable Subtotal", String(calculations.taxableNetIncome)],
                                        [`Illustrative Tax Reduction (${calculations.marginalRatePercent}%)`, String(calculations.estimatedTaxSavings)],
                                    ];
                                    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
                                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url;
                                    a.download = `creator-tax-writeoffs-2027-${region.toLowerCase()}.csv`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                }}
                                className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-extrabold transition-colors shrink-0"
                            >
                                <FaDownload className="w-3.5 h-3.5" />
                                Export Bookkeeper CSV
                            </button>
                        </div>

                        <MethodologyLinkBar context="US IRS, UK HMRC, Canada CRA, and Australia ATO creator business expense & deduction rules" />

                        {/* Practical Write-Off Rules & Pitfalls */}
                        <div className="p-6 bg-white rounded-2xl border border-slate-200 space-y-4">
                            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                <FaRegLightbulb className="text-emerald-600" />
                                Expense Planning Checks
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Ordinary & Necessary Test:</strong> Business use alone does not establish deductibility. Check the rules for your jurisdiction and expense type.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Home Studio:</strong> Home office eligibility and allocation rules depend on your jurisdiction and use of the space.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Digital Receipt Retention:</strong> Keep receipts and records of business use for the period required by your tax authority.</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
                                    <span><strong>Contractor Reporting:</strong> Check current reporting thresholds, payment-method exceptions and filing requirements with your tax authority.</span>
                                </div>
                            </div>
                        </div>

                        {/* Legal Disclaimer Box */}
                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-xs text-amber-800">
                            <FaExclamationTriangle className="shrink-0 text-amber-500 mt-0.5 text-base" />
                            <div>
                                <strong>Important Disclaimer:</strong> This calculator is an educational planning estimator using your entered expenses and rate assumption for {currentRegion.name}. It does not constitute certified legal or tax advice. Tax regulations change frequently; always verify your specific business situation with a licensed CPA, Enrolled Agent, or chartered tax accountant.
                            </div>
                        </div>

                        {/* High-CPC FinTech Comparison Calculators */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Link
                                href="/tools/youtube-llc-vs-s-corp-tax-savings-calculator"
                                className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 hover:border-blue-400 transition-all text-xs"
                            >
                                <span className="font-bold text-blue-900 block mb-1">
                                    LLC vs. S-Corp Tax Savings Calculator →
                                </span>
                                <span className="text-slate-600">
                                    Full-time creator? Calculate how an S-Corp election can save you $5,000–$15,000 in self-employment taxes.
                                </span>
                            </Link>

                            <Link
                                href="/tools/patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator"
                                className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 hover:border-purple-400 transition-all text-xs"
                            >
                                <span className="font-bold text-purple-900 block mb-1">
                                    Patreon vs YouTube vs Fourthwall Fees →
                                </span>
                                <span className="text-slate-600">
                                    Compare platform cuts and Stripe processing fees to maximize your recurring monthly take-home pay.
                                </span>
                            </Link>
                        </div>

                        {/* International Payout Callout */}
                        <InternationalPayoutCallout
                            monthlyUsdEstimate={calculations ? Math.round(calculations.gross / 12) : 3750}
                        />
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
