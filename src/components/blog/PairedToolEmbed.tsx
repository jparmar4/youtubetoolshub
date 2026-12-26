import Link from "next/link";
import { FaArrowRight, FaTools } from "react-icons/fa";

export interface PairedToolInfo {
  slug: string;
  name: string;
  shortDescription: string;
}

interface PairedToolEmbedProps {
  tool: PairedToolInfo;
  label?: string;
}

/**
 * Contextual SSR card linking to a blog post's paired canonical /tools/* utility,
 * injected immediately after the first H2 for bidirectional /blog/* <-> /tools/* equity.
 */
export default function PairedToolEmbed({
  tool,
  label = "Free Paired Tool · No Signup",
}: PairedToolEmbedProps) {
  const canonicalPath = `/tools/${tool.slug}`;

  return (
    <aside
      aria-label={`Try free ${tool.name}`}
      data-cta="paired-tool"
      className="not-prose my-8 rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50/90 via-white to-indigo-50/70 p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0">
            <FaTools className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-purple-700 mb-0.5">
              {label}
            </p>
            <p className="text-base font-extrabold text-slate-900 leading-snug">
              {tool.name}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
              {tool.shortDescription}
            </p>
          </div>
        </div>
        <Link
          href={canonicalPath}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold shrink-0 transition-colors"
        >
          <span>Open free tool</span>
          <FaArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
