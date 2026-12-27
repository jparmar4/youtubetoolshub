/**
 * AdSense Initialization Utility
 * ================================
 * Centralized helper for initializing Google AdSense ad units.
 *
 * Solves these common problems:
 * 1. Double-push errors when React re-renders or Strict Mode runs effects twice
 * 2. Race conditions where adsbygoogle.push() is called before the script loads
 * 3. Ads failing silently without any error tracking
 * 4. Multiple <ins> elements on the same page conflicting with each other
 * 5. Zero-size / display:none containers that AdSense refuses to fill
 *
 * Usage in ad components:
 *   import { initializeAd, AD_CLIENT, watchAdFill } from "@/lib/adsense";
 *
 *   useEffect(() => {
 *     const cleanup = initializeAd(containerRef.current, "my-ad-id");
 *     return cleanup;
 *   }, []);
 */

// ─── Constants ───────────────────────────────────────────────────────────────

/** Your AdSense publisher ID */
export const AD_CLIENT = "ca-pub-1328083083403070";

const PRODUCTION_AD_HOSTS = new Set([
  "www.youtubetoolshub.com",
  "youtubetoolshub.com",
]);

/**
 * Only load AdSense and push ad requests on real production hostnames.
 * Prevents localhost / 127.0.0.1 / preview servers from sending zero-coverage
 * test requests into AdSense reporting.
 */
export function isProductionAdHost(): boolean {
  if (typeof window === "undefined") return false;
  return PRODUCTION_AD_HOSTS.has(window.location.hostname.toLowerCase());
}

/**
 * Known ad slot IDs — create new slots in AdSense dashboard for each placement.
 *
 * IMPORTANT: Using unique slots per placement lets AdSense:
 * - Track performance per position (header vs in-article vs sticky)
 * - Optimize ad selection per placement
 * - Give you granular reporting to identify best/worst performers
 *
 * To create new slots:
 * 1. Go to AdSense → Ads → By ad unit → Create new ad unit
 * 2. Choose the format (display, in-article, multiplex, etc.)
 * 3. Copy the slot ID and add it here
 */
export const AD_SLOTS = {
  /** Top-of-page leaderboard / horizontal banner */
  HEADER: "2275881649",

  /** Fixed bottom anchor ad */
  BOTTOM_STICKY: "9962799978",

  /**
   * Horizontal display ad between content sections.
   * Rotate across slots so inventory diversity improves fill rate.
   */
  HORIZONTAL: ["8649718301", "7688425196"],

  /** Native in-article ad (blends with content) */
  IN_ARTICLE: ["7336636636", "6023554962", "3397391628", "2084309959"],

  /** Multiplex ad grid (related content style) */
  MULTIPLEX: "3104734850",

  /**
   * Non-sticky right sidebar placements — AdSense unit "dispsidebarverticle".
   * Use format=auto + data-full-width-responsive=true. Do not force 300x600 height.
   */
  SIDEBAR: "9242656079",

  /**
   * Sticky right-rail (HighRpmSidebar on blog/tool pages) — dedicated AdSense
   * unit "sidebar sticky" (4182033878). Split from SIDEBAR so AdSense reports
   * sticky vs static sidebar performance separately instead of one merged line.
   */
  STICKY_SIDEBAR: "4182033878",

  /** In-feed ad (between list items) */
  IN_FEED: "2197690717",
} as const;

/**
 * Native in-feed template key pairing with AD_SLOTS.IN_FEED (created as an
 * "In-Feed" unit in the AdSense dashboard). Layout keys are fluid-template
 * descriptors, not account-specific — this is Google's generic in-feed style.
 * Regenerate a custom style in the dashboard and swap the key here to restyle.
 */
export const IN_FEED_LAYOUT_KEY = "-6t+ed+2i-1n-4w";

export type AdSlotKey = keyof typeof AD_SLOTS;

// ─── Internal State ──────────────────────────────────────────────────────────

/** Track which ad containers have been initialized to prevent double-push */
const initializedAds = new Set<string>();

// ─── Script Detection ────────────────────────────────────────────────────────

/**
 * Check if the AdSense queue/script is available.
 * layout.tsx pre-initializes window.adsbygoogle before hydration, and
 * ConsentAnalytics loads adsbygoogle.js via next/script (afterInteractive).
 *
 * Note: `window.adsbygoogle = window.adsbygoogle || []` may exist before the
 * script finishes downloading; pushes still queue correctly in that case.
 */
function isAdSenseReady(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.adsbygoogle !== "undefined";
}

/**
 * Wait for AdSense script to be ready, then execute callback.
 * Times out after `maxWaitMs` to prevent indefinite waiting.
 */
