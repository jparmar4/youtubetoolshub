import { Metadata } from "next";
import Link from "next/link";
import {
  FaArrowRight,
  FaBook,
  FaCalculator,
  FaCheckCircle,
  FaExternalLinkAlt,
  FaFileInvoiceDollar,
  FaGlobeAmericas,
  FaShieldAlt,
} from "react-icons/fa";
import { siteConfig } from "@/config/site";
import { authors, getAuthorPageUrl } from "@/config/blog/authors";
import { tools } from "@/config/tools";
import { countryCPMData, TIERS } from "@/lib/cpm-data";
import { IRS_2026_CONSTANTS, US_STATE_CREATOR_TAXES } from "@/data/usStateCreatorTaxes";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  combineSchemasToGraph,
  getBreadcrumbSchema,
  getFAQSchema,
  getGlobalAlternates,
} from "@/lib/seo";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";

const PAGE_PATH = "/methodology";
const PAGE_URL = `${siteConfig.url}${PAGE_PATH}`;
const PAGE_DESCRIPTION =
  "How YouTube Tools Hub compiles 52-country CPM/RPM benchmarks, YouTube Shorts revenue splits, and 2026 IRS & international creator tax formulas.";

export const metadata: Metadata = {
  title: {
    absolute: "Data Methodology & Tax Formula Documentation | YouTube Tools Hub",
  },
  description: PAGE_DESCRIPTION,
  keywords: [
    "youtube cpm methodology",
    "youtube rpm calculation formula",
    "youtube shorts revenue split math",
    "creator s-corp tax formula",
    "adsense w-8ben withholding methodology",
    "youtube tools hub data sources",
  ],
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
  alternates: getGlobalAlternates(PAGE_PATH),
  openGraph: {
    title: "Data Methodology & Tax Formula Documentation | YouTube Tools Hub",
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Data Methodology & Tax Formula Documentation | YouTube Tools Hub",
    description: PAGE_DESCRIPTION,
  },
};

const METHODOLOGY_FAQS = [
  {
    question: `How often does YouTube Tools Hub update its ${countryCPMData.length}-country CPM and RPM ranges?`,
    answer: `Country CPM/RPM planning ranges and US AdSense tax-treaty notes are audited quarterly (most recently reviewed ${DATA_LAST_REVIEWED}) to reflect seasonal advertiser demand, Google Ads auction shifts, and bilateral tax treaty updates.`,
  },
  {
    question: "How is creator RPM derived from advertiser CPM in your calculators?",
    answer:
      "YouTube retains 45% of Watch Page long-form ad revenue and pays creators 55%. Realized creator RPM also incorporates playback monetized view rates (~40%–70% of total views serve ads) plus non-ad Partner Program revenue where applicable.",
  },
  {
    question: "How does your Shorts revenue model differ from Watch Page long-form ads?",
    answer:
      "Shorts ads are pooled into the Creator Pool first: music publishing licenses are deducted based on track count (leaving 50% of creator pool revenue when 1 licensed track is used or 33% for 2 tracks), and creators receive 45% of their allocated Shorts share.",
  },
  {
    question: "What IRS and state constants power the 2026–2027 creator tax calculators?",
    answer: `Tax estimators incorporate 2026 IRS parameters including the 15.3% Self-Employment tax (applied to 92.35% of net profit up to the $${IRS_2026_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")} Social Security wage base plus uncapped 2.9% Medicare), $${IRS_2026_CONSTANTS.standardDeductionSingle.toLocaleString("en-US")} single standard deduction, 20% Section 199A QBI deduction, and state filing/franchise schedules across ${US_STATE_CREATOR_TAXES.length} US jurisdictions.`,
  },
];

