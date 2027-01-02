"use client";

import { useEffect, useRef, useState } from "react";
import { FaBolt, FaBookmark, FaCheck, FaCopy, FaShieldAlt } from "react-icons/fa";

const BOOKMARKLET_CODE =
  "javascript:(function(){var u=location.href,h=location.hostname;if(!/youtube\\.com|youtu\\.be/i.test(h)){window.open('https://www.youtubetoolshub.com/watch','_blank');return;}var m=u.match(/(?:v=|\\/shorts\\/|youtu\\.be\\/|\\/embed\\/)([A-Za-z0-9_-]{11})/);if(m){window.open('https://www.youtubetoolshub.com/watch?v='+encodeURIComponent(m[1]),'_blank');return;}var c=u.match(/youtube\\.com\\/(@[^/?#]+|channel\\/UC[A-Za-z0-9_-]+)/i);if(c){window.open('https://www.youtubetoolshub.com/tools/channel-outlier-scanner?handle='+encodeURIComponent(c[1]),'_blank');return;}window.open('https://www.youtubetoolshub.com/watch','_blank');})();";

export default function WatchBookmarkletCard() {
  const dragRef = useRef<HTMLAnchorElement>(null);
  const [copied, setCopied] = useState(false);

  // Set bookmarklet href imperatively to avoid React's javascript: URL warning
  useEffect(() => {
    const el = dragRef.current;
    if (el) {
      el.setAttribute("href", BOOKMARKLET_CODE);
    }
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(BOOKMARKLET_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* ignore clipboard error */
    }
  };

  return (
    <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-r from-purple-50 via-white to-indigo-50 p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-purple-700">
            <FaShieldAlt className="w-3 h-3" aria-hidden="true" />
            <span>Zero-Extension 1-Click Workflow</span>
          </div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 font-outfit">
            Drag &ldquo;X-Ray This Video&rdquo; to Your Bookmarks Bar
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Get VidIQ/TubeBuddy 1-click speed without Chrome extension permissions or Google OAuth. Click the bookmark while watching any YouTube video or <code className="font-mono">@handle</code> channel to open Video X-Ray or Outlier Scanner instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            ref={dragRef}
            href="#bookmarklet"
            onClick={(e) => e.preventDefault()}
            draggable
            title="Drag this button up to your browser bookmarks bar"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white text-xs font-extrabold shadow-md shadow-purple-500/20 cursor-grab active:cursor-grabbing whitespace-nowrap"
          >
            <FaBookmark className="w-3 h-3" aria-hidden="true" />
            <FaBolt className="w-3 h-3 text-amber-300" aria-hidden="true" />
            <span>X-Ray This Video</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <FaCheck className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                <span>Copied Code</span>
              </>
            ) : (
              <>
                <FaCopy className="w-3 h-3 text-slate-500" aria-hidden="true" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
