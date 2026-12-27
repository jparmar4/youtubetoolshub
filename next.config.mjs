/** @type {import('next').NextConfig} */
const nextConfig = {
  // Output standalone for Hostinger Node.js deployment
  output: "standalone",

  // Enable React Strict Mode for better development
  reactStrictMode: true,

  // Optimize images
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        // Replicate AI image generation CDN (generate-image route) — image
        // URLs use per-prediction subdomains like pbxt.replicate.delivery.
        protocol: "https",
        hostname: "**.replicate.delivery",
      },
      {
        // Demo-mode placeholder images returned by generate-image, which get
        // persisted to tool history and re-rendered through next/image.
        protocol: "https",
        hostname: "placehold.co",
      },
      {
        // Official YouTube channel avatar CDNs (Channel ID Finder & Sub Counter)
        protocol: "https",
        hostname: "yt3.ggpht.com",
      },
      {
        protocol: "https",
        hostname: "yt3.googleusercontent.com",
      },
    ],
  },

  // Enable compression
  compress: true,

  // Optimize production builds
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },

  // Experimental features for better performance
  experimental: {
    optimizePackageImports: ["react-icons", "framer-motion"],
    // Limit build worker threads to prevent EAGAIN crashes on constrained hosting (Hostinger).
    // Next.js defaults to os.cpus().length which exceeds ulimits on VPS/shared plans.
    cpus: 2,
  },

  // Headers for caching, security, SEO, and AI crawler optimization
  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    const createCdnCacheHeaders = (edgeSeconds, swrSeconds = 604800, sieSeconds = 604800) => {
      const cdnEdgeSeconds = Math.max(edgeSeconds * 4, 14400);
      return [
        {
          key: "Cache-Control",
          value: `public, s-maxage=${edgeSeconds}, stale-while-revalidate=${swrSeconds}`,
        },
        {
          key: "CDN-Cache-Control",
          value: `public, max-age=${cdnEdgeSeconds}, stale-while-revalidate=${swrSeconds}, stale-if-error=${sieSeconds}`,
        },
        {
          key: "Cloudflare-CDN-Cache-Control",
          value: `public, max-age=${cdnEdgeSeconds}, stale-while-revalidate=${swrSeconds}, stale-if-error=${sieSeconds}`,
        },
        {
          key: "Vary",
          value: "Accept",
        },
      ];
    };
    const noStoreHeaders = [
      {
        key: "Cache-Control",
        value: "private, no-store, no-cache, must-revalidate",
      },
      {
        key: "CDN-Cache-Control",
        value: "no-store",
      },
      {
        key: "Cloudflare-CDN-Cache-Control",
        value: "no-store",
      },
    ];
    const imageRouteCacheHeaders = [
      {
        key: "Cache-Control",
        value: "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
      {
        key: "CDN-Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
      },
      {
        key: "Cloudflare-CDN-Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
      },
    ];
    return [
      // ─── Content-hashed Next static assets: aggressive immutable caching (prod only) ───
      // Scope immutable 1yr to /_next/static in production only — in `next dev`,
      // unhashed chunk names are reused and immutable caching breaks hot reload.
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
                {
                  key: "Cloudflare-CDN-Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
                {
                  key: "Access-Control-Allow-Origin",
                  value: "*",
                },
              ],
            },
          ]
        : []),
      // Dynamic app icon & webmanifest routes (extensionless; prevent max-age=0 repeated fetches)
      ...[
        "/icon",
        "/apple-icon",
        "/manifest.webmanifest",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=604800, stale-if-error=604800",
          },
        ],
      })),
      // ─── Static public scripts (e.g., WebMCP browser registry): cache at edge ───
      {
        source: "/webmcp-registry.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
      // Fonts & other public static files: 24h TTL + 7d edge SWR/SIE for global Tier-1 POPs
      {
        source: "/:path*.(svg|jpg|jpeg|png|webp|avif|ico|woff|woff2|ttf|eot)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },


      // ─── Global security + SEO headers (all routes) ───
      {
        source: "/:path*",
        headers: [
          // DNS & connection optimization
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          // Prevent MIME-type sniffing attacks
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // Prevent clickjacking (allow only same-origin framing)
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          // HSTS: Force HTTPS for 1 year (critical for SEO trust signal)
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          // Referrer Policy: Send full URL on same-origin, origin-only cross-origin
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // Permissions Policy: Disable unused browser APIs for security score
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()"
          },
          // Cross-Origin policies for embedding security
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "cross-origin",
          },
          // Content-Security-Policy: Comprehensive for AdSense + Analytics + Clarity
          // AdSense requires many Google subdomains (including regional adservice.google.<ccTLD>
          // identity scripts, *.adtrafficquality.google, and *.2mdn.net brand creatives).
          // Missing domains cause unfilled slots or non-personalized low-CPC fallback bids.
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // unsafe-eval removed (audit): production Next + AdSense do not need eval.
              // Allowed only in non-production (`next dev`) so webpack HMR / hydration works.
              `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://*.googlesyndication.com https://*.googleadservices.com https://*.google.com https://*.googletagmanager.com https://*.google-analytics.com https://*.doubleclick.net https://*.2mdn.net https://*.gstatic.com https://adservice.google.com https://adservice.google.co.uk https://adservice.google.ca https://adservice.google.com.au https://adservice.google.de https://adservice.google.fr https://adservice.google.nl https://adservice.google.es https://adservice.google.it https://adservice.google.co.jp https://adservice.google.co.in https://adservice.google.com.br https://adservice.google.gr https://adservice.google.com.vn https://adservice.google.ch https://adservice.google.se https://adservice.google.no https://adservice.google.ie https://adservice.google.co.nz https://adservice.google.com.sg https://adservice.google.com.mx https://adservice.google.pl https://adservice.google.co.kr https://adservice.google.ae https://adservice.google.com.eg https://adservice.google.com.qa https://adservice.google.com.kw https://adservice.google.com.sa https://adservice.google.co.id https://adservice.google.com.pk https://adservice.google.com.bd https://adservice.google.co.za https://adservice.google.at https://adservice.google.be https://adservice.google.dk https://adservice.google.fi https://adservice.google.pt https://adservice.google.cz https://adservice.google.hu https://adservice.google.com.tr https://adservice.google.com.hk https://adservice.google.com.tw https://adservice.google.com.my https://adservice.google.com.ph https://adservice.google.co.il https://adservice.google.co.th https://adservice.google.com.ar https://adservice.google.com.co https://adservice.google.cl https://adservice.google.com.pe https://adservice.google.ro https://adservice.google.bg https://adservice.google.hr https://adservice.google.si https://adservice.google.sk https://adservice.google.lt https://adservice.google.lv https://adservice.google.ee https://adservice.google.is https://adservice.google.lu https://adservice.google.com.mt https://adservice.google.com.cy https://adservice.google.com.ng https://adservice.google.co.ke https://adservice.google.com.ua https://adservice.google.kz https://adservice.google.com.uy https://adservice.google.com.ec https://adservice.google.co.cr https://adservice.google.lk https://adservice.google.com.np https://adservice.google.com.om https://adservice.google.com.bh https://adservice.google.com.lb https://adservice.google.jo https://adservice.google.com.gh https://adservice.google.co.ma https://www.googletagservices.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://cdn.ampproject.org https://www.clarity.ms https://*.clarity.ms https://scripts.clarity.ms https://static.cloudflareinsights.com https://checkout.razorpay.com https://*.razorpay.com https://grow.me https://*.grow.me https://*.mediavine.com https://*.scriptwrapper.com https://*.uidapi.com`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.googlesyndication.com https://*.doubleclick.net https://*.gstatic.com https://fundingchoicesmessages.google.com https://grow.me https://*.grow.me https://*.mediavine.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com https://*.gstatic.com https://grow.me https://*.grow.me https://*.mediavine.com",
              "connect-src 'self' https://*.googlesyndication.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.2mdn.net https://adservice.google.com https://adservice.google.co.uk https://adservice.google.ca https://adservice.google.com.au https://adservice.google.de https://adservice.google.fr https://adservice.google.nl https://adservice.google.es https://adservice.google.it https://adservice.google.co.jp https://adservice.google.co.in https://adservice.google.com.br https://adservice.google.gr https://adservice.google.com.vn https://adservice.google.ch https://adservice.google.se https://adservice.google.no https://adservice.google.ie https://adservice.google.co.nz https://adservice.google.com.sg https://adservice.google.com.mx https://adservice.google.pl https://adservice.google.co.kr https://adservice.google.ae https://adservice.google.com.eg https://adservice.google.com.qa https://adservice.google.com.kw https://adservice.google.com.sa https://adservice.google.co.id https://adservice.google.com.pk https://adservice.google.com.bd https://adservice.google.co.za https://adservice.google.at https://adservice.google.be https://adservice.google.dk https://adservice.google.fi https://adservice.google.pt https://adservice.google.cz https://adservice.google.hu https://adservice.google.com.tr https://adservice.google.com.hk https://adservice.google.com.tw https://adservice.google.com.my https://adservice.google.com.ph https://adservice.google.co.il https://adservice.google.co.th https://adservice.google.com.ar https://adservice.google.com.co https://adservice.google.cl https://adservice.google.com.pe https://adservice.google.ro https://adservice.google.bg https://adservice.google.hr https://adservice.google.si https://adservice.google.sk https://adservice.google.lt https://adservice.google.lv https://adservice.google.ee https://adservice.google.is https://adservice.google.lu https://adservice.google.com.mt https://adservice.google.com.cy https://adservice.google.com.ng https://adservice.google.co.ke https://adservice.google.com.ua https://adservice.google.kz https://adservice.google.com.uy https://adservice.google.com.ec https://adservice.google.co.cr https://adservice.google.lk https://adservice.google.com.np https://adservice.google.com.om https://adservice.google.com.bh https://adservice.google.com.lb https://adservice.google.jo https://adservice.google.com.gh https://adservice.google.co.ma https://*.googleapis.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.clarity.ms https://*.clarity.ms https://cloudflareinsights.com https://*.cloudflareinsights.com https://*.google.com https://api.razorpay.com https://*.razorpay.com https://lumberjack.razorpay.com https://grow.me https://*.grow.me https://*.mediavine.com https://growplow.events https://*.growplow.events https://*.scriptwrapper.com https://*.uidapi.com",
              "frame-src 'self' https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.2mdn.net https://www.google.com https://*.google.com https://*.googleadservices.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.googletagmanager.com https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com https://grow.me https://*.grow.me https://*.mediavine.com https://*.scriptwrapper.com https://*.uidapi.com",
              "frame-ancestors 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://api.razorpay.com https://checkout.razorpay.com",
              "upgrade-insecure-requests",
              "report-uri /api/csp-report",
            ].join("; "),
          },
        ],
      },

      // ─── Embeddable Widgets: allow framing from external creator & webmaster sites ───
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "X-Frame-Options",
            value: "ALLOWALL",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://*.googlesyndication.com https://*.googleadservices.com https://*.google.com https://*.googletagmanager.com https://*.google-analytics.com https://*.doubleclick.net https://*.2mdn.net https://*.gstatic.com https://adservice.google.com https://adservice.google.co.uk https://adservice.google.ca https://adservice.google.com.au https://adservice.google.de https://adservice.google.fr https://adservice.google.co.in https://adservice.google.co.jp https://adservice.google.com.br https://www.googletagservices.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://cdn.ampproject.org https://www.clarity.ms https://*.clarity.ms https://scripts.clarity.ms https://static.cloudflareinsights.com`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.googlesyndication.com https://*.doubleclick.net https://*.gstatic.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com https://*.gstatic.com",
              "connect-src 'self' https://*.googlesyndication.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.2mdn.net https://adservice.google.com https://*.googleapis.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.clarity.ms https://*.clarity.ms https://cloudflareinsights.com https://*.cloudflareinsights.com https://*.google.com",
              "frame-src 'self' https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.2mdn.net https://www.google.com https://*.google.com https://*.googleadservices.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.googletagmanager.com",
              "frame-ancestors *",
              "object-src 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },

      // ─── AI Plugin JSON: OpenAI discovery protocol ───
      {
        source: "/.well-known/ai-plugin.json",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "Content-Type",
            value: "application/json; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },

      // ─── Security.txt: RFC 9116 trust signal ───
      {
        source: "/.well-known/security.txt",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
        ],
      },

      // ─── Atom Feed: preferred by many AI crawlers ───
      {
        source: "/atom.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=1200, stale-while-revalidate=86400",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Content-Type",
            value: "application/atom+xml; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
        ],
      },

      // ─── Default API endpoints: non-public APIs should not be indexed ───
      // Exclude /api/markdown and /api/markdown/* so its handler emits consistent noindex, follow headers.
      {
        source: "/api/:path((?!markdown(?:/.*)?$).*)",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
        ],
      },

      // ─── AI Context & Public Discovery APIs (crawlable via robots.txt Allow, never indexed as SERP pages) ───
      ...[
        "/api/ai-context",
        "/api/tools",
        "/api/faqs",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      })),
      // /api/markdown headers (noindex, follow + Cache-Control) are set dynamically in route.ts
      {
        source: "/api/mcp",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, stale-while-revalidate=3600",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
      {
        source: "/.well-known/mcp/server-card.json",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "Content-Type",
            value: "application/json; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
      ...[
        { source: "/openapi.json", contentType: "application/json; charset=utf-8" },
        { source: "/knowledge-graph.jsonld", contentType: "application/ld+json; charset=utf-8" },
        { source: "/SKILL.md", contentType: "text/markdown; charset=utf-8" },
        { source: "/agents.md", contentType: "text/markdown; charset=utf-8" },
        { source: "/auth.md", contentType: "text/markdown; charset=utf-8" },
      ].map(({ source, contentType }) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Content-Type",
            value: contentType,
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      })),

      // ─── Sitemap: moderate caching, frequent revalidation + edge SWR/SIE ───
      ...[
        "/sitemap.xml",
        "/sitemap_index.xml",
        "/sitemap-index.xml",
        "/sitemap-news.xml",
        "/sitemap-images.xml",
        "/sitemap-i18n.xml",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=86400",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=7200, stale-while-revalidate=86400, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=7200, stale-while-revalidate=86400, stale-if-error=604800",
          },
          {
            key: "Content-Type",
            value: "application/xml; charset=utf-8",
          },
        ],
      })),

      // ─── Robots.txt: moderate caching + edge SWR/SIE ───
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=86400",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },

      // ─── AI Crawler Discovery Files: crawlable by AI bots, noindex in Google SERPs ───
      ...[
        "/llms.txt",
        "/llms-full.txt",
        "/.well-known/ai.txt",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=21600, stale-while-revalidate=604800, stale-if-error=604800",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      })),
      {
        source: "/.well-known/authors.txt",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
        ],
      },

      // ─── RFC 9727 API Catalog (application/linkset+json) ───
      {
        source: "/.well-known/api-catalog",
        headers: [
          {
            key: "Content-Type",
            value: "application/linkset+json",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
        ],
      },
      // ─── .well-known directory: general catch-all for AI discovery ───
      {
        source: "/.well-known/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
        ],
      },

      // ─── RSS/Atom Feed: cache with stale-while-revalidate ───
      {
        source: "/feed.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=1200, stale-while-revalidate=86400",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Content-Type",
            value: "application/xml; charset=utf-8",
          },
        ],
      },
      {
        source: "/pinterest-feed.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=1200, stale-while-revalidate=86400",
          },
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
          {
            key: "Content-Type",
            value: "application/xml; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
        ],
      },

      // ─── Ads.txt: long cache (changes rarely) ───
      {
        source: "/ads.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=86400",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
        ],
      },

      // ─── IndexNow verification key file ───
      {
        source: "/01d46652569c40eaa19149073834de57.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
        ],
      },

      // ─── Authors.txt at root (alias) ───
      {
        source: "/authors.txt",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          },
          {
            key: "Content-Type",
            value: "text/plain; charset=utf-8",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },

      // ─── Public Discovery & Social/Discover Image APIs ───
      {
        source: "/api/discover-image",
        headers: [
          ...imageRouteCacheHeaders,
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
      {
        source: "/api/tools/:slug",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
          },
          {
            key: "CDN-Cache-Control",
            value:
              "public, max-age=7200, stale-while-revalidate=43200, stale-if-error=86400",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value:
              "public, max-age=7200, stale-while-revalidate=43200, stale-if-error=86400",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex, follow",
          },
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
      // ─── Private / Auth / Billing / Mutation routes: never edge-cache at CDN ───
      ...[
        "/dashboard/:path*",
        "/history/:path*",
        "/upgrade/:path*",
        "/sign-in/:path*",
        "/auth/:path*",
        "/search/:path*",
        "/api/auth/:path*",
        "/api/webhooks/:path*",
        "/api/usage",
        "/api/subscription",
        "/api/create-order",
        "/api/create-subscription",
        "/api/verify-payment",
        "/api/history/:path*",
        "/api/generate",
        "/api/generate-image",
        "/api/thumbnail-critique",
        "/api/download-image",
        "/api/contact",
        "/api/newsletter",
        "/api/indexnow",
        "/api/csp-report",
        "/api/health",
      ].map((source) => ({
        source,
        headers: noStoreHeaders,
      })),

      // ─── Embeddable calculator widgets: global edge cache + SWR ───
      {
        source: "/embed/tools/:path*",
        headers: createCdnCacheHeaders(3600),
      },

      // ─── Tool pages: moderate CDN edge caching + 24h SWR / SIE ───
      {
        source: "/tools/:path*",
        headers: createCdnCacheHeaders(3600),
      },

      // ─── Editorial, research, CPM & tax resource pages: 2h CDN edge + 24h SWR / SIE ───
      ...[
        "/blog/:path*",
        "/resources/:path*",
        "/research/:path*",
        "/es",
        "/es/:path*",
        "/pt",
        "/pt/:path*",
        "/de",
        "/de/:path*",
        "/fr",
        "/fr/:path*",
        "/hi",
        "/hi/:path*",
        "/methodology",
        "/alternatives/:path*",
        "/pricing",
        "/faq",
        "/about",
        "/contact",
        "/privacy-policy",
        "/terms-of-use",
        "/refund-policy",
        "/disclaimer",
      ].map((source) => ({
        source,
        headers: createCdnCacheHeaders(7200),
      })),

      // ─── Optimized Next.js image endpoints: shield origin with long CDN TTL ───
      {
        source: "/_next/image",
        headers: [
          {
            key: "CDN-Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000, stale-if-error=604800",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000, stale-if-error=604800",
          },
        ],
      },

      // ─── Dynamic OG / Twitter / Pinterest metadata image routes (extensionless) ───
      // Placed AFTER /tools/* and /blog/* so last-match-wins preserves 24h image TTL.
      ...[
        "/:path*/opengraph-image",
        "/:path*/twitter-image",
        "/:path*/pinterest-image",
      ].map((source) => ({
        source,
        headers: imageRouteCacheHeaders,
      })),

      // ─── Homepage RFC 8288 Link header, CDN edge cache & Content Negotiation ───
      {
        source: "/",
        headers: [
          ...createCdnCacheHeaders(3600),
          {
            key: "Link",
            value: [
              '<https://www.youtubetoolshub.com/llms.txt>; rel="llms-txt"; type="text/plain"',
              '<https://www.youtubetoolshub.com/llms-full.txt>; rel="llms-full-txt"; type="text/plain"',
              '<https://www.youtubetoolshub.com/pricing.md>; rel="service-meta"; type="text/markdown"',
              '<https://www.youtubetoolshub.com/index.md>; rel="alternate"; type="text/markdown"',
              '<https://www.youtubetoolshub.com/.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
              '<https://www.youtubetoolshub.com/.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"',
              '<https://www.youtubetoolshub.com/api/ai-context>; rel="describedby"; type="application/json"',
            ].join(", "),
          },
          {
            key: "Content-Signal",
            value: "search=yes, ai-input=yes, ai-train=yes",
          },
        ],
      },
    ];
  },

  // Powered by header removal for security
  poweredByHeader: false,

  /**
   * Content negotiation rewrites for AI agents requesting Markdown (Accept: text/markdown)
   * or explicit /index.md alternate representation.
   */
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [
            {
              type: "header",
              key: "accept",
              value: ".*text/markdown.*",
            },
          ],
          destination: "/api/markdown?path=/",
        },
        {
          source: "/index.md",
          destination: "/api/markdown?path=/",
        },
        // Rewrite legacy raster extensions under /images/blog and /images/tools to .webp
        // so both direct crawls and /_next/image optimizer resolve cleanly with 200 OK.
        {
          source: "/images/:dir(blog|tools)/:file([a-zA-Z0-9_-]+).png",
          destination: "/images/:dir/:file.webp",
        },
        {
          source: "/images/:dir(blog|tools)/:file([a-zA-Z0-9_-]+).jpg",
          destination: "/images/:dir/:file.webp",
        },
        {
          source: "/images/:dir(blog|tools)/:file([a-zA-Z0-9_-]+).jpeg",
          destination: "/images/:dir/:file.webp",
        },
      ],
    };
  },

  /**
   * Permanent redirects for pruned/merged blog URLs (SEO + Helpful Content cleanup).
   * Keep this list in sync when retiring cannibalizing posts.
   */
  async redirects() {
    const programmaticTools = [
      "youtube-thumbnail-downloader",
      "youtube-thumbnail-generator",
      "youtube-ai-thumbnail-generator",
      "youtube-ai-thumbnail-prompt",
      "youtube-title-generator",
      "youtube-description-generator",
      "youtube-tag-generator",
      "youtube-tag-extractor",
      "youtube-video-ideas-generator",
      "youtube-trend-helper",
      "youtube-content-calendar-generator",
      "youtube-earnings-calculator",
      "youtube-engagement-rate-calculator",
      "youtube-title-ab-tester",
      "youtube-channel-name-generator",
      "youtube-hashtag-generator",
      "youtube-intro-script-generator",
      "youtube-channel-id-finder",
      "youtube-playlist-length-calculator",
      "youtube-comment-picker",
      "youtube-channel-audit",
      "youtube-subscriber-count-checker",
      "youtube-video-download-options",
      "youtube-timestamp-generator",
      "youtube-shorts-script-planner",
      "youtube-banner-logo-maker",
      "youtube-niche-finder-quiz",
      "youtube-sponsorship-calculator",
      "youtube-channel-valuation-calculator",
      "youtube-tax-deduction-calculator",
    ];
    const niches = [
      "gaming",
      "vlog",
      "tech",
      "education",
      "fitness",
      "beauty",
      "cooking",
      "finance",
      "asmr",
      "diy",
      "music",
      "pets",
      "travel",
      "motivation",
      "parenting",
      "sports",
      "comedy",
      "real-estate",
      "cars",
      "photography",
    ];
    const nicheRedirects = programmaticTools.flatMap((slug) =>
      niches.map((niche) => ({
        source: `/tools/${slug}/${niche}`,
        destination: `/tools/${slug}`,
        permanent: true,
      })),
    );

    return [
      // Canonical AI context file — remove stale static duplicate
      {
        source: "/.well-known/llms.txt",
        destination: "/llms.txt",
        permanent: true,
      },
      // Thin tool×niche landings were indexed as duplicates of the parent tool
      ...nicheRedirects,
      // Comparison factory — near-identical programmatic URLs
      {
        source: "/tools/compare",
        destination: "/tools",
        permanent: true,
      },
      {
        source: "/tools/compare/:path*",
        destination: "/tools",
        permanent: true,
      },
      // Keyword cannibalization: overlapping blog URLs → one canonical
      {
        source: "/blog/youtube-algorithm-2026",
        destination: "/resources/youtube-algorithm-guide",
        permanent: true,
      },
      {
        source: "/blog/youtube-algorithm-guide-2026",
        destination: "/resources/youtube-algorithm-guide",
        permanent: true,
      },
      {
        source: "/blog/youtube-monetization-complete-guide-2026",
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/youtube-monetization-guide-2026",
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/most-profitable-youtube-niches-2026",
        destination: "/blog/best-youtube-niches-2026",
        permanent: true,
      },
      {
        source: "/blog/faceless-youtube-channel-blueprint",
        destination: "/blog/faceless-youtube-channel-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-shorts-domination-2026",
        destination: "/blog/youtube-shorts-viral-strategy-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-pay-per-view-2026",
        destination: "/blog/how-much-youtube-pays-per-1000-views-2026",
        permanent: true,
      },
      // CPM/earnings consolidation: retire overlapping guides into the
      // definitive per-1000-views guide, the calculator tool, and the CPM hub.
      {
        source: "/blog/youtube-monetization-truths-cpm-rpm",
        destination: "/blog/how-much-youtube-pays-per-1000-views-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-monetization-calculator-estimate-earnings-2026",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/blog/youtube-cpm-rates-by-country-2026",
        destination: "/resources/youtube-cpm-rates",
        permanent: true,
      },
      // Ideas + thumbnails consolidation into broader canonical guides
      {
        source: "/blog/youtube-video-ideas-that-actually-work",
        destination: "/blog/youtube-video-ideas-for-every-niche-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-thumbnail-design-psychology",
        destination: "/blog/how-to-optimize-youtube-thumbnails",
        permanent: true,
      },
      // Author consolidation: all legacy persona bylines resolve to the one
      // real author profile (see src/config/blog/authors.ts).
      {
        source: "/blog/author/alex-rivera",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/jordan-lee",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/alex-chen",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/david-chen",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/marcus-chen",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/sarah-jenkins",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/david-park",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/ryan-mitchell",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/author/emma-richardson",
        destination: "/blog/author/jitu",
        permanent: true,
      },
      {
        source: "/blog/youtube-automation-ai-tools-2026",
        destination: "/blog/youtube-automation-tools-guide",
        permanent: true,
      },
      // Faceless ideas: merge thin "50 ideas $10k" → canonical ideas guide
      {
        source: "/blog/faceless-youtube-channel-ideas-make-10000-month-2026",
        destination: "/blog/faceless-youtube-channel-ideas-2026",
        permanent: true,
      },
      // Niches: both niche-with-CPM variants fold into the 50-niche canonical
      {
        source: "/blog/high-cpm-youtube-niches-2026",
        destination: "/blog/best-youtube-niches-2026",
        permanent: true,
      },
      // Shorts monetization: merge complete-guide → canonical shorts monetization
      {
        source: "/blog/youtube-shorts-monetization-complete-guide-2026",
        destination: "/blog/youtube-shorts-monetization-2026",
        permanent: true,
      },
      // Consolidate duplicate thumbnail-grabber intent into the complete guide.
      {
        source: "/blog/youtube-thumbnail-grabber",
        destination: "/blog/how-to-download-youtube-thumbnail-2026",
        permanent: true,
      },
      // Legacy money calculator & broken internal link paths
      {
        source: "/tools/youtube-money-calculator",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/tools/youtube-banner-downloader",
        destination: "/tools/youtube-banner-logo-maker",
        permanent: true,
      },
      {
        source: "/youtube-banner-downloader",
        destination: "/tools/youtube-banner-logo-maker",
        permanent: true,
      },
      // Common country slug aliases → canonical calculator country pages
      {
        source: "/tools/youtube-earnings-calculator/united-states",
        destination: "/tools/youtube-earnings-calculator/usa",
        permanent: true,
      },
      {
        source: "/tools/youtube-earnings-calculator/united-kingdom",
        destination: "/tools/youtube-earnings-calculator/uk",
        permanent: true,
      },
      {
        source: "/tools/youtube-earnings-calculator/great-britain",
        destination: "/tools/youtube-earnings-calculator/uk",
        permanent: true,
      },
      {
        source: "/tools/youtube-earnings-calculator/u-s-a",
        destination: "/tools/youtube-earnings-calculator/usa",
        permanent: true,
      },
      {
        source: "/tools/youtube-earnings-calculator/us",
        destination: "/tools/youtube-earnings-calculator/usa",
        permanent: true,
      },
      // Thin static marketing page removed — serve full guide instead
      {
        source: "/blog/youtube-seo-strategies-2026",
        destination: "/blog/youtube-seo-checklist-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-seo-complete-guide",
        destination: "/blog/youtube-seo-checklist-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-algorithm-secrets-2026",
        destination: "/resources/youtube-algorithm-guide",
        permanent: true,
      },
      {
        source: "/blog/best-ai-tools-youtube-creators-2026",
        destination: "/blog/ai-tools-youtube-creators-2026",
        permanent: true,
      },
      {
        source: "/blog/25-best-ai-tools-for-youtube-creators",
        destination: "/blog/ai-tools-youtube-creators-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-automation-complete-guide-2026",
        destination: "/blog/faceless-youtube-channel-2026",
        permanent: true,
      },
      // Broken internal link slug (never published under this name)
      {
        source: "/blog/youtube-analytics-complete-guide",
        destination: "/blog/youtube-analytics-guide-beginners-2026",
        permanent: true,
      },
      // Retired / wrong slug → canonical posts
      {
        source: "/blog/canva-ai-tools-youtube-tutorial",
        destination: "/blog/canva-ai-tools-youtube-complete-tutorial",
        permanent: true,
      },
      {
        source: "/blog/capcut-ai-youtube-editing-guide",
        destination: "/blog/capcut-ai-features-complete-youtube-editing-guide",
        permanent: true,
      },
      {
        source: "/blog/davinci-resolve-youtube-tutorial",
        destination: "/blog/davinci-resolve-tutorial-youtube-beginners",
        permanent: true,
      },
      {
        source: "/blog/youtube-affiliate-marketing-guide",
        // Point at the final canonical, not at /blog/youtube-monetization-guide-2026,
        // which itself redirects. Chains leak equity and slow re-crawling.
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/youtube-automation-faceless-channel-guide",
        destination: "/blog/faceless-youtube-channel-2026",
        permanent: true,
      },
      {
        source: "/tools/youtube-channel-health-auditor",
        destination: "/tools/youtube-channel-audit",
        permanent: true,
      },
      {
        source: "/tools/youtube-niche-finder",
        destination: "/tools/youtube-niche-finder-quiz",
        permanent: true,
      },
      {
        source: "/youtube-video-summary-generator",
        destination: "/tools/youtube-video-summary-generator",
        permanent: true,
      },
      {
        source: "/tools/youtube-rpm-calculator",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/blog/youtube-creator-contracts-guide",
        destination: "/blog/youtube-media-kit-template-2026",
        permanent: true,
      },
      {
        source: "/tools/youtube-script-generator",
        destination: "/tools/youtube-intro-script-generator",
        permanent: true,
      },
      {
        source: "/blog/how-to-get-1000-subscribers-and-10000-views",
        destination: "/blog/get-1000-subscribers-youtube-fast-2026",
        permanent: true,
      },
      {
        source: "/blog/youtube-partner-program-requirements-2026",
        destination: "/blog/youtube-partner-program-2026",
        permanent: true,
      },
      // Archived / Off-topic / YMYL blog slugs redirected to canonical guides
      {
        source: "/blog/youtube-seo-basics-archived",
        destination: "/blog/youtube-seo-checklist-2026",
        permanent: true,
      },
      {
        source: "/blog/insurance-youtube-marketing",
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/lawyer-youtube-marketing",
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/youtube-tax-guide-creators-usa-2026",
        destination: "/resources/youtube-monetization-guide",
        permanent: true,
      },
      {
        source: "/blog/best-enterprise-ai-platforms-2026",
        destination: "/blog",
        permanent: true,
      },
      // Short utility aliases & legal route aliases
      {
        source: "/privacy",
        destination: "/privacy-policy",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/terms-of-use",
        permanent: true,
      },
      {
        source: "/tos",
        destination: "/terms-of-use",
        permanent: true,
      },
      {
        source: "/calculator",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/calculators",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      // Consolidate duplicate root transcript route & thin legacy vs pages into canonicals
      {
        source: "/youtube-transcript-downloader",
        destination: "/tools/youtube-transcript-downloader",
        permanent: true,
      },
      // Root tool-slug redirects (prevent 404s when external links omit /tools/ prefix)
      ...[
        "youtube-thumbnail-downloader",
        "youtube-thumbnail-generator",
        "youtube-ai-thumbnail-generator",
        "youtube-ai-thumbnail-prompt",
        "youtube-title-generator",
        "youtube-description-generator",
        "youtube-tag-generator",
        "youtube-tag-extractor",
        "youtube-video-ideas-generator",
        "youtube-trend-helper",
        "youtube-content-calendar-generator",
        "youtube-earnings-calculator",
        "youtube-engagement-rate-calculator",
        "youtube-title-ab-tester",
        "youtube-channel-name-generator",
        "youtube-hashtag-generator",
        "youtube-intro-script-generator",
        "youtube-channel-id-finder",
        "youtube-playlist-length-calculator",
        "youtube-comment-picker",
        "youtube-channel-audit",
        "youtube-subscriber-count-checker",
        "youtube-video-download-options",
        "youtube-timestamp-generator",
        "youtube-shorts-script-planner",
        "youtube-banner-logo-maker",
        "youtube-niche-finder-quiz",
        "youtube-sponsorship-calculator",
        "youtube-channel-valuation-calculator",
        "youtube-tax-deduction-calculator",
        "youtube-thumbnail-feed-previewer",
        "youtube-llc-vs-s-corp-tax-savings-calculator",
        "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
        "youtube-shorts-music-royalty-split-calculator",
        "youtube-ads-cost-calculator",
        "youtube-subscribe-link-generator",
        "youtube-outlier-calculator",
        "youtube-embed-code-generator",
        "youtube-adsense-fee-calculator",
        "youtube-watch-hours-calculator",
        "youtube-shorts-vs-long-form-calculator",
        "youtube-milestone-countdown-calculator",
        "youtube-thumbnail-ab-test-calculator",
        "thumbnail-critique",
        "ab-packaging-studio",
        "channel-outlier-scanner",
        "hook-auditor",
        "youtube-loudness-checker",
        "shorts-series-planner",
        "creator-partnership-boost-calculator",
      ].map((slug) => ({
        source: `/${slug}`,
        destination: `/tools/${slug}`,
        permanent: true,
      })),
      // Legacy root aliases directly to canonical destinations (no redirect chains)
      {
        source: "/youtube-money-calculator",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/youtube-rpm-calculator",
        destination: "/tools/youtube-earnings-calculator",
        permanent: true,
      },
      {
        source: "/youtube-niche-finder",
        destination: "/tools/youtube-niche-finder-quiz",
        permanent: true,
      },
      {
        source: "/youtube-script-generator",
        destination: "/tools/youtube-intro-script-generator",
        permanent: true,
      },
      {
        source: "/youtube-channel-health-auditor",
        destination: "/tools/youtube-channel-audit",
        permanent: true,
      },
      {
        source: "/tools/vs/tubebuddy",
        destination: "/alternatives/vidiq-tubebuddy-free-alternative",
        permanent: true,
      },
      {
        source: "/tools/vs/vidiq",
        destination: "/alternatives/vidiq-tubebuddy-free-alternative",
        permanent: true,
      },
      {
        source: "/tools/youtube-shorts-money-calculator",
        destination: "/tools/youtube-shorts-vs-long-form-calculator",
        permanent: true,
      },
      {
        source: "/tools/youtube-shorts-earnings-calculator",
        destination: "/tools/youtube-shorts-vs-long-form-calculator",
        permanent: true,
      },
      // Remaining legacy 404 slugs surfaced by GSC & Bing Site Explorer (Dec 2026 audit)
      {
        source: "/tools/youtube-channel-analyzer",
        destination: "/tools/youtube-channel-audit",
        permanent: true,
      },
      {
        source: "/youtube-channel-analyzer",
        destination: "/tools/youtube-channel-audit",
        permanent: true,
      },
      {
        source: "/tools/youtube-thumbnail-text-generator",
        destination: "/tools/youtube-thumbnail-generator",
        permanent: true,
      },
      {
        source: "/youtube-thumbnail-text-generator",
        destination: "/tools/youtube-thumbnail-generator",
        permanent: true,
      },
      {
        source: "/tools/youtube-subscriber-counter",
        destination: "/tools/youtube-subscriber-count-checker",
        permanent: true,
      },
      {
        source: "/youtube-subscriber-counter",
        destination: "/tools/youtube-subscriber-count-checker",
        permanent: true,
      },
      {
        source: "/blog/best-video-editing-software-youtube-2026",
        destination: "/blog/best-ai-video-editing-software-2026",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
