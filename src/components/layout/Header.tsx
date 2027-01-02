"use client";

import { useState, useCallback, useEffect, memo, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { FaBars, FaTimes, FaYoutube, FaSearch, FaChevronDown } from "react-icons/fa";
import { siteConfig } from "@/config/site";
import { toolMeta } from "@/config/tool-meta";
import HeaderUtilityMenu from "@/components/layout/HeaderUtilityMenu";
import ThemeToggle from "@/components/ui/ThemeToggle";
import UserMenu from "@/components/auth/UserMenu";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import { NavLink } from "@/components/layout/NavLinks";
import { useScrolled } from "@/hooks/useScrolled";

const CommandPalette = dynamic(() => import("@/components/layout/CommandPalette"), {
  ssr: false,
});
const HeaderMegaMenu = dynamic(() => import("@/components/layout/HeaderMegaMenu"), {
  ssr: false,
});
const MobileDrawer = dynamic(() => import("@/components/layout/MobileDrawer"), {
  ssr: false,
});

function Header() {
  const pathname = usePathname();
  const scrolled = useScrolled(12);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const megaMenuTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const megaMenuOpenTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const megaMenuOpenedByHoverAtRef = useRef<number>(0);
  const isMegaMenuPinnedRef = useRef<boolean>(false);
  const toolsTriggerRef = useRef<HTMLButtonElement>(null);
  const megaPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    // Mobile drawer search button closes itself and opens the palette.
    const openPalette = () => setIsCommandOpen(true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("open-command-palette", openPalette);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("open-command-palette", openPalette);
    };
  }, []);

  const cancelMegaMenuTimeout = useCallback(() => {
    if (megaMenuTimeoutRef.current) {
      clearTimeout(megaMenuTimeoutRef.current);
      megaMenuTimeoutRef.current = null;
    }
    if (megaMenuOpenTimeoutRef.current) {
      clearTimeout(megaMenuOpenTimeoutRef.current);
      megaMenuOpenTimeoutRef.current = null;
    }
  }, []);

  const handleMegaMenuAreaEnter = useCallback(() => {
    if (megaMenuTimeoutRef.current) {
      clearTimeout(megaMenuTimeoutRef.current);
      megaMenuTimeoutRef.current = null;
    }
    if (isMegaMenuOpen || megaMenuOpenTimeoutRef.current) return;
    megaMenuOpenTimeoutRef.current = setTimeout(() => {
      megaMenuOpenTimeoutRef.current = null;
      isMegaMenuPinnedRef.current = false;
      megaMenuOpenedByHoverAtRef.current = Date.now();
      setIsMegaMenuOpen(true);
    }, 130);
  }, [isMegaMenuOpen]);

  const handleMegaMenuAreaLeave = useCallback(() => {
    if (megaMenuOpenTimeoutRef.current) {
      clearTimeout(megaMenuOpenTimeoutRef.current);
      megaMenuOpenTimeoutRef.current = null;
    }
    // Keep the menu open when explicitly pinned via click until outside click / Escape / toggle.
    if (isMegaMenuPinnedRef.current) return;
    megaMenuTimeoutRef.current = setTimeout(() => {
      setIsMegaMenuOpen(false);
    }, 260);
  }, []);

  const handleToolsTriggerClick = useCallback(() => {
    cancelMegaMenuTimeout();
    setIsMegaMenuOpen((prev) => {
      if (!prev) {
        isMegaMenuPinnedRef.current = true;
        megaMenuOpenedByHoverAtRef.current = 0;
        return true;
      }
      // If hover just auto-opened the menu right before the user clicked,
      // pin it open instead of unexpectedly closing on their click.
      if (
        !isMegaMenuPinnedRef.current &&
        megaMenuOpenedByHoverAtRef.current &&
        Date.now() - megaMenuOpenedByHoverAtRef.current < 650
      ) {
        isMegaMenuPinnedRef.current = true;
        megaMenuOpenedByHoverAtRef.current = 0;
        return true;
      }
      isMegaMenuPinnedRef.current = false;
      megaMenuOpenedByHoverAtRef.current = 0;
      return false;
    });
  }, [cancelMegaMenuTimeout]);

  useEffect(() => {
    return () => cancelMegaMenuTimeout();
  }, [cancelMegaMenuTimeout]);

  const toggleMenu = useCallback(() => {
    setIsMenuOpen((prev) => !prev);
  }, []);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const closeMegaMenu = useCallback(() => {
    cancelMegaMenuTimeout();
    isMegaMenuPinnedRef.current = false;
    megaMenuOpenedByHoverAtRef.current = 0;
    setIsMegaMenuOpen(false);
  }, [cancelMegaMenuTimeout]);

  // Close mega menu when clicking anywhere outside the trigger button or panel.
  useEffect(() => {
    if (!isMegaMenuOpen) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (toolsTriggerRef.current?.contains(target)) return;
      if (megaPanelRef.current?.contains(target)) return;
      closeMegaMenu();
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isMegaMenuOpen, closeMegaMenu]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (isMenuOpen) return;
      if (isMegaMenuOpen) {
        closeMegaMenu();
        toolsTriggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen, isMegaMenuOpen, closeMegaMenu]);

  useEffect(() => {
    if (!isMegaMenuOpen) {
      isMegaMenuPinnedRef.current = false;
      megaMenuOpenedByHoverAtRef.current = 0;
    }
  }, [isMegaMenuOpen]);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (isMegaMenuOpen) {
      setIsMegaMenuOpen(false);
    }
    if (isMenuOpen) setIsMenuOpen(false);
  }

  if (pathname?.startsWith("/embed")) {
    return null;
  }

  return (
    <>
      {/* Announcement bar scrolls away with the page — only the nav bar pins. */}
      <AnnouncementBar />

      {/* Backdrop renders only when mega-menu is active to save mobile compositor overhead */}
      {isMegaMenuOpen && (
        <div
          aria-hidden="true"
          onClick={closeMegaMenu}
          className="fixed inset-0 z-40 bg-slate-950/25"
        />
      )}

      <div className="sticky top-0 z-50">
        <header className="relative">
          <div className="relative z-50">
            <div className="h-[2px] w-full bg-purple-700" />

            <div
              className={`transition-colors duration-200 border-b ${
                scrolled
                  ? "bg-white/98 border-slate-200 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.16)]"
                  : "bg-white/95 border-slate-200/90 shadow-[0_4px_18px_-10px_rgba(15,23,42,0.06)]"
              }`}
            >
              <nav className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8" aria-label="Main navigation">
                <div className="flex items-center justify-between gap-1.5 sm:gap-4 h-14 sm:h-16 min-w-0">
                  {/* 1. Brand Lockup */}
                  <div className="min-w-0 flex items-center">
                    <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 whitespace-nowrap">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900 group-hover:bg-purple-700 flex items-center justify-center text-white shadow-sm transition-colors duration-200 shrink-0">
                        <FaYoutube className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-extrabold text-[15px] sm:text-[17px] text-slate-950 tracking-tight group-hover:text-purple-700 transition-colors leading-tight font-heading truncate">
                          {siteConfig.name}
                        </span>
                        <span className="hidden xl:inline-block text-[11px] font-medium text-slate-600 leading-tight">
                          {toolMeta.length} Free Creator Tools
                        </span>
                      </div>
                    </Link>
                  </div>

                  {/* 2. Streamlined 5-Item Primary Navigation (Desktop) */}
                  <div className="hidden lg:flex items-center self-stretch gap-1 shrink-0">
                    <div
                      className="relative flex items-center self-stretch"
                      onMouseEnter={handleMegaMenuAreaEnter}
                      onMouseLeave={handleMegaMenuAreaLeave}
                    >
                      <button
                        type="button"
                        ref={toolsTriggerRef}
                        onClick={handleToolsTriggerClick}
                        className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                          isMegaMenuOpen || pathname?.startsWith("/tools")
                            ? "bg-purple-50 text-purple-900 border-purple-200"
                            : "text-slate-700 hover:text-slate-950 hover:bg-slate-100/80 border-transparent"
                        }`}
                        aria-expanded={isMegaMenuOpen}
                        aria-haspopup="true"
                        aria-controls="header-tools-megamenu"
                      >
                        <span>Tools</span>
                        <span className="tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-purple-700 text-white leading-none">
                          {toolMeta.length}
                        </span>
                        <FaChevronDown
                          aria-hidden="true"
                          className={`w-2.5 h-2.5 text-slate-500 transition-transform duration-200 ${
                            isMegaMenuOpen ? "rotate-180 text-purple-700" : ""
                          }`}
                        />
                      </button>
                    </div>

                    <NavLink
                      href="/tools/analytics-tools"
                      isActive={Boolean(
                        pathname === "/tools/analytics-tools" ||
                          pathname?.includes("earnings") ||
                          pathname?.includes("tax") ||
                          pathname?.includes("sponsorship") ||
                          pathname?.includes("valuation"),
                      )}
                    >
                      Creator Finance
                    </NavLink>

                    <NavLink
                      href="/resources/youtube-cpm-rates"
                      isActive={Boolean(pathname?.includes("cpm"))}
                    >
                      CPM Rates
                    </NavLink>

                    <NavLink
                      href="/blog"
                      isActive={Boolean(pathname?.startsWith("/blog"))}
                    >
                      Blog
                    </NavLink>

                    <NavLink
                      href="/pricing"
                      isActive={pathname === "/pricing"}
                    >
                      Pricing
                    </NavLink>
                  </div>

                  {/* 3. Right Utilities Cluster (Compact Search + Workspace + Sign In / Account) */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsCommandOpen(true)}
                      aria-label="Search tools"
                      className="w-10 h-10 sm:w-36 sm:h-9 xl:w-44 inline-flex items-center justify-center sm:justify-start gap-2 sm:px-3 rounded-full bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors cursor-pointer shadow-2xs group shrink-0"
                    >
                      <FaSearch aria-hidden="true" className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-slate-600 group-hover:text-purple-700 transition-colors shrink-0" />
                      <span className="sr-only sm:not-sr-only sm:inline truncate text-slate-600 text-left flex-1">
                        Search tools
                      </span>
                      <kbd aria-hidden="true" className="hidden xl:inline-flex items-center text-[11px] font-bold text-slate-600 bg-white border border-slate-200 px-1.5 py-0.5 rounded shrink-0">
                        ⌘K
                      </kbd>
                    </button>

                    <div className="hidden sm:inline-flex">
                      <ThemeToggle compact />
                    </div>

                    <HeaderUtilityMenu />

                    <UserMenu />

                    <button
                      type="button"
                      onClick={toggleMenu}
                      className="lg:hidden w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-full bg-white text-slate-700 hover:bg-slate-100 transition-colors border border-slate-200 shadow-2xs shrink-0 cursor-pointer"
                      aria-label="Toggle menu"
                      aria-expanded={isMenuOpen}
                      aria-controls="mobile-nav-drawer"
                    >
                      {isMenuOpen ? <FaTimes className="w-3.5 h-3.5" /> : <FaBars className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </nav>
            </div>
          </div>

          {/* Mega menu — CSS transition-opacity & transition-transform */}
          <div
            id="header-tools-megamenu"
            ref={megaPanelRef}
            aria-hidden={!isMegaMenuOpen}
            className={`absolute inset-x-0 top-full z-40 transition-[opacity,transform] duration-200 ease-out origin-top ${
              isMegaMenuOpen
                ? "opacity-100 translate-y-0 scale-100 visible pointer-events-auto"
                : "opacity-0 -translate-y-2 scale-[0.985] invisible pointer-events-none"
            }`}
          >
            {isMegaMenuOpen && (
              <HeaderMegaMenu
                onClose={closeMegaMenu}
                onMouseEnter={handleMegaMenuAreaEnter}
                onMouseLeave={handleMegaMenuAreaLeave}
              />
            )}
          </div>
        </header>
      </div>

      {/* Mobile slide-over drawer — lazy-loaded on first open */}
      {isMenuOpen && <MobileDrawer open={isMenuOpen} onClose={closeMenu} />}

      {isCommandOpen && (
        <CommandPalette
          isOpen={isCommandOpen}
          onClose={() => setIsCommandOpen(false)}
        />
      )}
    </>
  );
}

export default memo(Header);
