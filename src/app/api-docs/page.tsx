import { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { tools } from "@/config/tools";
import { getGlobalAlternates } from "@/lib/seo";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import Link from "next/link";
import {
    FaCode,
    FaPlug,
    FaBook,
    FaRobot,
    FaExternalLinkAlt,
    FaArrowRight,
} from "react-icons/fa";

const baseUrl = siteConfig.url;

export const metadata: Metadata = {
    title: { absolute: "API Documentation – YouTube Tools Hub Developer Resources" },
    description:
        "Explore the YouTube Tools Hub public API. Access tool listings, FAQs, AI context data, and OpenAPI specification. Free endpoints for developers and AI systems.",
    keywords: [
        "youtube tools hub api",
        "youtube tools api docs",
        "youtube seo api",
        "free youtube api tools",
        "openapi youtube tools",
        "ai plugin youtube",
    ],
    alternates: getGlobalAlternates("/api-docs"),
    openGraph: {
        title: "API Documentation – YouTube Tools Hub",
        description:
            "Public API endpoints for developers and AI systems. Access tool listings, FAQs, and structured data.",
        type: "website",
        url: `${baseUrl}/api-docs`,
        images: [`${baseUrl}/og-image.png`],
    },
};

const endpoints = [
    {
        method: "GET",
        path: "/api/ai-context",
        summary: "Structured entity data for AI systems",
        description:
            "Returns comprehensive structured data about the organization, tools, FAQs, blog posts, and trust signals. Designed specifically for AI crawlers and knowledge graph builders.",
        response: '{ _meta, entity, trust_signals, tools, faqs, blog_index, ... }',
    },
    {
        method: "GET",
        path: "/api/tools",
        summary: "List all available tools",
        description:
            `Returns metadata for all ${tools.length} free tools including names, descriptions, categories, AI-assisted status and keywords.`,
        response: '{ _meta, categories, tools: [{ slug, name, ... }] }',
    },
    {
        method: "GET",
        path: "/api/tools/{slug}",
        summary: "Get detailed tool information",
        description:
            "Returns complete details for a specific tool including content sections, how-to steps, and FAQs.",
        response: '{ slug, name, description, content_sections, how_to, faqs, ... }',
    },
    {
        method: "GET",
        path: "/api/faqs",
        summary: "Get frequently asked questions",
        description:
            "Returns general site FAQs and tool-specific FAQs grouped by tool.",
        response: '{ _meta, general: [...], by_tool: [{ tool_name, faqs }] }',
    },
    {
        method: "GET",
        path: "/api/markdown?path=/tools/youtube-earnings-calculator",
        summary: "Markdown Content Negotiation",
        description:
            "Returns clean token-efficient Markdown for any public tool, blog guide, country calculator, or comparison page. Also reachable via Accept: text/markdown or appending .md.",
        response: '--- title, description ---\n# Markdown body...',
    },
    {
        method: "POST",
        path: "/api/mcp",
        summary: "Model Context Protocol (MCP) JSON-RPC 2.0",
        description:
            "Interactive MCP endpoint exposing tools/list, tools/call, resources/list, resources/read, prompts/list, and prompts/get.",
        response: '{ jsonrpc: "2.0", id, result: { ... } }',
    },
    {
        method: "GET / POST",
        path: "/api/extract-tags",
        summary: "Extract tags from a YouTube video",
        description:
            "Extracts public meta tags from any YouTube video (?videoId= or POST { videoId | videoUrl }).",
        response: '{ success: true, tags: [...], title, channelTitle }',
    },
    {
        method: "GET / POST",
        path: "/api/channel-id",
        summary: "Find a YouTube channel ID",
        description:
            "Resolves a YouTube handle, channel URL, or query (?query= or POST { query | url }) to its canonical UC... channel ID.",
        response: '{ success: true, channelId, title, statistics }',
    },
    {
        method: "GET",
        path: "/api/trending",
        summary: "Get trending YouTube videos",
        description:
            "Returns currently trending YouTube videos by region and category.",
        response: '{ videos: [{ title, views, channel, ... }] }',
    },
];

const aiResources = [
    {
        name: "AI Capabilities Catalog",
        path: "/.well-known/ai-catalog.json",
        description: "Catalog of tools, indexed markets, endpoints, and protocols",
        icon: <FaPlug className="text-purple-500" />,
    },
    {
        name: "OpenAPI Specification (JSON)",
        path: "/openapi.json",
        description: "Machine-readable OpenAPI 3.0.3 JSON specification",
        icon: <FaCode className="text-blue-500" />,
    },
    {
        name: "OpenAPI Specification (YAML)",
        path: "/.well-known/openapi.yaml",
        description: "OpenAPI 3.0 YAML spec with detailed schema models",
        icon: <FaCode className="text-sky-500" />,
    },
    {
        name: "MCP Server Card",
        path: "/.well-known/mcp/server-card.json",
        description: "SEP-1649 Model Context Protocol server card manifest",
        icon: <FaRobot className="text-indigo-500" />,
    },
    {
        name: "Agent SKILL.md",
        path: "/SKILL.md",
        description: "Quick-start operational guide for AI agents and coding assistants",
        icon: <FaRobot className="text-fuchsia-500" />,
    },
    {
        name: "AI Plugin Manifest",
        path: "/.well-known/ai-plugin.json",
        description: "OpenAI-compatible plugin manifest with schema v1",
        icon: <FaPlug className="text-purple-500" />,
    },
    {
        name: "AI Crawler Guidance",
        path: "/.well-known/ai.txt",
        description: "Comprehensive AI crawler permissions and entity data",
        icon: <FaRobot className="text-emerald-500" />,
    },
    {
        name: "LLMs Context (Short)",
        path: "/llms.txt",
        description: "Concise site overview for large language models",
        icon: <FaBook className="text-orange-500" />,
    },
    {
        name: "LLMs Context (Full)",
        path: "/llms-full.txt",
        description: "Detailed site context for AI training and indexing",
        icon: <FaBook className="text-red-500" />,
    },
];

export default function APIDocsPage() {
    const techArticleSchema = {
        "@context": "https://schema.org",
        "@type": "TechArticle",
        headline: "YouTube Tools Hub API Documentation",
        description:
            "Complete API reference for YouTube Tools Hub public endpoints, OpenAPI spec, and AI plugin integration.",
        url: `${baseUrl}/api-docs`,
        author: { "@id": `${baseUrl}/#organization` },
        publisher: { "@id": `${baseUrl}/#organization` },
        dateModified: DATA_LAST_REVIEWED,
        inLanguage: "en",
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(techArticleSchema),
                }}
            />

            <div className="min-h-screen pt-12 pb-20 relative overflow-hidden">
                <div className="nebula-bg" />

                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    {/* Header */}
                    <div className="text-center mb-12">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-100 text-purple-700 text-sm font-bold mb-6">
                            <FaCode className="w-4 h-4" />
                            Developer Resources
                        </div>
                        <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-6 font-outfit tracking-tighter">
                            API{" "}
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-indigo-600">
                                Documentation
                            </span>
                        </h1>
                        <p className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto font-outfit">
                            Free, public API endpoints for developers and AI systems. No
                            authentication required for read-only access.
                        </p>
                    </div>

                    {/* AI Resources */}
                    <section className="mb-12">
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 font-outfit">
                            AI &amp; Machine-Readable Resources
                        </h2>
                        <div className="grid md:grid-cols-2 gap-4">
                            {aiResources.map((res) => (
                                <a
                                    key={res.path}
                                    href={`${baseUrl}${res.path}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="card-3d rounded-2xl p-6 group flex items-start gap-4"
                                >
                                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-slate-100 border border-slate-200/70 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                                        {res.icon}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h3 className="font-bold text-slate-900 font-outfit">
                                                {res.name}
                                            </h3>
                                            <FaExternalLinkAlt className="w-3 h-3 text-slate-500" />
                                        </div>
                                        <p className="text-sm text-slate-600 mb-2">
                                            {res.description}
                                        </p>
                                        <code className="text-xs bg-slate-100 px-2 py-1 rounded text-purple-700 font-mono">
                                            {res.path}
                                        </code>
                                    </div>
                                </a>
                            ))}
                        </div>
                        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Verified MCP Registry
                                </p>
                                <p className="text-sm font-semibold text-slate-900 mt-1">
                                    Verified on Glama MCP Connectors — inspect and test our remote MCP tools online.
                                </p>
                            </div>
                            <a
                                href="https://glama.ai/mcp/connectors/com.youtubetoolshub/you-tube-tools-hub"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-bold hover:bg-slate-100 transition-all shrink-0"
                            >
                                View on Glama MCP
                                <FaExternalLinkAlt className="w-3.5 h-3.5" />
                            </a>
                        </div>
                    </section>

                    {/* API Endpoints */}
                    <section className="mb-12">
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 font-outfit">
                            Public API Endpoints
                        </h2>
                        <div className="space-y-6">
                            {endpoints.map((ep) => (
                                <div
                                    key={ep.path}
                                    className="card-3d rounded-2xl p-6 sm:p-8"
                                >
                                    <div className="flex flex-wrap items-center gap-3 mb-3">
                                        <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-mono font-bold text-sm">
                                            {ep.method}
                                        </span>
                                        <code className="text-base sm:text-lg font-mono text-slate-800 font-semibold break-all">
                                            {ep.path}
                                        </code>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900 font-outfit mb-2">
                                        {ep.summary}
                                    </h3>
                                    <p className="text-slate-600 mb-4">{ep.description}</p>
                                    <div className="bg-slate-900 rounded-xl p-4 overflow-x-auto">
                                        <p className="text-xs text-slate-400 mb-1 font-mono">
                      // Response shape
                                        </p>
                                        <code className="text-sm text-emerald-300 font-mono">
                                            {ep.response}
                                        </code>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Usage Notes */}
                    <section className="mb-12">
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 font-outfit">
                            Usage Notes
                        </h2>
                        <div className="card-3d rounded-2xl p-6 sm:p-8">
                            <div className="space-y-4 text-slate-700 font-outfit">
                                <div className="flex items-start gap-3">
                                    <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                                        1
                                    </span>
                                    <p>
                                        <strong>No authentication required</strong> for public
                                        endpoints. AI context, tools listing, and FAQs are freely
                                        accessible.
                                    </p>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                                        2
                                    </span>
                                    <p>
                                        <strong>Rate limiting</strong> applies to tool-execution
                                        endpoints (extract-tags, channel-id, etc.) at the
                                        hosting platform level.
                                    </p>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                                        3
                                    </span>
                                    <p>
                                        <strong>Caching</strong>: Static endpoints are cached for 1
                                        hour server-side and support{" "}
                                        <code className="text-purple-700">
                                            stale-while-revalidate
                                        </code>{" "}
                                        for optimal performance.
                                    </p>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                                        4
                                    </span>
                                    <p>
                                        <strong>CORS enabled</strong>: All endpoints return{" "}
                                        <code className="text-purple-700">
                                            Access-Control-Allow-Origin: *
                                        </code>{" "}
                                        for cross-origin access.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* CTA */}
                    <div className="relative group overflow-hidden rounded-[2.5rem] p-1 shadow-2xl">
                        <div className="absolute inset-0 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 bg-[length:200%_auto] animate-gradient" />
                        <div className="relative bg-slate-900 rounded-[2.4rem] p-8 sm:p-12 text-center text-white">
                            <h2 className="text-3xl sm:text-4xl font-black mb-4 font-outfit tracking-tight">
                                Ready to integrate?
                            </h2>
                            <p className="text-slate-300 text-lg sm:text-xl mb-8 max-w-xl mx-auto font-outfit">
                                Start using the API or explore our OpenAPI specification for
                                full endpoint details.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center">
                                <a
                                    href={`${baseUrl}/.well-known/openapi.yaml`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-8 py-4 bg-white text-slate-900 rounded-2xl font-black text-lg hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                                >
                                    OpenAPI Spec
                                    <FaExternalLinkAlt className="w-4 h-4" />
                                </a>
                                <Link
                                    href="/tools"
                                    className="px-8 py-4 bg-white/10 text-white border border-white/25 rounded-2xl font-black text-lg hover:bg-white/20 transition-all backdrop-blur-md flex items-center justify-center gap-2"
                                >
                                    Explore Tools
                                    <FaArrowRight className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
