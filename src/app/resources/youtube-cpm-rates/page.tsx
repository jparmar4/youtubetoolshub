import { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { INDEX_TIER2_COUNTRY_PAGES } from "@/config/index-policy";
import { countryCPMData, TIERS } from "@/lib/cpm-data";
import { combineSchemasToGraph, getFAQSchema, getHowToSchema, getBreadcrumbSchema, getDatasetSchema, getGlobalAlternates } from "@/lib/seo";
import { withWave1Alternates } from "@/lib/i18n-wave1";
import { DATA_LAST_REVIEWED, speakableAnswers, citableFacts } from "@/lib/seo-data";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";

import AffiliateBanner from "@/components/ads/AffiliateBanner";
import AdSlot from "@/components/ads/AdSlot";
import { AdSectionIgnore, AdSectionPrioritize } from "@/components/ads/AdSectionTarget";
import HighRpmSidebar from "@/components/tools/HighRpmSidebar";
import { AD_SLOTS } from "@/lib/adsense";
import EarningsCalculatorCTA from "@/components/blog/EarningsCalculatorCTA";
import NicheProfitabilityHeatmap from "@/components/tools/NicheProfitabilityHeatmap";
import ShareButtons from "@/components/ui/ShareButtons";

export const metadata: Metadata = {
    title: {
        absolute: `2027 YouTube CPM & RPM by Country (Compare All ${countryCPMData.length} Markets)`,
    },
    description:
        `Compare 2027 YouTube CPM & RPM across ${countryCPMData.length} countries and 12 niches—see which Tier-1 markets pay 10× more per 1K views plus run our free revenue calculator.`,
    keywords: [
        "youtube cpm rates by country 2027",
        "youtube cpm rates",
        "youtube rpm by country",
        "how much does youtube pay per 1000 views",
        "youtube cpm india",
        "youtube cpm usa",
        "youtube cpm uk",
        "youtube monetization rates",
        "youtube adsense cpm",
        "highest cpm countries youtube",
        "youtube earnings per 1000 views by country",
        "youtube cpm calculator",
        "youtube rpm vs cpm",
    ],
    alternates: withWave1Alternates("/resources/youtube-cpm-rates", getGlobalAlternates("/resources/youtube-cpm-rates")),
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
        },
    },
    openGraph: {
        title: "YouTube CPM Rates by Country 2027 — Full Data Table",
        description:
            `Complete YouTube CPM and RPM data for ${countryCPMData.length} countries. Finance, Tech, Gaming niche breakdowns. Updated for 2026–2027.`,
        type: "article",
        publishedTime: "2026-01-15T00:00:00.000Z",
        modifiedTime: `${DATA_LAST_REVIEWED}T00:00:00.000Z`,
        authors: [siteConfig.editorial.name],
        section: "Monetization Data",
        url: `${siteConfig.url}/resources/youtube-cpm-rates`,
        images: [
            {
                url: `${siteConfig.url}/resources/youtube-cpm-rates/opengraph-image`,
                width: 1200,
                height: 675,
                alt: "YouTube CPM & RPM Rates by Country 2026–2027",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "YouTube CPM Rates by Country 2027",
        description:
            `${countryCPMData.length} countries. US avg CPM ~$14.50. Free data table + earnings calculator.`,
        images: [`${siteConfig.url}/resources/youtube-cpm-rates/opengraph-image`],
    },
    other: {
        "article:author": siteConfig.editorial.name,
        "article:published_time": "2026-01-15T00:00:00.000Z",
        "article:modified_time": `${DATA_LAST_REVIEWED}T00:00:00.000Z`,
        "article:section": "Monetization Data",
        "pinterest:media": `${siteConfig.url}/resources/youtube-cpm-rates/pinterest-image`,
    },
};

const pageFAQs = [
    {
        question: "What is a good YouTube CPM rate in 2026?",
        answer:
            "A good YouTube CPM in 2026 depends on your audience location and niche. For US audiences, $8–$25 CPM is average, with Finance and Business niches reaching $20–$50. Global average CPM across all countries is roughly $2–$5. Creators targeting Tier 1 countries (US, UK, CA, AU) consistently earn 5–10x more per 1,000 views than those with primarily Indian or Southeast Asian audiences.",
    },
    {
        question: "Which country has the highest YouTube CPM?",
        answer:
            "The United States consistently has the highest YouTube CPM, averaging $8–$25 per 1,000 ad impressions, with Finance niche channels reaching $20–$50. Australia, Switzerland, Norway, and Canada also rank among the top CPM countries, all averaging $7–$14 CPM. These Tier 1 markets have dense advertiser competition and high consumer purchasing power.",
    },
    {
        question: "What is the difference between YouTube CPM and RPM?",
        answer:
            "CPM (Cost Per Mille) is the advertiser-side cost per 1,000 ad impressions. RPM (Revenue Per Mille) is the creator metric for revenue earned per 1,000 views. RPM is usually lower because it is calculated after revenue sharing and includes views that did not show an ad. Check the Revenue tab in YouTube Studio for your own RPM.",
    },
    {
        question: "What is YouTube CPM in India in 2026?",
        answer:
            "YouTube CPM in India in 2026 averages $0.50–$3.00, with an average of $1.50 CPM. This gives Indian creators an RPM of roughly $0.20–$1.50 per 1,000 views. To increase earnings, Indian creators should focus on content that attracts US, UK, or Australian viewers — such as tech reviews in English, finance education, or tools tutorials.",
    },
    {
        question: "What YouTube niche has the highest CPM?",
        answer:
            "Personal Finance & Investing has the highest YouTube CPM in 2026, averaging $12–$45 CPM in the US ($22 average). Business & Entrepreneurship ($10–$35), Digital Marketing ($8–$22), and Technology ($8–$20) also rank among the highest. Gaming and Entertainment have some of the lowest CPMs at $1–$6, despite having large audiences.",
    },
    {
        question: "How can I increase my YouTube CPM?",
        answer:
            "Your audience, topic, advertiser demand, and season all affect earnings. Start by reviewing your own Revenue and audience-geography reports in YouTube Studio. For eligible monetized videos that are at least 8 minutes long, use mid-roll ad breaks at natural pauses; YouTube decides whether an eligible slot actually serves an ad.",
    },
    {
        question: "Why does my YouTube RPM fluctuate month to month?",
        answer:
            "YouTube RPM fluctuates due to: (1) Seasonal advertiser spend — Q4 (Oct–Dec) is highest, Q1 (Jan–Feb) drops 20–40%. (2) Your audience's geographic mix changing. (3) Ad format fill rates varying. (4) New video topics attracting different advertiser categories. Tracking your RPM in YouTube Studio Analytics monthly helps identify which content types earn the most.",
    },
    {
        question: "Does YouTube CPM vary by video length?",
        answer:
            "Length can affect monetization opportunities: monetized videos that are 8 minutes or longer can use mid-roll ad breaks. It does not guarantee more revenue, because YouTube decides whether an eligible ad slot serves and viewer experience still matters. Make videos as long as the topic needs, rather than padding them for ads.",
    },
    {
        question: "What is YouTube CPM in the United States in 2026?",
        answer:
            "This page uses a directional US planning range of $8–$25 CPM per 1,000 ad impressions. Your actual result can fall outside that range depending on the audience, content, ad demand, and season. Use the calculator for scenarios, then use YouTube Studio as the source of truth for your channel.",
    },
    {
        question: "How accurate is this CPM data?",
        answer:
            "This data represents industry estimates compiled from aggregated creator reports, AdSense benchmarks, and publicly available monetization research for 2026. Actual CPM varies based on your specific audience demographics, content type, ad format mix, and seasonality. Use this as a directional guide rather than a guaranteed rate. Your YouTube Studio Analytics will always show your exact RPM.",
    },
    {
        question: "How much does YouTube pay per 1,000 views in 2026?",
        answer: speakableAnswers.howMuchYoutubePays,
    },
    {
        question: "Does YouTube pay the same in every country?",
        answer:
            "No. Advertiser demand and consumer purchasing power differ by country, so CPM and RPM vary widely. Tier 1 markets (US, UK, Canada, Australia, and several Northern European countries) typically pay several times more than Tier 3 markets. Always check audience geography in YouTube Analytics, not only total views.",
    },
    {
        question: "What is a good YouTube RPM?",
        answer:
            `A “good” RPM depends on audience location and niche. Many US-leaning channels see roughly ${citableFacts.usRpmRange} RPM. Global averages are often lower. Finance and business niches with Tier 1 viewers tend to outperform gaming and pure entertainment on RPM even at similar view counts.`,
    },
    {
        question: "How do I estimate monthly YouTube AdSense income?",
        answer:
            "Use estimated monthly earnings ≈ (monthly views ÷ 1,000) × RPM. Example: 100,000 views at $5 RPM ≈ $500/month. Adjust RPM using country and niche ranges, then verify against YouTube Studio. Free calculator: YouTube Tools Hub Earnings Calculator.",
    },
    {
        question: "When are YouTube CPM rates highest during the year?",
        answer:
            "CPMs are often highest in Q4 (October–December) when advertisers raise holiday spend — lifts of 20–50% versus quieter months are common in Tier 1 markets. Q1 frequently softens as budgets reset. Plan high-value uploads before and during Q4 when possible.",
    },
    {
        question: "Is Shorts RPM the same as long-form RPM?",
        answer:
            "Usually no. Shorts monetization uses different product economics than long-form AdSense mid-rolls. Many creators report lower effective RPM on Shorts than on long-form videos with the same audience. Compare both in YouTube Studio rather than assuming one RPM for all formats.",
    },
];

const howToSchema = getHowToSchema({
    name: "How to Increase Your YouTube CPM in 2026",
    description:
        "Use YouTube Studio revenue data and eligible mid-roll settings to make better monetization decisions.",
    totalTime: "PT30D",
    steps: [
        {
            name: "Target Tier 1 country audiences",
            text: "Review the geography of viewers who already watch your channel, then make content that genuinely serves the audiences you want to reach. Geography can affect advertiser demand, but it does not guarantee a rate.",
        },
        {
            name: "Switch to high-CPM niches",
            text: "Finance, investing, business, technology, and digital marketing consistently deliver $10–$45 CPM in the US versus $1–$3 for gaming or entertainment. Even a partial pivot — adding a 'YouTube monetization tips' series — can lift your average RPM significantly.",
        },
        {
            name: "Review monetization settings",
            text: "Turn on monetization for eligible videos and review the current settings in YouTube Studio. YouTube automatically chooses suitable pre-roll and post-roll formats; overlay ads are retired.",
        },
        {
            name: "Make videos longer than 8 minutes",
            text: "Monetized videos that are 8 minutes or longer can use mid-roll ad breaks. Place them at natural pauses, and remember that an eligible slot is not guaranteed to serve an ad.",
        },
        {
            name: "Post during Q4 (October–December)",
            text: "Advertiser budgets peak in Q4 as brands push holiday spending. YouTube CPM rates in the US can jump 20–50% in November and December. Schedule your highest-quality, most monetization-friendly content during this period.",
        },
    ],
});

const faqSchema = getFAQSchema(pageFAQs);

const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: siteConfig.url },
    { name: "Resources", url: `${siteConfig.url}/resources` },
    { name: "YouTube CPM Rates 2026", url: `${siteConfig.url}/resources/youtube-cpm-rates` },
]);