const OFFICIAL_REFERENCES = [
  {
    authority: "YouTube Help Center",
    title: "YouTube Partner Program Revenue Sharing Splits (55% Watch Page / 45% Shorts)",
    href: "https://support.google.com/youtube/answer/72857",
    scope: "Watch Page AdSense share, Shorts Creator Pool allocation, and monetization eligibility.",
  },
  {
    authority: "YouTube Help Center",
    title: "YouTube Shorts Monetization Policies & Music Pool Deductions",
    href: "https://support.google.com/youtube/answer/12504220",
    scope: "How licensed audio tracks divide Creator Pool allocation vs 45% creator payout share.",
  },
  {
    authority: "Google AdSense Support",
    title: "US Tax Information (Form W-9 / W-8BEN) & Payment Schedules",
    href: "https://support.google.com/adsense/answer/10394689",
    scope: "Chapter 3 withholding rules on US-viewer AdSense earnings and 21st–26th payout timing.",
  },
  {
    authority: "Internal Revenue Service (IRS)",
    title: "Self-Employment Tax (Social Security & Medicare / Schedule SE)",
    href: "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes",
    scope: "15.3% SE rate structure (12.4% OASDI up to annual wage base + 2.9% HI Medicare).",
  },
  {
    authority: "Internal Revenue Service (IRS)",
    title: "S Corporations & Form 2553 Reasonable Compensation Guidance",
    href: "https://www.irs.gov/businesses/small-businesses-self-employed/s-corporations",
    scope: "Pass-through treatment of W-2 shareholder wages vs Schedule K-1 distributions.",
  },
  {
    authority: "International Revenue Authorities",
    title: "HMRC (UK), CRA (Canada) & ATO (Australia) Creator Business Income Rules",
    href: "https://www.gov.uk/self-assessment-tax-returns",
    scope: "Cross-border self-employment reporting, deductible equipment, and studio expenses.",
  },
];

