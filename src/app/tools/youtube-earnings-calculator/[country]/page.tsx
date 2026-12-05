import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { INDEXED_US_STATE_TAX_SLUGS } from "@/config/index-policy";
import { getStateTaxBySlug } from "@/data/usStateCreatorTaxes";
import { countryCPMData, getCountryBySlug, getCountryTier, estimateEarnings, isCountryEarningsIndexable, TIERS } from "@/lib/cpm-data";
import { getCountryMonetizationMeta } from "@/lib/country-monetization-meta";
import { formatDualCurrencySummary, formatMoneyRounded } from "@/lib/currency-data";
import { getToolBySlug } from "@/config/tools";
import EarningsCalculator from "@/components/tools/EarningsCalculator";

import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import { DirectAnswerBox } from "@/components/seo/DirectAnswerBox";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import { FaGlobeAmericas, FaChartLine, FaFileInvoiceDollar, FaUniversity } from "react-icons/fa";
import ToolIcon3D from "@/components/ui/ToolIcon3D";
import ToolShell from "@/components/tools/ToolShell";
import {
    absoluteUrl,
    combineSchemasToGraph,
    getFAQSchema,
    getBreadcrumbSchema,
    getDatasetSchema,
    getCountryEarningsAlternates,
} from "@/lib/seo";
import { DATA_LAST_REVIEWED, speakableAnswers } from "@/lib/seo-data";
import AffiliateBanner from "@/components/ads/AffiliateBanner";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import { AdSectionIgnore } from "@/components/ads/AdSectionTarget";
import Tier1ComparisonMatrix from "@/components/tools/Tier1ComparisonMatrix";

const PRIORITY_TIER1_CODES = new Set(["US", "GB", "CA", "AU", "DE", "NO", "CH", "IE", "NL"]);

/** Unknown country slugs → 404 (prevents soft-404 index bloat) */
export const dynamicParams = false;

