"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type StudioThemeMode = "light" | "dark" | "system";
export type ResolvedStudioTheme = "light" | "dark";

const STORAGE_KEY = "yt_studio_theme";

interface ThemeContextValue {
  theme: StudioThemeMode;
  resolvedTheme: ResolvedStudioTheme;
  setTheme: (mode: StudioThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

function getSystemTheme(): ResolvedStudioTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDocument(mode: StudioThemeMode, resolved: ResolvedStudioTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") {
    root.dataset.theme = "dark";
    root.classList.add("dark");
  } else {
    root.dataset.theme = "light";
    root.classList.remove("dark");
  }

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = mode === "system" ? "light dark" : resolved;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Always initialize to "light" during SSR & initial hydration so React 19
  // never hits a hydration mismatch (#418); the inline <head> script already
  // applied the persisted visual class before first paint (zero FOUC).
  const [theme, setThemeState] = useState<StudioThemeMode>("light");
  const [systemTheme, setSystemTheme] = useState<ResolvedStudioTheme>("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncFromStorage = () => {
      let stored: StudioThemeMode = "light";
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === "dark" || raw === "light" || raw === "system") {
          stored = raw;
        }
      } catch {
        // Storage unavailable in private browsing or restricted iframe
      }
      const sys: ResolvedStudioTheme = media.matches ? "dark" : "light";
      const nextResolved: ResolvedStudioTheme = stored === "system" ? sys : stored;
      setSystemTheme(sys);
      setThemeState(stored);
      applyThemeToDocument(stored, nextResolved);
    };

    syncFromStorage();

    const onMediaChange = (event: MediaQueryListEvent) => {
      const nextSys: ResolvedStudioTheme = event.matches ? "dark" : "light";
      setSystemTheme(nextSys);
      setThemeState((current) => {
        if (current === "system") {
          applyThemeToDocument("system", nextSys);
        }
        return current;
      });
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        syncFromStorage();
      }
    };

    media.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const resolvedTheme: ResolvedStudioTheme =
    theme === "system" ? systemTheme : theme;

  const setTheme = useCallback((nextMode: StudioThemeMode) => {
    const nextResolved: ResolvedStudioTheme =
      nextMode === "system" ? getSystemTheme() : nextMode;
    setThemeState(nextMode);
    applyThemeToDocument(nextMode, nextResolved);
    try {
      if (nextMode === "light") {
        localStorage.setItem(STORAGE_KEY, "light");
      } else {
        localStorage.setItem(STORAGE_KEY, nextMode);
      }
    } catch {
      // Still applied in DOM even if storage throws
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    }),
    [theme, resolvedTheme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useStudioTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
