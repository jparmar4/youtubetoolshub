"use client";

import { useState, useMemo } from "react";
import { parseCalculatorInput } from "@/lib/calculator-input";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import Link from "next/link";
import { FaCheck, FaTimes, FaYoutube, FaCoins } from "react-icons/fa";

export default function MembershipFeeCalculator() {
  const [membersInput, setMembersInput] = useState<string>("500");
  const [tierPriceInput, setTierPriceInput] = useState<string>("10.00");
  const [merchSalesInput, setMerchSalesInput] = useState<string>("1500");
  const [iosSharePct, setIosSharePct] = useState<number>(25);
  const [patreonRate, setPatreonRate] = useState<number>(10); // 10% standard (Aug 2025+) vs 8% legacy

  const calculations = useMemo(() => {
    const members = parseCalculatorInput(membersInput);
    const tierPrice = parseCalculatorInput(tierPriceInput);
    const merch = parseCalculatorInput(merchSalesInput);

    if (
      membersInput.trim() === "" ||
      tierPriceInput.trim() === "" ||
      !Number.isFinite(members) ||
      members <= 0 ||
      !Number.isFinite(tierPrice) ||
      tierPrice <= 0 ||
      !Number.isFinite(merch) ||
      merch < 0
    ) {
      return null;
    }

    const validMerch = merch;
    const monthlyMembershipGross = members * tierPrice;
    const monthlyTotalGross = monthlyMembershipGross + validMerch;

    // 1. YouTube Channel Memberships:
    // Web/Android: 30% flat cut (creator keeps 70%).
    // iOS App Store signups: Apple takes 30% first, then YouTube takes 30% of remaining 70% (creator keeps 49%).
    const iosFrac = Math.min(1, Math.max(0, iosSharePct / 100));
    const ytWebFee = monthlyMembershipGross * (1 - iosFrac) * 0.30;
    const ytIosFee = monthlyMembershipGross * iosFrac * 0.51;
    const ytMerchFee = validMerch * 0.12;
    const ytTotalFees = ytWebFee + ytIosFee + ytMerchFee;
    const ytNetMonthly = Math.max(0, monthlyTotalGross - ytTotalFees);
    const ytNetAnnual = ytNetMonthly * 12;

    // 2. Patreon: 10% Standard (new creators Aug 2025+) or 8% Legacy Pro + Stripe 2.9% + $0.30/member
    const patreonPlatformFee = monthlyMembershipGross * (patreonRate / 100);
    const patreonStripeFee = monthlyMembershipGross * 0.029 + members * 0.30;
    const patreonMerchFee = validMerch * 0.05 + validMerch * 0.029;
    const patreonTotalFees = patreonPlatformFee + patreonStripeFee + patreonMerchFee;
    const patreonNetMonthly = Math.max(0, monthlyTotalGross - patreonTotalFees);
    const patreonNetAnnual = patreonNetMonthly * 12;

    // 3. Fourthwall: 5% platform fee on Memberships & Digital Products (0% on physical merch!) + Stripe 2.9% + $0.30
    const fourthwallPlatformFee = monthlyMembershipGross * 0.05 + validMerch * 0.05;
    const fourthwallStripeFee = monthlyTotalGross * 0.029 + members * 0.30;
    const fourthwallTotalFees = fourthwallPlatformFee + fourthwallStripeFee;
    const fourthwallNetMonthly = Math.max(0, monthlyTotalGross - fourthwallTotalFees);
    const fourthwallNetAnnual = fourthwallNetMonthly * 12;

    // 4. Skool: $99/mo flat subscription + 2.9% + $0.30 Stripe processing (0% platform cut on memberships)
    const skoolFixedFee = 99;
    const skoolStripeFee = monthlyTotalGross * 0.029 + members * 0.30;
    const skoolTotalFees = skoolFixedFee + skoolStripeFee;
    const skoolNetMonthly = Math.max(0, monthlyTotalGross - skoolTotalFees);
    const skoolNetAnnual = skoolNetMonthly * 12;

    const platforms = [
      { id: "fourthwall", name: "Fourthwall", netAnnual: fourthwallNetAnnual },
      { id: "skool", name: "Skool ($99/mo)", netAnnual: skoolNetAnnual },
      { id: "patreon", name: `Patreon (${patreonRate}%)`, netAnnual: patreonNetAnnual },
      { id: "youtube", name: "YouTube Memberships", netAnnual: ytNetAnnual },
    ].sort((a, b) => b.netAnnual - a.netAnnual);

    const winner = platforms[0];
    const bestVsYoutube = Math.round(winner.netAnnual - ytNetAnnual);
    const stripeExceedsGross =
      patreonTotalFees > monthlyTotalGross || fourthwallTotalFees > monthlyTotalGross;

    return {
      tierPrice,
      monthlyTotalGross: Math.round(monthlyTotalGross),
      annualGross: Math.round(monthlyTotalGross * 12),
      winner,
      bestVsYoutube,
      stripeExceedsGross,
      yt: {
        fees: Math.round(ytTotalFees),
        netMonthly: Math.round(ytNetMonthly),
        netAnnual: Math.round(ytNetAnnual),
        effectiveFeeRate: ((ytTotalFees / monthlyTotalGross) * 100).toFixed(1),
      },
      patreon: {
        fees: Math.round(patreonTotalFees),
        netMonthly: Math.round(patreonNetMonthly),
        netAnnual: Math.round(patreonNetAnnual),
        effectiveFeeRate: ((patreonTotalFees / monthlyTotalGross) * 100).toFixed(1),
      },
      fourthwall: {
        fees: Math.round(fourthwallTotalFees),
        netMonthly: Math.round(fourthwallNetMonthly),
        netAnnual: Math.round(fourthwallNetAnnual),
        effectiveFeeRate: ((fourthwallTotalFees / monthlyTotalGross) * 100).toFixed(1),
      },
      skool: {
        fees: Math.round(skoolTotalFees),
        netMonthly: Math.round(skoolNetMonthly),
        netAnnual: Math.round(skoolNetAnnual),
        effectiveFeeRate: ((skoolTotalFees / monthlyTotalGross) * 100).toFixed(1),
      },
    };
  }, [membersInput, tierPriceInput, merchSalesInput, iosSharePct, patreonRate]);

  return (
    <ToolPageLayout
      title="Patreon vs YouTube Memberships vs Fourthwall vs Skool Fee Calculator"
      slug="patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator"
      description="Compare 2027 verified platform cuts, Apple iOS 30% App Store fees, and Stripe processing costs across YouTube Memberships, Patreon (10%/8%), Fourthwall (5%), and Skool ($99/mo)."
    >
      <div className="space-y-8">
        <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-r from-purple-50/80 via-white to-pink-50/60 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-700">
                <FaCoins /> 2027 Verified Creator Membership Economics
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                How Much Are Platform &amp; iOS Cuts Costing You?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                YouTube takes 30% on web (and effectively 51% after Apple&apos;s 30% iOS App Store cut). Patreon charges 10% for new creators (8% legacy), Fourthwall charges 5% on memberships (0% physical merch), and Skool charges $99/mo flat + Stripe.
              </p>
            </div>
            <Link
              href="/tools/youtube-earnings-calculator"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-purple-700 transition-all"
            >
              <span>Earnings Calculator →</span>
            </Link>
          </div>
        </div>

        {/* Inputs */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Active Monthly Members / Patrons
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={membersInput}
                onChange={(e) => setMembersInput(e.target.value)}
                placeholder="e.g. 500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Average Membership Tier Price ($/mo)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={tierPriceInput}
                onChange={(e) => setTierPriceInput(e.target.value)}
                placeholder="e.g. 10.00"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Monthly Digital &amp; Merch Sales ($)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={merchSalesInput}
                onChange={(e) => setMerchSalesInput(e.target.value)}
                placeholder="e.g. 1500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-100">
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                <span>YouTube Members Signing Up on iOS App (Apple 30% Cut)</span>
                <span className="text-purple-700 tabular-figures">{iosSharePct}% iOS</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={iosSharePct}
                onChange={(e) => setIosSharePct(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">
                Patreon Creator Plan Fee
              </span>
              <div className="flex gap-2">
                {[
                  { rate: 10, label: "10% Standard (Aug 2025+)" },
                  { rate: 8, label: "8% Legacy Pro" },
                ].map((opt) => (
                  <button
                    key={opt.rate}
                    type="button"
                    onClick={() => setPatreonRate(opt.rate)}
                    className={`cursor-pointer flex-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      patreonRate === opt.rate
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-purple-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {!calculations && (
          <p role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            Enter valid positive numbers for Active Monthly Members and Tier Price, plus a non-negative Monthly Digital &amp; Merch Sales figure.
          </p>
        )}

        {calculations && (
          <div className="space-y-6">
            {/* Winner Summary Banner */}
            <div className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 text-center shadow-md space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Highest Annual Take-Home Platform
              </span>
              <div className="text-3xl sm:text-4xl font-black font-outfit text-emerald-700 tabular-figures">
                {calculations.winner.name}: ${Math.round(calculations.winner.netAnnual).toLocaleString()}/yr
              </div>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                Saves <strong>+${calculations.bestVsYoutube.toLocaleString()}/year</strong> compared to YouTube Channel Memberships (including {iosSharePct}% iOS App Store signups).
              </p>
              <div className="flex justify-center pt-1">
                <ShareResultCardButton
                  badgeText="2027 Membership Fee Audit"
                  headline={`${calculations.winner.name} Saves +$${calculations.bestVsYoutube.toLocaleString()}/yr`}
                  subtitle={`${membersInput} members @ $${calculations.tierPrice.toFixed(2)}/mo · ${iosSharePct}% iOS signups`}
                  accent="emerald"
                  filename="creator-membership-fee-comparison.png"
                  buttonLabel="Download Comparison PNG"
                  metrics={[
                    { label: "Fourthwall (5%)", value: `$${calculations.fourthwall.netAnnual.toLocaleString()}/yr` },
                    { label: `Patreon (${patreonRate}%)`, value: `$${calculations.patreon.netAnnual.toLocaleString()}/yr` },
                    { label: "YouTube Members", value: `$${calculations.yt.netAnnual.toLocaleString()}/yr` },
                  ]}
                />
              </div>
            </div>

            {/* 4-Platform Comparison Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  id: "youtube",
                  name: "YouTube Members",
                  sub: `30% web · 51% iOS (${iosSharePct}%)`,
                  icon: <FaYoutube />,
                  iconBg: "bg-red-600",
                  data: calculations.yt,
                  note: "Zero email export. Native Join button boosts impulse signups.",
                },
                {
                  id: "patreon",
                  name: `Patreon (${patreonRate}%)`,
                  sub: `${patreonRate}% cut + Stripe 2.9%+$0.30`,
                  icon: "P",
                  iconBg: "bg-orange-500",
                  data: calculations.patreon,
                  note: "Full email export + Discord sync; higher platform cut at scale.",
                },
                {
                  id: "fourthwall",
                  name: "Fourthwall",
                  sub: "5% memberships · 0% physical merch",
                  icon: "4",
                  iconBg: "bg-emerald-700",
                  data: calculations.fourthwall,
                  note: "Full email ownership, custom domain, and integrated merch shop.",
                },
                {
                  id: "skool",
                  name: "Skool Community",
                  sub: "$99/mo flat + Stripe 2.9%+$0.30",
                  icon: "S",
                  iconBg: "bg-indigo-600",
                  data: calculations.skool,
                  note: "0% platform cut beats %-fee models once gross exceeds ~$2K/mo.",
                },
              ].map((plat) => {
                const isWinner = calculations.winner.id === plat.id;
                return (
                  <div
                    key={plat.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between ${
                      isWinner
                        ? "border-2 border-emerald-500 bg-gradient-to-b from-emerald-50/40 to-white shadow-md"
                        : "border border-slate-200 bg-white shadow-sm"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${plat.iconBg} text-white font-black text-xs shrink-0`}>
                            {plat.icon}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm leading-tight">{plat.name}</h4>
                            <span className="text-[11px] text-slate-500 font-semibold">{plat.sub}</span>
                          </div>
                        </div>
                        {isWinner && (
                          <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-black text-white uppercase shrink-0">
                            Best
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-2 text-xs tabular-figures">
                        <div className="flex justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-slate-500">Monthly Fees</span>
                          <span className="font-bold text-rose-600">-${plat.data.fees.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-slate-500">Effective Fee %</span>
                          <span className="font-bold text-slate-900">{plat.data.effectiveFeeRate}%</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span className="text-slate-600 font-semibold">Net / Year</span>
                          <span className={`font-black text-sm ${isWinner ? "text-emerald-700" : "text-slate-900"}`}>
                            ${plat.data.netAnnual.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
                      {plat.note}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Feature Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="p-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  2027 Verified Fee &amp; Ownership Matrix
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3">Feature</th>
                      <th className="p-3">YouTube</th>
                      <th className="p-3">Patreon</th>
                      <th className="p-3">Fourthwall</th>
                      <th className="p-3">Skool</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="p-3 font-semibold">Membership Platform Cut</td>
                      <td className="p-3 text-rose-600 font-bold">30% Web / 51% iOS</td>
                      <td className="p-3 text-amber-700 font-bold">10% New (8% Legacy)</td>
                      <td className="p-3 text-emerald-700 font-bold">5% Memberships</td>
                      <td className="p-3 text-indigo-700 font-bold">0% ($99/mo flat)</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">Own Supporter Emails</td>
                      <td className="p-3 text-rose-500"><FaTimes className="inline mr-1" />No</td>
                      <td className="p-3 text-emerald-600"><FaCheck className="inline mr-1" />Yes</td>
                      <td className="p-3 text-emerald-600"><FaCheck className="inline mr-1" />Yes</td>
                      <td className="p-3 text-emerald-600"><FaCheck className="inline mr-1" />Yes</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">Physical Merch Platform Cut</td>
                      <td className="p-3">~12% via partner</td>
                      <td className="p-3">Limited</td>
                      <td className="p-3 text-emerald-700 font-bold">0% Cut (Built-In)</td>
                      <td className="p-3">N/A</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <InternationalPayoutCallout monthlyUsdEstimate={calculations.monthlyTotalGross} />
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
