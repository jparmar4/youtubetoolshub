import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit, getRequestIp } from "@/lib/rate-limit";
import { verifyOrigin } from "@/lib/verifyOrigin";

/**
 * Quota-free live YouTube Autocomplete Suggestions proxy.
 * Uses YouTube's public search suggest endpoint (ds=yt) with IP rate-limiting
 * and 1-hour edge caching so Keyword Difficulty & Tag Generator show real viewer searches.
 */
export async function GET(req: NextRequest) {
  const originCheck = verifyOrigin(req);
  if (!originCheck.allowed) {
    return originCheck.response;
  }

  const ip = getRequestIp(req.headers);
  const rl = enforceRateLimit(`yt-suggest:${ip}`, 60, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many autocomplete requests. Please wait a bit." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  if (q.length < 2) {
    return NextResponse.json(
      { success: true, query: q, suggestions: [] },
      { status: 200 },
    );
  }

  try {
    const upstreamUrl = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=en&q=${encodeURIComponent(q)}`;
    const resp = await fetch(upstreamUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 3600 },
    });

    if (!resp.ok) {
      return NextResponse.json(
        { success: false, query: q, suggestions: [] },
        { status: 200 },
      );
    }

    const raw = (await resp.json()) as unknown;
    const rawList =
      Array.isArray(raw) && Array.isArray(raw[1]) ? (raw[1] as unknown[]) : [];
    const seen = new Set<string>([q.toLowerCase()]);
    const suggestions: string[] = [];

    for (const item of rawList) {
      if (typeof item !== "string") continue;
      const clean = item.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      suggestions.push(clean);
      if (suggestions.length >= 12) break;
    }

    return NextResponse.json(
      { success: true, query: q, suggestions },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { success: false, query: q, suggestions: [] },
      { status: 200 },
    );
  }
}
