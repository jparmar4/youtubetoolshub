import { FaExternalLinkAlt, FaLandmark } from "react-icons/fa";
import type { PrimarySourceItem } from "@/lib/ymyl";

interface PrimarySourcesProps {
  sources: PrimarySourceItem[];
  reviewedDate: string;
  className?: string;
}

/**
 * Structured "Primary Sources" footer block for YMYL & editorial E-E-A-T authority.
 */
export default function PrimarySources({
  sources,
  reviewedDate,
  className = "",
}: PrimarySourcesProps) {
  if (sources.length === 0) return null;

  return (
    <section
      aria-labelledby="primary-sources-heading"
      className={`mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <h2
          id="primary-sources-heading"
          className="text-base sm:text-lg font-black text-slate-900 font-outfit flex items-center gap-2"
        >
          <FaLandmark className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
          <span>Primary Sources &amp; Official References</span>
        </h2>
        <span className="text-[11px] font-bold text-slate-600">
          Verified {reviewedDate}
        </span>
      </div>

      <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm text-slate-700">
        {sources.map((source) => (
          <li key={source.url} className="leading-relaxed">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-purple-700 hover:underline inline-flex items-center gap-1"
            >
              <span>{source.title}</span>
              <FaExternalLinkAlt className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            </a>
            <span className="text-slate-500"> — {source.publisher}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
