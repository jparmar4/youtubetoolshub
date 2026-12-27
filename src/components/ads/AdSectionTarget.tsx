import React from "react";

/**
 * Legacy wrapper retained for import compatibility across tool and pillar pages.
 * Google retired `google_ad_section_start/end` years ago, and placing comments
 * inside separate `<div className="contents">` nodes added empty DOM wrappers
 * without enclosing sibling content, so these now render children directly.
 */
export function AdSectionPrioritize({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function AdSectionIgnore({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
