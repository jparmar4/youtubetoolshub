"use client";

import { FaMoon, FaSun } from "react-icons/fa";
import { useStudioTheme } from "@/context/ThemeContext";

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export default function ThemeToggle({ compact = false, className = "" }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useStudioTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Crystal Daylight theme" : "Switch to 4K Obsidian Dark Studio theme"}
      aria-pressed={isDark}
      title={isDark ? "Switch to Daylight Mode" : "Switch to Obsidian 4K Dark Studio"}
      className={`theme-toggle-btn cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-full border transition-all duration-200 shrink-0 ${
        compact
          ? "w-8 h-8 sm:w-9 sm:h-9"
          : "h-9 px-3 text-xs font-bold"
      } ${
        isDark
          ? "bg-slate-800/90 border-purple-500/40 text-amber-300 hover:bg-slate-700 hover:border-purple-400"
          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-purple-50 hover:border-purple-300 hover:text-purple-700"
      } ${className}`}
    >
      <span className="theme-icon-sun" aria-hidden="true">
        <FaSun className="w-3.5 h-3.5 text-amber-400" />
      </span>
      <span className="theme-icon-moon" aria-hidden="true">
        <FaMoon className="w-3.5 h-3.5 text-purple-600" />
      </span>
      {!compact && (
        <span className="hidden xl:inline whitespace-nowrap">
          {isDark ? "Daylight" : "Dark Studio"}
        </span>
      )}
    </button>
  );
}
