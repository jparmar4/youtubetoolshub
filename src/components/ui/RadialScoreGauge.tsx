"use client";

import { useId } from "react";

export type RadialGaugeTone = "emerald" | "purple" | "sky" | "amber" | "rose";

interface RadialScoreGaugeProps {
  score: number;
  max?: number;
  label: string;
  sublabel?: string;
  valueSuffix?: string;
  size?: number;
  strokeWidth?: number;
  tone?: RadialGaugeTone;
  invertTone?: boolean;
  className?: string;
}

const TONE_MAP: Record<
  RadialGaugeTone,
  { start: string; end: string; glow: string; badgeBg: string; text: string }
> = {
  emerald: {
    start: "#34d399",
    end: "#059669",
    glow: "rgba(16, 185, 129, 0.38)",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    text: "text-emerald-600",
  },
  purple: {
    start: "#a78bfa",
    end: "#7c3aed",
    glow: "rgba(124, 58, 237, 0.38)",
    badgeBg: "bg-purple-50 text-purple-700 border-purple-200",
    text: "text-purple-600",
  },
  sky: {
    start: "#38bdf8",
    end: "#0284c7",
    glow: "rgba(14, 165, 233, 0.38)",
    badgeBg: "bg-sky-50 text-sky-700 border-sky-200",
    text: "text-sky-600",
  },
  amber: {
    start: "#fbbf24",
    end: "#d97706",
    glow: "rgba(245, 158, 11, 0.38)",
    badgeBg: "bg-amber-50 text-amber-700 border-amber-200",
    text: "text-amber-600",
  },
  rose: {
    start: "#fb7185",
    end: "#e11d48",
    glow: "rgba(225, 29, 72, 0.38)",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-600",
  },
};

function resolveAutoTone(pct: number, invert?: boolean): RadialGaugeTone {
  const effective = invert ? 100 - pct : pct;
  if (effective >= 75) return "emerald";
  if (effective >= 55) return "sky";
  if (effective >= 35) return "amber";
  return "rose";
}

export default function RadialScoreGauge({
  score,
  max = 100,
  label,
  sublabel,
  valueSuffix = "",
  size = 112,
  strokeWidth = 10,
  tone,
  invertTone = false,
  className = "",
}: RadialScoreGaugeProps) {
  const gradId = useId();
  const clamped = Math.max(0, Math.min(max, Number.isFinite(score) ? score : 0));
  const pct = max > 0 ? (clamped / max) * 100 : 0;
  const resolvedTone = tone ?? resolveAutoTone(pct, invertTone);
  const colors = TONE_MAP[resolvedTone];

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);
  const displayNumber = Number.isInteger(clamped) ? clamped : Number(clamped.toFixed(1));

  return (
    <div
      className={`inline-flex flex-col items-center justify-center text-center gap-2 ${className}`}
    >
      {/* Semantic progress element for assistive tech */}
      <progress
        value={clamped}
        max={max}
        aria-label={label}
        aria-valuetext={`${displayNumber}${valueSuffix || ` out of ${max}`}${sublabel ? ` — ${sublabel}` : ""}`}
        className="sr-only"
      />

      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colors.start} />
              <stop offset="100%" stopColor={colors.end} />
            </linearGradient>
          </defs>

          {/* Track Ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-slate-200/80"
            strokeWidth={strokeWidth}
          />

          {/* Luminous Value Ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              filter: `drop-shadow(0 0 6px ${colors.glow})`,
              transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className={`font-black font-outfit tabular-figures ${size >= 110 ? "text-2xl" : "text-xl"} text-slate-900`}>
            {displayNumber}
            {valueSuffix && <span className="text-xs font-extrabold opacity-75">{valueSuffix}</span>}
          </span>
          {!valueSuffix && (
            <span className="text-[10px] font-bold text-slate-500 mt-0.5 tabular-figures">
              /{max}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-0.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
          {label}
        </div>
        {sublabel && (
          <div className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border ${colors.badgeBg}`}>
            {sublabel}
          </div>
        )}
      </div>
    </div>
  );
}
