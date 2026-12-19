import Link from "next/link";
import { Metadata } from "next";
import { siteConfig } from "@/config/site";
import {
  combineSchemasToGraph,
  getFAQSchema,
  getBreadcrumbSchema,
  getDatasetSchema,
  getGlobalAlternates,
} from "@/lib/seo";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import {
  citableFacts,
  DATA_LAST_REVIEWED,
  nicheRpmRanking,
  subscriberBenchmarks,
} from "@/lib/seo-data";
import AdSlot from "@/components/ads/AdSlot";
import { AdSectionIgnore, AdSectionPrioritize } from "@/components/ads/AdSectionTarget";
import HighRpmSidebar from "@/components/tools/HighRpmSidebar";
import { AD_SLOTS } from "@/lib/adsense";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";
import { countryCPMData } from "@/lib/cpm-data";

const pagePath = "/resources/youtube-creator-statistics";
const pageUrl = `${siteConfig.url}${pagePath}`;

const pageFaqs = [
  {
    question: "What is a good YouTube RPM in 2026?",
    answer: `Planning ranges vary widely by niche and audience country. Many channels see roughly ${citableFacts.globalCpmRough} CPM-equivalent pressure globally, while US-leaning finance and tech niches can plan much higher RPM. Use country CPM data and the earnings calculator for scenario planning.`,
  },
  {
    question: "How much do YouTube creators earn with 10,000 subscribers?",
    answer:
      "There is no fixed payout by subscriber count. A 10k-sub channel might earn a few hundred dollars monthly from AdSense if views and RPM are modest, or several thousand if views, Tier-1 audience share, and sponsorships are strong.",
  },
  {
    question: "Do Shorts contribute meaningfully to creator revenue in 2026?",
    answer:
      "Shorts can contribute a meaningful share of revenue for some creators, but RPM is usually lower than long-form. Many channels use Shorts for reach and long-form for monetization depth.",
  },
  {
    question: "Where can I estimate earnings by country?",
    answer:
      `Use the free YouTube Earnings Calculator and the CPM rates resource on YouTube Tools Hub for country-level planning ranges across ${countryCPMData.length} markets.`,
  },
];

