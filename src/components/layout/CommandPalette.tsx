"use client";

import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react";
import { useRouter } from "next/navigation";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { toolMeta } from "@/config/tool-meta";
import { COUNTRY_COUNT } from "@/lib/country-count";
import { extractVideoId } from "@/lib/utils";
import { useStudioTheme } from "@/context/ThemeContext";
import { useVideoPack } from "@/context/VideoPackContext";
import {
  FaSearch,
  FaTimes,
  FaCalculator,
  FaImage,
  FaRobot,
  FaChartLine,
  FaBook,
  FaArrowRight,
  FaBolt,
  FaMoon,
  FaSun,
  FaBriefcase,
  FaTachometerAlt,
} from "react-icons/fa";

interface SearchItem {
  id: string;
  title: string;
  description: string;
  href?: string;
  onExecute?: () => void;
  category: "smart" | "command" | "calculator" | "thumbnail" | "seo" | "ai" | "resource" | "other";
  categoryLabel: string;
  badge?: string;
  isTier1?: boolean;
}

const STATIC_RESOURCES: SearchItem[] = [
  {
    id: "res-watch-xray",
    title: "YouTube Video X-Ray Inspector (/watch)",
    description: "Inspect any YouTube video's HD thumbnail, hidden tags, transcript, and packaging in one URL",
    href: "/watch",
    category: "resource",
    categoryLabel: "Resources & Data",
    badge: "Live X-Ray",
    isTier1: true,
  },
  {
    id: "res-cpm",
    title: "YouTube CPM Rates by Country 2027",
    description: `Full benchmark data table for ${COUNTRY_COUNT} markets (US, UK, CA, AU, DE, IN)`,
    href: "/resources/youtube-cpm-rates",
    category: "resource",
    categoryLabel: "Resources & Data",
    badge: "2027 Data",
    isTier1: true,
  },
  {
    id: "res-stats",
    title: "YouTube Creator Statistics 2026–2027",
    description: "Subscriber benchmarks, monetization percentages, and average views",
    href: "/resources/youtube-creator-statistics",
    category: "resource",
    categoryLabel: "Resources & Data",
    badge: "Industry Stats",
  },
  {
    id: "res-monetization",
    title: "YouTube Monetization Guide 2026–2027",
    description: "YPP requirements, AdSense setup, tax forms, and revenue streams",
    href: "/resources/youtube-monetization-guide",
    category: "resource",
    categoryLabel: "Resources & Data",
  },
  {
    id: "res-algorithm",
    title: "YouTube Algorithm Blueprint 2026–2027",
    description: "How the recommendation engine ranks long-form videos and Shorts",
    href: "/resources/youtube-algorithm-guide",
    category: "resource",
    categoryLabel: "Resources & Data",
  },
  {
    id: "res-vidiq-tubebuddy",
    title: "Free VidIQ & TubeBuddy Alternative Comparison",
    description: "Compare browser-based SEO, title, tag, and audit tools vs paid extensions without OAuth",
    href: "/alternatives/vidiq-tubebuddy-free-alternative",
    category: "resource",
    categoryLabel: "Comparisons",
    badge: "100% Free",
  },
  {
    id: "res-alternatives",
    title: "All Free Competitor Alternatives",
    description: "Side-by-side comparisons vs 1of10, Pikzels, SocialBlade, Viewstats, VidIQ & TubeBuddy",
    href: "/alternatives",
    category: "resource",
    categoryLabel: "Comparisons",
    badge: "100% Free",
  },
];

