export interface ToolCompletedEventParams {
  tool_slug: string;
  country?: string;
}

export interface ResultCardSharedEventParams {
  tool_slug: string;
  method?: "png_download" | "copy_link";
}

function getGtag(): ((...args: unknown[]) => void) | undefined {
  if (typeof window === "undefined") return undefined;
  const candidate = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  return typeof candidate === "function" ? candidate : undefined;
}

/**
 * Safely dispatches a GA4 gtag event, no-oping during SSR, tests, or when
 * gtag has not initialized.
 */
export function trackGtagEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>,
): void {
  const gtagFn = getGtag();
  if (!gtagFn) return;

  const cleanParams = params
    ? Object.fromEntries(
        Object.entries(params).filter(
          ([, value]) => value !== undefined && value !== "",
        ),
      )
    : undefined;

  gtagFn("event", eventName, cleanParams);
}

/** Fires GA4 `tool_completed` telemetry when a user completes a calculator workflow. */
export function trackToolCompleted({
  tool_slug,
  country,
}: ToolCompletedEventParams): void {
  trackGtagEvent("tool_completed", {
    tool_slug,
    ...(country ? { country } : {}),
  });
}

/** Fires GA4 `result_card_shared` when a user downloads a PNG card or copies a share link. */
export function trackResultCardShared({
  tool_slug,
  method,
}: ResultCardSharedEventParams): void {
  trackGtagEvent("result_card_shared", {
    tool_slug,
    ...(method ? { method } : {}),
  });
}
