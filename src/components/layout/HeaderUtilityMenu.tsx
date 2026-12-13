"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import NextImage from "next/image";
import { signOut, useSession } from "next-auth/react";
import {
  FaBoxOpen,
  FaChevronDown,
  FaClock,
  FaCog,
  FaGlobe,
  FaRocket,
  FaSignOutAlt,
  FaStar,
  FaTimes,
  FaUser,
} from "react-icons/fa";
import { useFavoriteTools } from "@/lib/favorites";
import { useRecentTools } from "@/lib/recent-tools";
import { CURRENCY_CONFIG, SupportedCurrency, usePreferredCurrency } from "@/lib/currency";
import { useVideoPack } from "@/context/VideoPackContext";
import { getToolMetaBySlug } from "@/config/tool-meta";
import { toast } from "@/components/ui/Toast";

const COMPACT_CURRENCIES: SupportedCurrency[] = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"];

/**
 * Single desktop user + workspace utility menu combining account actions,
 * preferred currency, pinned/recent tools, and Active Video Pack access so the
 * top nav bar stays clean and uncluttered.
 */
function HeaderUtilityMenu() {
  const { data: session, status } = useSession();
  const { currency, setCurrency, symbol } = usePreferredCurrency();
  const { favorites, removeFavorite } = useFavoriteTools();
  const { recentSlugs, clear: clearRecents } = useRecentTools();
  const { itemCount, toggleDrawer } = useVideoPack();

  const [isOpen, setIsOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMenu();
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, closeMenu]);

  const savedTools = favorites
    .map((slug) => getToolMetaBySlug(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const recentTools = recentSlugs
    .map((slug) => getToolMetaBySlug(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div ref={containerRef} className="relative inline-block text-left shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={`h-8 sm:h-9 inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 rounded-full border text-xs font-semibold transition-colors cursor-pointer shadow-2xs ${
          isOpen
            ? "bg-slate-900 text-white border-slate-900"
            : "bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        {session?.user?.image && !imageError ? (
          <NextImage
            src={session.user.image}
            alt=""
            width={22}
            height={22}
            className="w-5.5 h-5.5 rounded-full object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <FaUser className="w-3 h-3 text-purple-700 shrink-0" aria-hidden="true" />
        )}
        <span className="tabular-nums font-bold">
          {currency}
        </span>
        {savedTools.length > 0 && (
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
              isOpen ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {savedTools.length}
          </span>
        )}
        <span className="sr-only">
          Saved tools, {symbol} {currency} currency, and account menu
        </span>
        <FaChevronDown
          aria-hidden="true"
          className={`w-2.5 h-2.5 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Account and workspace preferences"
          className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl shadow-slate-900/10 z-50 overflow-hidden"
        >
          {/* Account Section */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/70">
            {status === "loading" ? (
              <div className="h-9 rounded-xl bg-slate-200 animate-pulse" />
            ) : session?.user ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {session.user.name || "Creator Account"}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {session.user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      signOut({ callbackUrl: "/" });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <FaSignOutAlt className="w-3 h-3" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/dashboard"
                    role="menuitem"
                    rel="nofollow"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700 transition-colors"
                  >
                    <FaRocket className="w-3 h-3 text-purple-600" aria-hidden="true" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    role="menuitem"
                    rel="nofollow"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700 transition-colors"
                  >
                    <FaCog className="w-3 h-3 text-slate-500" aria-hidden="true" />
                    <span>Settings</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">Creator Workspace</p>
                  <p className="text-[11px] text-slate-600">Sign in to sync history &amp; exports</p>
                </div>
                <Link
                  href="/sign-in"
                  rel="nofollow"
                  onClick={closeMenu}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-bold transition-colors shrink-0"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>

          {/* Currency & Video Pack */}
          <div className="p-4 border-b border-slate-100 space-y-3">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <FaGlobe className="w-3 h-3 text-slate-500" aria-hidden="true" />
                  Display Currency
                </span>
                <span className="tabular-nums text-slate-700">
                  {symbol} {currency}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {COMPACT_CURRENCIES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setCurrency(code);
                      toast.info(`Currency set to ${CURRENCY_CONFIG[code].label}`);
                    }}
                    className={`py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      currency === code
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                toggleDrawer();
              }}
              aria-label={`Open Active Video Pack (${itemCount} items)`}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 text-xs font-bold text-slate-800 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <FaBoxOpen className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
                <span>Active Video Pack</span>
              </span>
              <span className="tabular-nums px-2 py-0.5 rounded-full bg-purple-700 text-white text-[10px] font-extrabold">
                {itemCount}
              </span>
            </button>
          </div>

          {/* Saved & Recent Quick Access */}
          <div className="p-4 max-h-60 overflow-y-auto space-y-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 inline-flex items-center gap-1.5">
                <FaStar className="w-3 h-3 text-amber-500" aria-hidden="true" />
                Saved Tools ({savedTools.length})
              </p>
              {savedTools.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Pin any tool using its save icon for quick access.
                </p>
              ) : (
                <ul className="space-y-1">
                  {savedTools.slice(0, 4).map((tool) => (
                    <li key={tool.slug} className="flex items-center justify-between gap-2">
                      <Link
                        href={`/tools/${tool.slug}`}
                        onClick={closeMenu}
                        className="text-xs font-semibold text-slate-700 hover:text-purple-700 truncate py-1"
                      >
                        {tool.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFavorite(tool.slug)}
                        aria-label={`Unpin ${tool.name}`}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      >
                        <FaTimes className="w-2.5 h-2.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {recentTools.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                    <FaClock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    Recent
                  </span>
                  <button
                    type="button"
                    onClick={clearRecents}
                    className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <ul className="space-y-1">
                  {recentTools.slice(0, 4).map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={`/tools/${tool.slug}`}
                        onClick={closeMenu}
                        className="block text-xs font-medium text-slate-600 hover:text-purple-700 truncate py-0.5"
                      >
                        {tool.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(HeaderUtilityMenu);
