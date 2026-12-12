import Link from "next/link";
import { FaGlobe } from "react-icons/fa";
import type { WaveLocale } from "@/lib/i18n/types";

interface LanguageSwitcherProps {
  /** Base English path starting with "/", e.g. "/" or "/tools/youtube-earnings-calculator" */
  basePath: string;
  currentLocale: "en" | WaveLocale;
}

const LOCALES: Array<{ code: "en" | WaveLocale; label: string; shortLabel: string }> = [
  { code: "en", label: "English", shortLabel: "EN" },
  { code: "es", label: "Español", shortLabel: "ES" },
  { code: "pt", label: "Português", shortLabel: "PT" },
  { code: "de", label: "Deutsch", shortLabel: "DE" },
  { code: "fr", label: "Français", shortLabel: "FR" },
  { code: "hi", label: "हिन्दी", shortLabel: "HI" },
];

function buildHref(basePath: string, code: "en" | WaveLocale): string {
  const clean = basePath === "/" ? "" : basePath;
  if (code === "en") return clean || "/";
  return `/${code}${clean}`;
}

export default function LanguageSwitcher({
  basePath,
  currentLocale,
}: LanguageSwitcherProps) {
  return (
    <nav
      aria-label="Language versions"
      className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-2.5 py-1.5 text-xs shadow-2xs"
    >
      <FaGlobe className="w-3.5 h-3.5 text-purple-600 shrink-0 mr-0.5" aria-hidden="true" />
      {LOCALES.map((loc) => {
        const isActive = currentLocale === loc.code;
        return (
          <Link
            key={loc.code}
            href={buildHref(basePath, loc.code)}
            hrefLang={loc.code}
            lang={loc.code}
            aria-current={isActive ? "page" : undefined}
            className={`px-2 py-0.5 rounded-lg font-bold transition-colors ${
              isActive
                ? "bg-purple-600 text-white"
                : "text-slate-700 hover:bg-purple-50 hover:text-purple-700"
            }`}
          >
            <span className="hidden sm:inline">{loc.label}</span>
            <span className="sm:hidden">{loc.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}
