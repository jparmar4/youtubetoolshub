import Link from "next/link";
import { FaArrowRight, FaBolt, FaTools } from "react-icons/fa";

export interface QuickAnswerBoxProps {
  /** Tight 45-60 word direct answer optimized for AI Overviews & featured snippets */
  answer: string;
  /** 1 concrete benchmark or formula (e.g., "RPM = (Revenue ÷ Views) × 1,000") */
  benchmark: string;
  /** Optional eyebrow label */
  eyebrow?: string;
  /** Paired canonical /tools/* destination */
  pairedTool?: {
    href: string;
    label: string;
  };
  className?: string;
}

/**
 * Modular AI Overviews (GEO) Quick Answer card placed directly below the H1
 * on every /blog/* article: 45-60 word direct answer, 1 concrete benchmark or
 * formula, and 1 internal link to the paired /tools/* utility.
 */
export default function QuickAnswerBox({
  answer,
  benchmark,
  eyebrow = "Quick Answer · 2026–2027",
  pairedTool,
  className = "",
}: QuickAnswerBoxProps) {
  return (
    <aside
      aria-label="Quick answer summary"
      data-speakable="true"
      className={`rounded-2xl border border-slate-200 border-l-4 border-l-purple-700 bg-white p-5 sm:p-6 text-left shadow-sm ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-700 text-white text-[11px] font-bold uppercase tracking-wider">
          <FaBolt className="text-[10px]" aria-hidden="true" />
          <span>{eyebrow}</span>
        </span>
        {pairedTool && (
          <Link
            href={pairedTool.href}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 hover:bg-purple-100 text-xs font-bold transition-colors"
          >
            <FaTools className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{pairedTool.label}</span>
            <FaArrowRight className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </div>

      <p className="text-sm sm:text-[15px] font-medium text-slate-900 leading-relaxed">
        {answer}
      </p>

      <div className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 shrink-0">
          Benchmark / Formula
        </span>
        <span className="text-xs sm:text-sm font-bold text-slate-950 font-outfit sm:text-right">
          {benchmark}
        </span>
      </div>
    </aside>
  );
}
