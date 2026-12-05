import { FaBolt } from "react-icons/fa";

export interface DirectAnswerMetric {
  label: string;
  value: string;
}

export interface DirectAnswerBoxProps {
  /** Short eyebrow pill text shown above the summary copy */
  eyebrow?: string;
  /** Concise 40-60 word direct answer optimized for AI Overviews & citation engines */
  answer: string;
  /** Strictly three key metric pills displayed below the summary */
  metrics: readonly [DirectAnswerMetric, DirectAnswerMetric, DirectAnswerMetric];
  /** Visual accent matching the surrounding route palette */
  accent?: "emerald" | "blue" | "purple";
  className?: string;
}

const ACCENT_STYLES: Record<
  NonNullable<DirectAnswerBoxProps["accent"]>,
  {
    container: string;
    badge: string;
    metricBorder: string;
  }
> = {
  emerald: {
    container: "border-slate-200 bg-white border-l-4 border-l-emerald-700",
    badge: "bg-slate-900 text-white",
    metricBorder: "border-slate-200 bg-slate-50/70",
  },
  blue: {
    container: "border-slate-200 bg-white border-l-4 border-l-purple-700",
    badge: "bg-slate-900 text-white",
    metricBorder: "border-slate-200 bg-slate-50/70",
  },
  purple: {
    container: "border-slate-200 bg-white border-l-4 border-l-purple-700",
    badge: "bg-purple-700 text-white",
    metricBorder: "border-slate-200 bg-slate-50/70",
  },
};

/**
 * Reusable high-contrast Direct Answer card placed directly beneath H1s
 * to surface 40-60 word factual summaries and 3 key metric pills for AI citation engines.
 */
export function DirectAnswerBox({
  eyebrow = "Direct Answer · 2026–2027",
  answer,
  metrics,
  accent = "emerald",
  className = "",
}: DirectAnswerBoxProps) {
  const styles = ACCENT_STYLES[accent];

  return (
    <aside
      aria-label="Direct answer summary"
      data-speakable="true"
      className={`mt-5 rounded-2xl border p-4 sm:p-5 text-left shadow-sm ${styles.container} ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${styles.badge}`}
        >
          <FaBolt className="text-[10px]" aria-hidden="true" />
          {eyebrow}
        </span>
      </div>

      <p className="text-sm sm:text-[15px] font-medium text-slate-900 leading-relaxed">
        {answer}
      </p>

      <dl className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {metrics.slice(0, 3).map((metric) => (
          <div
            key={metric.label}
            className={`rounded-xl border px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${styles.metricBorder}`}
          >
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {metric.label}
            </dt>
            <dd className="mt-0.5 text-sm sm:text-[15px] font-extrabold text-slate-950 font-outfit tabular-nums">
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
