import { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getBreadcrumbSchema, getGlobalAlternates } from "@/lib/seo";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import AdSlot from "@/components/ads/AdSlot";
import { AD_SLOTS } from "@/lib/adsense";
import { countryCPMData } from "@/lib/cpm-data";
import { glossaryTerms } from "@/config/glossary";
import Breadcrumb from "@/components/ui/Breadcrumb";

export const metadata: Metadata = {
  title: "YouTube Creator Resources & Guides",
  description:
    `Free YouTube creator resources: CPM rate benchmarks across ${countryCPMData.length} countries, algorithm guides, monetization playbooks, creator statistics, and link-to-us assets.`,
  alternates: getGlobalAlternates("/resources"),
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
};

const resources = [
  {
    href: "/resources/youtube-cpm-rates",
    title: "YouTube CPM Rates by Country & Niche (2027)",
    description:
      `2027 CPM and RPM benchmarks for ${countryCPMData.length} countries and high-paying niches so you can price sponsorships and forecast ad revenue.`,
  },
  {
    href: "/research/youtube-cpm-rpm-report-2026",
    title: "2027 Creator Economy & CPM/RPM Benchmark Study",
    description:
      `Flagship data report comparing Tier-1 vs Tier-2/3 RPMs across ${countryCPMData.length} markets, Shorts vs Long-Form payout math, and 25 advertiser niches.`,
  },
  {
    href: "/resources/youtube-creator-statistics",
    title: "YouTube Creator Statistics 2027",
    description:
      "Channel counts, watch-time trends, Shorts vs long-form stats, and monetization benchmarks every creator should know.",
  },
  {
    href: "/resources/youtube-algorithm-guide",
    title: "YouTube Algorithm Guide (2027)",
    description:
      "How the recommendation system ranks videos across Home, Suggested, Search, and Shorts, and the packaging and retention signals you can control.",
  },
  {
    href: "/resources/youtube-monetization-guide",
    title: "YouTube Monetization Guide (2027)",
    description:
      "AdSense eligibility, RPM levers, memberships, Super Chats, and brand-deal math explained end to end.",
  },
  {
    href: "/resources/youtube-glossary",
    title: `YouTube Glossary — ${glossaryTerms.length} Terms Defined`,
    description:
      "Plain-English definitions of creator terms: CPM, RPM, CTR, watch time, YPP, Content ID, Shorts revenue, retention, and more.",
  },
  {
    href: "/resources/link-to-us",
    title: "Link to Us — Badges & Embeddable Widgets",
    description:
      "Embeddable badges, calculator widgets, and attribution links for blogs and communities that reference our tools.",
  },
];

export default function ResourcesIndexPage() {
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: siteConfig.url },
    { name: "Resources", url: `${siteConfig.url}/resources` },
  ]);

  return (
    <>
      <GeoAeoHead
        {...GEO_AEO_PRESETS.resourcePage(
          "YouTube Creator Resources & Guides",
          `Free YouTube creator resources: CPM rates across ${countryCPMData.length} countries, algorithm guides, monetization playbooks, and statistics.`,
          "YouTube creator resources",
          "Free long-form guides covering CPM benchmarks, the recommendation algorithm, monetization levers, and channel statistics.",
          [
            `CPM rates for ${countryCPMData.length} countries`,
            "Algorithm and packaging explainers",
            "Monetization and brand-deal playbooks",
            "Embeddable badges and widgets",
          ],
        )}
        pathname="/resources"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <div className="max-w-4xl mx-auto px-4 py-10 sm:py-14">
        <Breadcrumb
          items={[{ name: "Home", href: "/" }, { name: "Resources" }]}
          className="mb-6"
        />
        <h1 className="text-3xl md:text-4xl font-black text-slate-900 mb-4 tracking-tight">
          YouTube Creator Resources
        </h1>
        <p className="text-slate-600 mb-6 max-w-2xl">
          Long-form benchmarks, algorithm explainers, and monetization playbooks — free, no
          signup required.
        </p>

        {/* Above-the-fold Leaderboard Ad */}
        <AdSlot slot={AD_SLOTS.HEADER} preset="leaderboard" className="mb-10" />

        <ul className="space-y-4">
          {resources.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block card-3d rounded-2xl p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
              >
                <h2 className="text-xl font-bold text-slate-900 mb-2">{item.title}</h2>
                <p className="text-slate-600 text-sm">{item.description}</p>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            {`Global earnings calculators — ${countryCPMData.length} markets`}
          </h2>
          <p className="text-slate-600 text-sm mb-4">
            Localized CPM/RPM calculators for the US, UK, Canada, Australia, India,
            Germany, Brazil, Mexico, South Africa, Nigeria, Singapore, UAE and {Math.max(countryCPMData.length - 12, 1)} more.
            Start global, then drill into your audience country.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/tools/youtube-earnings-calculator"
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 transition-colors"
            >
              Global calculator hub
            </Link>
            <Link
              href="/tools/youtube-earnings-calculator/usa"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 hover:border-emerald-500 transition-colors"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700">US</span>
              United States
            </Link>
            <Link
              href="/tools/youtube-earnings-calculator/india"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 hover:border-emerald-500 transition-colors"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700">IN</span>
              India
            </Link>
            <Link
              href="/tools/youtube-earnings-calculator/uk"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 hover:border-emerald-500 transition-colors"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700">UK</span>
              United Kingdom
            </Link>
            <Link
              href="/resources/youtube-cpm-rates"
              className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 hover:border-emerald-500 transition-colors"
            >
              {`Full ${countryCPMData.length}-country table`}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
