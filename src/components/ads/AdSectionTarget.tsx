import React from "react";

/**
 * AdSense content-boundary helpers:
 * - `AdSectionPrioritize` renders children directly (no extra wrapper bloat).
 * - `AdSectionIgnore` applies Google AdSense's official `google-anno-skip`
 *   class so Auto Ads "Ad Intents" never inject blue pills or underlined ad
 *   links inside hero headlines, navigation, tool controls, Quick Answers,
 *   or checkout/pricing funnels while keeping legitimate display units active.
 */
export function AdSectionPrioritize({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function AdSectionIgnore({ children }: { children: React.ReactNode }) {
  return <div className="google-anno-skip">{children}</div>;
}
