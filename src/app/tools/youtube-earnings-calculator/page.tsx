import { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getToolBySlug, tools } from "@/config/tools";
import { countryCPMData, nicheCPMData, TIERS } from "@/lib/cpm-data";
import { INDEX_TIER2_COUNTRY_PAGES } from "@/config/index-policy";
import {
  combineSchemasToGraph,
  getSoftwareApplicationSchema,
  getFAQSchema,
  getHowToSchema,
  getBreadcrumbSchema,
  getDatasetSchema,
  getCountryEarningsAlternates,
} from "@/lib/seo";
import { withWave1Alternates } from "@/lib/i18n-wave1";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import EarningsCalculator from "@/components/tools/EarningsCalculator";
import Tier1ComparisonMatrix from "@/components/tools/Tier1ComparisonMatrix";
import AffiliateBanner from "@/components/ads/AffiliateBanner";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import ShareButtons from "@/components/ui/ShareButtons";
import EmbedModal from "@/components/tools/EmbedModal";
import ToolFavoriteButton from "@/components/tools/ToolFavoriteButton";
import ToolIcon3D from "@/components/ui/ToolIcon3D";
import ToolShell from "@/components/tools/ToolShell";
import Related2027Guides from "@/components/tools/Related2027Guides";
import { RecentToolTracker } from "@/lib/recent-tools";
import NewsletterSignup from "@/components/ui/NewsletterSignup";
import { getIndexableBlogPosts } from "@/config/blog";
import { getRelatedBlogHintsForTool, getRelatedToolsForPost } from "@/lib/related-tools";
import {
  FaGlobeAmericas,
  FaChartLine,
  FaLightbulb,
  FaArrowRight,
  FaCheckCircle,
} from "react-icons/fa";
import PopularStateTaxHub from "@/components/tools/PopularStateTaxHub";

const tool = getToolBySlug("youtube-earnings-calculator")!;
const pageUrl = `${siteConfig.url}/tools/youtube-earnings-calculator`;

export const metadata: Metadata = {
  title: {
    absolute: "YouTube Earnings Calculator (2027) — RPM & AdSense",
  },
  description:
    `Estimate 2026–2027 YouTube AdSense from views and RPM across ${countryCPMData.length} markets (US, UK, India). Simulate 100K & 1M views free with no signup.`,
  keywords: [
    "youtube earnings calculator",
    "youtube money calculator",
    "youtube rpm calculator",
    "youtube cpm calculator",
    "how much does youtube pay per 1000 views",
    "youtube adsense calculator",
    "youtube revenue calculator 2027",
    "youtube monetization calculator 2027",
    "how much youtube pays per view",
    "youtube income estimator",
  ],
  alternates: withWave1Alternates("/tools/youtube-earnings-calculator", getCountryEarningsAlternates()),
  openGraph: {
    title: "YouTube Earnings Calculator 2027 | Free RPM & CPM Estimator",
    description:
      `Estimate monthly and yearly YouTube AdSense revenue from views and RPM. Country CPM data for ${countryCPMData.length} markets. Free, no signup.`,
    type: "website",
    url: pageUrl,
    // Dynamic image: /tools/youtube-earnings-calculator/opengraph-image
  },
  twitter: {
    card: "summary_large_image",
    title: "YouTube Earnings Calculator 2027",
    description:
      "Free YouTube money calculator with RPM, CPM by country, and sponsorship estimates.",
  },
  other: {
    "pinterest:media": `${siteConfig.url}/tools/youtube-earnings-calculator/pinterest-image`,
  },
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
};

