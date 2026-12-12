import { siteConfig } from "@/config/site";
import { getIndexableBlogPosts, toBlogIsoDate } from "@/config/blog";
import { resolveAuthor } from "@/config/blog/authors";
import { resolveBlogDiscoverImage } from "@/lib/discover-image";
import { tools } from "@/config/tools";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** CDATA-safe wrapper: `]]>` inside content would terminate the section early. */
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
  const toolUpdatedIso = `${DATA_LAST_REVIEWED}T12:00:00.000Z`;
  let maxTime = new Date(toolUpdatedIso).getTime();
  for (const p of posts) {
    const t = new Date(toBlogIsoDate(p.updatedAt ?? p.date)).getTime();
    if (!Number.isNaN(t) && t > maxTime) maxTime = t;
  }
  const feedUpdatedIso = new Date(maxTime).toISOString();

  const blogEntries = posts
    .map((post) => {
      const postUrl = `${siteUrl}/blog/${post.slug}`;
      const updated = toBlogIsoDate(post.updatedAt ?? post.date);
      const discoverImage = resolveBlogDiscoverImage(post);
      const coverUrl = discoverImage.url;
      const mimeType = discoverImage.mimeType;
      const mediaTag = `\n      <media:content url="${escapeXml(coverUrl)}" medium="image" type="${mimeType}" width="${discoverImage.width}" height="${discoverImage.height}" />`;

      const author = resolveAuthor(post.author);
      return `
    <entry>
      <title>${cdata(post.title)}</title>
      <link href="${escapeXml(postUrl)}" rel="alternate" type="text/html" />
      <link href="${escapeXml(coverUrl)}" rel="enclosure" type="${mimeType}" length="0" />${mediaTag}
      <id>${escapeXml(postUrl)}</id>
      <updated>${escapeXml(updated)}</updated>
      <summary type="html">${cdata(post.metaDescription)}</summary>
      <author>
        <name>${escapeXml(author.name)}</name>
      </author>
      <category term="${escapeXml(post.category)}" />
      <content type="html">${cdata(post.metaDescription)}</content>
    </entry>`;
    })
    .join("");

  const toolEntries = tools
    .map((tool) => {
      const toolUrl = `${siteUrl}/tools/${tool.slug}`;
      return `
    <entry>
      <title>${cdata(`${tool.name} – Free Online Tool`)}</title>
      <link href="${escapeXml(toolUrl)}" rel="alternate" type="text/html" />
      <id>${escapeXml(toolUrl)}</id>
      <updated>${escapeXml(toolUpdatedIso)}</updated>
      <summary type="html">${cdata(tool.shortDescription)}</summary>
      <author>
        <name>${escapeXml(siteConfig.name)}</name>
      </author>
      <category term="${escapeXml(tool.category)}" />
      <content type="html">${cdata(tool.description)}</content>
    </entry>`;
    })
    .join("");

  const atomFeed = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xml:lang="en">
  <title>${escapeXml(siteConfig.name)}</title>
  <subtitle>${escapeXml(siteConfig.description)}</subtitle>
  <link href="${escapeXml(`${siteUrl}/atom.xml`)}" rel="self" type="application/atom+xml" />
  <link href="https://pubsubhubbub.appspot.com/" rel="hub" />
  <link href="${escapeXml(siteUrl)}" rel="alternate" type="text/html" />
  <link href="${escapeXml(`${siteUrl}/llms.txt`)}" rel="related" type="text/plain" title="LLMs.txt" />
  <link href="${escapeXml(`${siteUrl}/llms-full.txt`)}" rel="related" type="text/plain" title="LLMs Full Context" />
  <link href="${escapeXml(`${siteUrl}/.well-known/ai.txt`)}" rel="related" type="text/plain" title="AI Crawler Guidance" />
  <id>${escapeXml(`${siteUrl}/`)}</id>
  <updated>${escapeXml(feedUpdatedIso)}</updated>
  <author>
    <name>${escapeXml(siteConfig.name)}</name>
    <email>${escapeXml(siteConfig.contact.email)}</email>
    <uri>${escapeXml(siteUrl)}</uri>
  </author>
  <rights>Copyright ${new Date().getFullYear()} ${escapeXml(siteConfig.name)}. All rights reserved.</rights>
  <generator uri="${escapeXml(siteUrl)}" version="1.0">${escapeXml(siteConfig.name)}</generator>
  <icon>${escapeXml(`${siteUrl}/icon-512x512.png`)}</icon>
  <logo>${escapeXml(`${siteUrl}/og-image.png`)}</logo>
  <category term="YouTube Tools" />
  <category term="Creator Economy" />
  <category term="SEO Tools" />
  <category term="AI Tools" />
  ${blogEntries}
  ${toolEntries}
</feed>`;

  return new Response(atomFeed, {
    headers: {
      "Content-Type": "application/atom+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=1200, stale-while-revalidate=600",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
