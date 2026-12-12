import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { FaArrowRight, FaGlobeAmericas } from "react-icons/fa";
import { siteConfig } from "@/config/site";
import { getToolBySlug, tools } from "@/config/tools";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  SUPPORTED_WAVE_LOCALES,
  getAllLocalizedTools,
  getLocalizedHub,
  getWave1Alternates,
  isWaveLocale,
} from "@/lib/i18n-wave1";
import {
  combineSchemasToGraph,
  getBreadcrumbSchema,
  getFAQSchema,
  getToolListSchema,
} from "@/lib/seo";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import LocaleDocumentSync from "@/components/seo/LocaleDocumentSync";
import LanguageSwitcher from "@/components/seo/LanguageSwitcher";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";
import ToolIcon3D from "@/components/ui/ToolIcon3D";
import AdSlot from "@/components/ads/AdSlot";
import { AD_SLOTS } from "@/lib/adsense";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_WAVE_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isWaveLocale(lang)) {
    return { robots: { index: false, follow: false } };
  }
  const hub = getLocalizedHub(lang);
  const pageUrl = `${siteConfig.url}/${lang}`;

  return {
    title: { absolute: hub.seoTitle },
    description: hub.seoDescription,
    keywords: hub.keywords,
    alternates: getWave1Alternates(lang, "/"),
    openGraph: {
      title: hub.seoTitle,
      description: hub.seoDescription,
      type: "website",
      locale: hub.ogLocale,
      url: pageUrl,
      images: [
        {
          url: `${siteConfig.url}/og-image.png`,
          width: 1200,
          height: 630,
          alt: hub.headline,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: hub.seoTitle,
      description: hub.seoDescription,
      images: [`${siteConfig.url}/og-image.png`],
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
}

export default async function LocalizedHubPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isWaveLocale(lang)) notFound();

  const hub = getLocalizedHub(lang);
  const localizedTools = getAllLocalizedTools(lang);
  const pageUrl = `${siteConfig.url}/${lang}`;

  const faqSchema = { ...getFAQSchema(hub.faqs), inLanguage: lang };
  const breadcrumbSchema = {
    ...getBreadcrumbSchema([
      { name: hub.breadcrumbsHome, url: siteConfig.url },
      { name: hub.label, url: pageUrl },
    ]),
    inLanguage: lang,
  };
  const itemListSchema = {
    ...getToolListSchema(
      localizedTools.map((t) => ({
        name: t.name,
        url: `${pageUrl}/tools/${t.slug}`,
        description: t.seoDescription,
      })),
    ),
    name: hub.headline,
    inLanguage: lang,
  };
  const graph = combineSchemasToGraph(faqSchema, breadcrumbSchema, itemListSchema);

  return (
    <>
      <LocaleDocumentSync lang={hub.htmlLang} />
      <GeoAeoHead
        title={hub.seoTitle}
        description={hub.seoDescription}
        primaryTopic={hub.headline}
        conciseAnswer={hub.quickAnswerParagraph}
        keyFacts={hub.quickAnswerBullets}
        entityType="CollectionPage"
        dateModified={DATA_LAST_REVIEWED}
        inLanguage={lang}
        pathname={`/${lang}`}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />

      <div className="min-h-screen py-8 sm:py-12 relative overflow-x-clip">
        <div className="nebula-bg" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Breadcrumb
              items={[
                { name: hub.breadcrumbsHome, href: "/" },
                { name: hub.breadcrumbsTools },
              ]}
            />
            <LanguageSwitcher basePath="/" currentLocale={lang} />
          </div>

          <header className="card-3d rounded-3xl p-6 sm:p-10 relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-purple-600 via-pink-500 to-emerald-500" />
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-extrabold uppercase tracking-wider mb-4">
              {hub.badge}
            </span>
            <h1
              className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 font-outfit tracking-tight leading-tight mb-4"
              data-speakable
            >
              {hub.headline}
            </h1>
            <p
              className="text-base sm:text-lg text-slate-600 max-w-3xl leading-relaxed"
              data-speakable
            >
              {hub.subheadline}
            </p>
          </header>

          <QuickAnswerCapsule
            question={hub.quickAnswerQuestion}
            answer={hub.quickAnswerParagraph}
            keyPoints={hub.quickAnswerBullets}
            badgeText={hub.badge}
          />

          {/* Flagship CPM Rates Hub Card */}
          <section className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  <FaGlobeAmericas aria-hidden="true" />
                  {hub.cpmBannerBadge}
                </span>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">
                  {hub.cpmBannerTitle}
                </h2>
                <p className="text-sm sm:text-base text-slate-600">
                  {hub.cpmBannerDesc}
                </p>
              </div>
              <Link
                href={`/${lang}/resources/youtube-cpm-rates`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shrink-0 transition-colors shadow-sm"
              >
                <span>{hub.cpmBannerCta}</span>
                <FaArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <AdSlot slot={AD_SLOTS.IN_ARTICLE[0]} preset="in-article" lazy={false} />

          {/* Top 10 Flagship Localized Tools */}
          <section className="space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-outfit">
                {hub.toolsHeading}
              </h2>
              <p className="text-slate-600 mt-1 text-sm sm:text-base">
                {hub.toolsSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {localizedTools.map((t) => {
                const baseTool = getToolBySlug(t.slug);
                return (
                  <Link
                    key={t.slug}
                    href={`/${lang}/tools/${t.slug}`}
                    className="group card-3d rounded-2xl p-5 flex items-start gap-4 hover:border-purple-300 transition-all"
                  >
                    <ToolIcon3D
                      slug={t.slug}
                      category={baseTool?.category ?? "utilities"}
                      size="md"
                      className="shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-600">
                        {t.badge}
                      </span>
                      <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-purple-700 leading-snug">
                        {t.name}
                      </h3>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {t.seoDescription}
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 pt-1">
                        {hub.useToolCta}
                        <FaArrowRight className="w-3 h-3" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-slate-600">
            <p>{hub.englishNotice}</p>
            <Link
              href="/tools"
              className="inline-flex shrink-0 items-center gap-2 font-bold text-purple-700 hover:text-purple-900"
            >
              <span>
                English ({tools.length} Tools) →
              </span>
            </Link>
          </div>

          <section data-speakable>
            <h2 className="text-2xl font-black text-slate-900 mb-5 font-outfit">
              {
                {
                  es: "Preguntas Frecuentes",
                  pt: "Perguntas Frequentes",
                  de: "Häufig gestellte Fragen",
                  fr: "Questions Fréquentes",
                  hi: "अक्सर पूछे जाने वाले सवाल (FAQ)",
                }[lang]
              }
            </h2>
            <FaqAccordion items={hub.faqs} headingLevel="h3" />
          </section>
        </div>
      </div>
    </>
  );
}
