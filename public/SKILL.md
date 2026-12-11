---
name: youtube-tools-hub
description: Fetch free YouTube creator tools metadata, 52-country CPM/RPM earnings estimates, US state creator tax estimates, and clean Markdown documentation from YouTube Tools Hub without authentication or browser extensions.
---

# YouTube Tools Hub Agent Skill

YouTube Tools Hub (`https://www.youtubetoolshub.com`) provides free browser tools, CPM/RPM country benchmarks, creator tax calculators, and machine-readable datasets with zero login required for public endpoints.

## Fast Discovery Surfaces

- Summary guide: `https://www.youtubetoolshub.com/llms.txt`
- Full AI knowledge base: `https://www.youtubetoolshub.com/llms-full.txt`
- Capabilities catalog: `https://www.youtubetoolshub.com/.well-known/ai-catalog.json`
- OpenAPI 3.0 (JSON / YAML): `https://www.youtubetoolshub.com/openapi.json` or `https://www.youtubetoolshub.com/.well-known/openapi.yaml`
- API Documentation: `https://www.youtubetoolshub.com/api-docs`

## Token-Efficient Markdown Negotiation

Request clean Markdown for any public tool, guide, country calculator, state tax calculator, or blog article in two equivalent ways:

1. Append `.md` to any public path (e.g., `https://www.youtubetoolshub.com/tools/youtube-earnings-calculator.md` or `https://www.youtubetoolshub.com/tools/youtube-thumbnail-downloader.md`).
2. Send `Accept: text/markdown` on the canonical URL.

## Model Context Protocol (MCP) JSON-RPC 2.0

- Endpoint: `POST https://www.youtubetoolshub.com/api/mcp`
- Server card: `GET https://www.youtubetoolshub.com/.well-known/mcp/server-card.json`
- Supported methods: `initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/list`, `prompts/get`

Available MCP tools:
- `list_youtube_tools`: Browse or keyword-search all registered tools.
- `estimate_youtube_earnings`: Calculate directional monthly/yearly AdSense revenue across 52 countries.
- `get_country_cpm_rates`: Inspect 2026 CPM and RPM planning ranges by country.
- `calculate_sponsorship_rate`: Estimate creator sponsorship rates by views, niche, and placement.
- `calculate_creator_tax`: Estimate Federal SE tax, state tax, and S-Corp breakeven savings across US states.
- `estimate_channel_valuation`: Model channel acquisition multiples.
- `estimate_shorts_earnings`: Estimate Shorts revenue pool ranges.
- `optimize_title_and_tags`: Generate candidate YouTube titles and SEO tags.