export function generateStaticParams() {
    return countryCPMData.map((country) => ({
        country: country.slug,
    }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ country: string }>;
}): Promise<Metadata> {
    const { country } = await params;
    const countryData = getCountryBySlug(country);

    if (!countryData) {
        return {
            title: "YouTube Earnings Calculator",
            robots: { index: false, follow: false },
        };
    }

    const rpm = countryData.rpmRange;
    // Tier 1 and Tier 2 are indexable; Tier 3 stays live for visitors but
    // noindexed. See isCountryEarningsIndexable() in src/lib/cpm-data.ts.
    const indexable = isCountryEarningsIndexable(countryData.code);
    const isPriorityTier1 = PRIORITY_TIER1_CODES.has(countryData.code);
    const tier1BaseTitle = `YouTube CPM & Pay per 1,000 Views in ${countryData.name} (2026)`;
    const baseTitle = isPriorityTier1
        ? tier1BaseTitle
        : `YouTube Earnings in ${countryData.name} 2026 — $${rpm.min.toFixed(0)}–$${rpm.max.toFixed(0)} RPM`;
    const title = isPriorityTier1
        ? (baseTitle.length <= 64 ? baseTitle : `YouTube CPM & Pay in ${countryData.name} (2026)`)
        : (baseTitle.length <= 60 ? baseTitle : `YouTube Earnings in ${countryData.name} — $${rpm.min.toFixed(0)}–$${rpm.max.toFixed(0)} RPM`);
    const description = isPriorityTier1
        ? `Estimate 2026 YouTube CPM & pay per 1,000 views in ${countryData.name} (${countryData.currency}). Compare niche RPMs, 100K/1M payouts & local tax rules—free calculator.`
        : `Free YouTube earnings calculator for ${countryData.name}. Planning RPM is about $${rpm.min.toFixed(2)}–$${rpm.max.toFixed(2)} (avg $${rpm.avg.toFixed(2)}). Estimate 100k and 1M view pay.`;

    return {
        title: { absolute: title },
        description,
        keywords: [`youtube earnings calculator ${countryData.name}`, `youtube cpm ${countryData.name}`, `youtube money calculator ${countryData.currency}`, `how much does youtube pay in ${countryData.name}`],
        openGraph: {
            title: `${title} | YouTube Tools Hub`,
            description,
            type: "website",
            url: `${siteConfig.url}/tools/youtube-earnings-calculator/${country}`,
            images: [
                {
                    url: `${siteConfig.url}/tools/youtube-earnings-calculator/${country}/opengraph-image`,
                    width: 1200,
                    height: 675,
                    alt: title,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: `${title} | YouTube Tools Hub`,
            description,
            images: [`${siteConfig.url}/tools/youtube-earnings-calculator/${country}/opengraph-image`],
        },
        // Keep a self-canonical on noindexed country templates — mixing noindex
        // with a cross-page canonical to the parent sends contradictory signals.
        alternates: indexable
            ? getCountryEarningsAlternates(country)
            : { canonical: absoluteUrl(`/tools/youtube-earnings-calculator/${country}`) },
        robots: {
            index: indexable,
            follow: true,
            googleBot: {
                index: indexable,
                follow: true,
                ...(indexable
                    ? {
                          "max-image-preview": "large",
                          "max-snippet": -1,
                          "max-video-preview": -1,
                      }
                    : {}),
            },
        },
        other: {
            "primaryTopic": `YouTube Monetization in ${countryData.name}`,
            "abstract": description,
            "key-facts": [
                `Updated 2026 CPM for ${countryData.name}`,
                `Currency support: ${countryData.currency}`,
                `Niche-specific RPM projections for ${countryData.name}`,
                "Part of the official YouTube Tools Hub mission"
            ].join(", "),
        }
    };
}

export default async function CountryEarningsPage({
    params,
}: {
    params: Promise<{ country: string }>;
}) {
    const { country } = await params;
    const countryData = getCountryBySlug(country);
    const tool = getToolBySlug("youtube-earnings-calculator");

    if (!countryData || !tool) {
        notFound();
    }

    const tier = getCountryTier(countryData.code);
    const countryMeta = getCountryMonetizationMeta(
        countryData.code,
        countryData.name,
        tier.id,
        countryData.currency,
    );
    const avgRpm = countryData.rpmRange.avg;
    const earn100k = estimateEarnings(100_000, avgRpm);
    const earn100kMin = estimateEarnings(100_000, countryData.rpmRange.min);
    const earn100kMax = estimateEarnings(100_000, countryData.rpmRange.max);
    const earn1m = estimateEarnings(1_000_000, avgRpm);
    const payout100kSummary = formatDualCurrencySummary(earn100k, countryData.currency);
    const payout1mSummary = formatDualCurrencySummary(earn1m, countryData.currency);

    const countryFaqs = [
        {
            question: `How much does YouTube pay in ${countryData.name}?`,
            answer: `In ${countryData.name} (${tier.label}), planning CPM typically ranges about $${countryData.cpmRange.min.toFixed(2)}–$${countryData.cpmRange.max.toFixed(2)} (avg ~$${countryData.cpmRange.avg.toFixed(2)} USD), with creator RPM roughly $${countryData.rpmRange.min.toFixed(2)}–$${countryData.rpmRange.max.toFixed(2)} (avg ~$${countryData.rpmRange.avg.toFixed(2)} USD). ${countryMeta.marketInsight}`,
        },
        {
            question: `How much is 1 million YouTube views worth in ${countryData.name}?`,
            answer: `At a mid planning RPM of $${avgRpm.toFixed(2)} USD, 1 million views from ${countryData.name} is roughly ${payout1mSummary} in AdSense. Low-end RPM ($${countryData.rpmRange.min.toFixed(2)}) is ~${formatDualCurrencySummary(estimateEarnings(1_000_000, countryData.rpmRange.min), countryData.currency)}; high-end ($${countryData.rpmRange.max.toFixed(2)}) is ~${formatDualCurrencySummary(estimateEarnings(1_000_000, countryData.rpmRange.max), countryData.currency)}.`,
        },
        {
            question: "What is CPM vs RPM?",
            answer: speakableAnswers.cpmVsRpm,
        },
        {
            question: `What are the highest-paying YouTube niches in ${countryData.name}?`,
            answer: `Top domestic advertiser verticals in ${countryData.name} include ${countryMeta.topLocalNiches.join(", ")}. ${countryMeta.seasonalityNote}`,
        },
        {
            question: `How do creators in ${countryData.name} get paid in ${countryData.currency}?`,
            answer: `Google AdSense accrues earnings against the ${countryMeta.adsenseThreshold} payment threshold and settles monthly between the 21st and 26th via ${countryMeta.payoutMethod}. Multi-currency accounts such as Wise or Payoneer can reduce cross-border FX markups when converting USD to ${countryData.currency}.`,
        },
        {
            question: `What US tax withholding and local tax rules apply in ${countryData.name}?`,
            answer: `US-viewer AdSense withholding status: ${countryMeta.usWithholdingRate}. ${countryMeta.usTaxNote} Domestically, creators report under ${countryMeta.localTaxAuthority}: ${countryMeta.localTaxNote}`,
        },
        {
            question: "Is this guaranteed AdSense income?",
            answer:
                "No. These are directional industry benchmarks for planning. Real AdSense revenue depends on viewer geography mix, video length (8+ min mid-rolls), niche advertiser bids, and YouTube Studio analytics.",
        },
    ];

    const faqSchema = getFAQSchema(countryFaqs);
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: "Home", url: siteConfig.url },
        { name: "Tools", url: `${siteConfig.url}/tools` },
        {
            name: "Earnings Calculator",
            url: `${siteConfig.url}/tools/youtube-earnings-calculator`,
        },
        {
            name: countryData.name,
            url: `${siteConfig.url}/tools/youtube-earnings-calculator/${country}`,
        },
    ]);
    const datasetSchema = getDatasetSchema({
        name: `YouTube CPM/RPM — ${countryData.name} (${DATA_LAST_REVIEWED})`,
        description: `Planning CPM and RPM ranges for YouTube creators with audience in ${countryData.name}.`,
        url: `${siteConfig.url}/tools/youtube-earnings-calculator/${country}`,
        dateModified: DATA_LAST_REVIEWED,
    });

    const combinedSchema = combineSchemasToGraph(faqSchema, breadcrumbSchema, datasetSchema);

    const cpmRangeText = `$${countryData.cpmRange.min.toFixed(2)}–$${countryData.cpmRange.max.toFixed(2)}`;
    const rpmRangeText = `$${countryData.rpmRange.min.toFixed(2)}–$${countryData.rpmRange.max.toFixed(2)}`;
    const shortWithholding = countryMeta.usWithholdingRate.split(" (")[0];
    const directAnswerSummary = `In 2026–2027, YouTube creators reaching viewers in ${countryData.name} see ${cpmRangeText} USD CPM and ${rpmRangeText} USD RPM ($${countryData.rpmRange.avg.toFixed(2)} average after YouTube's 45% share). AdSense US-viewer withholding runs ${countryMeta.usWithholdingRate}, and settled monthly payouts above ${countryMeta.adsenseThreshold} arrive between the 21st and 26th via ${countryMeta.payoutMethod}.`;

    return (
        <ToolShell
            geoAeo={
                <GeoAeoHead
                    {...GEO_AEO_PRESETS.countryPage(
                        countryData.name,
                        countryData.currency,
                        countryData.rpmRange.avg,
                        countryData.code,
                    )}
                    pathname={`/tools/youtube-earnings-calculator/${country}`}
                />
            }
            jsonLd={combinedSchema}
            breadcrumbs={[
                { name: "Home", href: "/" },
                { name: "Tools", href: "/tools" },
                { name: "Earnings Calculator", href: "/tools/youtube-earnings-calculator" },
                { name: countryData.name },
            ]}
            accentGradient="from-emerald-500 via-teal-500 to-cyan-500"
            icon={
                <ToolIcon3D
                    slug="youtube-earnings-calculator"
                    category="analytics-earnings"
                    size="lg"
                    badge={countryData.code}
                    className="mt-0.5"
                />
            }
            badge={
                <>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-black">
                        {countryData.code}
                    </span>
                    <span>{countryData.name} Edition · 2026 Updated ({countryData.currency})</span>
                </>
            }
            title={
                <>
                    YouTube Earnings Calculator{" "}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-600">
                        {countryData.name}
                    </span>{" "}
                    — CPM &amp; RPM 2026
                </>
            }
            subtitle={`Estimate YouTube income for creators in ${countryData.name} using updated CPM/RPM ranges (${countryData.currency}). Free planning tool — verify results in YouTube Studio.`}
            directAnswer={
                <DirectAnswerBox
                    eyebrow={`${countryData.name} Direct Answer · 2026–2027`}
                    answer={directAnswerSummary}
                    accent="emerald"
                    metrics={[
                        { label: "2026–2027 CPM Range", value: `${cpmRangeText} USD` },
                        { label: "Creator RPM Range", value: `${rpmRangeText} USD` },
                        {
                            label: "US Tax & Payout Rail",
                            value: `${shortWithholding} · ${countryMeta.payoutMethod}`,
                        },
                    ]}
                />
            }
            consoleTitle={`${countryData.name} (${countryData.currency}) YouTube RPM Studio`}
            consoleIconColorClass="text-emerald-300"
            consoleBadge={`Avg $${countryData.rpmRange.avg.toFixed(2)} RPM`}
            workspace={
                <EarningsCalculator
                    initialRPM={countryData.rpmRange.avg}
                    currency={countryData.currency}
                    countryName={countryData.name}
                    countryCode={countryData.code}
                    showFinanceWorkflow
                />
            }
            faqHeading={`${countryData.name} YouTube earnings FAQ`}
            faqs={countryFaqs}
            sidebarSlug="youtube-earnings-calculator"
            stateTaxHref="/tools/creator-tax-calculator"
            stateTaxLabel="Compare 50 US State Creator Taxes"
            afterFaqSlot={
                <AdSectionIgnore>
                    <div className="space-y-6">
                        {countryData.slug === "usa" && (
                            <div className="card-3d rounded-3xl p-6 sm:p-8 border border-blue-200/80 bg-gradient-to-br from-blue-50/60 via-white to-emerald-50/40">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <h3 className="font-bold text-slate-900 flex items-center gap-2 font-outfit text-lg">
                                        <FaFileInvoiceDollar className="text-blue-600" />
                                        <span>US Creator Tax &amp; S-Corp Calculators by State</span>
                                    </h3>
                                    <Link
                                        href="/tools/creator-tax-calculator"
                                        className="text-xs font-bold text-blue-700 hover:underline"
                                    >
                                        All 50 states →
                                    </Link>
                                </div>
                                <p className="text-sm text-slate-600 mb-4">
                                    Compare 2026 Federal 15.3% SE tax, state income tax brackets, LLC fees, and Form 2553 S-Corp savings in the top 10 US creator states:
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                    {Array.from(INDEXED_US_STATE_TAX_SLUGS).map((stateSlug) => {
                                        const st = getStateTaxBySlug(stateSlug);
                                        if (!st) return null;
                                        return (
                                            <Link
                                                key={st.slug}
                                                href={`/tools/creator-tax-calculator/${st.slug}`}
                                                className="flex items-center justify-between gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 hover:border-blue-500 hover:text-blue-700 transition-colors"
                                            >
                                                <span className="truncate">{st.stateName}</span>
                                                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black shrink-0">
                                                    {st.stateCode}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        <p className="text-sm text-slate-600">
                            Full multi-country table:{" "}
                            <Link href="/resources/youtube-cpm-rates" className="text-purple-600 font-semibold hover:underline">
                                YouTube CPM rates by country
                            </Link>
                            . Data last reviewed {DATA_LAST_REVIEWED}.
                        </p>
                        <div className="card-3d rounded-3xl p-6 sm:p-8">
                            <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 font-outfit text-lg">
                                <FaGlobeAmericas className="text-purple-600" />
                                <span>{`Compare with all ${countryCPMData.length} countries`}</span>
                            </h3>
                            <p className="text-sm text-slate-600 mb-5">
                                Same calculator localized for each market — prioritized by highest-CPM Tier 1 markets first.
                            </p>
                            {[
                                {
                                    label: "Top Tier-1 Markets (Highest CPM)",
                                    countries: countryCPMData.filter(
                                        (c) => PRIORITY_TIER1_CODES.has(c.code) && c.slug !== country,
                                    ),
                                    linkable: true,
                                    compact: false,
                                },
                                {
                                    label: "Other Tier-1 & Tier-2 Markets",
                                    countries: countryCPMData.filter(
                                        (c) =>
                                            !PRIORITY_TIER1_CODES.has(c.code) &&
                                            (TIERS.TIER1.countries.includes(c.code) ||
                                                TIERS.TIER2.countries.includes(c.code)) &&
                                            c.slug !== country,
                                    ),
                                    linkable: isCountryEarningsIndexable("FR"),
                                    compact: true,
                                },
                            ].map((group) => (
                                <div key={group.label} className="mb-4">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                                        {group.label}
                                    </p>
                                    <div className={`flex flex-wrap ${group.compact ? "gap-1.5" : "gap-2"}`}>
                                        {group.countries.map((c) =>
                                            group.linkable ? (
                                                <Link
                                                    key={c.slug}
                                                    href={`/tools/youtube-earnings-calculator/${c.slug}`}
                                                    className={
                                                        group.compact
                                                            ? "inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:border-purple-500 hover:text-purple-600 transition-colors"
                                                            : "inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-200 rounded-lg text-sm font-bold text-slate-900 hover:border-emerald-500 hover:text-emerald-700 transition-colors"
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            group.compact
                                                                ? "text-[10px] font-black text-slate-500"
                                                                : "px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-black"
                                                        }
                                                    >
                                                        {c.code}
                                                    </span>
                                                    <span>{c.name}</span>
                                                </Link>
                                            ) : (
                                                <span
                                                    key={c.slug}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                                                >
                                                    <span className="text-[10px] font-black text-slate-500">
                                                        {c.code}
                                                    </span>
                                                    <span>{c.name}</span>
                                                </span>
                                            ),
                                        )}
                                    </div>
                                </div>
                            ))}
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700 mb-4">
                                <div className="font-bold text-slate-900 mb-1">
                                    Tier 3 — Emerging markets ({TIERS.TIER3.countries.length})
                                </div>
                                <p className="leading-relaxed text-slate-600">
                                    {countryCPMData
                                        .filter((c) => TIERS.TIER3.countries.includes(c.code) && c.slug !== country)
                                        .slice(0, 8)
                                        .map((c) => `${c.name} (~$${c.rpmRange.avg.toFixed(2)} RPM)`)
                                        .join(", ")}
                                    {TIERS.TIER3.countries.length > 8 ? ` + ${TIERS.TIER3.countries.length - 8} more` : ""}.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-4">
                                <Link
                                    href="/tools/youtube-earnings-calculator"
                                    className="px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-medium hover:bg-purple-200 transition-colors"
                                >
                                    View Global Average
                                </Link>
                                <Link
                                    href="/resources/youtube-cpm-rates"
                                    className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:border-purple-500 hover:text-purple-600 transition-colors"
                                >
                                    {`Full ${countryCPMData.length}-country CPM table`}
                                </Link>
                            </div>
                        </div>
                    </div>
                </AdSectionIgnore>
            }
        >
                            <div className="mb-8">
                                <QuickAnswerCapsule
                                    question={`Quick Answer: How much does YouTube pay in ${countryData.name}?`}
                                    answer={`In ${countryData.name} (${tier.label}), YouTube creators typically earn $${countryData.rpmRange.min.toFixed(2)}–$${countryData.rpmRange.max.toFixed(2)} USD per 1,000 views (average $${countryData.rpmRange.avg.toFixed(2)} USD RPM). For 100,000 views, estimated AdSense revenue is $${Math.round(earn100kMin).toLocaleString("en-US")}–$${Math.round(earn100kMax).toLocaleString("en-US")} USD (midpoint ${payout100kSummary}).`}
                                    keyPoints={[
                                        `Average RPM: $${countryData.rpmRange.avg.toFixed(2)} USD per 1,000 views ($${countryData.rpmRange.min.toFixed(2)}–$${countryData.rpmRange.max.toFixed(2)})`,
                                        `Advertiser CPM: $${countryData.cpmRange.avg.toFixed(2)} USD average ($${countryData.cpmRange.min.toFixed(2)}–$${countryData.cpmRange.max.toFixed(2)})`,
                                        `100,000 Views Midpoint: ~${payout100kSummary}`,
                                        `1 Million Views Midpoint: ~${payout1mSummary} · US Withholding: ${countryMeta.usWithholdingRate}`,
                                    ]}
                                    badgeText={`${countryData.name} 2026 Summary`}
                                />
                            </div>

                            {/* Top Affiliate Recommendation */}
                            <AffiliateBanner toolId="vidiq" variant="compact" />


                            {/* Country Stats Grid */}
                            <div className="grid sm:grid-cols-2 gap-4 mt-8">
                                <div className="card-3d p-6 rounded-2xl">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaChartLine className="text-emerald-600 text-xl" />
                                        <h3 className="font-bold text-slate-900">Average CPM</h3>
                                    </div>
                                    <div className="text-3xl font-bold text-slate-900">
                                        ${countryData.cpmRange.min} - ${countryData.cpmRange.max}
                                    </div>
                                    <p className="text-slate-600 text-sm">per 1,000 views in {countryData.name}</p>
                                </div>
                                <div className="card-3d p-6 rounded-2xl">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaGlobeAmericas className="text-blue-600 text-xl" />
                                        <h3 className="font-bold text-slate-900">Est. RPM</h3>
                                    </div>
                                    <div className="text-3xl font-bold text-slate-900">
                                        ${countryData.rpmRange.min} - ${countryData.rpmRange.max}
                                    </div>
                                    <p className="text-slate-600 text-sm">Actual revenue per 1k views</p>
                                </div>
                            </div>

                            {/* Content Section */}
                            <div className="card-3d rounded-3xl p-6 sm:p-8 space-y-6">
                                <h2 className="text-2xl font-bold text-slate-900 font-outfit">
                                    How Much Does YouTube Pay in {countryData.name}? (2026)
                                </h2>
                                <p className="text-slate-600 leading-relaxed text-lg">
                                    {countryData.name} is a <strong>{tier.label}</strong> advertiser market
                                    ({tier.description.toLowerCase()}). {countryMeta.marketInsight}
                                </p>
                                <p className="text-slate-600 leading-relaxed text-lg">
                                    Planning CPM for {countryData.name} is about{" "}
                                    <strong>${countryData.cpmRange.min.toFixed(2)}–${countryData.cpmRange.max.toFixed(2)} USD</strong>
                                    {countryData.currency !== "USD" ? ` (settled locally in ${countryData.currency})` : ""}.
                                    Mid creator RPM sits near <strong>${avgRpm.toFixed(2)} USD</strong>. Top domestic verticals here —{" "}
                                    {countryMeta.topLocalNiches.join(", ")} — routinely double broad entertainment RPM.
                                </p>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-slate-600">
                                                <th scope="col" className="py-2 pr-4 font-semibold">Views</th>
                                                <th scope="col" className="py-2 pr-4 font-semibold">Low RPM (${countryData.rpmRange.min.toFixed(2)})</th>
                                                <th scope="col" className="py-2 pr-4 font-semibold">Mid RPM (${avgRpm.toFixed(2)})</th>
                                                {countryData.currency !== "USD" && (
                                                    <th scope="col" className="py-2 pr-4 font-semibold">Mid ({countryData.currency})</th>
                                                )}
                                                <th scope="col" className="py-2 font-semibold">High RPM (${countryData.rpmRange.max.toFixed(2)})</th>
                                            </tr>
                                        </thead>
                                        <tbody className="text-slate-800 font-medium">
                                            {[10_000, 100_000, 1_000_000].map((views) => {
                                                const midUsd = estimateEarnings(views, avgRpm);
                                                return (
                                                    <tr key={views} className="border-b border-slate-100">
                                                        <td className="py-2 pr-4">{views.toLocaleString("en-US")}</td>
                                                        <td className="py-2 pr-4">${Math.round(estimateEarnings(views, countryData.rpmRange.min)).toLocaleString("en-US")}</td>
                                                        <td className="py-2 pr-4 font-bold text-emerald-700">${Math.round(midUsd).toLocaleString("en-US")}</td>
                                                        {countryData.currency !== "USD" && (
                                                            <td className="py-2 pr-4 font-bold text-slate-900">
                                                                ~{formatMoneyRounded(midUsd, countryData.currency)}
                                                            </td>
                                                        )}
                                                        <td className="py-2">${Math.round(estimateEarnings(views, countryData.rpmRange.max)).toLocaleString("en-US")}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <p className="text-slate-600 text-sm">
                                    These are AdSense planning estimates for a {countryData.name}-heavy audience, not
                                    official payouts. Compare with{" "}
                                    <Link href="/blog/how-much-youtube-pays-per-1000-views-2026" className="text-purple-600 font-semibold hover:underline">
                                        1 million view earnings
                                    </Link>{" "}
                                    and the{" "}
                                    <Link href="/resources/youtube-cpm-rates" className="text-purple-600 font-semibold hover:underline">
                                        full country CPM table
                                    </Link>.
                                </p>
                            </div>

                            {/* Country-Specific Tax, W-8BEN & Payout Intelligence */}
                            <section className="card-3d rounded-3xl p-6 sm:p-8 space-y-5" aria-labelledby="country-tax-payout">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <h2 id="country-tax-payout" className="text-xl sm:text-2xl font-bold text-slate-900 font-outfit">
                                        {countryData.name} Creator Tax, W-8BEN &amp; Payout Rules (2026)
                                    </h2>
                                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold shrink-0">
                                        US Treaty Rate: {countryMeta.usWithholdingRate}
                                    </span>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
                                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                            <FaFileInvoiceDollar className="text-purple-600 shrink-0" />
                                            <span>US Form W-8BEN &amp; Domestic Tax</span>
                                        </h3>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            <strong>US Withholding:</strong> {countryMeta.usTaxNote}
                                        </p>
                                        <p className="text-xs text-slate-600 leading-relaxed pt-1">
                                            <strong>Local Filing ({countryMeta.localTaxAuthority}):</strong> {countryMeta.localTaxNote}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
                                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                            <FaUniversity className="text-emerald-600 shrink-0" />
                                            <span>AdSense Threshold, Rail &amp; Seasonality</span>
                                        </h3>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            <strong>Payout Minimum:</strong> {countryMeta.adsenseThreshold} via {countryMeta.payoutMethod}.
                                        </p>
                                        <p className="text-xs text-slate-600 leading-relaxed pt-1">
                                            <strong>Seasonality:</strong> {countryMeta.seasonalityNote}
                                        </p>
                                    </div>
                                </div>

                                <div className="rounded-xl bg-purple-50/60 border border-purple-200/70 p-4">
                                    <div className="text-xs font-bold uppercase tracking-wider text-purple-800 mb-2">
                                        Highest-CPM Domestic Advertiser Verticals in {countryData.name}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {countryMeta.topLocalNiches.map((niche) => (
                                            <span key={niche} className="px-3 py-1 rounded-lg bg-white border border-purple-200 text-xs font-semibold text-slate-800">
                                                {niche}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </section>

                            {/* Tier 1 Benchmark Comparison */}
                            <div className="my-8">
                                <Tier1ComparisonMatrix />
                            </div>

                            {/* International Banking & Wire Fee Savings */}
                            <div className="my-8">
                                <InternationalPayoutCallout />
                            </div>
        </ToolShell>
    );
}