function whenAdSenseReady(callback: () => void, maxWaitMs = 10000): () => void {
  let cancelled = false;
  let settled = false;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (intervalId != null) clearInterval(intervalId);
    if (timeoutId != null) clearTimeout(timeoutId);
    intervalId = null;
    timeoutId = null;
  };

  const tryInitialize = () => {
    if (cancelled || settled || !isAdSenseReady()) return;
    settled = true;
    cleanup();
    callback();
  };

  tryInitialize();
  if (!settled) {
    intervalId = setInterval(tryInitialize, 200);
    timeoutId = setTimeout(() => {
      if (settled || cancelled) return;
      cleanup();
      // A timeout is local to this placement. Do not permanently mark the
      // shared AdSense loader as failed: it may still arrive for later units.
      console.warn("[AdSense] Script did not load before this ad timed out.");
    }, maxWaitMs);
  }

  return () => {
    cancelled = true;
    cleanup();
  };
}

// ─── Fill detection ──────────────────────────────────────────────────────────

export type AdFillResult = "filled" | "unfilled" | "timeout";

export interface WatchAdFillOptions {
  /** Min height (px) to treat as filled. Default 20 */
  minHeight?: number;
  /** Max wait ms before timeout. Default 8000 */
  timeoutMs?: number;
  /** Poll interval ms. Default 400 */
  pollIntervalMs?: number;
}

/**
 * Watch an <ins.adsbygoogle> element until AdSense fills it, marks unfilled,
 * or we time out. Always returns a cleanup function.
 */
