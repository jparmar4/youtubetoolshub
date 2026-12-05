import Link from "next/link";
import { FaShieldAlt, FaArrowRight } from "react-icons/fa";

interface MethodologyLinkBarProps {
  /** Brief phrase explaining what methodology underpins this calculator */
  context?: string;
}

export default function MethodologyLinkBar({
  context = "52-country CPM/RPM ranges, Shorts Creator Pool splits, and 2026 IRS & international tax brackets",
}: MethodologyLinkBarProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
      <div className="flex items-start sm:items-center gap-2">
        <FaShieldAlt className="w-3.5 h-3.5 text-purple-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <span>
          <strong className="text-slate-900">Source &amp; Formula Transparency:</strong>{" "}
          Models {context}.
        </span>
      </div>
      <Link
        href="/methodology"
        className="inline-flex items-center gap-1.5 font-bold text-purple-700 hover:text-purple-900 hover:underline shrink-0"
      >
        <span>Read Methodology &amp; Sources</span>
        <FaArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
