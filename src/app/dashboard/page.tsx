"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  FaArrowRight,
  FaBolt,
  FaCalculator,
  FaChartBar,
  FaCog,
  FaCrown,
  FaDollarSign,
  FaHistory,
  FaHourglassHalf,
  FaRocket,
  FaStar,
  FaYoutube,
} from "react-icons/fa";
import { useUsage } from "@/hooks/useUsage";
import { AI_CREDIT_TOOL_SLUGS, AI_FREE_DAILY_CREDITS } from "@/lib/usage";
import { getToolMetaBySlug, toolMeta } from "@/config/tool-meta";
import { Card } from "@/components/ui/Card";
import { deleteItem, getSavedItems, type SavedItem } from "@/lib/dashboard";
import { useFavoriteTools } from "@/lib/favorites";
import { useCreatorWorkspace } from "@/lib/creator-workspace";
import type { ChannelScanResult } from "@/app/api/channel-outlier-scanner/route";
import ChannelPulseWidget from "@/components/dashboard/ChannelPulseWidget";
import CompetitorWatchlistWidget from "@/components/dashboard/CompetitorWatchlistWidget";
import UploadLaunchpad from "@/components/dashboard/UploadLaunchpad";
import DashboardVaultCard from "@/components/dashboard/DashboardVaultCard";
import ToolDockSection from "@/components/dashboard/ToolDockSection";
import TrendingRadarWidget from "@/components/dashboard/TrendingRadarWidget";

