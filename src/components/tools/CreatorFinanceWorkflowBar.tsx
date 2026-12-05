import Link from "next/link";
import { FaArrowRight, FaBalanceScale, FaCoins, FaFileInvoiceDollar, FaHandshake } from "react-icons/fa";
import { buildFinanceWorkflowHref } from "@/lib/calculator-query";

interface CreatorFinanceWorkflowBarProps {
  monthlyRevenueUsd: number;
  annualRevenueUsd: number;
  localizedMonthlyRevenue: number;
  localizedAnnualRevenue: number;
  views: number;
  countryCode: string;
  formattedMonthly: string;
  formattedAnnual: string;
}

export default function CreatorFinanceWorkflowBar({
  monthlyRevenueUsd,
  annualRevenueUsd,
  localizedMonthlyRevenue,
  localizedAnnualRevenue,
  views,
  countryCode,
  formattedMonthly,
  formattedAnnual,
}: CreatorFinanceWorkflowBarProps) {
  const normalizedCountry = countryCode.trim().toUpperCase() || "US";

  const items = [
    {
      label: "Estimate LLC vs S-Corp Tax Savings",
      href: buildFinanceWorkflowHref("/tools/youtube-llc-vs-s-corp-tax-savings-calculator", {
        monthlyRevenue: monthlyRevenueUsd,
        annualRevenue: annualRevenueUsd,
        views,
        country: normalizedCountry,
      }),
      meta: "Form 2553 SE tax savings",
      icon: FaBalanceScale,
      accent: "text-blue-700 bg-blue-50 border-blue-200/80 group-hover:border-blue-400",
    },
    {
      label: "Calculate Creator Tax Write-Offs",
      href: buildFinanceWorkflowHref("/tools/youtube-tax-deduction-calculator", {
        monthlyRevenue: localizedMonthlyRevenue,
        annualRevenue: localizedAnnualRevenue,
        views,
        country: normalizedCountry,
      }),
      meta: `${formattedAnnual}/yr gross input`,
      icon: FaFileInvoiceDollar,
      accent: "text-emerald-700 bg-emerald-50 border-emerald-200/80 group-hover:border-emerald-400",
    },
    {
      label: "Price Your Brand Sponsorships",
      href: buildFinanceWorkflowHref("/tools/youtube-sponsorship-calculator", {
        monthlyRevenue: localizedMonthlyRevenue,
        annualRevenue: localizedAnnualRevenue,
        views,
        country: normalizedCountry,
      }),
      meta: `${Math.max(100, Math.round(views)).toLocaleString("en-US")} views benchmark`,
      icon: FaHandshake,
      accent: "text-purple-700 bg-purple-50 border-purple-200/80 group-hover:border-purple-400",
    },
    {
      label: "Estimate Channel Sale Value",
      href: buildFinanceWorkflowHref("/tools/youtube-channel-valuation-calculator", {
        monthlyRevenue: localizedMonthlyRevenue,
        annualRevenue: localizedAnnualRevenue,
        views,
        country: normalizedCountry,
      }),
      meta: `${formattedMonthly}/mo AdSense net`,
      icon: FaCoins,
      accent: "text-amber-700 bg-amber-50 border-amber-200/80 group-hover:border-amber-400",
    },
  ];

  return (
    <section
      aria-label="Continue Your Creator Finance Workflow"
      className="rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50/75 via-white to-blue-50/60 p-4 sm:p-5 shadow-xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-extrabold uppercase tracking-wider">
            Creator Finance
          </span>
          <h3 className="text-sm sm:text-base font-black text-slate-900 font-outfit">
            Continue Your Creator Finance Workflow
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-slate-600">
          Pre-filled with {formattedMonthly}/mo · {Math.round(views).toLocaleString("en-US")} views ({normalizedCountry})
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group flex flex-col justify-between gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 hover:border-emerald-400 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border shrink-0 ${item.accent}`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <FaArrowRight
                  className="w-3 h-3 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all mt-1 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div>
                <span className="block text-xs font-extrabold text-slate-900 group-hover:text-emerald-800 leading-snug">
                  {item.label}
                </span>
                <span className="block text-[11px] text-slate-600 mt-0.5 truncate">
                  {item.meta}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
