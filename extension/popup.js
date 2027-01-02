const BASE_URL = "https://www.youtubetoolshub.com";

function parseYouTubeTarget(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      if (id && /^[\w-]{11}$/.test(id)) return { videoId: id, handle: null };
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "studio.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return { videoId: v, handle: null };

      const parts = parsed.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "live" || parts[0] === "embed") && parts[1] && /^[\w-]{11}$/.test(parts[1])) {
        return { videoId: parts[1], handle: null };
      }
      if (parts[0] && parts[0].startsWith("@")) {
        return { videoId: null, handle: parts[0] };
      }
      if (parts[0] === "channel" && parts[1]) {
        return { videoId: null, handle: parts[1] };
      }
    }
  } catch {
    return null;
  }
  return null;
}

document.addEventListener("DOMContentLoaded", () => {
  const contextCard = document.getElementById("context-card");
  const emptyCard = document.getElementById("empty-card");
  const thumbWrap = document.getElementById("thumb-wrap");
  const thumbImg = document.getElementById("thumb-img");
  const detectedLabel = document.getElementById("detected-label");
  const copyBtn = document.getElementById("copy-url-btn");

  if (!chrome?.tabs?.query) return;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs && tabs[0];
    const tabUrl = activeTab && activeTab.url ? activeTab.url : "";
    const parsed = parseYouTubeTarget(tabUrl);
    if (!parsed) return;

    emptyCard.classList.add("hidden");
    contextCard.classList.remove("hidden");

    const setHref = (id, url) => {
      const el = document.getElementById(id);
      if (el) el.href = url;
    };

    if (parsed.videoId) {
      const vid = encodeURIComponent(parsed.videoId);
      detectedLabel.textContent = `Video ID: ${parsed.videoId}`;
      thumbWrap.classList.remove("hidden");
      thumbImg.src = `https://i.ytimg.com/vi/${parsed.videoId}/maxresdefault.jpg`;
      thumbImg.onerror = () => {
        thumbImg.onerror = null;
        thumbImg.src = `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`;
      };

      setHref("link-xray", `${BASE_URL}/watch?v=${vid}`);
      setHref("link-critique", `${BASE_URL}/tools/thumbnail-critique?v=${vid}`);
      setHref("link-tags", `${BASE_URL}/tools/youtube-tag-extractor?v=${vid}`);
      setHref("link-transcript", `${BASE_URL}/tools/youtube-transcript-downloader?v=${vid}`);
      setHref("link-monetization", `${BASE_URL}/tools/youtube-monetization-checker`);
    } else if (parsed.handle) {
      detectedLabel.textContent = `Channel: ${parsed.handle}`;
      setHref("link-xray", `${BASE_URL}/tools/channel-outlier-scanner?handle=${encodeURIComponent(parsed.handle)}`);
    }

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(tabUrl);
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = "Copy URL";
        }, 1600);
      } catch {
        copyBtn.textContent = "Copy failed";
      }
    });
  });
});
