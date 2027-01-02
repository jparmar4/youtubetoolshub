// Lightweight YouTube watch-page companion bar (Manifest V3, zero OAuth, zero background tracking)
(() => {
  const BASE = "https://www.youtubetoolshub.com";
  const BAR_ID = "yth-watch-companion-bar";

  function extractCurrentVideoId() {
    try {
      const u = new URL(window.location.href);
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "shorts" && parts[1] && /^[\w-]{11}$/.test(parts[1])) {
        return parts[1];
      }
    } catch {
      return null;
    }
    return null;
  }

  function buildBar(videoId) {
    const bar = document.createElement("div");
    bar.id = BAR_ID;
    bar.dataset.videoId = videoId;
    bar.style.cssText =
      "display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 12px;padding:10px 14px;border-radius:14px;background:linear-gradient(135deg,#1e1b4b,#3b0764);border:1px solid rgba(196,181,253,0.35);color:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:12px;box-shadow:0 6px 18px rgba(15,23,42,0.2);";

    const brand = document.createElement("span");
    brand.textContent = "YT Tools Hub";
    brand.style.cssText =
      "font-weight:800;letter-spacing:0.02em;color:#e9d5ff;margin-right:4px;";
    bar.appendChild(brand);

    const actions = [
      { label: "Video X-Ray", href: `${BASE}/watch?v=${videoId}`, primary: true },
      { label: "Critique Thumb", href: `${BASE}/tools/thumbnail-critique?v=${videoId}` },
      { label: "Tags", href: `${BASE}/tools/youtube-tag-extractor?v=${videoId}` },
      { label: "Transcript", href: `${BASE}/tools/youtube-transcript-downloader?v=${videoId}` },
      { label: "AI Summary", href: `${BASE}/tools/youtube-video-summary-generator?v=${videoId}` },
    ];

    for (const item of actions) {
      const a = document.createElement("a");
      a.href = item.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.label;
      a.style.cssText = item.primary
        ? "padding:5px 11px;border-radius:999px;background:#8b5cf6;color:#fff;font-weight:700;text-decoration:none;"
        : "padding:5px 10px;border-radius:999px;background:rgba(255,255,255,0.12);color:#f8fafc;font-weight:600;text-decoration:none;";
      bar.appendChild(a);
    }

    return bar;
  }

  function mountCompanion() {
    const videoId = extractCurrentVideoId();
    const existing = document.getElementById(BAR_ID);
    if (!videoId) {
      if (existing) existing.remove();
      return;
    }
    if (existing && existing.dataset.videoId === videoId) return;
    if (existing) existing.remove();

    const anchor =
      document.querySelector("ytd-watch-metadata #above-the-fold") ||
      document.querySelector("#below ytd-watch-metadata") ||
      document.querySelector("#title.ytd-watch-metadata");
    if (!anchor || !anchor.parentElement) return;

    anchor.parentElement.insertBefore(buildBar(videoId), anchor);
  }

  let lastUrl = window.location.href;
  const observer = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
    }
    mountCompanion();
  });

  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("yt-navigate-finish", mountCompanion);
  mountCompanion();
})();
