"use client";

import { useId, useState } from "react";

export interface TrajectoryPoint {
  label: string;
  primary: number;
  secondary?: number;
}

interface RevenueTrajectoryChartProps {
  title: string;
  subtitle?: string;
  points: TrajectoryPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  targetLine?: { value: number; label: string };
  formatValue: (val: number) => string;
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}

/**
 * Zero-dependency Retina SVG Interactive 12-Month Growth Trajectory Chart.
 * Renders smooth area/line curves, optional goal threshold line, and interactive hover tooltips.
 */
export default function RevenueTrajectoryChart({
  title,
  subtitle,
  points,
  primaryLabel,
  secondaryLabel,
  targetLine,
  formatValue,
  primaryColor = "#7c3aed",
  secondaryColor = "#10b981",
  className = "",
}: RevenueTrajectoryChartProps) {
  const gradId = useId();
  const grad2Id = useId();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length < 2) return null;

  const W = 680;
  const H = 228;
  const PAD_L = 56;
  const PAD_R = 20;
  const PAD_T = 22;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const allValues = [
    ...points.map((p) => p.primary),
    ...points.map((p) => p.secondary ?? 0),
    targetLine?.value ?? 0,
  ];
  const rawMax = Math.max(...allValues, 1);
  const maxY = rawMax * 1.12;

  const xFor = (i: number) => PAD_L + (i / (points.length - 1)) * plotW;
  const yFor = (val: number) => PAD_T + plotH - Math.min(1, Math.max(0, val / maxY)) * plotH;

  const buildPath = (vals: number[]) =>
    vals
      .map((v, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`)
      .join(" ");

  const primaryLine = buildPath(points.map((p) => p.primary));
  const primaryArea = `${primaryLine} L ${xFor(points.length - 1).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${PAD_L} ${(PAD_T + plotH).toFixed(1)} Z`;

  const hasSecondary = points.some((p) => typeof p.secondary === "number");
  const secondaryLine = hasSecondary
    ? buildPath(points.map((p) => p.secondary ?? 0))
    : null;
  const secondaryArea = secondaryLine
    ? `${secondaryLine} L ${xFor(points.length - 1).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${PAD_L} ${(PAD_T + plotH).toFixed(1)} Z`
    : null;

  const activeIdx = hoveredIdx ?? points.length - 1;
  const activePoint = points[activeIdx];

  const yTicks = [0, 0.33, 0.66, 1].map((ratio) => ({
    val: rawMax * ratio,
    y: yFor(rawMax * ratio),
  }));

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 font-outfit">
            {title}
          </h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>

        {/* Active Hover / Final Month Readout Pill */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold tabular-figures">
            {activePoint.label}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200/80 text-purple-900 font-extrabold tabular-figures">
            <span className="w-2 h-2 rounded-full" style={{ background: primaryColor }} />
            {primaryLabel}: {formatValue(activePoint.primary)}
          </span>
          {hasSecondary && secondaryLabel && typeof activePoint.secondary === "number" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-900 font-extrabold tabular-figures">
              <span className="w-2 h-2 rounded-full" style={{ background: secondaryColor }} />
              {secondaryLabel}: {formatValue(activePoint.secondary)}
            </span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[460px] h-auto select-none"
          role="img"
          aria-label={`${title} — ${primaryLabel} reaches ${formatValue(points[points.length - 1].primary)} by ${points[points.length - 1].label}`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={grad2Id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Y Labels */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={t.y}
                y2={t.y}
                stroke="currentColor"
                className="text-slate-200/80"
                strokeDasharray="3 4"
              />
              <text
                x={PAD_L - 8}
                y={t.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-bold"
              >
                {formatValue(t.val)}
              </text>
            </g>
          ))}

          {/* Optional Goal Threshold Line (e.g., 4,000h YPP Line) */}
          {targetLine && targetLine.value > 0 && targetLine.value <= maxY && (
            <g>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={yFor(targetLine.value)}
                y2={yFor(targetLine.value)}
                stroke="#f59e0b"
                strokeWidth="1.75"
                strokeDasharray="6 4"
              />
              <rect
                x={W - PAD_R - 134}
                y={Math.max(4, yFor(targetLine.value) - 20)}
                width="132"
                height="18"
                rx="6"
                fill="#fef3c7"
                stroke="#f59e0b"
                strokeWidth="1"
              />
              <text
                x={W - PAD_R - 68}
                y={Math.max(16, yFor(targetLine.value) - 8)}
                textAnchor="middle"
                fill="#92400e"
                className="text-[10px] font-extrabold"
              >
                {targetLine.label}
              </text>
            </g>
          )}

          {/* Secondary Area & Line */}
          {secondaryArea && secondaryLine && (
            <>
              <path d={secondaryArea} fill={`url(#${grad2Id})`} />
              <path
                d={secondaryLine}
                fill="none"
                stroke={secondaryColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {/* Primary Area & Line */}
          <path d={primaryArea} fill={`url(#${gradId})`} />
          <path
            d={primaryLine}
            fill="none"
            stroke={primaryColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vertical Hover Crosshair */}
          <line
            x1={xFor(activeIdx)}
            x2={xFor(activeIdx)}
            y1={PAD_T}
            y2={PAD_T + plotH}
            stroke={primaryColor}
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.55"
          />

          {/* Interactive Data Points + X Labels */}
          {points.map((pt, i) => {
            const cx = xFor(i);
            const cy = yFor(pt.primary);
            const isSelected = i === activeIdx;
            const showXLabel = points.length <= 8 || i % 2 === 0 || i === points.length - 1;
            return (
              <g
                key={pt.label}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              >
                {/* Wider invisible hit column */}
                <rect
                  x={cx - plotW / (points.length * 2)}
                  y={PAD_T}
                  width={plotW / points.length}
                  height={plotH}
                  fill="transparent"
                />
                {hasSecondary && typeof pt.secondary === "number" && (
                  <circle
                    cx={cx}
                    cy={yFor(pt.secondary)}
                    r={isSelected ? 5 : 3}
                    fill="#ffffff"
                    stroke={secondaryColor}
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5.5 : 3.2}
                  fill="#ffffff"
                  stroke={primaryColor}
                  strokeWidth={isSelected ? 3 : 2}
                />
                {showXLabel && (
                  <text
                    x={cx}
                    y={H - 10}
                    textAnchor="middle"
                    className={`text-[10px] font-bold ${
                      isSelected ? "fill-purple-700" : "fill-slate-400"
                    }`}
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
