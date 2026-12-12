import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { FaArrowRight, FaCalculator } from "react-icons/fa";
import { siteConfig } from "@/config/site";
import { countryCPMData, TIERS, type CountryTierId } from "@/lib/cpm-data";
import { getCountryMonetizationMeta } from "@/lib/country-monetization-meta";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  SUPPORTED_WAVE_LOCALES,
  getLocalizedCpmPage,
  getLocalizedHub,
  getWave1Alternates,
  isWaveLocale,
} from "@/lib/i18n-wave1";
import {
  combineSchemasToGraph,
  getBreadcrumbSchema,
  getDatasetSchema,
  getFAQSchema,
} from "@/lib/seo";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import LocaleDocumentSync from "@/components/seo/LocaleDocumentSync";
import LanguageSwitcher from "@/components/seo/LanguageSwitcher";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import LocalizedCpmTable, {
  type LocalizedCpmRow,
} from "@/components/resources/LocalizedCpmTable";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";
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
  if (!isWaveLocale(lang)) return { robots: { index: false, follow: false } };

  const cfg = getLocalizedCpmPage(lang);
  const pagePath = `/${lang}/resources/youtube-cpm-rates`;
  const pageUrl = `${siteConfig.url}${pagePath}`;

  return {
    title: { absolute: cfg.seoTitle },
    description: cfg.seoDescription,
    keywords: cfg.keywords,
    alternates: getWave1Alternates(lang, "/resources/youtube-cpm-rates"),
    openGraph: {
      title: cfg.seoTitle,
      description: cfg.seoDescription,
      type: "article",
      locale: cfg.ogLocale,
      url: pageUrl,
      images: [
        {
          url: `${siteConfig.url}/resources/youtube-cpm-rates/opengraph-image`,
          width: 1200,
          height: 675,
          alt: cfg.headline,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: cfg.seoTitle,
      description: cfg.seoDescription,
      images: [`${siteConfig.url}/resources/youtube-cpm-rates/opengraph-image`],
    },
    other: {
      "pinterest:media": `${siteConfig.url}/resources/youtube-cpm-rates/pinterest-image`,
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

function resolveTierId(code: string): CountryTierId {
  if (TIERS.TIER1.countries.includes(code)) return "TIER1";
  if (TIERS.TIER2.countries.includes(code)) return "TIER2";
  return "TIER3";
}

export default async function LocalizedCpmRatesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isWaveLocale(lang)) notFound();

  const cfg = getLocalizedCpmPage(lang);
  const hub = getLocalizedHub(lang);
  const pagePath = `/${lang}/resources/youtube-cpm-rates`;
  const pageUrl = `${siteConfig.url}${pagePath}`;

  const rows: LocalizedCpmRow[] = countryCPMData.map((c) => {
    const tierId = resolveTierId(c.code);
    const meta = getCountryMonetizationMeta(c.code, c.name, tierId, c.currency);
    return {
      code: c.code,
      slug: c.slug,
      name: c.name,
      currency: c.currency,
      tierId,
      cpmMin: c.cpmRange.min,
      cpmAvg: c.cpmRange.avg,
      cpmMax: c.cpmRange.max,
      rpmAvg: c.rpmRange.avg,
      usWithholdingRate: meta.usWithholdingRate,
    };
  });

  const faqSchema = { ...getFAQSchema(cfg.faqs), inLanguage: lang };
  const breadcrumbSchema = {
    ...getBreadcrumbSchema([
      { name: hub.breadcrumbsHome, url: siteConfig.url },
      { name: hub.label, url: `${siteConfig.url}/${lang}` },
      { name: cfg.headline, url: pageUrl },
    ]),
    inLanguage: lang,
  };
  const datasetSchema = {
    ...getDatasetSchema({
      name: cfg.headline,
      description: cfg.seoDescription,
      url: pageUrl,
      dateModified: DATA_LAST_REVIEWED,
    }),
    inLanguage: lang,
  };
  const graph = combineSchemasToGraph(faqSchema, breadcrumbSchema, datasetSchema);

  const ui = {
    es: {
      simTitle: "Simula los ingresos de tu canal por país",
      simDesc: "Abre nuestra calculadora gratuita e introduce tus vistas o @handle.",
      openCalc: "Abrir Calculadora",
      faqHeading: "Preguntas Frecuentes",
      recLabel: "Recomendado para creadores",
    },
    pt: {
      simTitle: "Simule a receita do seu canal por país",
      simDesc: "Abra nossa calculadora gratuita e digite suas views ou @handle.",
      openCalc: "Abrir Calculadora",
      faqHeading: "Perguntas Frequentes",
      recLabel: "Recomendado para criadores",
    },
    de: {
      simTitle: "Berechne die Einnahmen deines Kanals pro Land",
      simDesc: "Öffne unseren kostenlosen Rechner und gib Aufrufe oder @Handle ein.",
      openCalc: "Rechner öffnen",
      faqHeading: "Häufig gestellte Fragen",
      recLabel: "Empfohlen für Creator",
    },
    fr: {
      simTitle: "Simulez les revenus de votre chaîne par pays",
      simDesc: "Ouvrez le calculateur gratuit et saisissez vos vues ou votre @handle.",
      openCalc: "Ouvrir le Calculateur",
      faqHeading: "Questions Fréquentes",
      recLabel: "Recommandé pour les créateurs",
    },
    hi: {
      simTitle: "अपने चैनल की देश-अनुसार कमाई कैलकुलेट करें",
      simDesc: "हमारा मुफ़्त कैलकुलेटर खोलें और views या @handle से कमाई देखें।",
      openCalc: "कैलकुलेटर खोलें",
      faqHeading: "अक्सर पूछे जाने वाले सवाल (FAQ)",
      recLabel: "क्रिएटर्स के लिए उपयोगी",
    },
  }[lang];

  return (
    <>
      <LocaleDocumentSync lang={hub.htmlLang} />
      <GeoAeoHead
        title={cfg.seoTitle}
        description={cfg.seoDescription}
        primaryTopic={cfg.headline}
        conciseAnswer={cfg.quickAnswerParagraph}
        keyFacts={cfg.quickAnswerBullets}
        entityType="Article"
        dateModified={DATA_LAST_REVIEWED}
        inLanguage={lang}
        pathname={pagePath}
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
                { name: hub.label, href: `/${lang}` },
                { name: "CPM & RPM 2026" },
              ]}
            />
            <LanguageSwitcher basePath="/resources/youtube-cpm-rates" currentLocale={lang} />
          </div>

          <header className="card-3d rounded-3xl p-6 sm:p-10 relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-purple-500" />
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider mb-4">
              {cfg.badge}
            </span>
            <h1
              className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 font-outfit tracking-tight leading-tight mb-4"
              data-speakable
            >
              {cfg.headline}
            </h1>
            <p
              className="text-base sm:text-lg text-slate-600 max-w-3xl leading-relaxed"
              data-speakable
            >
              {cfg.subtitle}
            </p>
          </header>

          <QuickAnswerCapsule
            question={cfg.quickAnswerQuestion}
            answer={cfg.quickAnswerParagraph}
            keyPoints={cfg.quickAnswerBullets}
            badgeText={cfg.badge}
          />

          <AdSlot slot={AD_SLOTS.IN_ARTICLE[0]} preset="in-article" lazy={false} />

          <LocalizedCpmTable
            rows={rows}
            searchPlaceholder={cfg.searchPlaceholder}
            allTiersLabel={cfg.allTiersLabel}
            tier1Label={cfg.tier1Label}
            tier2Label={cfg.tier2Label}
            tier3Label={cfg.tier3Label}
            headers={cfg.tableHeaders}
            calculateCta={cfg.calculateCta}
          />

          <aside className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <FaCalculator className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-xl font-black text-slate-900 font-outfit">
                  {ui.simTitle}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {ui.simDesc}
                </p>
              </div>
            </div>
            <Link
              href={`/${lang}/tools/youtube-earnings-calculator`}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shrink-0 transition-colors"
            >
              <span>{ui.openCalc}</span>
              <FaArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </aside>

          {cfg.sections.map((sec) => (
            <section
              key={sec.heading}
              className="card-3d rounded-3xl p-6 sm:p-8 space-y-4"
              data-speakable
            >
              <h2 className="text-2xl font-black text-slate-900 font-outfit">
                {sec.heading}
              </h2>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="text-slate-700 leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}

          <section data-speakable>
            <h2 className="text-2xl font-black text-slate-900 mb-5 font-outfit">
              {ui.faqHeading}
            </h2>
            <FaqAccordion items={cfg.faqs} headingLevel="h3" />
          </section>

          <AdSlot
            slot={AD_SLOTS.MULTIPLEX}
            preset="multiplex"
            label={ui.recLabel}
          />
        </div>
      </div>
    </>
  );
}