function formatCompactCount(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return "—";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { summary: usage, usageMap, loading: usageLoading } = useUsage();
  const { favorites } = useFavoriteTools();
  const { workspace, updateWorkspace, toggleChecklistStep, resetChecklist } =
    useCreatorWorkspace();

  const [history, setHistory] = useState<SavedItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [failedAvatarSrc, setFailedAvatarSrc] = useState<string | null>(null);
  const [connectedChannel, setConnectedChannel] = useState<ChannelScanResult | null>(
    null
  );

  const avatarError = Boolean(
    session?.user?.image && failedAvatarSrc === session.user.image
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/sign-in?callbackUrl=%2Fdashboard");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;

    const loadHistory = async () => {
      try {
        const items = await getSavedItems();
        if (!cancelled) {
          setHistory(items);
        }
      } catch (err) {
        console.error("Failed to fetch dashboard history:", err);
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    };

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [status]);

  const handleDeleteVaultItem = useCallback(async (id: string) => {
    await deleteItem(id);
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleSaveChannel = useCallback(
    (query: string) => {
      updateWorkspace({ channelQuery: query });
    },
    [updateWorkspace]
  );

  const handleChangeGoal = useCallback(
    (goal: number) => {
      updateWorkspace({ subscriberGoal: goal });
    },
    [updateWorkspace]
  );

  const usedAiToolsToday = useMemo(() => {
    return Object.entries(usageMap)
      .filter(([slug, count]) => AI_CREDIT_TOOL_SLUGS.has(slug) && count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [usageMap]);

  if (status === "loading" || usageLoading) {
    return (
      <div className="min-h-screen pt-24 flex justify-center items-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin text-4xl text-purple-600">
            <FaRocket />
          </div>
          <div className="animate-pulse text-slate-500 font-medium">
            Loading Creator Command Center...
          </div>
        </div>
      </div>
    );
  }

  const aiUsed = usage?.aiUsed ?? 0;
  const aiLimit = usage?.aiLimit ?? AI_FREE_DAILY_CREDITS;
  const aiRemaining = usage?.aiRemaining ?? AI_FREE_DAILY_CREDITS;
  const creditPercent =
    aiLimit === "Unlimited"
      ? 100
      : Math.min(100, (aiUsed / Math.max(1, Number(aiLimit) || AI_FREE_DAILY_CREDITS)) * 100);

  const firstName = session?.user?.name?.split(" ")[0] || "Creator";
  const initialLetter = (session?.user?.name?.trim()?.[0] || "C").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 pt-8 sm:pt-12 pb-16 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header Hero */}
        <div className="card-3d rounded-3xl p-6 sm:p-8 relative overflow-hidden bg-white">
          <div className="absolute top-0 right-0 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              {session?.user?.image && !avatarError ? (
                <Image
                  src={session.user.image}
                  alt={session.user.name || "Creator"}
                  width={72}
                  height={72}
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl border-4 border-white shadow-lg object-cover shrink-0 bg-purple-100"
                  onError={() => setFailedAvatarSrc(session.user?.image ?? null)}
                />
              ) : (
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center text-white text-2xl sm:text-3xl font-black border-4 border-white shadow-lg shrink-0 font-outfit">
                  {initialLetter}
                </div>
              )}

              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 mb-1.5 font-outfit truncate">
                  Welcome back,{" "}
                  <span className="bg-gradient-to-r from-purple-600 to-fuchsia-600 bg-clip-text text-transparent">
                    {firstName}
                  </span>
                  !
                </h1>
                <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold shadow-xs ${
                      usage?.isPro
                        ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white"
                        : "bg-slate-200 text-slate-800"
                    }`}
                  >
                    {usage?.isPro ? <FaCrown className="w-3 h-3" /> : null}
                    {usage?.isPro ? "PRO Plan" : "Free Plan"}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-600 font-medium">
                    {usage?.isPro
                      ? "Unlimited AI Studio & Vault"
                      : `${AI_FREE_DAILY_CREDITS} shared AI credits / 24h • ${toolMeta.length} tools`}
                  </span>
                </div>
              </div>
            </div>

            {/* Header Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/tools/youtube-title-generator"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-sm"
              >
                <FaBolt className="w-3.5 h-3.5 text-amber-300" />
                <span>Quick AI Studio</span>
              </Link>
              <Link
                href="/history"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs sm:text-sm font-bold transition-colors"
              >
                <FaHistory className="w-3.5 h-3.5 text-emerald-600" />
                <span>Vault ({history.length})</span>
              </Link>
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-purple-300 text-slate-700 hover:text-purple-700 text-xs sm:text-sm font-bold transition-colors"
              >
                <FaCog className="w-3.5 h-3.5 text-slate-500" />
                <span>Settings</span>
              </Link>
              {!usage?.isPro && (
                <Link
                  href="/upgrade?plan=monthly"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all"
                >
                  <FaCrown className="w-3.5 h-3.5 text-amber-200" />
                  <span>Go Pro · $6/mo USD</span>
                </Link>
              )}
            </div>
          </div>

          {/* 4 Live KPI Summary Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100">
            <div className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                24h AI Credits Left
              </div>
              <div className="mt-1 text-xl font-black text-slate-900 font-outfit">
                {usage?.isPro ? "Unlimited" : `${aiRemaining} / ${aiLimit}`}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Across {AI_CREDIT_TOOL_SLUGS.size} AI tools
              </div>
            </div>

            <Link
              href="/history"
              className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/70 hover:border-emerald-300 transition-colors"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Cloud Vault Items
              </div>
              <div className="mt-1 text-xl font-black text-slate-900 font-outfit">
                {historyLoading ? "..." : history.length}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                Synced across devices →
              </div>
            </Link>

            <div className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <FaStar className="text-amber-500 w-3 h-3" />
                Pinned Tools
              </div>
              <div className="mt-1 text-xl font-black text-slate-900 font-outfit">
                {favorites.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Shown in Quick Access bar
              </div>
            </div>

            <a
              href="#channel-pulse"
              className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/70 hover:border-rose-300 transition-colors"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <FaYoutube className="text-rose-600 w-3 h-3" />
                Connected Channel
              </div>
              <div className="mt-1 text-xl font-black text-slate-900 font-outfit truncate">
                {connectedChannel
                  ? formatCompactCount(connectedChannel.channel.subscribers)
                  : workspace.channelQuery || "Not linked"}
              </div>
              <div className="text-[11px] text-rose-700 font-semibold mt-0.5 truncate">
                {connectedChannel
                  ? `${connectedChannel.channel.handle || connectedChannel.channel.title} subs`
                  : "Link @handle below ↓"}
              </div>
            </a>
          </div>
        </div>

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Rail: Credits, Vault & Growth Calculators */}
          <div className="lg:col-span-4 space-y-6 min-w-0">
            {/* 24-Hour AI Credits & Breakdown */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm">
              <h2 className="text-lg font-black text-slate-900 mb-5 flex items-center gap-2 font-outfit">
                <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <FaChartBar className="w-4 h-4" />
                </span>
                <span>24-Hour AI Credits</span>
              </h2>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs sm:text-sm mb-2 font-semibold">
                    <span className="text-slate-600">
                      Shared Pool ({AI_CREDIT_TOOL_SLUGS.size} AI Tools)
                    </span>
                    <span className="text-slate-900 font-bold">
                      {aiUsed} / {aiLimit}
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        usage?.isPro
                          ? "bg-gradient-to-r from-amber-400 to-orange-500"
                          : "bg-gradient-to-r from-purple-600 to-fuchsia-600"
                      }`}
                      style={{ width: `${creditPercent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {usage?.isPro
                      ? "Unlimited AI generations, thumbnail studio & critiques enabled."
                      : `Free member accounts include ${AI_FREE_DAILY_CREDITS} shared AI prompt credits every 24 hours.`}
                  </p>
                </div>

                {usedAiToolsToday.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Used in Current 24h Window
                    </div>
                    {usedAiToolsToday.map(([slug, count]) => {
                      const meta = getToolMetaBySlug(slug);
                      return (
                        <div
                          key={slug}
                          className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg"
                        >
                          <span className="font-medium truncate">
                            {meta?.name || slug}
                          </span>
                          <span className="font-bold text-purple-700 shrink-0 ml-2">
                            {count} {count === 1 ? "credit" : "credits"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!usage?.isPro && (
                <div className="mt-6 space-y-2">
                  <Link
                    href="/upgrade?plan=monthly"
                    className="block w-full py-3 bg-slate-900 hover:bg-purple-700 text-white font-bold text-sm rounded-xl text-center transition-colors shadow-md"
                  >
                    Unlock Unlimited Pro — $6/mo USD
                  </Link>
                  <Link
                    href="/pricing"
                    className="block w-full text-center text-xs font-semibold text-slate-500 hover:text-purple-700"
                  >
                    Compare Free vs Yearly ($59/yr · Save 17%) →
                  </Link>
                </div>
              )}
            </Card>

            {/* Recent Creations Vault */}
            <DashboardVaultCard
              items={history}
              loading={historyLoading}
              onDeleteItem={handleDeleteVaultItem}
            />

            {/* Creator Finance & Monetization Quick Links */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm">
              <div className="flex items-center gap-2.5 mb-4">
                <span className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
                  <FaDollarSign className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-slate-900 font-outfit">
                    Monetization Suite
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Unlimited free calculators (zero credits used)
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Link
                  href="/tools/youtube-earnings-calculator"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 hover:border-emerald-200 transition-colors text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <FaCalculator className="text-emerald-600" />
                    Earnings &amp; RPM Calculator
                  </span>
                  <FaArrowRight className="w-3 h-3 text-slate-400" />
                </Link>
                <Link
                  href="/tools/youtube-watch-hours-calculator"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-purple-50/70 border border-slate-100 hover:border-purple-200 transition-colors text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <FaHourglassHalf className="text-purple-600" />
                    4,000 Watch Hours Planner
                  </span>
                  <FaArrowRight className="w-3 h-3 text-slate-400" />
                </Link>
                <Link
                  href="/tools/youtube-sponsorship-calculator"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-amber-50/70 border border-slate-100 hover:border-amber-200 transition-colors text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <FaCrown className="text-amber-500" />
                    Brand Sponsorship Rate Card
                  </span>
                  <FaArrowRight className="w-3 h-3 text-slate-400" />
                </Link>
              </div>
            </Card>
          </div>

          {/* Right Main Workspace */}
          <div className="lg:col-span-8 space-y-8 min-w-0">
            {/* Live Channel Pulse */}
            <div id="channel-pulse">
              <ChannelPulseWidget
                channelQuery={workspace.channelQuery}
                subscriberGoal={workspace.subscriberGoal}
                onSaveChannel={handleSaveChannel}
                onChangeGoal={handleChangeGoal}
                onConnectedChannelData={setConnectedChannel}
              />
            </div>

            {/* Persistent Competitor Watchlist & Title-Swap Radar */}
            <CompetitorWatchlistWidget />

            {/* Interactive Launchpad & Pre-Publish Checklist */}
            <UploadLaunchpad
              draftTopic={workspace.draftTopic}
              completedChecklist={workspace.completedChecklist}
              onChangeTopic={(val) => updateWorkspace({ draftTopic: val })}
              onToggleStep={toggleChecklistStep}
              onReset={resetChecklist}
            />

            {/* Customizable Tool Workspace Dock */}
            <ToolDockSection />

            {/* Multi-Region Trending Radar */}
            <TrendingRadarWidget
              region={workspace.trendingRegion}
              onChangeRegion={(region) => updateWorkspace({ trendingRegion: region })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
