import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { FaArrowRight, FaLock } from "react-icons/fa";
import { siteConfig } from "@/config/site";
import { getToolBySlug } from "@/config/tools";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  SUPPORTED_WAVE_LOCALES,
  WAVE1_TOOL_SLUGS,
  getAllLocalizedTools,
  getLocalizedHub,
  getLocalizedTool,
  getWave1Alternates,
  isWaveLocale,
} from "@/lib/i18n-wave1";
import {
  combineSchemasToGraph,
  getBreadcrumbSchema,
  getFAQSchema,
  getSoftwareApplicationSchema,
} from "@/lib/seo";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import LocaleDocumentSync from "@/components/seo/LocaleDocumentSync";
import LanguageSwitcher from "@/components/seo/LanguageSwitcher";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import ToolShell from "@/components/tools/ToolShell";
import ToolIcon3D from "@/components/ui/ToolIcon3D";
import ToolFavoriteButton from "@/components/tools/ToolFavoriteButton";
import ToolComponentRenderer from "@/components/tools/ToolComponentRenderer";
import { RecentToolTracker } from "@/lib/recent-tools";
import ShareButtons from "@/components/ui/ShareButtons";
import { AdSectionIgnore } from "@/components/ads/AdSectionTarget";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_WAVE_LOCALES.flatMap((lang) =>
    WAVE1_TOOL_SLUGS.map((slug) => ({ lang, slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isWaveLocale(lang)) return { robots: { index: false, follow: false } };
  const localized = getLocalizedTool(lang, slug);
  if (!localized) return { robots: { index: false, follow: false } };

  const hub = getLocalizedHub(lang);
  const pagePath = `/${lang}/tools/${slug}`;
  const pageUrl = `${siteConfig.url}${pagePath}`;

  return {
    title: { absolute: localized.seoTitle },
    description: localized.seoDescription,
    keywords: localized.keywords,
    alternates: getWave1Alternates(lang, `/tools/${slug}`),
    openGraph: {
      title: localized.seoTitle,
      description: localized.seoDescription,
      type: "website",
      locale: hub.ogLocale,
      url: pageUrl,
      images: [
        {
          url: `${siteConfig.url}/tools/${slug}/opengraph-image`,
          width: 1200,
          height: 675,
          alt: localized.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: localized.seoTitle,
      description: localized.seoDescription,
      images: [`${siteConfig.url}/tools/${slug}/opengraph-image`],
    },
    other: {
      "pinterest:media": `${siteConfig.url}/tools/${slug}/pinterest-image`,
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

export default async function LocalizedToolPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isWaveLocale(lang)) notFound();

  const localized = getLocalizedTool(lang, slug);
  const baseTool = getToolBySlug(slug);
  if (!localized || !baseTool) notFound();

  const hub = getLocalizedHub(lang);
  const siblingTools = getAllLocalizedTools(lang).filter((t) => t.slug !== slug);
  const pagePath = `/${lang}/tools/${slug}`;
  const pageUrl = `${siteConfig.url}${pagePath}`;

  const softwareSchema = {
    ...getSoftwareApplicationSchema({
      name: localized.name,
      description: localized.seoDescription,
      url: pageUrl,
      category: baseTool.primaryCategory,
      dateModified: DATA_LAST_REVIEWED,
    }),
    inLanguage: lang,
  };
  const faqSchema = { ...getFAQSchema(localized.faqs), inLanguage: lang };
  const breadcrumbSchema = {
    ...getBreadcrumbSchema([
      { name: hub.breadcrumbsHome, url: siteConfig.url },
      { name: hub.breadcrumbsTools, url: `${siteConfig.url}/${lang}` },
      { name: localized.name, url: pageUrl },
    ]),
    inLanguage: lang,
  };
  const graph = combineSchemasToGraph(softwareSchema, faqSchema, breadcrumbSchema);

  const ui = {
    es: {
      freeNoPass: "100 % Gratis · Sin contraseña",
      cpmCta: "Ver Tabla CPM 2027 →",
      faqHeading: "Preguntas Frecuentes",
      helpfulTitle: "¿Te resultó útil esta herramienta?",
      helpfulDesc: "Compártela con otros creadores o vuelve a la versión en inglés.",
      moreTools: "Más herramientas en español",
      seeAll: "Ver todas →",
      workspaceNote: "Espacio interactivo en tiempo real · Funciona gratis en tu navegador sin iniciar sesión ni extensiones.",
    },
    pt: {
      freeNoPass: "100 % Grátis · Sem senha",
      cpmCta: "Ver Tabela CPM 2027 →",
      faqHeading: "Perguntas Frequentes",
      helpfulTitle: "Esta ferramenta foi útil?",
      helpfulDesc: "Compartilhe com outros criadores ou acesse a versão em inglês.",
      moreTools: "Mais ferramentas em português",
      seeAll: "Ver todas →",
      workspaceNote: "Painel interativo em tempo real · Funciona grátis no navegador, sem login nem extensão.",
    },
    de: {
      freeNoPass: "100 % Gratis · Ohne Passwort",
      cpmCta: "CPM-Tabelle 2027 →",
      faqHeading: "Häufig gestellte Fragen",
      helpfulTitle: "War dieses Tool hilfreich?",
      helpfulDesc: "Teile es mit Creatorn oder wechsle zur englischen Vollversion.",
      moreTools: "Weitere Tools auf Deutsch",
      seeAll: "Alle ansehen →",
      workspaceNote: "Interaktiver Live-Arbeitsbereich · Kostenlos im Browser ohne Login oder Chrome-Erweiterung.",
    },
    fr: {
      freeNoPass: "100 % Gratuit · Sans mot de passe",
      cpmCta: "Tableau CPM 2027 →",
      faqHeading: "Questions Fréquentes",
      helpfulTitle: "Cet outil vous a aidé ?",
      helpfulDesc: "Partagez-le avec d’autres créateurs ou accédez à la version anglaise.",
      moreTools: "Autres outils en français",
      seeAll: "Tout voir →",
      workspaceNote: "Espace interactif en direct · Gratuit dans votre navigateur, sans connexion ni extension.",
    },
    hi: {
      freeNoPass: "100% मुफ़्त · बिना पासवर्ड",
      cpmCta: "CPM टेबल 2027 देखें →",
      faqHeading: "अक्सर पूछे जाने वाले सवाल (FAQ)",
      helpfulTitle: "क्या यह टूल आपके काम आया?",
      helpfulDesc: "अन्य क्रिएटर्स के साथ शेयर करें या इंग्लिश वर्ज़न देखें।",
      moreTools: "अन्य हिंदी YouTube टूल्स",
      seeAll: "सभी देखें →",
      workspaceNote: "लाइव इंटरैक्टिव वर्कस्पेस · बिना लॉगिन या एक्सटेंशन के सीधे ब्राउज़र में मुफ़्त इस्तेमाल करें।",
    },
  }[lang];

  return (
    <>
      <LocaleDocumentSync lang={hub.htmlLang} />
      <ToolShell
        geoAeo={
          <GeoAeoHead
            title={localized.seoTitle}
            description={localized.seoDescription}
            primaryTopic={localized.name}
            conciseAnswer={localized.quickAnswerParagraph}
            keyFacts={localized.quickAnswerBullets}
            isTool={true}
            toolName={localized.name}
            toolCategory={baseTool.category}
            dateModified={DATA_LAST_REVIEWED}
            inLanguage={lang}
            pathname={pagePath}
          />
        }
        jsonLd={graph}
        breadcrumbs={[
          { name: hub.breadcrumbsHome, href: "/" },
          { name: hub.label, href: `/${lang}` },
          { name: localized.name },
        ]}
        accentGradient="from-purple-600 via-fuchsia-500 to-pink-500"
        icon={
          <ToolIcon3D
            slug={baseTool.slug}
            category={baseTool.category}
            size="lg"
            className="mt-0.5"
          />
        }
        badge={
          <>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{localized.badge}</span>
          </>
        }
        title={localized.name}
        subtitle={localized.subtitle}
        headerRight={
          <>
            <ToolFavoriteButton toolSlug={baseTool.slug} toolName={localized.name} />
            <RecentToolTracker slug={baseTool.slug} />
          </>
        }
        directAnswer={
          <div className="mt-4">
            <LanguageSwitcher basePath={`/tools/${slug}`} currentLocale={lang} />
          </div>
        }
        headerFooter={
          <div className="mt-5 pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200/80 text-purple-700 font-bold shadow-2xs">
              <FaLock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{ui.freeNoPass}</span>
            </span>
            <Link
              href={`/${lang}/resources/youtube-cpm-rates`}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 font-bold hover:bg-emerald-100 transition-colors"
            >
              <span>{ui.cpmCta}</span>
            </Link>
          </div>
        }
        consoleTitle={localized.consoleTitle}
        consoleBadge={localized.consoleBadge}
        workspace={
          <div className="space-y-4">
            <div className="rounded-xl bg-purple-50/70 border border-purple-200/80 px-4 py-2.5 text-xs font-semibold text-purple-900">
              {ui.workspaceNote}
            </div>
            <ToolComponentRenderer slug={baseTool.slug} />
          </div>
        }
        faqs={localized.faqs}
        faqHeading={ui.faqHeading}
        sidebarSlug={baseTool.slug}
        afterFaqSlot={
          <AdSectionIgnore>
            <div className="space-y-8">
              <div className="card-3d rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-slate-900 font-extrabold">
                    {ui.helpfulTitle}
                  </p>
                  <p className="text-xs text-slate-600">
                    {ui.helpfulDesc}
                  </p>
                </div>
                <ShareButtons
                  url={pageUrl}
                  title={localized.name}
                  description={localized.seoDescription}
                  pinterestImage={`${siteConfig.url}/tools/${slug}/pinterest-image`}
                />
              </div>

              <div className="card-3d rounded-3xl p-6 sm:p-8">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <h2 className="text-xl font-black text-slate-900 font-outfit">
                    {ui.moreTools}
                  </h2>
                  <Link
                    href={`/${lang}`}
                    className="text-xs font-extrabold text-purple-700 hover:text-purple-900"
                  >
                    {ui.seeAll}
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {siblingTools.slice(0, 6).map((item) => (
                    <Link
                      key={item.slug}
                      href={`/${lang}/tools/${item.slug}`}
                      className="group rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 hover:border-purple-300 hover:bg-white transition-all"
                    >
                      <span className="block font-bold text-sm text-slate-800 group-hover:text-purple-700">
                        {item.name}
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-purple-600 font-semibold">
                        {hub.useToolCta}
                        <FaArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </AdSectionIgnore>
        }
      >
        <QuickAnswerCapsule
          question={localized.quickAnswerQuestion}
          answer={localized.quickAnswerParagraph}
          keyPoints={localized.quickAnswerBullets}
          badgeText={localized.badge}
        />

        {localized.sections.map((sec) => (
          <section
            key={sec.heading}
            className="card-3d rounded-3xl p-6 sm:p-8 space-y-4"
            data-speakable
          >
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit">
              {sec.heading}
            </h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} className="text-slate-700 leading-relaxed text-sm sm:text-base">
                {p}
              </p>
            ))}
            {sec.bullets && sec.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-700 pt-1">
                {sec.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </ToolShell>
    </>
  );
}