const datasetSchema = getDatasetSchema({
    name: "YouTube CPM and RPM Rates by Country 2026",
    description:
        `Industry estimates of YouTube CPM (Cost Per Mille), RPM (Revenue Per Mille), and US AdSense Tax Withholding rates for ${countryCPMData.length} countries across Tier 1, Tier 2, and Tier 3 markets, plus niche-level benchmarks for Personal Finance, Technology, and Gaming.`,
    url: `${siteConfig.url}/resources/youtube-cpm-rates`,
    dateModified: DATA_LAST_REVIEWED,
    temporalCoverage: "2026-01-01/2027-12-31",
    variableMeasured: ["CPM", "RPM", "Tax Withholding", "Country", "Niche"],
    spatialCoverage: { "@type": "Place", name: "Global" },
});

const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${siteConfig.url}/resources/youtube-cpm-rates#article`,
    headline: `YouTube CPM & RPM Rates by Country 2026 (${countryCPMData.length} Markets)`,
    description:
        `YouTube CPM & RPM by country for ${countryCPMData.length} markets in 2026. US, UK, Canada, Australia, and Tier-2/3 benchmarks plus high-CPM niches.`,
    url: `${siteConfig.url}/resources/youtube-cpm-rates`,
    image: {
        "@type": "ImageObject",
        url: `${siteConfig.url}/resources/youtube-cpm-rates/opengraph-image`,
        width: 1200,
        height: 675,
        representativeOfPage: true,
    },
    author: {
        "@type": "Person",
        "@id": `${siteConfig.editorial.url}#person`,
        name: siteConfig.editorial.name,
        url: siteConfig.editorial.url,
        jobTitle: siteConfig.editorial.jobTitle,
        worksFor: { "@id": `${siteConfig.url}/#organization` },
    },
    publisher: { "@id": `${siteConfig.url}/#organization` },
    datePublished: "2025-01-01",
    dateModified: DATA_LAST_REVIEWED,
    mainEntityOfPage: { "@type": "WebPage", "@id": `${siteConfig.url}/resources/youtube-cpm-rates` },
};

