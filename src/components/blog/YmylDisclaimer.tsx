import { FaBalanceScale, FaShieldAlt } from "react-icons/fa";

export type YmylDisclaimerType = "finance" | "legal";

interface YmylDisclaimerProps {
  type: YmylDisclaimerType;
  className?: string;
}

/**
 * YMYL Trust & Compliance notice rendered automatically on Creator Finance,
 * Tax, Banking, Valuation, Copyright, Trademark, and Insurance articles.
 */
export default function YmylDisclaimer({
  type,
  className = "",
}: YmylDisclaimerProps) {
  const isFinance = type === "finance";

  return (
    <aside
      role="note"
      aria-label={isFinance ? "Financial and tax disclaimer" : "Legal disclaimer"}
      className={`my-6 rounded-2xl border p-4 sm:p-5 text-left ${
        isFinance
          ? "border-amber-200 bg-amber-50/70 text-amber-950"
          : "border-sky-200 bg-sky-50/70 text-sky-950"
      } ${className}`.trim()}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
            isFinance ? "bg-amber-200/70 text-amber-800" : "bg-sky-200/70 text-sky-800"
          }`}
          aria-hidden="true"
        >
          {isFinance ? (
            <FaShieldAlt className="w-4 h-4" />
          ) : (
            <FaBalanceScale className="w-4 h-4" />
          )}
        </span>
        <div className="text-xs sm:text-sm leading-relaxed">
          <p className="font-extrabold uppercase tracking-wider text-[11px] mb-1">
            {isFinance
              ? "YMYL Financial, Tax & Banking Notice"
              : "YMYL Copyright, Trademark & Legal Notice"}
          </p>
          {isFinance ? (
            <p>
              This guide is for educational and planning purposes only and does
              not constitute licensed tax, CPA, investment, banking, insurance,
              or financial advice. CPM/RPM ranges, IRS thresholds, fee estimates,
              and channel valuations are directional planning models—verify your
              specific situation with a qualified CPA, tax advisor, or licensed
              financial professional before filing taxes or opening accounts.
            </p>
          ) : (
            <p>
              This guide is for general informational purposes only and does not
              constitute legal advice or establish an attorney-client
              relationship. Copyright, trademark, Content ID, music licensing,
              giveaway, and FTC disclosure rules vary by jurisdiction—consult a
              qualified entertainment or IP attorney for guidance specific to
              your channel or contracts.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
