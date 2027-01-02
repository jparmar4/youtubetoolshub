"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaBolt,
  FaChartLine,
  FaDollarSign,
  FaPlus,
  FaSpinner,
  FaTrash,
  FaTrophy,
} from "react-icons/fa";
import { countryCPMData } from "@/lib/cpm-data";
import { useVideoPack } from "@/context/VideoPackContext";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import ErrorNotice from "@/components/ui/ErrorNotice";

interface RankedIdeaRow {
  idea: string;
  difficulty: number;
  verdict: string;
  smallChannelWinPct: number;
  serpMedianViews: number;
  projectedViews: number;
  estAdSenseUsd: number;
  estSponsorUsd: number;
  totalProjectedUsd: number;
  roiScore: number;
}

const NICHE_MULTIPLIERS = [
  { id: "finance", label: "Personal Finance / B2B SaaS (2.2× RPM)", mult: 2.2, sponsorCpm: 38 },
  { id: "tech", label: "AI, Coding & Tech Reviews (1.5× RPM)", mult: 1.5, sponsorCpm: 28 },
  { id: "education", label: "Education, Tutorials & How-To (1.2× RPM)", mult: 1.2, sponsorCpm: 22 },
  { id: "lifestyle", label: "Vlogs, Fitness & Productivity (0.9× RPM)", mult: 0.9, sponsorCpm: 18 },
  { id: "gaming", label: "Gaming & Entertainment (0.55× RPM)", mult: 0.55, sponsorCpm: 12 },
] as const;

