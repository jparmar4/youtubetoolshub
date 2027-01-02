import { type ReactNode } from "react";
import Link from "next/link";
import { FaCode, FaLayerGroup } from "react-icons/fa";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FaqAccordion from "@/components/ui/FaqAccordion";
import HighRpmSidebar from "@/components/tools/HighRpmSidebar";
import { ToolContextProvider } from "@/components/tools/ToolContext";
import AdSlot from "@/components/ads/AdSlot";
import { AdSectionIgnore, AdSectionPrioritize } from "@/components/ads/AdSectionTarget";
import { AD_SLOTS } from "@/lib/adsense";

export interface ToolShellBreadcrumb {
  name: string;
  href?: string;
}

export interface ToolShellFaq {
  question: string;
  answer: string;
}

export interface ToolShellProps {
  /** Optional SEO metadata component (<GeoAeoHead ... />) */
  geoAeo?: ReactNode;
  /** Combined JSON-LD schema object (e.g. combineSchemasToGraph(...)) */
  jsonLd?: Record<string, unknown>;
  /** Breadcrumb trail items */
  breadcrumbs: ToolShellBreadcrumb[];
  /** Tailwind gradient classes for hero top stripe (e.g. "from-emerald-500 via-teal-500 to-cyan-500") */
  accentGradient?: string;
  /** Icon node rendered inside the hero header (e.g. <ToolIcon3D ... />) */
  icon: ReactNode;
  /** Top hero eyebrow pill content */
  badge: ReactNode;
  /** Main page H1 headline */
  title: ReactNode;
  /** Concise hero subtitle / summary */
  subtitle: ReactNode;
  /** Optional right-hand header controls (<ToolFavoriteButton />, trackers) */
  headerRight?: ReactNode;
  /** Optional DirectAnswerBox rendered directly beneath the H1 header block */
  directAnswer?: ReactNode;
  /** Optional footer strip inside hero <header> (e.g. trust pills) */
  headerFooter?: ReactNode;
  /** Interactive studio chrome bar title */
  consoleTitle: string;
  /** Optional icon inside console header bar */
  consoleIcon?: ReactNode;
  /** Optional text color class for console icon */
  consoleIconColorClass?: string;
  /** Optional right pill inside console chrome bar */
  consoleBadge?: string;
  /** Console badge color classes */
  consoleBadgeClass?: string;
  /** Main interactive calculator or tool component */
  workspace: ReactNode;
  /** Post-workspace educational content, QuickAnswerCapsule, tables, and cross-links */
  children?: ReactNode;
  /** Optional FAQ section heading */
  faqHeading?: string;
  /** FAQ items rendered via FaqAccordion (should match JSON-LD FAQPage) */
  faqs?: ToolShellFaq[];
  /** Optional slot below FAQs inside the 8-column main stack */
  afterFaqSlot?: ReactNode;
  /** Active tool slug excluded from Related High-RPM Tools sidebar */
  sidebarSlug?: string;
  /** Optional explicit tool slug for the "Embed this calculator" link (defaults to sidebarSlug) */
  toolSlug?: string;
  /** Optional custom US State Tax sidebar CTA href */
  stateTaxHref?: string;
  /** Optional custom US State Tax sidebar CTA label */
  stateTaxLabel?: string;
  /** Render full-width bottom Multiplex ad unit (default: false while testing higher-RPM display demand) */
  showMultiplex?: boolean;
}

/**
 * Standardized SSR wrapper for dedicated & programmatic YouTube Tools Hub pages:
 * enforces unified breadcrumbs, H1 hero header, desktop 12-column grid with sticky
 * right AdSense/related-tools sidebar, zero-CLS post-result ad placement, FAQs,
 * and consolidated JSON-LD injection.
 */
