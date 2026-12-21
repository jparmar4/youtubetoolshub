"use client";

import dynamic from "next/dynamic";

const ScrollToTop = dynamic(() => import("@/components/ui/ScrollToTop"), { ssr: false });
const ToastContainer = dynamic(() => import("@/components/ui/Toast"), { ssr: false });
const CookieConsent = dynamic(() => import("@/components/ui/CookieConsent"), { ssr: false });
const ExitIntentPopup = dynamic(() => import("@/components/ui/ExitIntentPopup"), { ssr: false });
// Manual StickyBottomAd retired: Auto Ads Anchor earned $1.85 Imp RPM at 87.33% viewability
// vs manual Dish02 at $0.45 Imp RPM / 44.19% viewability (4.1x gap). Letting Auto Ads Anchor
// own the bottom edge prevents overlap/bidding cannibalization. AD_SLOTS.BOTTOM_STICKY stays
// preserved in src/lib/adsense.ts.
const PWAInstallPrompt = dynamic(() => import("@/components/ui/PWAInstallPrompt"), { ssr: false });
const VideoPackDrawer = dynamic(() => import("@/components/video-pack/VideoPackDrawer"), { ssr: false });
const FloatingVideoPackPill = dynamic(() => import("@/components/video-pack/FloatingVideoPackPill"), { ssr: false });

export default function DeferredLayoutWidgets() {
  return (
    <>
      <ScrollToTop />
      <ToastContainer />
      <CookieConsent />
      <ExitIntentPopup />
      <PWAInstallPrompt />
      <FloatingVideoPackPill />
      <VideoPackDrawer />
    </>
  );
}

