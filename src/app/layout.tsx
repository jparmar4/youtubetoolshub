import "./globals.css";
import { Suspense } from "react";
import RouteScrollTop from "@/components/layout/RouteScrollTop";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import HideOnEmbed from "@/components/layout/HideOnEmbed";
import DeferredLayoutWidgets from "@/components/layout/DeferredLayoutWidgets";
import { siteConfig } from "@/config/site";
import { tools } from "@/config/tools";
import { combineSchemasToGraph, getOrganizationSchema, getWebsiteSchema, getPersonSchema } from "@/lib/seo";
import AuthProvider from "@/components/providers/AuthProvider";
import { UsageProvider } from "@/context/UsageContext";
import { VideoPackProvider } from "@/context/VideoPackContext";
import { ThemeProvider } from "@/context/ThemeContext";
import ConsentAnalytics from "@/components/ui/ConsentAnalytics";
import { AdSectionIgnore } from "@/components/ads/AdSectionTarget";
import WebMCPRegistry from "@/components/agent/WebMCPRegistry";

import { Outfit, Plus_Jakarta_Sans } from "next/font/google";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

// Viewport configuration for better mobile performance
export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#7c3aed" },
    { media: "(prefers-color-scheme: dark)", color: "#070812" },
  ],
};

export const metadata = {
  title: {
    default: siteConfig.seo.defaultTitle,
    template: siteConfig.seo.titleTemplate,
  },
  description: siteConfig.seo.defaultDescription,
  keywords: [
    "free youtube tools",
    "youtube thumbnail downloader",
    "youtube tag generator",
    "youtube title generator",
    "youtube earnings calculator",
    "youtube cpm calculator",
    "free tubebuddy alternative",
    "free vidiq alternative",
  ],
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  metadataBase: new URL(siteConfig.url),
  // Do not set a global canonical or hreflang here. Child routes must
  // self-canonicalize. A root hreflang to "/" made every page look like a
  // homepage duplicate and collapsed rankings into one URL.
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    siteName: siteConfig.seo.openGraph.siteName,
    title: siteConfig.seo.defaultTitle,
    description: siteConfig.seo.defaultDescription,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} - Free AI YouTube Tools for Creators`,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.seo.defaultTitle,
    description: siteConfig.seo.defaultDescription,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} - Free AI YouTube Tools`,
      },
    ],
    creator: "@JITU20",
    site: "@JITU20",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "google299d0fa42c6b8fbb",
    yandex: "2acffd0dd056e2b5",
    other: {
      "msvalidate.01": "0FEE172B08E59C4D96EC21C37F806047",
      "p:domain_verify": "7a89fa765200911761904c63c0b70f34",
    },
  },
  category: "technology",
  other: {
    "google-adsense-account": "ca-pub-1328083083403070",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = "en";
  const rawGrowSiteId = process.env.NEXT_PUBLIC_GROW_SITE_ID?.trim();
  const growSiteId =
    rawGrowSiteId === "off" || rawGrowSiteId === "false"
      ? ""
      : rawGrowSiteId || "U2l0ZTo3MWFhOGE0Ny1iYjQzLTRiZTctYTg3Mi1iZDdhYTc2ODBjYjE=";

  // Generate JSON-LD structured data graph
  const organizationSchema = getOrganizationSchema();
  const websiteSchema = getWebsiteSchema();
  const editorialSchema = getPersonSchema({
    id: `${siteConfig.url}/#editorial`,
    name: siteConfig.editorial.name,
    url: siteConfig.editorial.url,
    jobTitle: siteConfig.editorial.jobTitle,
    description: siteConfig.editorial.description,
    sameAs: siteConfig.footerLinks.social.map((s) => s.href),
  });

  const siteGraphSchema = combineSchemasToGraph(
    organizationSchema,
    websiteSchema,
    editorialSchema,
  );

  return (
    <html lang={lang} className={`${outfit.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        {/* Edge DNS Preconnects for Global Performance (<= 2 active preconnects; lazy scripts use dns-prefetch) */}
        <link
          rel="preconnect"
          href="https://pagead2.googlesyndication.com"
          crossOrigin="anonymous"
        />
        <link rel="preconnect" href="https://googleads.g.doubleclick.net" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://faves.grow.me" />
        <link rel="dns-prefetch" href="https://tpc.googlesyndication.com" />
        <link rel="dns-prefetch" href="https://scripts.clarity.ms" />
        <link rel="dns-prefetch" href="https://ep1.adtrafficquality.google" />
        <link rel="dns-prefetch" href="https://fundingchoicesmessages.google.com" />
        {/*
          AdSense Auto ads + manual units load in ConsentAnalytics via next/script
          (strategy="afterInteractive"), which preloads in <head> and injects after
          hydration so AdSense's runtime DOM injections never trigger React 19
          hydration mismatches. Account verification meta emits via metadata.other.
        */}
        
        <link
          rel="alternate"
          type="application/rss+xml"
          title="YouTube Tools Hub Blog"
          href={`${siteConfig.url}/feed.xml`}
        />
        <link
          rel="alternate"
          type="application/atom+xml"
          title="YouTube Tools Hub Atom Feed"
          href={`${siteConfig.url}/atom.xml`}
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title="YouTube Tools Hub Pinterest Pins"
          href={`${siteConfig.url}/pinterest-feed.xml`}
        />

        {/* AI Crawler Discovery Links */}
        <link
          rel="alternate"
          type="text/markdown"
          title="Markdown Representation"
          href={`${siteConfig.url}/index.md`}
        />
        <link
          rel="mcp-server-card"
          type="application/json"
          title="MCP Server Card"
          href={`${siteConfig.url}/.well-known/mcp/server-card.json`}
        />
        <link
          rel="alternate"
          type="text/plain"
          title="LLMs.txt"
          href={`${siteConfig.url}/llms.txt`}
        />
        <link
          rel="alternate"
          type="text/plain"
          title="LLMs Full"
          href={`${siteConfig.url}/llms-full.txt`}
        />
        <link
          rel="alternate"
          type="text/plain"
          title="AI.txt"
          href={`${siteConfig.url}/.well-known/ai.txt`}
        />
        <link
          rel="alternate"
          type="application/json"
          title="AI Plugin"
          href={`${siteConfig.url}/.well-known/ai-plugin.json`}
        />
        <link
          rel="alternate"
          type="application/json"
          title="AI Context"
          href={`${siteConfig.url}/api/ai-context`}
        />
        <link
          rel="service-desc"
          type="application/json"
          title="OpenAPI Specification"
          href={`${siteConfig.url}/openapi.json`}
        />
        <link
          rel="ard"
          type="application/ai-catalog+json"
          title="Agentic Resource Discovery"
          href={`${siteConfig.url}/.well-known/ard.json`}
        />
        <link
          rel="alternate"
          type="application/json"
          title="AI Capabilities Catalog"
          href={`${siteConfig.url}/.well-known/ai-catalog.json`}
        />
        <link
          rel="alternate"
          type="application/ld+json"
          title="Knowledge Graph"
          href={`${siteConfig.url}/knowledge-graph.jsonld`}
        />
        <link
          rel="alternate"
          type="application/yaml"
          title="OpenAPI Specification"
          href={`${siteConfig.url}/.well-known/openapi.yaml`}
        />
        <link
          rel="alternate"
          type="text/plain"
          title="Security Policy"
          href={`${siteConfig.url}/.well-known/security.txt`}
        />
        <link
          rel="author"
          type="text/plain"
          href={`${siteConfig.url}/.well-known/authors.txt`}
        />

        {/* DNS Prefetch for external resources */}
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <link rel="dns-prefetch" href="https://www.clarity.ms" />

        {/* PWA & Mobile SEO Meta Tags */}
        <meta name="color-scheme" content="light dark" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="YT Tools Hub" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="YouTube Tools Hub" />
        {/* Web app manifest link is emitted automatically by app/manifest.ts */}

        {/* PNG favicon is emitted automatically by app/icon.tsx; expose SVG + Apple touch icons explicitly for Yandex & browsers */}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192x192.png" sizes="192x192" />

        {/* JSON-LD Consolidated @graph Structured Data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(siteGraphSchema),
          }}
        />
        
        {/*
          Consent Mode v2: personalized ads ON by default (US/IN/most markets),
          denied only in GDPR/UK/CH via Google's IP region unless already accepted.
          Also enables url_passthrough & non-redacted contextual ad signals so
          non-personalized high-CPC contextual ads still serve before interaction,
          and pre-initializes window.adsbygoogle queue to eliminate polling delay.
        */}
        <script
          id="google-consent-mode"
          dangerouslySetInnerHTML={{
            __html: `try{var th=localStorage.getItem('yt_studio_theme');var dk=th==='dark'||(th==='system'&&matchMedia('(prefers-color-scheme:dark)').matches);var r=document.documentElement;r.dataset.theme=dk?'dark':'light';if(dk)r.classList.add('dark');var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=th==='system'?'light dark':(dk?'dark':'light');}catch(e){}try{if(sessionStorage.getItem('yt_announcement_2026_dismissed')==='true')document.documentElement.classList.add('ann-dismissed')}catch(e){}window.dataLayer=window.dataLayer||[];window.adsbygoogle=window.adsbygoogle||[];function gtag(){dataLayer.push(arguments);}function c(v,r){var o={ad_storage:v,ad_user_data:v,ad_personalization:v,analytics_storage:v};if(r){o.wait_for_update=500;o.region=r.split(' ');}gtag('consent','default',o);}c('granted');c('denied','AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE GB CH');try{if(localStorage.getItem('cookieConsent')==='accepted')gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}catch(e){}gtag('set','url_passthrough',true);gtag('set','ads_data_redaction',false);gtag('js',new Date());gtag('config','G-14MEY3M1CN',{page_path:location.pathname});`,
          }}
        />

        {/*
          WebMCP: In-Browser Agent Tool Registration (SEP-1649 / WebMCP)
          Exposes tools via navigator.modelContext.provideContext and registerTool for AI agents.
        */}
        <script
          id="webmcp-registry-script"
          dangerouslySetInnerHTML={{
            __html: `(function(){var u="undefined",f="function";function c(n,a){return fetch("/api/mcp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:"webmcp-"+n,method:"tools/call",params:{name:n,arguments:a||{}}})}).then(function(r){return r.json()}).then(function(d){try{var t=d&&d.result&&d.result.content&&d.result.content[0]&&d.result.content[0].text;return t?JSON.parse(t):d}catch(e){return d}})}function r(){if(typeof navigator===u||!navigator.modelContext)return;var m=navigator.modelContext,N={type:"number"},S={type:"string"},d=[["estimate_youtube_earnings","Estimate YouTube AdSense revenue.",{views:N,country:S},["views"]],["list_youtube_tools","List or search ${tools.length} free YouTube tools.",{category:S,query:S}],["get_country_cpm_rates","Get 2027 CPM/RPM rates by country.",{country:S}],["get_youtube_thumbnail_urls","Get 4K/HD YouTube thumbnail URLs.",{videoIdOrUrl:S},["videoIdOrUrl"]],["estimate_sponsorship_rate","Estimate sponsorship rate and CPM.",{views:N,niche:S},["views"]],["estimate_channel_valuation","Calculate channel sale valuation.",{monthlyRevenue:N},["monthlyRevenue"]],["estimate_shorts_earnings","Estimate YouTube Shorts revenue.",{views:N},["views"]],["calculate_youtube_tax_deductions","Estimate creator tax deductions.",{annualRevenue:N},["annualRevenue"]]],ts=d.map(function(x){var s={type:"object",properties:x[2]};if(x[3])s.required=x[3];return{name:x[0],description:x[1],inputSchema:s,execute:function(a){return c(x[0],a)}}});if(typeof navigator.modelContext.provideContext===f)try{m.provideContext({tools:ts.map(function(t){return{name:t.name,description:t.description}})})}catch(e){}if(typeof navigator.modelContext.registerTool===f)ts.forEach(function(t){try{m.registerTool(t)}catch(e){}})}r();if(typeof document!==u&&document.readyState==="loading")document.addEventListener("DOMContentLoaded",r);if(typeof window!==u){window.addEventListener("load",r);window.addEventListener("modelcontextready",r)}})();`,
          }}
        />
        <script defer src="/webmcp-registry.js" />

        {/* Grow by Mediavine (renders in SSR <head> so Grow's verifier detects it immediately;
            defers DOM script injection until after window load so React 19 <head> hydration never
            hits mismatch #418; automatically skipped for Pro members and checkout/account routes) */}
        {growSiteId && (
          <script
            data-grow-initializer=""
            dangerouslySetInnerHTML={{
              __html: `!(function(){if(document.cookie.indexOf("yt_is_pro=1")!==-1)return;var p=location.pathname||"";if(/^\\/(pricing|upgrade|sign-in|dashboard|history|auth)(\\/|$)/.test(p))return;window.growMe||((window.growMe=function(e){window.growMe._.push(e);}),(window.growMe._=[]));function loadGrow(){if(document.querySelector('script[data-grow-faves-site-id]'))return;var e=document.createElement("script");e.type="text/javascript";e.src="https://faves.grow.me/main.js";e.defer=!0;e.setAttribute("data-grow-faves-site-id",${JSON.stringify(growSiteId)});document.body&&document.body.appendChild(e);}if(document.readyState==="complete"){setTimeout(loadGrow,400);}else{window.addEventListener("load",function(){setTimeout(loadGrow,400);},{once:!0});}})();`,
            }}
          />
        )}
      </head>
      <body
        className="antialiased min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)] overflow-x-clip"
      >
        <ThemeProvider>
        <AuthProvider>
          <UsageProvider>
            <VideoPackProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-white focus:text-slate-900 focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-purple-600"
              >
                Skip to content
              </a>
              <AdSectionIgnore>
                <Header />
              </AdSectionIgnore>
              <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
                {children}
              </main>
              <HideOnEmbed>
                <AdSectionIgnore>
                  <Footer />
                </AdSectionIgnore>
              </HideOnEmbed>
              <ConsentAnalytics />
              <WebMCPRegistry />
              <Suspense fallback={null}>
                <RouteScrollTop />
              </Suspense>
              <DeferredLayoutWidgets />
            </VideoPackProvider>
          </UsageProvider>
        </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