const pillarFAQs = [
  {
    question: "How much does YouTube pay per 1,000 views in 2026?",
    answer:
      "Most creators earn about $0.25–$12 per 1,000 views (RPM), depending on audience country and niche. US viewers often yield $4–$15 RPM; India and many Tier 3 markets may be under $1 RPM. Enter your views and an RPM estimate in this free calculator for a planning range, then confirm with YouTube Studio.",
  },
  {
    question: "What is the difference between YouTube CPM and RPM?",
    answer:
      "CPM is what advertisers pay per 1,000 ad impressions. RPM is what you earn per 1,000 video views after YouTube’s revenue share and after accounting for views without ads. Use RPM in this calculator because it maps more closely to creator payouts.",
  },
  {
    question: "How much can you make from 1 million YouTube views?",
    answer:
      "At $2 RPM, 1 million views is about $2,000. At $5 RPM, about $5,000. At $8.50 RPM (mid US planning value), about $8,500. At $10 RPM (strong Tier 1 + high-intent niche), about $10,000. These are AdSense estimates only and exclude sponsorships, memberships, and affiliates.",
  },
  {
    question: "Is this YouTube earnings calculator free?",
    answer:
      "Yes. The AdSense RPM estimator is free with no signup. Optional sponsorship estimates may use AI generation with fair-use daily limits.",
  },
  {
    question: "How accurate is a YouTube money calculator?",
    answer:
      "It is a planning model, not a guarantee. Real earnings depend on ad fill rate, seasonality, content category, viewer location, and YouTube’s policies. Always treat outputs as ranges and verify in YouTube Studio Analytics.",
  },
  {
    question: "Do YouTube Shorts pay the same as long-form?",
    answer:
      "Usually no. Shorts typically earn far less per 1,000 views than long-form videos with mid-roll ads. Model Shorts and long-form separately when planning income.",
  },
  {
    question: "Which countries pay the most on YouTube?",
    answer:
      "Tier 1 markets such as the United States, Australia, United Kingdom, Canada, and parts of Western Europe generally have the highest CPMs. Use country pages linked below for localized estimates.",
  },
  {
    question: "How do I increase my YouTube RPM?",
    answer:
      "Attract more Tier 1 viewers, create 8+ minute videos for mid-rolls, cover higher-intent topics (finance, software, B2B), enable more ad formats, and improve retention so more ads are watched.",
  },
];

const exampleRows = [
  { views: 1_000, rpm: 2, label: "1K views @ $2 RPM" },
  { views: 10_000, rpm: 3, label: "10K views @ $3 RPM" },
  { views: 100_000, rpm: 5, label: "100K views @ $5 RPM" },
  { views: 1_000_000, rpm: 4, label: "1M views @ $4 RPM" },
  { views: 1_000_000, rpm: 8.5, label: "1M views @ $8.50 RPM (mid US)" },
  { views: 1_000_000, rpm: 10, label: "1M views @ $10 RPM (strong Tier 1)" },
];