export default function CommandPalette({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useStudioTheme();
  const { openDrawer } = useVideoPack();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<string>("all");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Studio Quick Commands (Raycast-style actions)
  const studioCommands = useMemo<SearchItem[]>(() => {
    const isDark = resolvedTheme === "dark";
    return [
      {
        id: "cmd-toggle-theme",
        title: isDark
          ? "Switch to Crystal Daylight Theme"
          : "Switch to 4K Obsidian Dark Studio Theme",
        description: "Instantly toggle studio color mode across all tools and articles",
        onExecute: () => toggleTheme(),
        category: "command",
        categoryLabel: "Studio Commands",
        badge: isDark ? "Daylight" : "4K Dark",
      },
      {
        id: "cmd-video-pack",
        title: "Open Active Video Pack Workspace",
        description: "View or export your saved titles, tags, hooks, and thumbnail prompts",
        onExecute: () => openDrawer(),
        category: "command",
        categoryLabel: "Studio Commands",
        badge: "Workspace",
      },
      {
        id: "cmd-dashboard",
        title: "Open Creator Studio Dashboard",
        description: "Saved tools, channel watchlist, history, and Pro API keys",
        href: "/dashboard",
        category: "command",
        categoryLabel: "Studio Commands",
      },
    ];
  }, [resolvedTheme, toggleTheme, openDrawer]);

  // Smart Intent Detection: URL -> Video X-Ray, @handle -> Outlier/Audit/Monetization, Keyword -> SERP
  const smartActions = useMemo<SearchItem[]>(() => {
    const raw = query.trim();
    if (!raw) return [];
    const actions: SearchItem[] = [];

    const isYouTubeUrl = /(?:youtube\.com|youtu\.be)/i.test(raw);
    const videoId = isYouTubeUrl ? extractVideoId(raw) : null;
    if (videoId) {
      actions.push(
        {
          id: `smart-xray-${videoId}`,
          title: `Run Video X-Ray on "${videoId}"`,
          description: "Inspect 4K thumbnails, hidden SEO tags, transcript & packaging in one view",
          href: `/watch?v=${encodeURIComponent(videoId)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "Instant X-Ray",
        },
        {
          id: `smart-critique-${videoId}`,
          title: `AI Thumbnail Vision Critique for "${videoId}"`,
          description: "Load thumbnail into 168px glance test & eye-tracking heatmap critique",
          href: `/tools/thumbnail-critique?v=${encodeURIComponent(videoId)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "AI Vision",
        },
        {
          id: `smart-monetize-${videoId}`,
          title: `Check YPP Monetization for Video "${videoId}"`,
          description: "Detect public ad markers, fan-funding signals & estimated RPM range",
          href: `/tools/youtube-monetization-checker?v=${encodeURIComponent(raw)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "YPP Check",
        },
      );
      return actions;
    }

    const isHandle = /^@[a-zA-Z0-9._-]{2,}$/.test(raw) || /youtube\.com\/@[a-zA-Z0-9._-]+/i.test(raw);
    if (isHandle) {
      const cleanHandle = raw.includes("@") ? `@${raw.split("@")[1].split(/[/?#]/)[0]}` : raw;
      actions.push(
        {
          id: `smart-outlier-${cleanHandle}`,
          title: `Scan Breakout Outliers for ${cleanHandle}`,
          description: "Find 2.5x–10x viral outlier videos or run Head-to-Head Channel Battle",
          href: `/tools/channel-outlier-scanner?handle=${encodeURIComponent(cleanHandle)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "Outliers",
        },
        {
          id: `smart-audit-${cleanHandle}`,
          title: `Run Live Channel Audit for ${cleanHandle}`,
          description: "Score outlier velocity, title economy, upload cadence & white-label PDF",
          href: `/tools/youtube-channel-audit?handle=${encodeURIComponent(cleanHandle)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "Live Audit",
        },
        {
          id: `smart-monetize-handle-${cleanHandle}`,
          title: `Check Monetization & Est. Pay for ${cleanHandle}`,
          description: "Inspect public YPP signals & monthly AdSense revenue range",
          href: `/tools/youtube-monetization-checker?handle=${encodeURIComponent(cleanHandle)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "Monetization",
        },
      );
      return actions;
    }

    // If user typed a multi-word keyword/topic (2+ words, >= 6 chars), offer instant Live SERP & Packaging launch
    if (raw.length >= 6 && raw.includes(" ")) {
      actions.push(
        {
          id: `smart-serp-${raw}`,
          title: `Analyze Live YouTube SERP for "${raw}"`,
          description: "Score 0–100 keyword difficulty & small-channel openings on page 1",
          href: `/tools/youtube-keyword-difficulty-checker?q=${encodeURIComponent(raw)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "Live SERP",
        },
        {
          id: `smart-pack-${raw}`,
          title: `Generate 3 A/B Packaging Variants for "${raw}"`,
          description: "Create matching viral titles, thumbnail concepts & hooks simultaneously",
          href: `/tools/ab-packaging-studio?topic=${encodeURIComponent(raw)}`,
          category: "smart",
          categoryLabel: "Smart Actions",
          badge: "A/B Studio",
        },
      );
    }

    return actions;
  }, [query]);

  // Map all tools into uniform SearchItems
  const allItems = useMemo<SearchItem[]>(() => {
    const toolItems: SearchItem[] = toolMeta.map((t) => {
      let category: SearchItem["category"] = "other";
      let categoryLabel = "Tools";
      const isTier1 =
        t.slug.includes("earnings") ||
        t.slug.includes("sponsorship") ||
        t.slug.includes("tax") ||
        t.slug.includes("llc") ||
        t.slug.includes("valuation") ||
        t.slug.includes("ads-cost") ||
        t.slug.includes("watch-hours") ||
        t.slug.includes("shorts-vs-long-form") ||
        t.slug.includes("milestone");

      if (t.category === "analytics-earnings" || t.slug.includes("calculator")) {
        category = "calculator";
        categoryLabel = "Calculators & Money";
      } else if (t.category === "thumbnail-media") {
        category = "thumbnail";
        categoryLabel = "Thumbnails & Media";
      } else if (t.category === "seo-metadata") {
        category = "seo";
        categoryLabel = "SEO & Metadata";
      } else if (t.isAI) {
        category = "ai";
        categoryLabel = "AI Generators";
      }

      return {
        id: `tool-${t.slug}`,
        title: t.name,
        description: t.shortDescription || t.description.slice(0, 90),
        href: `/tools/${t.slug}`,
        category,
        categoryLabel,
        badge: isTier1 ? "Tier 1 High-RPM" : t.isAI ? "AI Powered" : undefined,
        isTier1,
      };
    });

    return [...toolItems, ...STATIC_RESOURCES];
  }, []);

  const featuredSuggestions = useMemo(
    () => toolMeta.filter((t) => t.isFeatured).slice(0, 4),
    [],
  );

  // Filter items by query and active tab
  const filteredItems = useMemo(() => {
    let results = allItems;

    if (activeTab === "calculators") {
      results = results.filter((i) => i.category === "calculator" || i.isTier1);
    } else if (activeTab === "media") {
      results = results.filter((i) => i.category === "thumbnail");
    } else if (activeTab === "seo") {
      results = results.filter((i) => i.category === "seo");
    } else if (activeTab === "ai") {
      results = results.filter((i) => i.category === "ai");
    } else if (activeTab === "resources") {
      results = results.filter((i) => i.category === "resource");
    } else if (activeTab === "commands") {
      results = studioCommands;
    }

    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      if (activeTab === "all") {
        return [...studioCommands.slice(0, 2), ...results.slice(0, 14)];
      }
      return results.slice(0, 18);
    }

    const matchingCommands =
      activeTab === "all" || activeTab === "commands"
        ? studioCommands.filter(
            (c) =>
              c.title.toLowerCase().includes(trimmed) ||
              c.description.toLowerCase().includes(trimmed) ||
              "dark light theme mode video pack workspace".includes(trimmed),
          )
        : [];

    const matchingTools =
      activeTab === "commands"
        ? []
        : results
            .filter((item) => {
              const titleMatch = item.title.toLowerCase().includes(trimmed);
              const descMatch = item.description.toLowerCase().includes(trimmed);
              const categoryMatch = item.categoryLabel.toLowerCase().includes(trimmed);
              return titleMatch || descMatch || categoryMatch;
            })
            .slice(0, 20);

    return [...smartActions, ...matchingCommands, ...matchingTools];
  }, [allItems, studioCommands, smartActions, query, activeTab]);

  const showGroupHeaders = activeTab === "all" || query.trim() !== "";
  const groupedItems = useMemo(() => {
    const groups: { label: string; items: { item: SearchItem; index: number }[] }[] = [];
    filteredItems.forEach((item, index) => {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.label === item.categoryLabel) {
        lastGroup.items.push({ item, index });
      } else {
        groups.push({ label: item.categoryLabel, items: [{ item, index }] });
      }
    });
    return groups;
  }, [filteredItems]);

  const handleClose = useCallback(() => {
    setQuery("");
    setSelectedIndex(0);
    setActiveTab("all");
    onClose();
  }, [onClose]);

  const executeItem = useCallback(
    (item: SearchItem) => {
      if (item.onExecute) {
        item.onExecute();
        handleClose();
        return;
      }
      if (item.href) {
        router.push(item.href);
        handleClose();
      }
    },
    [router, handleClose],
  );

  const panelRef = useFocusTrap<HTMLDivElement>(isOpen, { onEscape: handleClose });

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev === 0 ? Math.max(0, filteredItems.length - 1) : prev - 1,
        );
      } else if (e.key === "Enter" && filteredItems.length > 0) {
        e.preventDefault();
        const selected = filteredItems[selectedIndex];
        if (selected) executeItem(selected);
      }
    },
    [filteredItems, selectedIndex, executeItem],
  );

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector(
      `[data-index="${selectedIndex}"]`,
    ) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  const renderItem = (item: SearchItem, index: number) => {
    const isSelected = index === selectedIndex;
    return (
      <div
        key={item.id}
        id={`cmd-opt-${index}`}
        role="option"
        aria-selected={isSelected}
        data-index={index}
        onClick={() => executeItem(item)}
        onMouseEnter={() => setSelectedIndex(index)}
        className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
          isSelected
            ? "bg-purple-50/90 text-purple-950 border border-purple-200/60 border-l-2 border-l-purple-500 shadow-sm"
            : "hover:bg-slate-50 text-slate-700"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 pr-2">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
              item.category === "smart"
                ? "bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white shadow-xs"
                : item.category === "command"
                  ? "bg-slate-900 text-amber-300"
                  : item.category === "calculator"
                    ? "bg-emerald-100 text-emerald-700"
                    : item.category === "thumbnail"
                      ? "bg-blue-100 text-blue-700"
                      : item.category === "seo"
                        ? "bg-amber-100 text-amber-700"
                        : item.category === "ai"
                          ? "bg-purple-100 text-purple-700"
                          : "bg-pink-100 text-pink-700"
            }`}
          >
            {item.category === "smart" && <FaBolt className="w-4 h-4" />}
            {item.category === "command" &&
              (item.id === "cmd-toggle-theme" ? (
                resolvedTheme === "dark" ? (
                  <FaSun className="w-4 h-4" />
                ) : (
                  <FaMoon className="w-4 h-4" />
                )
              ) : item.id === "cmd-video-pack" ? (
                <FaBriefcase className="w-4 h-4" />
              ) : (
                <FaTachometerAlt className="w-4 h-4" />
              ))}
            {item.category === "calculator" && <FaCalculator className="w-4 h-4" />}
            {item.category === "thumbnail" && <FaImage className="w-4 h-4" />}
            {item.category === "seo" && <FaChartLine className="w-4 h-4" />}
            {item.category === "ai" && <FaRobot className="w-4 h-4" />}
            {item.category === "resource" && <FaBook className="w-4 h-4" />}
            {item.category === "other" && <FaArrowRight className="w-4 h-4" />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm sm:text-base truncate">
                {item.title}
              </span>
              {item.badge && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    item.category === "smart"
                      ? "bg-purple-600 text-white"
                      : item.isTier1
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-purple-100 text-purple-800"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {item.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="hidden sm:inline-block text-[11px] font-medium text-slate-500">
            {item.categoryLabel}
          </span>
          <FaArrowRight
            className={`w-3.5 h-3.5 transition-transform ${
              isSelected
                ? "text-purple-600 translate-x-0.5"
                : "text-slate-400"
            }`}
          />
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Creator Command Studio"
      className="fixed inset-0 z-[100] flex items-start justify-center p-4 sm:p-6 md:p-20 overflow-y-auto animate-fade-in"
    >
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity"
        onClick={handleClose}
      />

      <div
        ref={panelRef}
        onKeyDown={handleKeyDown}
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200/90 ring-1 ring-slate-950/5 overflow-hidden flex flex-col z-10 my-auto sm:my-0"
      >
        {/* Search & Smart Action Input Bar */}
        <div className="relative flex items-center px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/50">
          <FaSearch className="w-5 h-5 text-purple-600 mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls="command-palette-list"
            aria-activedescendant={filteredItems.length > 0 ? `cmd-opt-${selectedIndex}` : undefined}
            aria-label="Search tools or paste a YouTube URL"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={`Search ${toolMeta.length} tools, or paste a YouTube URL, @handle, or keyword...`}
            className="w-full bg-transparent text-slate-900 text-base sm:text-lg placeholder:text-slate-500 focus:outline-none"
            aria-autocomplete="list"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-700 rounded-lg ml-2 cursor-pointer"
              aria-label="Clear search"
            >
              <FaTimes className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md ml-2">
              ESC
            </kbd>
          )}
        </div>

        {/* Filter Pills */}
        <div role="group" aria-label="Filter command palette results" className="flex items-center gap-1.5 px-4 sm:px-6 py-2.5 border-b border-slate-100 bg-white overflow-x-auto text-xs no-scrollbar">
          {[
            { id: "all", label: "All Items" },
            { id: "commands", label: "Commands" },
            { id: "calculators", label: "Calculators" },
            { id: "media", label: "Thumbnails & Media" },
            { id: "seo", label: "SEO & Titles" },
            { id: "ai", label: "AI Tools" },
            { id: "resources", label: "Resources & CPM" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedIndex(0);
              }}
              className={`px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-purple-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div
          id="command-palette-list"
          role="listbox"
          aria-label="Matching tools and actions"
          ref={listRef}
          className={`max-h-[380px] sm:max-h-[440px] overflow-y-auto p-2 ${
            showGroupHeaders ? "" : "divide-y divide-slate-100"
          }`}
        >
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              <FaSearch className="w-8 h-8 mx-auto text-slate-300 mb-3" />
              <p className="font-semibold text-slate-700">No matching tools found</p>
              <p className="text-xs text-slate-500 mt-1">
                Try pasting a YouTube URL, @handle, or searching &ldquo;earnings&rdquo;, &ldquo;thumbnail&rdquo;, or &ldquo;script&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 px-4">
                {featuredSuggestions.map((tool) => (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => {
                      router.push(`/tools/${tool.slug}`);
                      handleClose();
                    }}
                    className="px-3 py-1.5 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200/80 text-purple-800 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {tool.name}
                  </button>
                ))}
              </div>
            </div>
          ) : showGroupHeaders ? (
            groupedItems.map((group) => (
              <Fragment key={`${group.label}-${group.items[0].item.id}`}>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 sticky top-0 bg-white/95 backdrop-blur-sm z-10 px-3 pt-3 pb-1">
                  {group.label}
                </div>
                {group.items.map(({ item, index }) => renderItem(item, index))}
              </Fragment>
            ))
          ) : (
            filteredItems.map((item, index) => renderItem(item, index))
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-semibold text-slate-600">
                ↑↓
              </kbd>{" "}
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-semibold text-slate-600">
                ↵
              </kbd>{" "}
              Run
            </span>
            <span className="hidden sm:inline text-slate-400">
              Tip: Paste any YouTube URL or @handle
            </span>
          </div>
          <div className="text-[11px] text-purple-700 font-semibold">
            {toolMeta.length} Tools · Command Studio
          </div>
        </div>
      </div>
    </div>
  );
}
