import { FaExternalLinkAlt, FaCheckCircle, FaInfoCircle } from "react-icons/fa";
import {
  VERIFIED_BLOG_AFFILIATES,
  DEFAULT_AFFILIATE_DISCLOSURE,
  type VerifiedBlogAffiliateKey,
} from "@/config/affiliates";

interface AffiliateComparisonCardProps {
  /** Which verified, blog-eligible affiliate programs to compare */
  programs?: VerifiedBlogAffiliateKey[];
  heading?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Reusable commercial SaaS comparison card restricted strictly to our 3 active
 * verified blog-eligible affiliate programs (1of10, ElevenLabs, vidIQ).
 * Emits rel="sponsored noopener noreferrer" and clear FTC affiliate disclosure.
 */
export default function AffiliateComparisonCard({
  programs = ["oneOfTen", "vidiq", "elevenlabs"],
  heading = "Recommended Creator Software (Verified Blog-Eligible Picks)",
  subtitle = "Paired paid platforms for creators scaling beyond free browser utilities.",
  className = "",
}: AffiliateComparisonCardProps) {
  const entries = programs
    .map((key) => VERIFIED_BLOG_AFFILIATES[key])
    .filter(Boolean);

  if (entries.length === 0) return null;

  return (
    <aside
      aria-label={heading}
      className={`not-prose my-10 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm ${className}`.trim()}
    >
      <div className="mb-5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-extrabold uppercase tracking-wider mb-2">
          Commercial Comparison
        </span>
        <h3 className="text-lg sm:text-xl font-black text-slate-900 font-outfit">
          {heading}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {entries.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 hover:border-purple-300 hover:bg-white transition-all"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h4 className="font-black text-slate-900 text-base leading-tight">
                    {item.name}
                  </h4>
                  <span className="text-[11px] font-semibold text-purple-700">
                    {item.bestFor}
                  </span>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  {item.pricingSummary}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed mb-3">
                {item.description}
              </p>
              <ul className="space-y-1 mb-4">
                {item.highlights.map((highlight) => (
                  <li
                    key={highlight}
                    className="flex items-center gap-1.5 text-xs text-slate-600"
                  >
                    <FaCheckCircle
                      className="w-3 h-3 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </div>

            <a
              href={item.link}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-purple-700 px-4 py-2.5 text-xs font-bold text-white transition-colors"
            >
              <span>{item.ctaText}</span>
              <FaExternalLinkAlt className="w-2.5 h-2.5" aria-hidden="true" />
            </a>
          </div>
        ))}
      </div>

      <p className="mt-4 pt-3 border-t border-slate-200/80 flex items-start gap-2 text-[11px] text-slate-600 leading-relaxed">
        <FaInfoCircle className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          {DEFAULT_AFFILIATE_DISCLOSURE} Partner links use{" "}
          <code className="font-mono text-[10px]">rel=&quot;sponsored&quot;</code>{" "}
          and never influence our free browser-tool comparisons.
        </span>
      </p>
    </aside>
  );
}
