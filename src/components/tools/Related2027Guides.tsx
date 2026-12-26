import Link from "next/link";
import { FaArrowRight, FaBookOpen } from "react-icons/fa";

export interface RelatedGuideItem {
  slug: string;
  title: string;
  category: string;
  anchorText?: string;
  description?: string;
}

interface Related2027GuidesProps {
  guides: RelatedGuideItem[];
  heading?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Clean SSR "Related 2027 Guides" block rendered directly below the main tool UI
 * on every /tools/* route to reinforce the bidirectional /tools/* <-> /blog/* loop.
 */
export default function Related2027Guides({
  guides,
  heading = "Related 2027 Guides",
  subtitle = "Actionable playbooks and 2026–2027 benchmarks paired with this tool.",
  className = "",
}: Related2027GuidesProps) {
  const visibleGuides = guides.slice(0, 3);
  if (visibleGuides.length === 0) return null;

  return (
    <section
      aria-labelledby="related-2027-guides-heading"
      className={`card-3d rounded-3xl p-6 sm:p-7 border border-purple-200/80 bg-gradient-to-br from-white via-purple-50/30 to-slate-50 ${className}`.trim()}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-purple-100 text-purple-700 shrink-0">
            <FaBookOpen className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="related-2027-guides-heading"
              className="text-lg sm:text-xl font-black text-slate-900 font-outfit leading-tight"
            >
              {heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">{subtitle}</p>
          </div>
        </div>
        <Link
          href="/blog"
          className="text-xs font-bold text-purple-700 hover:underline shrink-0"
        >
          All Guides →
        </Link>
      </div>

      <ul className="grid grid-cols-1 gap-3">
        {visibleGuides.map((guide) => (
          <li key={guide.slug}>
            <Link
              href={`/blog/${guide.slug}`}
              className="group flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 hover:border-purple-400 hover:shadow-sm transition-all"
            >
              <div className="min-w-0">
                <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-purple-700">
                  {guide.category}
                </span>
                <span className="block text-sm sm:text-base font-bold text-slate-900 group-hover:text-purple-700 transition-colors mt-0.5 leading-snug">
                  {guide.anchorText || guide.title}
                </span>
                {guide.description && (
                  <span className="block text-xs text-slate-600 mt-1 line-clamp-2">
                    {guide.description}
                  </span>
                )}
              </div>
              <FaArrowRight
                className="w-3.5 h-3.5 text-purple-600 mt-1 shrink-0 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