function money(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function YouTubeEarningsCalculatorPage() {
  const tier1 = countryCPMData.filter((c) => TIERS.TIER1.countries.includes(c.code));
  const tier2 = countryCPMData.filter((c) => TIERS.TIER2.countries.includes(c.code));
  const tier3 = countryCPMData.filter((c) => TIERS.TIER3.countries.includes(c.code));
  // Followed links only to country pages the index policy allows: Tier 1
  // always, Tier 2 while INDEX_TIER2_COUNTRY_PAGES is on. Tier 3 stays a
  // text summary so noindexed pages never collect crawl equity.
  const countryLinkTiers = [
    { tier: TIERS.TIER1, countries: tier1 },
    ...(INDEX_TIER2_COUNTRY_PAGES ? [{ tier: TIERS.TIER2, countries: tier2 }] : []),
  ];
  const countryTiers = countryLinkTiers.map((g) => g.tier.label).join(" and ");
  const relatedTools = getRelatedToolsForPost(
    {
      title: "YouTube Earnings Calculator",
      keywords: tool.keywords,
      category: "Monetization",
      slug: tool.slug,
    },
    5,
  ).filter((t) => t.slug !== tool.slug);
  const relatedGuides = getRelatedBlogHintsForTool(
    tool,
    getIndexableBlogPosts().map((p) => ({
      slug: p.slug,
      title: p.title,
      category: p.category,
      keywords: p.keywords,
    })),
    3,
  );

  const softwareSchema = getSoftwareApplicationSchema({
    name: "YouTube Earnings Calculator",
    description:
      "Free YouTube earnings calculator to estimate AdSense revenue from views and RPM, with country CPM context and sponsorship planning ranges.",
    url: pageUrl,
    category: "analytics-earnings",
    datePublished: "2025-01-01",
    dateModified: DATA_LAST_REVIEWED,
  });

  const faqSchema = getFAQSchema(pillarFAQs);
  const howToSchema = getHowToSchema({
    name: "How to estimate YouTube earnings with this free calculator",
    description:
      "Estimate monthly and yearly YouTube AdSense revenue from monthly views and RPM.",
    totalTime: "PT2M",
    steps: [
      {
        name: "Enter monthly views",
        text: "Use YouTube Studio for average monthly views (or expected views for planning).",
      },
      {
        name: "Set an RPM estimate",
        text: "Start with $2–$4 global average, $6–$12 for strong US audiences, or your real RPM from Analytics.",
      },
      {
        name: "Review monthly and yearly ranges",
        text: "Use the projection for planning only. Confirm actual payouts in YouTube Studio and AdSense.",
      },
    ],
  });
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: siteConfig.url },
    { name: "Tools", url: `${siteConfig.url}/tools` },
    { name: "YouTube Earnings Calculator", url: pageUrl },
  ]);
  const datasetSchema = {
    ...getDatasetSchema(),
    dateModified: DATA_LAST_REVIEWED,
  };

  const combinedSchema = combineSchemasToGraph(
    softwareSchema,
    faqSchema,
    howToSchema,
    breadcrumbSchema,
    datasetSchema,
  );

  return (
    <ToolShell
      geoAeo={
        <GeoAeoHead
          {...GEO_AEO_PRESETS.toolPage(
            "YouTube Earnings Calculator",
            "Free YouTube earnings calculator with RPM/CPM estimates by country and niche.",
            "analytics-earnings",
          )}
          conciseAnswer="A free YouTube earnings calculator estimates AdSense revenue as (monthly views ÷ 1000) × RPM. Typical RPM ranges from about $0.25 to $12+ depending on country and niche."
          keyFacts={[
            "Formula: earnings ≈ (views / 1000) × RPM",
            "US RPM often $4–$15; global average often $2–$4",
            `${countryCPMData.length} country CPM/RPM reference pages`,
            "Free AdSense estimator — no signup",
          ]}
          dateModified={DATA_LAST_REVIEWED}
          pathname="/tools/youtube-earnings-calculator"
        />
      }
      jsonLd={combinedSchema}
      breadcrumbs={[
        { name: "Home", href: "/" },
        { name: "Tools", href: "/tools" },
        { name: "Earnings Calculator" },
      ]}
      accentGradient="from-emerald-500 via-teal-500 to-cyan-500"
      icon={
        <ToolIcon3D
          iconKey="earnings-calculator-hero"
          slug="youtube-earnings-calculator"
          category="analytics-earnings"
          size="lg"
          className="mt-0.5"
        />
      }
      badge={
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Free · {countryCPMData.length} Country Markets · 2026 Benchmarks</span>
        </>
      }
      title="YouTube Earnings Calculator — Estimate AdSense Revenue by Views & RPM (2026)"
      subtitle="Use this free YouTube money calculator to estimate monthly and yearly AdSense income from your views and RPM. Compare country CPM/RPM ranges, model high-intent niches, and plan channel revenue before you publish."
      headerRight={
        <>
          <ToolFavoriteButton
            toolSlug="youtube-earnings-calculator"
            toolName="YouTube Earnings Calculator"
          />
          <RecentToolTracker slug="youtube-earnings-calculator" />
        </>
      }
      consoleTitle="YouTube Earnings & RPM Calculator"
      consoleIconColorClass="text-emerald-300"
      consoleBadge="Live Workspace"
      workspace={<EarningsCalculator showFinanceWorkflow />}
      faqHeading="YouTube Earnings Calculator FAQ"
      faqs={pillarFAQs}
      sidebarSlug="youtube-earnings-calculator"
      stateTaxHref="/tools/creator-tax-calculator"
      stateTaxLabel="Compare 50 US State Creator Taxes"
      afterFaqSlot={
        <div className="space-y-8">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
            <strong>Disclaimer:</strong> Estimates are for educational
            planning only. YouTube Tools Hub is not affiliated with YouTube
            or Google. Actual revenue depends on AdSense, policies,
            seasonality, and your audience.
          </div>

          <div className="card-3d rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-slate-900 font-bold">Embed or share this calculator</p>
              <p className="text-xs text-slate-600">Free to add to your own blog, agency site, or creator article.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <EmbedModal slug="youtube-earnings-calculator" toolName="YouTube Earnings Calculator" />
              <ShareButtons
                url={pageUrl}
                title="YouTube Earnings Calculator 2027"
                description="Free YouTube money calculator with RPM and country CPM estimates."
                pinterestImage={`${siteConfig.url}/tools/youtube-earnings-calculator/pinterest-image`}
                redditMarkdown={`**2026–2027 YouTube Earnings Planning Ranges (52 Countries):**\n\n| Scenario | Views | Planning RPM | Est. Payout |\n|---|---|---|---|\n| Emerging / mixed niche | 100,000 | $2.00 | ~$200 |\n| Global mid RPM | 100,000 | $5.00 | ~$500 |\n| US / Tier-1 average | 100,000 | $8.50 | ~$850 |\n| Tier-1 Finance / B2B | 100,000 | $12.00+ | ~$1,200+ |\n\n*Interactive 52-country estimator (no signup): [YouTube Earnings Calculator](${pageUrl})*`}
              />
            </div>
          </div>

          <NewsletterSignup />

          <section className="pt-4">
            <h2 className="text-2xl font-bold text-slate-900 mb-6 font-outfit">
              Related free creator tools
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedTools.concat(
                tools
                  .filter((t) =>
                    [
                      "youtube-tag-generator",
                      "youtube-channel-audit",
                      "youtube-engagement-rate-calculator",
                    ].includes(t.slug),
                  )
                  .filter(
                    (t) => !relatedTools.some((r) => r.slug === t.slug),
                  ),
              )
                .slice(0, 6)
                .map((t) => (
                  <Link
                    key={t.slug}
                    href={`/tools/${t.slug}`}
                    className="card-3d rounded-2xl p-5 hover:border-purple-400 transition-all"
                  >
                    <span className="font-bold text-slate-900 block mb-1">
                      {t.name}
                    </span>
                    <span className="text-sm text-slate-600">
                      {t.shortDescription}
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        </div>
      }
    >
              <QuickAnswerCapsule
                question="Quick Answer: How much does YouTube pay for views?"
                answer="YouTube pays creators based on Revenue Per Mille (RPM). On average, 100,000 views earn between $200 and $1,200 depending on audience location and niche (estimated earnings ≈ [monthly views ÷ 1,000] × RPM). YouTube Shorts pay $30–$120 per 1 million views."
                keyPoints={[
                  "Formula: Estimated earnings = (Views ÷ 1,000) × RPM",
                  "Tier 1 (US, UK, CA, AU) averages $4.00–$16.00 RPM",
                  "Tier 3 (India, Brazil, PH) averages $0.40–$2.50 RPM",
                  "Finance, Tech & Business niches pay 3x–5x higher than Gaming",
                ]}
                badgeText="Quick Summary"
              />

              <Related2027Guides guides={relatedGuides} />

              <AffiliateBanner toolId="vidiq" variant="inArticle" />

              {/* Tier 1 High-RPM Comparison Matrix */}
              <section className="my-8">
                <Tier1ComparisonMatrix />
              </section>

              {/* International Payout & Banking Optimization */}
              <section className="my-8">
                <InternationalPayoutCallout />
              </section>

              {/* Example table */}
              <section className="card-3d rounded-3xl p-6 md:p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-2 flex items-center gap-2 font-outfit">
                  <FaChartLine className="text-emerald-600" />
                  <span>Example YouTube earnings by views</span>
                </h2>
                <p className="text-slate-600 mb-6">
                  Planning examples only. Your Studio RPM is the ground truth.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm md:text-base">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th scope="col" className="py-3 pr-4 font-semibold">Scenario</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Views</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">RPM</th>
                        <th scope="col" className="py-3 font-semibold">Est. revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exampleRows.map((row) => (
                        <tr
                          key={row.label}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="py-3 pr-4 font-medium text-slate-800">
                            {row.label}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {row.views.toLocaleString()}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            ${row.rpm.toFixed(2)}
                          </td>
                          <td className="py-3 font-bold text-emerald-700">
                            {money((row.views / 1000) * row.rpm)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* CPM vs RPM */}
              <section className="card-3d rounded-3xl p-6 md:p-8 space-y-4">
                <h2 className="text-2xl font-bold text-slate-900 font-outfit">
                  YouTube CPM vs RPM (simple explanation)
                </h2>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-slate-50 p-5 border border-slate-200/80">
                    <h3 className="font-bold text-slate-900 mb-2">CPM</h3>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      Cost Per Mille — what advertisers pay for 1,000 ad
                      impressions. Higher in finance, software, and Tier 1
                      countries.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 p-5 border border-emerald-200/80">
                    <h3 className="font-bold text-slate-900 mb-2">RPM</h3>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      Revenue Per Mille — what you earn per 1,000 video views
                      after YouTube’s cut and non-monetized views. Use RPM in
                      this calculator.
                    </p>
                  </div>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Rule of thumb: if advertisers pay $10 CPM and half of views
                  show ads, your RPM is often roughly half of CPM after
                  platform share — but your Studio number is definitive. Full
                  country tables live on our{" "}
                  <Link
                    href="/resources/youtube-cpm-rates"
                    className="text-purple-600 font-semibold hover:underline"
                  >
                    YouTube CPM rates by country
                  </Link>{" "}
                  guide.
                </p>
              </section>

              {/* Countries — followed links to indexable calculators + full 52-market reference hub */}
              <section className="card-3d rounded-3xl p-6 md:p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-2 flex items-center gap-2 font-outfit">
                  <FaGlobeAmericas className="text-blue-600" />
                  <span>{`Calculate earnings by country (${countryCPMData.length} markets)`}</span>
                </h2>
                <p className="text-slate-600 mb-6">
                  Open a localized calculator for CPM/RPM context in {countryTiers} ad markets, or explore all {countryCPMData.length} Tier 1, Tier 2, and Tier 3 benchmarks in our global CPM table.
                </p>
                {/* Followed links only to country pages the index policy allows. */}
                {countryLinkTiers.map((group) => (
                  <div key={group.tier.id} className="mb-5">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 mb-3">
                      {group.tier.label} — {group.tier.description.split(" — ")[0]} ({group.countries.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {group.countries.map((c) => (
                        <Link
                          key={c.slug}
                          href={`/tools/youtube-earnings-calculator/${c.slug}`}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 hover:border-emerald-400 hover:bg-emerald-50 transition-all shadow-2xs"
                        >
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[11px] font-black tracking-wider">
                            {c.code}
                          </span>
                          <span>{c.name}</span>
                          <span className="text-xs font-semibold text-emerald-700">
                            ~${c.rpmRange.avg.toFixed(1)} RPM
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700">
                  <div className="font-bold text-slate-900 mb-1">
                    Tier 3 — Emerging markets ({tier3.length})
                  </div>
                  <p className="leading-relaxed text-slate-600">
                    {tier3.slice(0, 8).map((c) => `${c.name} (~$${c.rpmRange.avg.toFixed(2)})`).join(", ")}
                    {tier3.length > 8 ? ` + ${tier3.length - 8} more` : ""}.
                  </p>
                </div>
                <Link
                  href="/resources/youtube-cpm-rates"
                  className="inline-flex items-center gap-2 mt-5 text-purple-600 font-bold hover:underline"
                >
                  {`View all ${countryCPMData.length} country CPM & RPM rates`}
                  <FaArrowRight className="w-3 h-3" />
                </Link>
              </section>

              {/* Niche table */}
              <section className="card-3d rounded-3xl p-6 md:p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-2 font-outfit">
                  YouTube CPM by niche (indicative 2026)
                </h2>
                <p className="text-slate-600 mb-6">
                  High-intent niches attract better advertisers. Use these as
                  RPM/CPM starting points, not guarantees.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th scope="col" className="py-2 pr-3 font-semibold">Niche</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">Avg CPM</th>
                        <th scope="col" className="py-2 font-semibold">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nicheCPMData.slice(0, 8).map((n) => (
                        <tr
                          key={n.niche}
                          className="border-b border-slate-100 last:border-0 align-top"
                        >
                          <td className="py-3 pr-3 font-medium text-slate-800">
                            {n.niche}
                          </td>
                          <td className="py-3 pr-3 text-emerald-700 font-semibold whitespace-nowrap">
                            ${n.avgCPM.min}–${n.avgCPM.max}
                          </td>
                          <td className="py-3 text-slate-600">{n.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Link
                  href="/resources/youtube-cpm-rates#niche-heatmap"
                  className="inline-flex items-center gap-2 mt-5 text-sm font-bold text-emerald-700 hover:underline"
                >
                  <span>Explore interactive 12-niche CPM &amp; advertiser demand heatmap</span>
                  <FaArrowRight className="w-3 h-3" />
                </Link>
              </section>

              <PopularStateTaxHub />

              {/* How to increase */}
              <section className="card-3d rounded-3xl p-6 md:p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-4 flex items-center gap-2 font-outfit">
                  <FaLightbulb className="text-amber-500" />
                  <span>How to increase YouTube earnings</span>
                </h2>
                <ul className="space-y-3 text-slate-700">
                  {[
                    "Target more viewers in Tier 1 countries (US, UK, CA, AU, DE).",
                    "Publish 8+ minute videos so mid-roll ads can run.",
                    "Cover higher-intent topics (finance, software, business tools).",
                    "Improve CTR with stronger titles/thumbnails so more people start the video.",
                    "Improve retention so more ads are completed — pair with our free SEO and thumbnail tools.",
                  ].map((item) => (
                    <li key={item} className="flex gap-3">
                      <FaCheckCircle className="text-emerald-600 mt-1 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/tools/youtube-title-generator"
                    className="btn-3d-primary px-4 py-2 rounded-xl text-sm font-bold"
                  >
                    Title Generator
                  </Link>
                  <Link
                    href="/tools/youtube-thumbnail-downloader"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
                  >
                    Thumbnail Downloader
                  </Link>
                  <Link
                    href="/resources/youtube-cpm-rates"
                    className="btn-3d-glass px-4 py-2 rounded-xl text-sm font-bold text-slate-800"
                  >
                    CPM rates by country
                  </Link>
                </div>
              </section>
    </ToolShell>
  );
}