export default function ToolShell({
  geoAeo,
  jsonLd,
  breadcrumbs,
  accentGradient = "from-purple-600 via-indigo-500 to-emerald-500",
  icon,
  badge,
  title,
  subtitle,
  headerRight,
  directAnswer,
  headerFooter,
  consoleTitle,
  consoleIcon,
  consoleIconColorClass = "text-emerald-300",
  consoleBadge,
  consoleBadgeClass = "bg-emerald-500/20 border-emerald-400/30 text-emerald-300",
  workspace,
  children,
  faqHeading = "Frequently Asked Questions",
  faqs,
  afterFaqSlot,
  sidebarSlug,
  toolSlug,
  stateTaxHref,
  stateTaxLabel,
  showMultiplex = false,
}: ToolShellProps) {
  const embedSlug = toolSlug ?? sidebarSlug;
  return (
    <>
      {geoAeo}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      <div className="min-h-screen py-8 sm:py-12 print:py-0 relative overflow-x-clip">
        <div className="nebula-bg print:hidden" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 print:px-0 print:pb-0">
          <AdSectionIgnore>
            <div className="mb-6 print:hidden">
              <Breadcrumb items={breadcrumbs} />
            </div>
          </AdSectionIgnore>

          <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start print:block">
            <div className="lg:col-span-8 print:col-span-12 min-w-0 space-y-6">
              <AdSectionPrioritize>
                {/* Compact Studio Hero Header — keeps interactive tool workspace immediately above the fold */}
                <header className="google-anno-skip card-3d rounded-3xl p-4 sm:p-5 relative overflow-hidden print:hidden">
                  <div
                    className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentGradient}`}
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3.5 sm:gap-4 flex-1 min-w-0">
                      <div className="shrink-0 scale-90 sm:scale-95 origin-top-left">{icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200/80 text-slate-800 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                          {badge}
                        </div>
                        <h1
                          className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 mb-1 tracking-tight font-outfit leading-tight"
                          data-speakable
                        >
                          {title}
                        </h1>
                        <p
                          className="text-xs sm:text-sm text-slate-600 leading-relaxed summary line-clamp-2"
                          data-speakable
                        >
                          {subtitle}
                        </p>
                      </div>
                    </div>
                    {headerRight && (
                      <div className="shrink-0">{headerRight}</div>
                    )}
                  </div>
                  {headerFooter}
                </header>

                {/* Interactive Workspace Console — immediately visible above the fold */}
                <div className="google-anno-skip studio-console-3d rounded-3xl overflow-hidden print:border-0 print:shadow-none print:rounded-none">
                  <div className="flex items-center justify-between gap-2 px-5 py-3 bg-slate-900 text-white border-b border-slate-800 print:hidden">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-lg bg-white/10 shrink-0 ${consoleIconColorClass}`}
                        aria-hidden="true"
                      >
                        {consoleIcon || <FaLayerGroup className="w-3 h-3" />}
                      </span>
                      <span className="text-xs font-bold text-slate-200 truncate">
                        {consoleTitle}
                      </span>
                    </div>
                    {consoleBadge && (
                      <span
                        className={`shrink-0 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${consoleBadgeClass}`}
                      >
                        {consoleBadge}
                      </span>
                    )}
                  </div>
                  <div className="p-4 sm:p-6 print:p-0">
                    <ToolContextProvider value={{ hideHeader: true }}>
                      {workspace}
                    </ToolContextProvider>
                  </div>
                  {embedSlug && (
                    <div className="px-4 sm:px-6 py-2.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 print:hidden">
                      <span>Want this live widget on your blog or resource page?</span>
                      <Link
                        href={`/resources/link-to-us?tool=${encodeURIComponent(embedSlug)}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:border-purple-300 hover:text-purple-700 hover:bg-purple-50/60 transition-colors shadow-2xs"
                      >
                        <FaCode className="w-3 h-3 text-purple-600" aria-hidden="true" />
                        <span>Embed this calculator</span>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Direct Answer / Language Switcher placed right below workspace so inputs stay above the fold */}
                {directAnswer && (
                  <div className="google-anno-skip card-3d rounded-2xl p-4 sm:p-5 print:hidden">
                    {directAnswer}
                  </div>
                )}

                {/* High-Viewability Post-Result Responsive Display Slot (min-h-[280px] zero-CLS;
                    uses Display HORIZONTAL slot with format="auto" instead of fluid in-article native
                    because native in-article logged 11.86% Active View / $0.48 Impr RPM on tool layouts) */}
                <div className="print:hidden">
                  <AdSlot
                    slot={AD_SLOTS.HORIZONTAL[0]}
                    preset="display"
                    lazy={true}
                  />
                </div>

                <div className="print:hidden space-y-6">{children}</div>

                {/* Pre-FAQ Responsive Display Slot for engaged deep-scroll tool visitors */}
                {faqs && faqs.length > 0 && (
                  <div className="print:hidden">
                    <AdSlot
                      slot={AD_SLOTS.HORIZONTAL[1]}
                      preset="display"
                      lazy={true}
                    />
                  </div>
                )}
              </AdSectionPrioritize>

              {faqs && faqs.length > 0 && (
                <section data-speakable className="print:hidden">
                  <h2 className="text-2xl font-black text-slate-900 mb-5 font-outfit">
                    {faqHeading}
                  </h2>
                  <FaqAccordion items={faqs} headingLevel="h3" />
                </section>
              )}

              {afterFaqSlot && <div className="print:hidden">{afterFaqSlot}</div>}
            </div>

            <HighRpmSidebar
              currentSlug={sidebarSlug}
              stateTaxHref={stateTaxHref}
              stateTaxLabel={stateTaxLabel}
            />
          </div>

          {showMultiplex && (
            <div className="print:hidden">
              <AdSlot
                slot={AD_SLOTS.MULTIPLEX}
                preset="multiplex"
                label="Recommended For Creators"
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
