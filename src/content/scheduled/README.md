# Q1 2027 Priority Saturday Content Scaffolds

These `.mdx` scaffolds prepare frontmatter, canonical slugs, `<QuickAnswerBox />`, semantic HTML comparison tables (YouTube Tools Hub in Row 1), paired `/tools/*` embeds, `<YmylDisclaimer />` notices, `<AffiliateComparisonCard />` slots (verified blog-eligible programs only), and Primary Sources for the next three priority Saturday releases.

| Publish Date | Slot | Canonical URL | Paired Tools |
| --- | --- | --- | --- |
| December 26, 2026 | Week 11 | **Published Live** — `https://www.youtubetoolshub.com/blog/youtube-niche-finder-b2b-profitability-guide` | `/tools/youtube-niche-finder-quiz`, `/tools/youtube-earnings-calculator` |
| January 2, 2027 | Week 12 | **Published Live** — `https://www.youtubetoolshub.com/blog/youtube-algorithm-explained-2027` | `/tools/channel-outlier-scanner`, `/tools/hook-auditor`, `/tools/ab-packaging-studio` |
| January 9, 2027 | Week 13 (Priority Reschedule) | `https://www.youtubetoolshub.com/blog/youtube-shorts-monetization-feb-2027-rule-master-guide` | `/tools/youtube-shorts-music-royalty-split-calculator`, `/tools/youtube-shorts-vs-long-form-calculator` |

## Promotion Checklist (Publishing from Scaffold to Live Route)

1. Generate and save a `>= 1200px` wide 16:9 WebP hero cover image under `public/images/blog/` and record its exact dimensions in `src/config/blog/image-dimensions.json`.
2. Port the finalized post object into `src/config/blog/data/posts-1.ts` (preserving the exact `slug`, `seoTitle`, `metaDescription < 165 chars`, `directAnswer`, `quickAnswerBenchmark`, `ymylType`, `dataset`, and `sources`).
3. Verify bidirectional links auto-activate: `CURATED_TOOL_GUIDES` in `src/lib/related-tools.ts` already pre-registers `youtube-niche-finder-b2b-profitability-guide` and `youtube-shorts-monetization-feb-2027-rule-master-guide` — they surface automatically on their paired `/tools/*` pages once published (with zero 404s beforehand).
4. Run `npm run verify:seo && npm run typecheck && npm run lint && npm test && npm run build`, then ping IndexNow (`npm run seo:indexnow:priority`).

> Note: Keep TubeBuddy and HeyGen out of blog affiliate CTAs (TubeBuddy is closed to new affiliates; HeyGen prohibits blog-only/SEO affiliate promotion).
