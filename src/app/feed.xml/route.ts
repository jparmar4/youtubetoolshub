import { siteConfig } from "@/config/site";
import { getIndexableBlogPosts, toBlogIsoDate } from "@/config/blog";
import { resolveAuthor } from "@/config/blog/authors";
import {
  buildDiscoverFallbackUrl,
  resolveBlogDiscoverImage,
} from "@/lib/discover-image";
import { countryCPMData } from "@/lib/cpm-data";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cdata(value: string): string {
  return `<![CDATA[${value.replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
}

export async function GET() {
  const posts = [...getIndexableBlogPosts()].sort((a, b) => {
    const ta = new Date(toBlogIsoDate(a.updatedAt ?? a.date)).getTime();
    const tb = new Date(toBlogIsoDate(b.updatedAt ?? b.date)).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });
  const siteUrl = siteConfig.url;

  const flagshipPillars = [
    {
      url: `${siteUrl}/research/youtube-cpm-rpm-report-2026`,
      title: "2026–2027 YouTube Creator Economy & CPM/RPM Benchmark Report",
      category: "Research & Benchmarks",
      summary: `Late-2026 into 2027 benchmark dataset comparing Tier-1 vs Tier-2/3 YouTube CPM and RPM rates, Long-Form vs Shorts payouts, and Top 12 high-paying niches across ${countryCPMData.length} countries.`,
    },
    {
      url: `${siteUrl}/resources/youtube-cpm-rates`,
      title: `YouTube CPM & RPM Rates by Country 2026–2027 (${countryCPMData.length} Markets)`,
      category: "Monetization Data",
      summary: `YouTube CPM & RPM planning table for ${countryCPMData.length} countries heading into 2027 across US, UK, Canada, Australia, and Tier-2/3 markets.`,
    },
    {
      url: `${siteUrl}/resources/youtube-monetization-guide`,
      title: "YouTube Monetization Guide (2026–2027) — YPP Rules & RPM",
      category: "Monetization",
      summary: "YouTube Partner Program requirements, 8 creator revenue streams, CPM vs RPM formulas, and Tier-1 AdSense optimization strategies.",
    },
    {
      url: `${siteUrl}/resources/youtube-algorithm-guide`,
      title: "How the YouTube Algorithm Works (2026–2027 Guide)",
      category: "YouTube SEO",
      summary: "How YouTube ranks and recommends videos across Home, Search, Suggested, and Shorts feeds entering 2027.",
    },
  ];
  const reportDate = new Date(`${DATA_LAST_REVIEWED}T12:00:00.000Z`).toUTCString();

  const reportItem = flagshipPillars
    .map((pillar) => {
      const imgUrl = buildDiscoverFallbackUrl({
        title: pillar.title,
        category: pillar.category,
      });
      return `
    <item>
      <title>${cdata(pillar.title)}</title>
      <link>${escapeXml(pillar.url)}</link>
      <guid isPermaLink="true">${escapeXml(pillar.url)}</guid>
      <pubDate>${reportDate}</pubDate>
      <description>${cdata(pillar.summary)}</description>
      <author>${escapeXml(siteConfig.contact.email)} (${escapeXml(siteConfig.editorial.name)})</author>
      <category>${cdata(pillar.category)}</category>
      <enclosure url="${escapeXml(imgUrl)}" type="image/png" length="0" />
      <media:content url="${escapeXml(imgUrl)}" medium="image" type="image/png" width="1280" height="720" />
      <content:encoded>${cdata(
        `<figure><img src="${imgUrl}" alt="${pillar.title.replace(/"/g, "&quot;")}" width="1280" height="720" /></figure><p>${pillar.summary}</p><p><a href="${pillar.url}">Read the full 2026 guide</a> or <a href="${siteUrl}/tools/youtube-earnings-calculator">run the interactive earnings calculator</a>.</p>`,
      )}</content:encoded>
    </item>`;
    })
    .join("");

  const rssItems = posts
    .map((post) => {
      const postUrl = `${siteUrl}/blog/${post.slug}`;
      const pubDate = new Date(toBlogIsoDate(post.updatedAt ?? post.date)).toUTCString();
      const discoverImage = resolveBlogDiscoverImage(post);
      const imageUrl = discoverImage.url;
      const mimeType = discoverImage.mimeType;
      const mediaDims = ` width="${discoverImage.width}" height="${discoverImage.height}"`;
      const imgDimsAttr = ` width="${discoverImage.width}" height="${discoverImage.height}"`;
      const encodedHtml = `<figure><img src="${imageUrl}" alt="${(post.imageAlt || post.title).replace(/"/g, "&quot;")}"${imgDimsAttr} /></figure><p>${post.metaDescription}</p><p><a href="${postUrl}">Read the complete guide on YouTube Tools Hub</a> or <a href="${siteUrl}/tools">launch all free creator tools</a>.</p>`;

      const author = resolveAuthor(post.author);
      return `
    <item>
      <title>${cdata(post.title)}</title>
      <link>${escapeXml(postUrl)}</link>
      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${cdata(post.metaDescription)}</description>
      <author>${escapeXml(siteConfig.contact.email)} (${escapeXml(author.name)})</author>
      <category>${cdata(post.category)}</category>
      <enclosure url="${escapeXml(imageUrl)}" type="${mimeType}" length="0" />
      <media:content url="${escapeXml(imageUrl)}" medium="image" type="${mimeType}"${mediaDims} />
      <content:encoded>${cdata(encodedHtml)}</content:encoded>
    </item>`;
    })
    .join("");

  const latestBuildDate = posts[0]
    ? new Date(
        Math.max(
          new Date(toBlogIsoDate(posts[0].updatedAt ?? posts[0].date)).getTime(),
          new Date(`${DATA_LAST_REVIEWED}T12:00:00.000Z`).getTime(),
        ),
      ).toUTCString()
    : reportDate;

  const rssFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${cdata(`${siteConfig.name} Blog`)}</title>
    <description>${cdata(siteConfig.description)}</description>
    <link>${escapeXml(`${siteUrl}/blog`)}</link>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
    <language>en-us</language>
    <lastBuildDate>${latestBuildDate}</lastBuildDate>
    <image>
      <url>${escapeXml(`${siteUrl}/icon-512x512.png`)}</url>
      <title>${escapeXml(siteConfig.name)}</title>
      <link>${escapeXml(siteUrl)}</link>
    </image>
    ${reportItem}
    ${rssItems}
  </channel>
</rss>`;

  return new Response(rssFeed, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=1200, stale-while-revalidate=600",
    },
  });
}