export const metadata: Metadata = {
  title: {
    absolute: "YouTube Creator Statistics 2026 — RPM & Growth Data",
  },
  description:
    "YouTube creator statistics for 2026: RPM by niche ranges, subscriber milestone benchmarks, platform scale, and links to free CPM/earnings tools.",
  keywords: [
    "youtube statistics",
    "youtube creator earnings",
    "youtube rpm by niche",
    "youtube growth statistics",
    "youtube creator data",
    "youtube statistics 2026",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "YouTube Creator Statistics 2026 | Data & Insights",
    description:
      "Data-backed YouTube statistics every creator should know. Earnings, RPM, growth trends, and platform insights for 2026.",
    type: "article",
    url: pageUrl,
    images: [{ url: `${siteConfig.url}/resources/youtube-creator-statistics/opengraph-image`, width: 1200, height: 675, alt: "YouTube Creator Statistics 2026" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "YouTube Creator Statistics 2026 | Data & Insights",
    description:
      "Data-backed YouTube statistics every creator should know. Earnings, RPM, growth trends, and platform insights for 2026.",
    images: [`${siteConfig.url}/resources/youtube-creator-statistics/opengraph-image`],
  },
  alternates: getGlobalAlternates("/resources/youtube-creator-statistics"),
};

export default function YouTubeStatistics() {
  const faqSchema = getFAQSchema(pageFaqs);
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: siteConfig.url },
    { name: "Resources", url: `${siteConfig.url}/resources` },
    { name: "YouTube Creator Statistics 2026", url: pageUrl },
  ]);
  const datasetSchema = getDatasetSchema({
    name: "YouTube Creator Statistics and RPM Benchmarks 2026",
    description:
      "Directional YouTube creator statistics including niche RPM ranking context and subscriber milestone planning notes for 2026.",
    url: pageUrl,
    dateModified: DATA_LAST_REVIEWED,
  });
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${pageUrl}#article`,
    headline: "YouTube Creator Statistics 2026 — RPM & Growth Data",
    description:
      "YouTube creator statistics for 2026: RPM by niche ranges, subscriber milestone benchmarks, platform scale, and links to free CPM/earnings tools.",
    url: pageUrl,
    image: {
      "@type": "ImageObject",
      url: `${siteConfig.url}/resources/youtube-creator-statistics/opengraph-image`,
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
    datePublished: "2026-01-01",
    dateModified: DATA_LAST_REVIEWED,
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
  };

  return (
    <>
      <GeoAeoHead
        {...GEO_AEO_PRESETS.resourcePage(
          "YouTube Creator Statistics 2026",
          "RPM by niche, subscriber milestones, and platform-scale context for YouTube creators in 2026.",
          "YouTube Creator Statistics",
          "YouTube creator earnings depend on views, niche RPM, and audience geography more than subscriber count alone. Use country CPM data and niche benchmarks for planning.",
          [
            `Data last reviewed: ${DATA_LAST_REVIEWED}`,
            "RPM varies more by country + niche than by sub count",
            "Finance/tech niches typically out-earn entertainment on RPM",
            "Pair stats with the free earnings calculator for scenarios",
          ],
        )}
        pathname={pagePath}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            combineSchemasToGraph(faqSchema, breadcrumbSchema, datasetSchema, articleSchema),
          ),
        }}
      />

      <div className="min-h-screen py-10 sm:py-14 relative overflow-x-clip">
        <div className="nebula-bg" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AdSectionIgnore>
            <Breadcrumb
              items={[
                { name: "Home", href: "/" },
                { name: "Resources", href: "/resources" },
                { name: "YouTube Statistics" },
              ]}
              className="mb-8"
            />
          </AdSectionIgnore>

          <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
            <div className="lg:col-span-8 min-w-0">
              <AdSectionPrioritize>
                <div className="text-center mb-12">
                  <h1
                    className="text-3xl md:text-4xl font-black text-slate-900 mb-5 tracking-tight"
                    data-speakable
                  >
                    YouTube Creator Statistics 2026
                  </h1>
                  <p
                    className="text-lg md:text-xl text-slate-600 max-w-3xl mx-auto summary"
                    data-speakable
                  >
                    Data-backed planning ranges for earnings, RPM by niche, and growth
                    milestones. Last reviewed {DATA_LAST_REVIEWED}. Figures are
                    directional estimates for creators — not guaranteed payouts.
                  </p>
                </div>

                <div className="card-3d rounded-2xl p-6 sm:p-8 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
              Platform Overview
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center p-6 bg-purple-50 rounded-xl border border-purple-100">
                <div className="text-4xl font-bold text-purple-600 mb-2">3B+</div>
                <div className="text-slate-600 font-medium">Monthly Searches</div>
              </div>
              <div className="text-center p-6 bg-purple-50 rounded-xl border border-purple-100">
                <div className="text-4xl font-bold text-purple-600 mb-2">2.7B</div>
                <div className="text-slate-600 font-medium">Active Users</div>
              </div>
              <div className="text-center p-6 bg-purple-50 rounded-xl border border-purple-100">
                <div className="text-4xl font-bold text-purple-600 mb-2">500hr</div>
                <div className="text-slate-600 font-medium">Uploaded/Minute</div>
              </div>
            </div>
          </div>

          {/* Ad placement */}
          <AdSlot slot="2084309959" preset="in-article" className="my-8" />

          <div className="card-3d rounded-2xl p-6 sm:p-8 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
              Niche RPM ranking context
            </h2>
            <p className="text-slate-600 mb-6">
              Relative earning potential (not fixed rates). Pair with{" "}
              <Link
                href="/resources/youtube-cpm-rates"
                className="text-purple-600 font-semibold hover:underline"
              >
                CPM by country
              </Link>{" "}
              for geography effects.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th scope="col" className="text-left py-4 px-4 font-bold text-slate-900">
                      Niche
                    </th>
                    <th scope="col" className="text-right py-4 px-4 font-bold text-slate-900">
                      Context
                    </th>
                    <th scope="col" className="text-right py-4 px-4 font-bold text-slate-900">
                      Note
                    </th>
                  </tr>
                </thead>
                <tbody className="text-slate-600">
                  {nicheRpmRanking.map((row) => (
                    <tr key={row.label} className="border-b border-slate-100">
                      <td className="py-4 px-4 font-medium text-slate-900">
                        {row.label}
                      </td>
                      <td className="text-right py-4 px-4 font-semibold text-emerald-700">
                        {row.value}
                      </td>
                      <td className="text-right py-4 px-4 text-sm">
                        {row.note || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-3d rounded-2xl p-6 sm:p-8 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
              Subscriber milestone planning
            </h2>
            <div className="space-y-4">
              {subscriberBenchmarks.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 p-4 bg-slate-50 rounded-xl border border-slate-100"
                >
                  <span className="font-semibold text-slate-900">{row.label}</span>
                  <span className="text-slate-600 text-sm sm:text-right">
                    {row.value}
                    {row.note ? ` — ${row.note}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-3d rounded-2xl p-6 sm:p-8 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
              Key insights for 2026
            </h2>
            <ul className="space-y-4 text-slate-600 key-facts">
              <li className="flex items-start gap-3">
                <span className="text-purple-600 font-bold">•</span>
                <span>
                  <strong>Audience geography matters:</strong> US/UK/CA/AU
                  viewers typically support higher RPM than global averages (
                  preferred planning citation: {citableFacts.preferredCitation}).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-purple-600 font-bold">•</span>
                <span>
                  <strong>YPP threshold:</strong> {citableFacts.yppWatchHours}.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-purple-600 font-bold">•</span>
                <span>
                  <strong>Mid-rolls:</strong> videos{" "}
                  {citableFacts.midRollMinutes} usually unlock more ad inventory.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-purple-600 font-bold">•</span>
                <span>
                  <strong>CTR health:</strong> many channels aim for about{" "}
                  {citableFacts.healthyCtr}.
                </span>
              </li>
            </ul>
          </div>

          {/* Ad placement */}
          <AdSlot slot="8649718301" preset="leaderboard" lazy className="my-8" />

                <section className="mb-12" aria-labelledby="stats-faq">
                  <h2 id="stats-faq" className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
                    Creator statistics FAQ
                  </h2>
                  <FaqAccordion items={pageFaqs} headingLevel="h3" />
                </section>
              </AdSectionPrioritize>

              <AdSectionIgnore>
                <div className="text-center mt-8 flex flex-col sm:flex-row gap-4 justify-center">
                  <Link
                    href="/tools/youtube-earnings-calculator"
                    className="btn-3d-primary inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold"
                  >
                    Calculate Your Potential Earnings
                  </Link>
                  <Link
                    href="/resources/youtube-cpm-rates"
                    className="btn-3d-glass inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold"
                  >
                    View CPM by Country
                  </Link>
                  <Link
                    href="/blog/youtube-rpm-cpm-benchmarks-study-2026"
                    className="btn-3d-glass inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold"
                  >
                    Read 50-Country RPM Study
                  </Link>
                </div>
              </AdSectionIgnore>
            </div>

            <HighRpmSidebar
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