const tier1 = countryCPMData.filter((c) => TIERS.TIER1.countries.includes(c.code));
const tier2 = countryCPMData.filter((c) => TIERS.TIER2.countries.includes(c.code));
const tier3 = countryCPMData.filter((c) => TIERS.TIER3.countries.includes(c.code));

function CPMTable({
    countries,
    tierLabel,
    tierColor,
    linkCountries = false,
}: {
    countries: typeof countryCPMData;
    tierLabel: string;
    tierColor: string;
    linkCountries?: boolean;
}) {
    return (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-sm">
            <table className="w-full text-sm tabular-nums [&_th]:px-4 [&_th]:py-3 [&_th]:font-bold [&_td]:px-4 [&_td]:py-3">
                <caption className="sr-only">{tierLabel} YouTube CPM rates by country</caption>
                <thead>
                    <tr className={`${tierColor} text-white`}>
                        <th scope="col" className="text-left">Country</th>
                        <th scope="col" className="text-right">CPM Min</th>
                        <th scope="col" className="text-right">CPM Avg</th>
                        <th scope="col" className="text-right">CPM Max</th>
                        <th scope="col" className="text-right">RPM Avg</th>
                    </tr>
                </thead>
                <tbody className="[&_tr:nth-child(even)]:bg-slate-50 [&_tr:nth-child(odd)]:bg-white">
                    {countries.map((c) => (
                        <tr key={c.code}>
                            <td className="font-medium text-slate-900">
                                {linkCountries ? (
                                    <Link
                                        href={`/tools/youtube-earnings-calculator/${c.slug}`}
                                        className="hover:text-emerald-700 hover:underline inline-flex items-center"
                                    >
                                        <span className="mr-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">
                                            {c.code}
                                        </span>
                                        {c.name}
                                    </Link>
                                ) : (
                                    <span className="inline-flex items-center">
                                        <span className="mr-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">
                                            {c.code}
                                        </span>
                                        {c.name}
                                    </span>
                                )}
                                <span className="ml-2 text-xs text-slate-500">({c.currency})</span>
                            </td>
                            <td className="text-right text-slate-600">${c.cpmRange.min.toFixed(2)}</td>
                            <td className="text-right font-bold text-slate-900">${c.cpmRange.avg.toFixed(2)}</td>
                            <td className="text-right text-slate-600">${c.cpmRange.max.toFixed(2)}</td>
                            <td className="text-right text-emerald-700 font-semibold">${c.rpmRange.avg.toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function YouTubeCPMRatesPage() {
    return (
        <>
            <GeoAeoHead
                {...GEO_AEO_PRESETS.resourcePage(
                    "YouTube CPM Rates by Country 2026",
                    `Complete YouTube CPM and RPM planning table for ${countryCPMData.length} countries plus niche context for 2026.`,
                    "YouTube CPM Rates by Country",
                    speakableAnswers.howMuchYoutubePays,
                    [
                        `Data last reviewed: ${DATA_LAST_REVIEWED}`,
                        `US CPM planning range often ${citableFacts.usCpmRange}`,
                        "RPM is what creators earn per 1,000 views after platform share",
                        "Use the free earnings calculator for country scenarios",
                    ],
                    DATA_LAST_REVIEWED,
                )}
                pathname="/resources/youtube-cpm-rates"
            />
            {/* Structured Data */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(
                        combineSchemasToGraph(faqSchema, howToSchema, breadcrumbSchema, datasetSchema, articleSchema),
                    ),
                }}
            />

            <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white overflow-x-clip">
                {/* Hero */}
                <section className="relative overflow-hidden py-12 sm:py-16 bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.15),transparent_60%)]" />
                    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                        <AdSectionIgnore>
                            <Breadcrumb
                                items={[
                                    { name: "Home", href: "/" },
                                    { name: "Resources", href: "/resources" },
                                    { name: "YouTube CPM Rates 2026" },
                                ]}
                                className="mb-8 text-slate-300 [&_a]:text-slate-300 [&_a:hover]:text-white [&_span]:text-white [&_svg]:text-slate-400"
                            />
                        </AdSectionIgnore>
                        <div className="text-center">
                            <span className="inline-block px-4 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-200 text-xs font-bold uppercase tracking-widest mb-6">
                                Updated for 2026 · {countryCPMData.length} Countries
                            </span>
                            <h1 className="text-3xl md:text-4xl font-black text-white mb-6 tracking-tight leading-tight">
                                YouTube CPM Rates{" "}<br />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
                                    by Country 2026
                                </span>
                            </h1>
                            <p className="text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed mb-8">
                                Complete CPM and RPM data for {countryCPMData.length} countries. Understand exactly how much YouTube pays per 1,000 views in your market — and how to maximize your earnings.
                            </p>
                            <div className="max-w-2xl mx-auto text-left">
                                <QuickAnswerCapsule
                                    question="Quick Answer: What is the average YouTube CPM by country in 2026?"
                                    answer={`Average YouTube CPM in the United States is $8–$25 per 1,000 ad impressions ($14.50 avg). The UK averages $6–$18, Canada $6.50–$20, Australia $7.50–$22, and India $0.50–$3.00. Finance and Business niches earn 3–5x more than Gaming in every market. (Reviewed ${DATA_LAST_REVIEWED}).`}
                                    keyPoints={[
                                        "United States: $8.00–$25.00 CPM ($14.50 average)",
                                        "United Kingdom: $6.00–$18.00 CPM ($11.00 average)",
                                        "Australia & Canada: $6.50–$22.00 CPM ($13.00 average)",
                                        "India & Tier 3: $0.50–$3.00 CPM ($1.50 average)",
                                    ]}
                                    badgeText="Quick Summary"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
                        <div className="lg:col-span-8 min-w-0 space-y-14">
                            <AdSectionPrioritize>

                    {/* Key Stats */}
                    <section>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[
                                { label: "US Avg CPM", value: "$14.50", sub: "Highest globally", color: "from-purple-500 to-purple-700" },
                                { label: "Finance Niche CPM", value: "$22 avg", sub: "Up to $50 in US", color: "from-emerald-500 to-emerald-700" },
                                { label: "India Avg CPM", value: "$1.50", sub: "Tier 3 market", color: "from-orange-500 to-orange-700" },
                                { label: "Countries Tracked", value: `${countryCPMData.length}`, sub: "Updated 2026", color: "from-pink-500 to-pink-700" },
                            ].map((stat) => (
                                <div key={stat.label} className={`bg-gradient-to-br ${stat.color} rounded-2xl p-5 text-white text-center shadow-lg`}>
                                    <div className="text-3xl font-black mb-1">{stat.value}</div>
                                    <div className="text-sm font-bold opacity-95">{stat.label}</div>
                                    <div className="text-xs opacity-85 mt-1">{stat.sub}</div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <EarningsCalculatorCTA
                        variant="card"
                        contextLabel="Turn CPM data into your estimate"
                    />

                    {/* Quick Section & Market Jump Bar */}
                    <nav
                        aria-label="CPM report sections"
                        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xs"
                    >
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 px-2">
                            Jump to:
                        </span>
                        {[
                            { href: "#tier-1", label: `Tier 1 (${tier1.length})` },
                            { href: "#tier-2", label: `Tier 2 (${tier2.length})` },
                            { href: "#tier-3", label: `Tier 3 (${tier3.length})` },
                            { href: "#niche-heatmap", label: "2026 Niche RPM Heatmap" },
                            { href: "#how-to-increase", label: "Raise Your CPM" },
                        ].map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-purple-50 text-slate-800 hover:text-purple-700 text-xs font-bold border border-slate-200 hover:border-purple-300 transition-colors"
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>

                    <AffiliateBanner toolId="vidiq" variant="compact" />

                    {/* What is CPM section */}
                    <section className="card-3d rounded-3xl p-8 md:p-12">
                        <h2 className="text-3xl font-black text-slate-900 mb-4 font-outfit">What is YouTube CPM?</h2>
                        <p className="text-slate-600 text-lg leading-relaxed mb-6">
                            <strong>CPM (Cost Per Mille)</strong> is the amount advertisers pay YouTube for every 1,000 ad impressions served on your videos. <strong>RPM (Revenue Per Mille)</strong> is what you actually receive per 1,000 video views — after YouTube takes its 45% revenue share.
                        </p>
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 font-mono text-sm">
                            <div className="text-slate-600 mb-1">// The relationship between CPM and RPM:</div>
                            <div className="text-slate-900">Your RPM ≈ CPM × 0.55 × Ad Fill Rate</div>
                            <div className="text-slate-600 mt-2 text-xs">Example: $14.50 CPM × 55% share × 80% fill = ~$6.38 RPM</div>
                        </div>
                        <p className="text-slate-600 mt-4 leading-relaxed">
                            Not every view generates an ad impression (ad fill rate is typically 60–85%). That&apos;s why your RPM is always lower than your CPM. The data tables below show both figures for accurate income planning. Looking at the advertiser side of the auction? Read our{" "}
                            <Link href="/blog/youtube-ads-cost-per-view-cpv-marketing-tools" className="text-purple-700 font-semibold hover:underline">
                                2026 YouTube Video Ads Cost (CPV &amp; CPM) Guide
                            </Link>{" "}
                            or model media budgets with the{" "}
                            <Link href="/tools/youtube-ads-cost-calculator" className="text-purple-700 font-semibold hover:underline">
                                YouTube Ads Cost Calculator
                            </Link>.
                        </p>
                    </section>


                    {/* Tier 1 Table */}
                    <section id="tier-1" className="scroll-mt-24">
                        <div className="mb-6">
                            <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-bold uppercase tracking-widest mb-3">Tier 1</span>
                            <h2 className="text-3xl font-black text-slate-900 font-outfit">Premium Markets — Highest CPM</h2>
                            <p className="text-slate-600 mt-2">US, UK, Canada, Australia, Germany, Switzerland, and Nordic countries. Advertisers pay the most to reach these audiences.</p>
                        </div>
                        <CPMTable countries={tier1} tierLabel="Tier 1" tierColor="bg-purple-700" linkCountries={true} />
                    </section>

                    {/* Tier 2 Table */}
                    <section id="tier-2" className="scroll-mt-24">
                        <div className="mb-6">
                            <span className="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase tracking-widest mb-3">Tier 2</span>
                            <h2 className="text-3xl font-black text-slate-900 font-outfit">Solid Markets — Competitive CPM</h2>
                            <p className="text-slate-600 mt-2">Middle East, Western Europe, East Asia, and Southeast Asia. Strong CPMs with growing advertiser bases.</p>
                        </div>
                        <CPMTable countries={tier2} tierLabel="Tier 2" tierColor="bg-blue-700" linkCountries={INDEX_TIER2_COUNTRY_PAGES} />
                    </section>

                    {/* Ad placement */}
                    <AdSlot slot="3397391628" preset="in-article" className="my-8" />

                    {/* Tier 3 Table */}
                    <section id="tier-3" className="scroll-mt-24">
                        <div className="mb-6">
                            <span className="inline-block px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-bold uppercase tracking-widest mb-3">Tier 3</span>
                            <h2 className="text-3xl font-black text-slate-900 font-outfit">Emerging Markets — High Volume, Lower CPM</h2>
                            <p className="text-slate-600 mt-2">India, Brazil, Southeast Asia, and Africa. Huge audience sizes but lower advertiser rates. Strategy: drive Tier 1 traffic.</p>
                        </div>
                        <CPMTable countries={tier3} tierLabel="Tier 3" tierColor="bg-orange-600" />
                    </section>

                    {/* Interactive 2026 Niche Profitability Heatmap */}
                    <section id="niche-heatmap" className="my-8 scroll-mt-24">
                        <NicheProfitabilityHeatmap />
                    </section>


                    {/* How to Increase CPM */}
                    <section id="how-to-increase" className="card-3d rounded-3xl p-8 md:p-12 scroll-mt-24">
                        <h2 className="text-3xl font-black text-slate-900 font-outfit mb-3">How to Increase Your YouTube CPM</h2>
                        <p className="text-slate-600 mb-8 leading-relaxed">
                            You can&apos;t control what advertisers bid, but you can control who your audience is and what topics you cover.
                        </p>
                        <div className="space-y-6">
                            {[
                                {
                                    step: "1",
                                    title: "Target Tier 1 audiences",
                                    text: "Create content in English that speaks to US, UK, Canadian, or Australian viewers. Use local examples, dollar amounts, and reference platforms they use. A US viewer is worth 10–30× more in ad revenue than a viewer from India or Pakistan.",
                                    color: "bg-purple-600",
                                },
                                {
                                    step: "2",
                                    title: "Move toward high-CPM niches",
                                    text: "Finance, investing, business tools, and digital marketing attract advertisers willing to pay $15–$50 CPM. Even a partial pivot — a series on 'YouTube monetization strategy' or 'how to make money online' — can lift your channel's average RPM significantly.",
                                    color: "bg-pink-600",
                                },
                                {
                                    step: "3",
                                    title: "Review monetization settings",
                                    text: "Turn on monetization for eligible videos and review the current settings in YouTube Studio. YouTube automatically selects suitable pre-roll and post-roll formats; overlay ads are retired.",
                                    color: "bg-indigo-600",
                                },
                                {
                                    step: "4",
                                    title: "Make videos 10–15 minutes long",
                                    text: "Monetized videos that are 8 minutes or longer can use mid-roll ads. Put ad slots at natural pauses, and remember that an eligible slot is not guaranteed to serve an ad.",
                                    color: "bg-emerald-600",
                                },
                                {
                                    step: "5",
                                    title: "Publish heavily in Q4",
                                    text: "October–December is peak advertiser spend globally. US CPMs can jump 30–50% in November as brands push Black Friday and holiday campaigns. Schedule your best, most monetization-friendly content for this window every year.",
                                    color: "bg-orange-500",
                                },
                            ].map((item) => (
                                <div key={item.step} className="flex gap-5 items-start">
                                    <div className={`flex-shrink-0 w-11 h-11 rounded-full ${item.color} text-white flex items-center justify-center font-black text-lg shadow-lg`}>
                                        {item.step}
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-slate-900 mb-1">{item.title}</h3>
                                        <p className="text-slate-600 leading-relaxed">{item.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                            {/* CTA to calculator */}
                            <AdSectionIgnore>
                                <section className="rounded-3xl bg-gradient-to-br from-slate-900 to-purple-950 p-8 md:p-12 text-center shadow-2xl">
                                    <h2 className="text-3xl md:text-4xl font-black text-white mb-4 font-outfit">
                                        Calculate Your Exact Earnings
                                    </h2>
                                    <p className="text-slate-300 text-lg mb-8 max-w-xl mx-auto">
                                        Use our free YouTube Earnings Calculator to see what your channel would earn with different CPM rates and view counts — country by country.
                                    </p>
                                    <Link
                                        href="/tools/youtube-earnings-calculator"
                                        className="inline-flex items-center gap-3 px-8 py-4 bg-white text-slate-900 font-black text-lg rounded-full shadow-xl hover:bg-slate-100 transition-colors"
                                    >
                                        Open Earnings Calculator →
                                    </Link>
                                    <p className="text-slate-300 text-sm mt-4">Free · No signup · Directional CPM planning ranges for {countryCPMData.length} countries</p>
                                </section>
                            </AdSectionIgnore>

                            {/* FAQ Section */}
                            <section>
                                <h2 className="text-3xl font-black text-slate-900 font-outfit mb-8">
                                    Frequently Asked Questions
                                </h2>
                                <FaqAccordion items={pageFAQs} headingLevel="h3" />
                            </section>

                            {/* Methodology and references make the estimates usable and citable. */}
                            <section className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-sm text-slate-600">
                                <h2 className="text-lg font-bold text-slate-900 mb-2">Methodology and official references</h2>
                                <p className="leading-relaxed">
                                    CPM and RPM figures on this page are directional planning estimates compiled from aggregated creator reports, advertising-rate benchmarks, and monetization research. They are not official YouTube payout data and can vary by audience, content, ad demand, season, and individual video performance. The page was last reviewed on {DATA_LAST_REVIEWED}.
                                </p>
                                <p className="mt-3 leading-relaxed">
                                    For your actual earnings, use YouTube Studio&apos;s Revenue reports. For definitions and ad settings, consult YouTube&apos;s official documentation:
                                    {" "}<a className="font-semibold text-purple-700 hover:underline" href="https://support.google.com/youtube/answer/9314357" target="_blank" rel="noopener noreferrer">understanding RPM and CPM</a>,
                                    {" "}<a className="font-semibold text-purple-700 hover:underline" href="https://support.google.com/youtube/answer/6175006" target="_blank" rel="noopener noreferrer">managing mid-roll ad breaks</a>, and
                                    {" "}<a className="font-semibold text-purple-700 hover:underline" href="https://support.google.com/youtube/answer/9002587" target="_blank" rel="noopener noreferrer">YouTube Analytics</a>.
                                </p>
                            </section>
                            </AdSectionPrioritize>

                            <AdSectionIgnore>
                                <div className="card-3d rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <div>
                                        <p className="text-slate-900 font-extrabold">Share or cite this {countryCPMData.length}-country CPM table</p>
                                        <p className="text-xs text-slate-600">Copy a clean Reddit Markdown benchmark table for creator threads.</p>
                                    </div>
                                    <ShareButtons
                                        url={`${siteConfig.url}/resources/youtube-cpm-rates`}
                                        title={`YouTube CPM & RPM Rates by Country 2026 (${countryCPMData.length} Markets)`}
                                        description={`2026 YouTube CPM & RPM planning ranges across ${countryCPMData.length} countries and 12 niches.`}
                                        pinterestImage={`${siteConfig.url}/resources/youtube-cpm-rates/pinterest-image`}
                                        redditMarkdown={`**2026 YouTube CPM & RPM Planning Ranges by Country:**\n\n| Country | CPM Range | Typical Creator RPM |\n|---|---|---|\n| United States | $8.00–$25.00 ($14.50 avg) | $4.00–$15.00 ($8.50 avg) |\n| Switzerland | $7.00–$21.00 ($13.50 avg) | $3.50–$12.00 ($7.80 avg) |\n| Australia | $7.50–$22.00 ($13.00 avg) | $3.50–$12.00 ($7.20 avg) |\n| Canada | $6.50–$20.00 ($12.00 avg) | $3.20–$11.00 ($7.00 avg) |\n| United Kingdom | $6.00–$18.00 ($11.00 avg) | $3.00–$10.00 ($6.50 avg) |\n| India | $0.50–$3.00 ($1.50 avg) | $0.20–$1.50 ($0.80 avg) |\n\n*Live searchable table (${countryCPMData.length} countries): [YouTube CPM Rates 2026](${siteConfig.url}/resources/youtube-cpm-rates)*`}
                                    />
                                </div>
                            </AdSectionIgnore>
                        </div>

                        <HighRpmSidebar
                            currentSlug="youtube-earnings-calculator"
                            stateTaxHref="/tools/creator-tax-calculator"
                            stateTaxLabel="Compare 50 US State Creator Taxes"
                        />
                    </div>

                    <div className="mt-12">
                        <AdSlot
                            slot={AD_SLOTS.MULTIPLEX}
                            preset="multiplex"
                            label="Recommended For Creators"
                        />
                    </div>
                </div>
            </div>
        </>
    );
}
