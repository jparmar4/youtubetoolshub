"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { CountryTierId } from "@/lib/cpm-data";

export interface LocalizedCpmRow {
  code: string;
  slug: string;
  name: string;
  currency: string;
  tierId: CountryTierId;
  cpmMin: number;
  cpmAvg: number;
  cpmMax: number;
  rpmAvg: number;
  usWithholdingRate: string;
}

interface LocalizedCpmTableProps {
  rows: LocalizedCpmRow[];
  searchPlaceholder: string;
  allTiersLabel: string;
  tier1Label: string;
  tier2Label: string;
  tier3Label: string;
  headers: {
    country: string;
    tier: string;
    cpm: string;
    rpm: string;
    tax: string;
    action: string;
  };
  calculateCta: string;
}

const TIER_BADGES: Record<CountryTierId, { label: string; cls: string }> = {
  TIER1: {
    label: "Tier 1",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  TIER2: {
    label: "Tier 2",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
  },
  TIER3: {
    label: "Tier 3",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export default function LocalizedCpmTable({
  rows,
  searchPlaceholder,
  allTiersLabel,
  tier1Label,
  tier2Label,
  tier3Label,
  headers,
  calculateCta,
}: LocalizedCpmTableProps) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | CountryTierId>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (tierFilter !== "ALL" && row.tierId !== tierFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.currency.toLowerCase().includes(q)
      );
    });
  }, [rows, query, tierFilter]);

  const filterButtons: Array<{ id: "ALL" | CountryTierId; label: string }> = [
    { id: "ALL", label: `${allTiersLabel} (${rows.length})` },
    { id: "TIER1", label: tier1Label },
    { id: "TIER2", label: tier2Label },
    { id: "TIER3", label: tier3Label },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <input
          type="search"
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full md:max-w-sm rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
        />
        <div className="flex flex-wrap gap-1.5">
          {filterButtons.map((btn) => {
            const active = tierFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setTierFilter(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  active
                    ? "border-purple-600 bg-purple-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm tabular-nums [&_th]:px-4 [&_th]:py-3 [&_th]:font-bold [&_td]:px-4 [&_td]:py-3">
          <thead>
            <tr className="bg-slate-900 text-white text-xs uppercase tracking-wider">
              <th scope="col" className="text-left">
                {headers.country}
              </th>
              <th scope="col" className="text-left">
                {headers.tier}
              </th>
              <th scope="col" className="text-right">
                {headers.cpm}
              </th>
              <th scope="col" className="text-right">
                {headers.rpm}
              </th>
              <th scope="col" className="text-left">
                {headers.tax}
              </th>
              <th scope="col" className="text-right">
                {headers.action}
              </th>
            </tr>
          </thead>
          <tbody className="[&_tr:nth-child(even)]:bg-slate-50/70 [&_tr:nth-child(odd)]:bg-white divide-y divide-slate-100">
            {filtered.map((row) => {
              const badge = TIER_BADGES[row.tierId];
              return (
                <tr key={row.code} className="hover:bg-purple-50/30 transition-colors">
                  <td className="font-semibold text-slate-900">
                    <span className="mr-2 inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">
                      {row.code}
                    </span>
                    {row.name}
                    <span className="ml-1.5 text-xs font-normal text-slate-500">
                      ({row.currency})
                    </span>
                  </td>
                  <td>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="text-right font-bold text-slate-900">
                    ${row.cpmAvg.toFixed(2)}
                    <span className="block text-[11px] font-normal text-slate-500">
                      ${row.cpmMin.toFixed(2)}–${row.cpmMax.toFixed(2)}
                    </span>
                  </td>
                  <td className="text-right font-extrabold text-emerald-700">
                    ${row.rpmAvg.toFixed(2)}
                  </td>
                  <td className="text-xs text-slate-600 max-w-[200px]">
                    {row.usWithholdingRate}
                  </td>
                  <td className="text-right">
                    <Link
                      href={`/tools/youtube-earnings-calculator/${row.slug}`}
                      className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs border border-emerald-200 transition-colors"
                    >
                      {calculateCta} →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
