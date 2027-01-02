import { siteConfig } from "@/config/site";
import { tools } from "@/config/tools";
import { countryCPMData, isCountryEarningsIndexable } from "@/lib/cpm-data";
import { US_STATE_CREATOR_TAXES } from "@/data/usStateCreatorTaxes";
import { isUsStateTaxIndexable } from "@/config/index-policy";
import { COMPETITOR_ALTERNATIVES } from "@/data/competitorAlternatives";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";

export function buildArdAndCatalogManifest() {
  const baseUrl = siteConfig.url;
  const host = new URL(baseUrl).host;

  return {
    entries: [
      {
        identifier: `urn:air:${host}:mcp-server:mcp`,
        displayName: "YouTube Tools Hub MCP Server",
        type: "application/mcp-server-card+json",
        url: `${baseUrl}/.well-known/mcp/server-card.json`,
        description:
          `Model Context Protocol server card exposing YouTube earnings modeling across ${countryCPMData.length} countries, sponsorship rates, US creator tax deductions, channel valuation multiples, Shorts payouts, and 4K thumbnail URL resolution.`,
        capabilities: [
          "list_youtube_tools",
          "estimate_youtube_earnings",
          "get_country_cpm_rates",
          "get_youtube_thumbnail_urls",
          "estimate_sponsorship_rate",
          "estimate_channel_valuation",
          "estimate_shorts_earnings",
          "calculate_youtube_tax_deductions",
        ],
        representativeQueries: [
          "How much does YouTube pay for 100,000 views in the USA?",
          "Compare Tier-1 YouTube CPM and RPM rates by country",
          "Estimate brand sponsorship rate and LLC vs S-Corp creator taxes",
        ],
      },
      {
        identifier: `urn:air:${host}:creator-skill:skill`,
        displayName: "YouTube Tools Hub Agent Skill",
        type: 'text/markdown; profile="urn:air:agent-skills"',
        url: `${baseUrl}/SKILL.md`,
        description:
          `Agent Skills operational guide for calling the MCP endpoint, requesting Markdown via Accept: text/markdown or .md URLs, and browsing all ${tools.length} browser-based creator tools without login.`,
        capabilities: [
          "MarkdownNegotiation",
          "MCPEndpoint",
          "PublicCreatorDatasets",
        ],
        representativeQueries: [
          "How do AI agents read YouTube Tools Hub pages in Markdown?",
          "What MCP tools and REST endpoints does YouTube Tools Hub provide?",
        ],
      },
      {
        identifier: `urn:air:${host}:ai-catalog:catalog`,
        displayName: "YouTube Tools Hub Public API & Tools Catalog",
        type: "application/ai-catalog+json",
        url: `${baseUrl}/.well-known/ai-catalog.json`,
        description:
          `Complete catalog of ${tools.length} free browser tools, OpenAPI specification, and machine-readable YouTube CPM/RPM benchmarks.`,
        capabilities: [
          "OpenAPI3Spec",
          "CreatorCalculators",
          "ThumbnailAndSEOTools",
        ],
        representativeQueries: [
          "List all free browser YouTube tools on YouTube Tools Hub",
          "Download HD YouTube thumbnails or extract video tags via API",
        ],
      },
    ],
    schema_version: "1.0",
    name: siteConfig.name,
    url: baseUrl,
    last_reviewed: DATA_LAST_REVIEWED,
    authentication: "none_for_public_tools_and_docs",
    content_signals: {
      search: "yes",
      "ai-input": "yes",
      "ai-train": "yes",
    },
    specifications: {
      ard_json: `${baseUrl}/.well-known/ard.json`,
      llms_txt: `${baseUrl}/llms.txt`,
      llms_full_txt: `${baseUrl}/llms-full.txt`,
      ai_txt: `${baseUrl}/.well-known/ai.txt`,
      ai_plugin: `${baseUrl}/.well-known/ai-plugin.json`,
      openapi_json: `${baseUrl}/openapi.json`,
      openapi_yaml: `${baseUrl}/.well-known/openapi.yaml`,
      mcp_server_card: `${baseUrl}/.well-known/mcp/server-card.json`,
      mcp_endpoint: `${baseUrl}/api/mcp`,
      skill_md: `${baseUrl}/SKILL.md`,
      api_docs: `${baseUrl}/api-docs`,
      markdown_negotiation:
        "Send Accept: text/markdown header or append .md to any public page URL.",
    },
    coverage: {
      total_tools: tools.length,
      total_cpm_countries: countryCPMData.length,
      indexed_cpm_countries: countryCPMData.filter((c) =>
        isCountryEarningsIndexable(c.code),
      ).length,
      total_us_jurisdictions: US_STATE_CREATOR_TAXES.length,
      indexed_us_jurisdictions: US_STATE_CREATOR_TAXES.filter((s) =>
        isUsStateTaxIndexable(s.slug),
      ).length,
      competitor_alternatives: COMPETITOR_ALTERNATIVES.length,
    },
    tools: tools.map((t) => ({
      slug: t.slug,
      name: t.name,
      category: t.primaryCategory || t.category,
      is_ai: Boolean(t.isAI),
      url: `${baseUrl}/tools/${t.slug}`,
      markdown_url: `${baseUrl}/tools/${t.slug}.md`,
      api_url: `${baseUrl}/api/tools/${t.slug}`,
    })),
  };
}