export function watchAdFill(
  insElement: Element,
  onResult: (result: AdFillResult) => void,
  options: WatchAdFillOptions = {},
): () => void {
  const { minHeight = 20, timeoutMs = 8000, pollIntervalMs = 400 } = options;
  let settled = false;
  let observer: MutationObserver | null = null;
  let pollId: ReturnType<typeof setInterval> | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const settle = (result: AdFillResult) => {
    if (settled) return;
    settled = true;
    cleanup();
    onResult(result);
  };

  const check = (): boolean => {
    const status = insElement.getAttribute("data-adsbygoogle-status");
    if (status === "unfilled") {
      settle("unfilled");
      return true;
    }

    const hasIframe = !!insElement.querySelector("iframe");
    if (hasIframe && (status === "done" || status === "loaded")) {
      settle("filled");
      return true;
    }

    const content = (insElement as HTMLElement).innerHTML?.trim() ?? "";
    if (!hasIframe && status !== "done" && status !== "loaded" && content.length === 0) {
      return false;
    }

    const rect = insElement.getBoundingClientRect();
    const tallEnough = rect.height >= minHeight || hasIframe;
    if (
      tallEnough &&
      (status === "done" || status === "loaded" || hasIframe || content.length > 0)
    ) {
      settle("filled");
      return true;
    }

    return false;
  };

  const cleanup = () => {
    observer?.disconnect();
    observer = null;
    if (pollId != null) {
      clearInterval(pollId);
      pollId = null;
    }
    if (timeoutId != null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  if (check()) return cleanup;

  observer = new MutationObserver(() => {
    check();
  });
  observer.observe(insElement, {
    attributes: true,
    attributeFilter: ["data-adsbygoogle-status", "style", "data-ad-status"],
    childList: true,
    subtree: true,
  });

  pollId = setInterval(() => {
    check();
  }, pollIntervalMs);

  timeoutId = setTimeout(() => {
    if (check()) return;
    // Final height check — slow inventory can still be "done" with content
    const status = insElement.getAttribute("data-adsbygoogle-status");
    const h = insElement.getBoundingClientRect().height;
    if (h >= minHeight && status !== "unfilled") {
      settle("filled");
    } else {
      settle("timeout");
    }
  }, timeoutMs);

  return cleanup;
}

/**
 * Measure whether an element has a usable width for AdSense.
 * AdSense will not serve to zero-width nodes.
 */
function hasUsableWidth(el: Element): boolean {
  if ((el as HTMLElement).offsetWidth > 0) return true;
  const rect = el.getBoundingClientRect();
  if (rect.width > 0) return true;
  // Fallback for off-screen measurement containers (fixed left:-9999px etc.)
  const style = window.getComputedStyle(el);
  const w = parseFloat(style.width);
  return Number.isFinite(w) && w > 0;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Initialize an ad unit within a container element.
 *
 * @param container - The DOM element containing the <ins class="adsbygoogle"> tag
 * @param adId - A unique identifier for this ad instance
 * @param options - Optional configuration
 * @returns Cleanup function to call on unmount
 */
export function initializeAd(
  container: HTMLElement | null,
  adId: string,
  options: {
    /** Delay before initializing (ms). Default: 50 */
    delay?: number;
    /** Maximum time to wait for AdSense script (ms). Default: 10000 */
    maxWait?: number;
    /** How many layout retries when width is 0. Default: 8 */
    sizeRetries?: number;
    /** Callback when ad fails to load */
    onError?: (error: unknown) => void;
    /** Callback when ad is successfully pushed */
    onLoad?: () => void;
  } = {},
): () => void {
  const {
    delay = 50,
    maxWait = 10000,
    sizeRetries = 8,
    onError,
    onLoad,
  } = options;

  if (typeof window === "undefined" || !isProductionAdHost()) return () => {};

  if (!container) {
    console.warn(`[AdSense] No container found for ad "${adId}"`);
    return () => {};
  }

  if (initializedAds.has(adId)) {
    return () => {};
  }

  let cancelled = false;
  const cleanupFns: Array<() => void> = [];

  const doInit = () => {
    if (cancelled) return;

    const insElement = container.querySelector("ins.adsbygoogle");

    if (!insElement) {
      console.warn(`[AdSense] No <ins> element found in container for ad "${adId}"`);
      return;
    }

    const status = insElement.getAttribute("data-adsbygoogle-status");
    if (status === "done" || status === "loaded") {
      initializedAds.add(adId);
      onLoad?.();
      return;
    }

    let attempts = 0;
    const tryPush = () => {
      if (cancelled) return;

      if (hasUsableWidth(insElement) || attempts >= sizeRetries) {
        pushAd(adId, onLoad, onError);
        return;
      }

      attempts += 1;
      requestAnimationFrame(tryPush);
    };

    tryPush();
  };

  const timerId = setTimeout(() => {
    if (cancelled) return;
    const cleanupWait = whenAdSenseReady(doInit, maxWait);
    cleanupFns.push(cleanupWait);
  }, delay);

  return () => {
    cancelled = true;
    clearTimeout(timerId);
    cleanupFns.forEach((fn) => fn());
  };
}

/**
 * Push an ad to AdSense.
 *
 * Use the documented empty payload. Lazy units do not mount their <ins> until
 * they are near the viewport, so this unit is the next available ad tag when
 * its request runs.
 */
function pushAd(
  adId: string,
  onLoad?: () => void,
  onError?: (error: unknown) => void,
): void {
  try {
    initializedAds.add(adId);

    (window.adsbygoogle = window.adsbygoogle || []).push({});

    onLoad?.();
  } catch (error) {
    initializedAds.delete(adId);
    console.error(`[AdSense] Failed to initialize ad "${adId}":`, error);
    onError?.(error);
  }
}

/**
 * Reset the initialization state for a specific ad.
 * Useful when navigating between pages in a SPA where
 * the same ad ID might need to be re-initialized.
 */
export function resetAd(adId: string): void {
  initializedAds.delete(adId);
}

/**
 * Reset all ad initialization states.
 * Useful on route changes in Next.js.
 */
export function resetAllAds(): void {
  initializedAds.clear();
}

/**
 * Check if an ad has been initialized.
 */
export function isAdInitialized(adId: string): boolean {
  return initializedAds.has(adId);
}

/**
 * Create an IntersectionObserver that initializes the ad only when
 * the container is about to enter the viewport.
 */
export function initializeAdOnView(
  container: HTMLElement | null,
  adId: string,
  options: {
    /** How far before the viewport to start loading. Default: "200px" */
    rootMargin?: string;
    /** Minimum visibility ratio to trigger. Default: 0 */
    threshold?: number;
    /** Ad initialization options */
    adOptions?: Parameters<typeof initializeAd>[2];
  } = {},
): () => void {
  if (typeof window === "undefined" || !container) return () => {};

  const { rootMargin = "400px", threshold = 0, adOptions } = options;

  if (!("IntersectionObserver" in window)) {
    return initializeAd(container, adId, adOptions);
  }

  let adCleanup: (() => void) | null = null;

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (entry && entry.isIntersecting) {
        adCleanup = initializeAd(container, adId, adOptions);
        observer.disconnect();
      }
    },
    {
      rootMargin,
      threshold,
    },
  );

  observer.observe(container);

  return () => {
    observer.disconnect();
    adCleanup?.();
  };
}

/**
 * Pick a horizontal slot by stable index (avoids Math.random SSR/hydration skew).
 */
export function pickHorizontalSlot(index = 0): string {
  const slots = AD_SLOTS.HORIZONTAL as readonly string[];
  return slots[Math.abs(index) % slots.length] ?? slots[0]!;
}

/**
 * Pick an in-article slot by stable index.
 */
export function pickInArticleSlot(index = 0): string {
  const slots = AD_SLOTS.IN_ARTICLE as readonly string[];
  return slots[Math.abs(index) % slots.length] ?? slots[0]!;
}

/**
 * Map tool categories or tool slugs to our 3 active verified blog-eligible
 * affiliate programs ONLY: 1of10, ElevenLabs, and vidIQ.
 */
export function getAffiliateToolForCategory(
  category?: string,
  toolSlug?: string,
): "vidiq" | "oneOfTen" | "elevenlabs" {
  if (toolSlug) {
    if (
      toolSlug.includes("outlier") ||
      toolSlug.includes("thumbnail") ||
      toolSlug.includes("ab-") ||
      toolSlug.includes("packaging")
    ) {
      return "oneOfTen";
    }
    if (toolSlug.includes("loudness") || toolSlug.includes("script")) {
      return "elevenlabs";
    }
    return "vidiq";
  }

  switch (category) {
    case "thumbnail-media":
      return "oneOfTen";
    case "seo-metadata":
    case "channel-growth":
    case "analytics-earnings":
    case "utilities":
    case "utility-fun":
    default:
      return "vidiq";
  }
}