export default function IdeaRoiPrioritizer() {
  const { updatePack } = useVideoPack();
  const [ideas, setIdeas] = useState<string[]>([
    "Best AI Video Editing Workflow for Small Channels",
    "YouTube LLC vs S-Corp Tax Savings Explained",
    "Budget YouTube Studio Desk Setup Under $500",
  ]);
  const [countryCode, setCountryCode] = useState("US");
  const [nicheId, setNicheId] = useState("tech");
  const [avgChannelViews, setAvgChannelViews] = useState("25000");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ranked, setRanked] = useState<RankedIdeaRow[]>([]);

  const selectedCountry =
    countryCPMData.find((c) => c.code === countryCode) || countryCPMData[0];
  const selectedNiche =
    NICHE_MULTIPLIERS.find((n) => n.id === nicheId) || NICHE_MULTIPLIERS[1];

  const handleScoreIdeas = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = ideas.map((i) => i.trim()).filter(Boolean).slice(0, 5);
    if (cleaned.length < 2) {
      setError("Enter at least 2 candidate video ideas to compare projected ROI.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const baseViews = Math.max(500, Number(avgChannelViews.replace(/[^0-9]/g, "")) || 10000);
      const effectiveRpm = Number((selectedCountry.rpmRange.avg * selectedNiche.mult).toFixed(2));

      const results = await Promise.all(
        cleaned.map(async (idea): Promise<RankedIdeaRow> => {
          let difficulty = 50;
          let verdict = "Moderate";
          let smallChannelWinPct = 35;
          let serpMedianViews = baseViews;

          try {
            const resp = await fetch("/api/keyword-serp", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ keyword: idea }),
            });
            if (resp.ok) {
              const json = await resp.json();
              if (typeof json?.difficultyScore === "number") {
                difficulty = Math.round(json.difficultyScore);
              }
              if (typeof json?.opportunityLabel === "string") {
                verdict = json.opportunityLabel;
              }
              if (typeof json?.smallChannelSharePct === "number") {
                smallChannelWinPct = Math.round(json.smallChannelSharePct);
              }
              if (typeof json?.medianTopViews === "number" && json.medianTopViews > 0) {
                serpMedianViews = Math.round(json.medianTopViews);
              }
            }
          } catch {
            // Fall back to baseline heuristic if SERP API quota is unavailable
          }

          // Opportunity lift: easier SERPs + higher small-channel share + stronger SERP demand lift expected views
          const easeFactor = Math.max(0.55, (125 - difficulty) / 80);
          const demandFactor = Math.min(2.2, Math.max(0.75, Math.sqrt(serpMedianViews / Math.max(baseViews, 1000))));
          const projectedViews = Math.round(baseViews * easeFactor * (0.65 + 0.35 * demandFactor));
          const estAdSenseUsd = Math.round((projectedViews / 1000) * effectiveRpm);
          const estSponsorUsd =
            projectedViews >= 5000
              ? Math.round((projectedViews / 1000) * selectedNiche.sponsorCpm)
              : 0;
          const totalProjectedUsd = estAdSenseUsd + estSponsorUsd;
          const roiScore = Math.min(
            100,
            Math.max(
              15,
              Math.round((100 - difficulty) * 0.45 + smallChannelWinPct * 0.35 + Math.min(20, Math.log10(Math.max(10, totalProjectedUsd)) * 6)),
            ),
          );

          return {
            idea,
            difficulty,
            verdict,
            smallChannelWinPct,
            serpMedianViews,
            projectedViews,
            estAdSenseUsd,
            estSponsorUsd,
            totalProjectedUsd,
            roiScore,
          };
        }),
      );

      results.sort((a, b) => b.totalProjectedUsd - a.totalProjectedUsd || b.roiScore - a.roiScore);
      setRanked(results);
    } catch {
      setError("Could not evaluate ideas right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleScoreIdeas}
        className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider">
            <FaDollarSign className="w-3 h-3" /> Live SERP × 52-Country RPM Matrix
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit">
            What Should I Film Next? — Video Idea ROI Prioritizer
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Compare 2–5 competing video concepts using live YouTube SERP difficulty, small-channel ranking odds, and your audience&apos;s true RPM &amp; sponsorship value.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
              Target Audience Market
            </label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              {countryCPMData.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} (Avg ${c.rpmRange.avg.toFixed(2)} RPM)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
              Niche RPM &amp; Sponsor Tier
            </label>
            <select
              value={nicheId}
              onChange={(e) => setNicheId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              {NICHE_MULTIPLIERS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
              Channel Median Views / Video
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={avgChannelViews}
              onChange={(e) => setAvgChannelViews(e.target.value)}
              placeholder="25000"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:border-purple-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Candidate Video Ideas ({ideas.length}/5)
            </label>
            {ideas.length < 5 && (
              <button
                type="button"
                onClick={() => setIdeas((prev) => [...prev, ""])}
                className="cursor-pointer inline-flex items-center gap-1 text-xs font-bold text-purple-700 hover:underline"
              >
                <FaPlus className="w-2.5 h-2.5" /> Add Idea
              </button>
            )}
          </div>
          {ideas.map((val, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-800 text-xs font-black flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <input
                type="text"
                value={val}
                onChange={(e) => {
                  const next = [...ideas];
                  next[idx] = e.target.value;
                  setIdeas(next);
                }}
                placeholder={`Candidate video idea #${idx + 1}...`}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
              />
              {ideas.length > 2 && (
                <button
                  type="button"
                  onClick={() => setIdeas((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove idea ${idx + 1}`}
                  className="cursor-pointer p-2 text-slate-400 hover:text-rose-600 rounded-lg"
                >
                  <FaTrash className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {error && <ErrorNotice message={error} />}

        <button
          type="submit"
          disabled={loading}
          className="btn-3d-primary w-full py-3.5 px-6 rounded-xl font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading ? (
            <>
              <FaSpinner className="w-4 h-4 animate-spin" />
              <span>Scoring Live SERPs &amp; Projected $ ROI...</span>
            </>
          ) : (
            <>
              <FaBolt className="w-4 h-4 text-amber-300" />
              <span>Rank Ideas by Live SERP Opportunity &amp; Dollar ROI</span>
            </>
          )}
        </button>
      </form>

      {ranked.length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-black text-slate-900 font-outfit flex items-center gap-2">
                <FaTrophy className="text-amber-500" /> Ranked Filming Priority Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Calibrated for {selectedCountry.name} × {selectedNiche.label.split("(")[0].trim()} (Est. ${(selectedCountry.rpmRange.avg * selectedNiche.mult).toFixed(2)} effective RPM)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {ranked.map((row, idx) => (
              <div
                key={row.idea}
                className={`rounded-2xl p-4 sm:p-5 border transition-all ${
                  idx === 0
                    ? "bg-emerald-50/60 border-emerald-300 shadow-sm"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                          idx === 0
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        #{idx + 1} {idx === 0 ? "FILM FIRST" : "PRIORITY"}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                        SERP Difficulty: {row.difficulty}/100 ({row.verdict})
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-800">
                        {row.smallChannelWinPct}% Small-Channel Win
                      </span>
                    </div>
                    <h4 className="text-base font-black text-slate-900">{row.idea}</h4>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <FaChartLine className="text-purple-600" />
                        Est. Views: <strong>{row.projectedViews.toLocaleString()}</strong>
                      </span>
                      <span>
                        AdSense: <strong className="text-emerald-700">${row.estAdSenseUsd.toLocaleString()}</strong>
                      </span>
                      <span>
                        Brand Sponsor: <strong className="text-indigo-700">${row.estSponsorUsd.toLocaleString()}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] font-bold uppercase text-slate-500">Projected Total ROI</div>
                      <div className="text-xl font-black text-emerald-700 font-outfit">
                        ${row.totalProjectedUsd.toLocaleString()}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <SaveToVideoPackButton
                        label="Save to Pack"
                        onSave={() =>
                          updatePack({
                            topic: row.idea,
                            selectedTitle: row.idea,
                          })
                        }
                      />
                      <Link
                        href={`/tools/ab-packaging-studio?topic=${encodeURIComponent(row.idea)}`}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold"
                      >
                        A/B Package <FaArrowRight className="w-2.5 h-2.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