export default function MethodologyPage() {
  const editor = authors[0];
  const editorUrl = `${siteConfig.url}${getAuthorPageUrl(editor)}`;
  const tier1Count = countryCPMData.filter((c) =>
    TIERS.TIER1.countries.includes(c.code),
  ).length;
  const tier2Count = countryCPMData.filter((c) =>
    TIERS.TIER2.countries.includes(c.code),
  ).length;
  const tier3Count = countryCPMData.length - tier1Count - tier2Count;

  const aboutPageSchema = {
    "@context": "https://schema.org",
    "@type": ["AboutPage", "WebPage"],
    "@id": `${PAGE_URL}#webpage`,
    url: PAGE_URL,
    name: "YouTube Tools Hub Data Methodology & Tax Formula Documentation",
    description: PAGE_DESCRIPTION,
    datePublished: "2026-01-15",
    dateModified: DATA_LAST_REVIEWED,
    inLanguage: "en-US",
    isPartOf: { "@id": `${siteConfig.url}/#website` },
    publisher: { "@id": `${siteConfig.url}/#organization` },
    author: {
      "@type": "Person",
      "@id": `${editorUrl}#person`,
      name: editor.name,
      url: editorUrl,
      jobTitle: editor.role,
    },
    about: [
      { "@type": "Thing", name: "YouTube CPM and RPM Benchmarks" },
      { "@type": "Thing", name: "YouTube Shorts Creator Pool Revenue Split" },
      { "@type": "Thing", name: "Creator Self-Employment and S-Corp Taxes" },
    ],
    citation: OFFICIAL_REFERENCES.map((ref) => ref.href),
  };

  const combinedSchema = combineSchemasToGraph(
    aboutPageSchema,
    getBreadcrumbSchema([
      { name: "Home", url: siteConfig.url },
      { name: "About", url: `${siteConfig.url}/about` },
      { name: "Methodology", url: PAGE_URL },
    ]),
    getFAQSchema(METHODOLOGY_FAQS),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(combinedSchema) }}
      />

      <div className="min-h-screen bg-slate-50 relative overflow-x-clip py-10 sm:py-14">
        <div className="nebula-bg" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Breadcrumb
            items={[
              { name: "Home", href: "/" },
              { name: "About", href: "/about" },
              { name: "Data Methodology" },
            ]}
          />

          {/* Hero */}
          <header className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-10 shadow-sm">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-900 text-xs font-extrabold uppercase tracking-wider mb-4">
              <FaShieldAlt className="w-3 h-3 text-purple-700" aria-hidden="true" />
              E-E-A-T Transparency · Reviewed {DATA_LAST_REVIEWED}
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight font-outfit leading-tight mb-4">
              Data Methodology, CPM Benchmarks &amp; Tax Formulas
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
              Every revenue estimate and creator tax model across our {tools.length} free tools relies on transparent public formulas, disclosed assumptions, and documented primary sources rather than opaque guesses.
            </p>

            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Markets Covered
                </dt>
                <dd className="text-xl font-black text-slate-950 font-outfit tabular-nums mt-0.5">
                  {countryCPMData.length} Countries
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  US Jurisdictions
                </dt>
                <dd className="text-xl font-black text-slate-950 font-outfit tabular-nums mt-0.5">
                  {US_STATE_CREATOR_TAXES.length} States &amp; DC
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  IRS SE Wage Base
                </dt>
                <dd className="text-xl font-black text-slate-950 font-outfit tabular-nums mt-0.5">
                  ${IRS_2026_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Last Audited
                </dt>
                <dd className="text-xl font-black text-slate-950 font-outfit tabular-nums mt-0.5">
                  {DATA_LAST_REVIEWED}
                </dd>
              </div>
            </dl>
          </header>

          {/* Section 1: 52-Country CPM & RPM Benchmarks */}
          <section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <FaGlobeAmericas className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">
                  1. How We Compile {countryCPMData.length}-Country CPM &amp; RPM Benchmarks
                </h2>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {tier1Count} Tier-1 · {tier2Count} Tier-2 · {tier3Count} Tier-3 Markets
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Advertiser CPM (Cost Per Mille) represents gross advertiser spend per 1,000 ad impressions, whereas creator RPM (Revenue Per Mille) measures realized net payouts across every 1,000 video views after YouTube&apos;s platform split and non-monetized playbacks (ad-blockers, skippable formats, unmonetized views).
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2">
                <h3 className="font-bold text-slate-900">Benchmark Aggregation &amp; Tiering</h3>
                <p className="leading-relaxed text-xs sm:text-sm">
                  Ranges in our{" "}
                  <Link href="/resources/youtube-cpm-rates" className="text-purple-700 font-semibold hover:underline">
                    CPM Rates dataset
                  </Link>{" "}
                  and{" "}
                  <Link href="/research/youtube-cpm-rpm-report-2026" className="text-purple-700 font-semibold hover:underline">
                    2026–2027 Benchmark Report
                  </Link>{" "}
                  synthesize public YouTube Analytics disclosures, creator earnings audits, and Google Ads regional auction floors grouped by purchasing power Tier 1 through Tier 3.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2">
                <h3 className="font-bold text-slate-900">Currency &amp; Niche Normalization</h3>
                <p className="leading-relaxed text-xs sm:text-sm">
                  All baseline country tables are normalized in USD so creators can compare markets directly before applying multi-currency FX conversions and high-intent advertiser multipliers (Personal Finance, B2B SaaS, Insurance, and Real Estate).
                </p>
              </div>
            </div>
          </section>

          {/* Section 2: Shorts vs Long-Form Revenue Splits */}
          <section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0">
                <FaCalculator className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">
                  2. Watch Page vs. YouTube Shorts Revenue Split Formulas
                </h2>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Official YouTube Partner Program Accounting
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">Format</th>
                    <th scope="col" className="px-4 py-3 font-bold">Creator Share</th>
                    <th scope="col" className="px-4 py-3 font-bold">YouTube / Music Deduction</th>
                    <th scope="col" className="px-4 py-3 font-bold">Typical US Net RPM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                  <tr>
                    <td className="px-4 py-3 font-bold text-slate-900">Long-Form Watch Page</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700 tabular-nums">55% of Net Ad Revenue</td>
                    <td className="px-4 py-3 tabular-nums">45% YouTube Fee</td>
                    <td className="px-4 py-3 font-bold tabular-nums">$4.00 – $15.00+</td>
                  </tr>
                  <tr className="bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">Shorts (No Licensed Music)</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">45% of Allocated Pool</td>
                    <td className="px-4 py-3 tabular-nums">55% YouTube Fee (0% Music)</td>
                    <td className="px-4 py-3 font-bold tabular-nums">$0.04 – $0.09</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-bold text-slate-900">Shorts (1 Licensed Track)</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">45% of 50% Creator Pool</td>
                    <td className="px-4 py-3 tabular-nums">50% Publisher + 55% of Remainder</td>
                    <td className="px-4 py-3 font-bold tabular-nums">$0.02 – $0.05</td>
                  </tr>
                  <tr className="bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">Shorts (2+ Licensed Tracks)</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">45% of 33% Creator Pool</td>
                    <td className="px-4 py-3 tabular-nums">67% Publisher + 55% of Remainder</td>
                    <td className="px-4 py-3 font-bold tabular-nums">$0.01 – $0.03</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <Link
                href="/tools/youtube-earnings-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white hover:bg-purple-700 transition-colors"
              >
                <span>Open Earnings Calculator</span>
                <FaArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
              </Link>
              <Link
                href="/tools/youtube-shorts-music-royalty-split-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:border-purple-300 hover:text-purple-700 transition-colors"
              >
                <span>Shorts Music Split Modeler</span>
              </Link>
              <Link
                href="/tools/youtube-shorts-vs-long-form-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:border-purple-300 hover:text-purple-700 transition-colors"
              >
                <span>Shorts vs. Long-Form Calculator</span>
              </Link>
            </div>
          </section>

          {/* Section 3: US & International Creator Tax Formulas */}
          <section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <FaFileInvoiceDollar className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">
                  3. US Federal, State &amp; International Creator Tax Formulas
                </h2>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  2026 IRS Constants + AdSense Form W-8BEN Treaty Rules
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700">
              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <FaCheckCircle className="text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Sole-Prop / Single-Member LLC Schedule SE</span>
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Net Schedule C profit is multiplied by <span className="font-bold tabular-nums">92.35%</span> to determine taxable self-employment income, then assessed <span className="font-bold tabular-nums">12.4%</span> Social Security up to <span className="font-bold tabular-nums">${IRS_2026_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")}</span> plus <span className="font-bold tabular-nums">2.9%</span> Medicare on all earnings. Half of SE tax plus the <span className="font-bold tabular-nums">${IRS_2026_CONSTANTS.standardDeductionSingle.toLocaleString("en-US")}</span> single standard deduction and 20% Section 199A QBI deduction are applied in federal bracket estimates.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <FaCheckCircle className="text-purple-700 shrink-0" aria-hidden="true" />
                  <span>Form 2553 S-Corp &amp; State Entity Overlay</span>
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  S-Corporation scenarios split net profit into a reasonable W-2 officer salary (subject to 15.3% FICA up to the OASDI cap) and passive shareholder distributions (0% SE tax), then subtract annual payroll/CPA overhead plus state-specific LLC franchise fees across all <span className="font-bold tabular-nums">{US_STATE_CREATOR_TAXES.length}</span> US jurisdictions.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 space-y-2 md:col-span-2">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <FaCheckCircle className="text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Non-US Creator Withholding (AdSense Form W-8BEN)</span>
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Google LLC is required under IRC Chapter 3 to withhold up to 30% on AdSense revenue generated specifically by <strong>United States viewers</strong> unless a valid Form W-8BEN treaty claim reduces the rate (0% in treaty countries like UK, Germany, Australia, Sweden; 10%–15% copyright/motion-picture treaties in Canada and New Zealand; up to 30% without a treaty). Views outside the US are not subject to US Chapter 3 withholding.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <Link
                href="/tools/creator-tax-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white hover:bg-purple-700 transition-colors"
              >
                <span>50-State Tax Calculator</span>
                <FaArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
              </Link>
              <Link
                href="/tools/youtube-llc-vs-s-corp-tax-savings-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:border-purple-300 hover:text-purple-700 transition-colors"
              >
                <span>LLC vs. S-Corp Tax Calculator</span>
              </Link>
              <Link
                href="/tools/youtube-tax-deduction-calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:border-purple-300 hover:text-purple-700 transition-colors"
              >
                <span>Creator Tax Write-Offs Tool</span>
              </Link>
            </div>
          </section>

          {/* Section 4: Primary Authority References */}
          <section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <FaBook className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">
                  Official YouTube, AdSense &amp; Tax Authority References
                </h2>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Primary Source Documentation
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {OFFICIAL_REFERENCES.map((ref) => (
                <a
                  key={ref.href}
                  href={ref.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-4 hover:border-purple-300 hover:bg-white transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                        {ref.authority}
                      </span>
                      <FaExternalLinkAlt
                        className="w-3 h-3 text-slate-400 group-hover:text-purple-700 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-700">
                      {ref.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {ref.scope}
                    </p>
                  </div>
                </a>
              ))}
            </div>

            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
              <strong>Editorial &amp; Tax Disclaimer:</strong> Calculators are educational planning models reviewed by{" "}
              <Link href={getAuthorPageUrl(editor)} className="text-purple-700 font-semibold hover:underline">
                {editor.name}
              </Link>
              . Actual AdSense payouts depend on YouTube Studio analytics and Google policies; consult a licensed CPA, Enrolled Agent, or chartered accountant before filing tax elections. Spot an error?{" "}
              <Link href="/contact" className="text-purple-700 font-semibold hover:underline">
                Contact our editorial desk
              </Link>
              .
            </p>
          </section>

          {/* FAQs */}
          <section>
            <h2 className="text-2xl font-black text-slate-900 mb-5 font-outfit">
              Methodology Frequently Asked Questions
            </h2>
            <FaqAccordion items={METHODOLOGY_FAQS} headingLevel="h3" />
          </section>
        </div>
      </div>
    </>
  );
}
