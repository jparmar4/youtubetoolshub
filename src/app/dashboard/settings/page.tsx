"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FaArrowLeft,
  FaCheck,
  FaCog,
  FaCrown,
  FaGlobeAmericas,
  FaRedo,
  FaSignOutAlt,
  FaStar,
  FaYoutube,
} from "react-icons/fa";
import { Card } from "@/components/ui/Card";
import { useUsage } from "@/hooks/useUsage";
import { toolMeta } from "@/config/tool-meta";
import { DEFAULT_FAVORITES, saveStoredFavorites, useFavoriteTools } from "@/lib/favorites";
import { useCreatorWorkspace } from "@/lib/creator-workspace";

const REGIONS = [
  { code: "us", label: "United States (US)" },
  { code: "gb", label: "United Kingdom (UK)" },
  { code: "ca", label: "Canada (CA)" },
  { code: "au", label: "Australia (AU)" },
  { code: "in", label: "India (IN)" },
  { code: "de", label: "Germany (DE)" },
  { code: "jp", label: "Japan (JP)" },
  { code: "br", label: "Brazil (BR)" },
];

const GOALS = [1000, 10000, 100000, 1000000];

export default function DashboardSettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { summary: usage, loading: usageLoading } = useUsage();
  const { favorites, toggleFavorite } = useFavoriteTools();
  const { workspace, updateWorkspace, resetChecklist } = useCreatorWorkspace();

  const [draftChannelInput, setDraftChannelInput] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState("");
  const channelInput = draftChannelInput ?? workspace.channelQuery;

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/sign-in?callbackUrl=%2Fdashboard%2Fsettings");
    }
  }, [status, router]);

  const showSavedToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 3000);
  };

  if (status === "loading" || usageLoading) {
    return (
      <div className="min-h-screen pt-24 flex justify-center items-center bg-slate-50">
        <div className="animate-pulse text-slate-500 font-medium">
          Loading Workspace Settings...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pt-8 sm:pt-12 pb-16 overflow-x-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-700 mb-2"
            >
              <FaArrowLeft className="w-3 h-3" />
              <span>Back to Creator Dashboard</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-outfit flex items-center gap-2.5">
              <FaCog className="text-purple-600" />
              <span>Workspace Settings</span>
            </h1>
            <p className="text-sm text-slate-600">
              Customize your connected channel, default trending region, pinned quick-access tools, and account preferences.
            </p>
          </div>

          {savedNotice && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <FaCheck className="w-3 h-3" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>

        {/* Account & Plan Card */}
        <Card className="p-6 bg-white border border-slate-200/80 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Signed-In Member Account
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {session?.user?.name || "Creator"}
              </div>
              <div className="text-sm text-slate-600">{session?.user?.email}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  usage?.isPro
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                {usage?.isPro ? <FaCrown className="text-amber-600" /> : null}
                <span>{usage?.isPro ? "PRO Plan Active" : "Free Plan"}</span>
              </span>

              {!usage?.isPro && (
                <Link
                  href="/upgrade?plan=monthly"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
                >
                  Upgrade · $6/mo USD
                </Link>
              )}

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:border-rose-300 text-xs font-bold text-slate-700 hover:text-rose-700 cursor-pointer"
              >
                <FaSignOutAlt className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </Card>

        {/* Channel & Defaults Card */}
        <Card className="p-6 bg-white border border-slate-200/80 shadow-sm space-y-5">
          <h2 className="text-lg font-black text-slate-900 font-outfit flex items-center gap-2">
            <FaYoutube className="text-rose-600" />
            <span>Channel &amp; Discovery Defaults</span>
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateWorkspace({ channelQuery: channelInput.trim() });
              setDraftChannelInput(null);
              showSavedToast("Channel preference saved");
            }}
            className="space-y-2"
          >
            <label
              htmlFor="default-channel"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500"
            >
              Connected YouTube @handle or Channel URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="default-channel"
                type="text"
                value={channelInput}
                onChange={(e) => setDraftChannelInput(e.target.value)}
                placeholder="@yourchannel or https://www.youtube.com/@yourchannel"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Save Channel
              </button>
              {workspace.channelQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftChannelInput("");
                    updateWorkspace({ channelQuery: "" });
                    showSavedToast("Disconnected saved channel");
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label
                htmlFor="default-region"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
              >
                <FaGlobeAmericas className="text-orange-500" />
                <span>Default Trending Region</span>
              </label>
              <select
                id="default-region"
                value={workspace.trendingRegion}
                onChange={(e) => {
                  updateWorkspace({ trendingRegion: e.target.value });
                  showSavedToast("Trending region updated");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sub-goal"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
              >
                Subscriber Milestone Goal
              </label>
              <select
                id="sub-goal"
                value={workspace.subscriberGoal}
                onChange={(e) => {
                  updateWorkspace({ subscriberGoal: Number(e.target.value) });
                  showSavedToast("Subscriber goal updated");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g.toLocaleString()} Subscribers
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Pre-Publish Checklist &amp; Draft Topic
              </div>
              <div className="text-xs text-slate-500">
                Currently {workspace.completedChecklist.length} checks completed
                {workspace.draftTopic ? ` • Draft: "${workspace.draftTopic}"` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                resetChecklist();
                showSavedToast("Checklist & draft cleared");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FaRedo className="w-3 h-3" />
              <span>Reset Launchpad</span>
            </button>
          </div>
        </Card>

        {/* Pinned Quick-Access Tools Manager */}
        <Card className="p-6 bg-white border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 font-outfit flex items-center gap-2">
                <FaStar className="text-amber-500" />
                <span>Pinned Quick-Access Tools ({favorites.length})</span>
              </h2>
              <p className="text-xs text-slate-500">
                Toggle which tools appear first on your Dashboard &amp; Quick Access menu.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                saveStoredFavorites(DEFAULT_FAVORITES);
                showSavedToast("Restored recommended pinned tools");
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Restore Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
            {toolMeta.map((tool) => {
              const pinned = favorites.includes(tool.slug);
              return (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => {
                    toggleFavorite(tool.slug);
                    showSavedToast(
                      pinned ? `Unpinned ${tool.name}` : `Pinned ${tool.name}`
                    );
                  }}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    pinned
                      ? "bg-amber-50/70 border-amber-300 text-slate-900"
                      : "bg-slate-50 border-slate-200/70 text-slate-700 hover:border-purple-300"
                  }`}
                >
                  <span className="text-xs font-bold truncate">{tool.name}</span>
                  <FaStar
                    className={`w-3.5 h-3.5 shrink-0 ${
                      pinned ? "text-amber-500" : "text-slate-300"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
