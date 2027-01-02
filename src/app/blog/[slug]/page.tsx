import { Metadata } from "next";

import { notFound } from "next/navigation";
import NextImage from "next/image";
import Link from "next/link";

import ShareButtons from "@/components/ui/ShareButtons";
import ReadingProgressBar from "@/components/ui/ReadingProgressBar";
import FaqAccordion from "@/components/ui/FaqAccordion";
import { FaArrowLeft, FaClock, FaCalendar, FaArrowRight, FaTools, FaQuestionCircle } from "react-icons/fa";
import { getBlogPostBySlug, getRelatedPosts, getAllBlogPosts, toBlogIsoDate } from "@/config/blog";
import { getCoverDimensions } from "@/config/blog/image-dimensions";
import { resolveBlogDiscoverImage } from "@/lib/discover-image";
import { resolveAuthor, getAuthorPageUrl } from "@/config/blog/authors";
import { siteConfig } from "@/config/site";
import { NOINDEX_BLOG_SLUGS } from "@/config/index-policy";
import { getArticleSchema, getBreadcrumbSchema, getDatasetSchema, getFAQSchema, getSoftwareApplicationSchema, getVideoObjectSchema, getGlobalAlternates, getPersonSchema, getHowToSchema, noIndexRobots } from "@/lib/seo";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import { getClusterSiblings } from "@/lib/topic-clusters";
import { processContent, extractYoutubeVideoIds, extractTocHeadings } from "@/lib/content-processor";
import {
    getCanonicalCategorySlug,
    getCategoryDisplayName,
} from "@/config/blog/categories";

import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import NewsletterSignup from "@/components/ui/NewsletterSignup";
import QuickAnswerCapsule from "@/components/seo/QuickAnswerCapsule";
import QuickAnswerBox from "@/components/blog/QuickAnswerBox";
import YmylDisclaimer from "@/components/blog/YmylDisclaimer";
import PrimarySources from "@/components/blog/PrimarySources";
import { getPrimarySourcesForPost, getYmylDisclaimerType } from "@/lib/ymyl";
import TableOfContents, { TocHeading } from "@/components/blog/TableOfContents";
import {
    getRelatedToolsForPost,
    getPriorityTools,
    isMonetizationPost,
} from "@/lib/related-tools";
import EarningsCalculatorCTA from "@/components/blog/EarningsCalculatorCTA";
import AdSlot from "@/components/ads/AdSlot";
import InternationalPayoutCallout from "@/components/ads/InternationalPayoutCallout";
import { AdSectionPrioritize, AdSectionIgnore } from "@/components/ads/AdSectionTarget";
import HighRpmSidebar from "@/components/tools/HighRpmSidebar";
import { AD_SLOTS } from "@/lib/adsense";
// Only known posts exist — unknown slugs must be hard 404s (not soft-404 + indexable)
export const dynamicParams = false;

/**
 * Produces a 40-60 word summary paragraph from `post.directAnswer` (preferred)
 * with safe fallback to `post.excerpt` padded or trimmed to the target range.
 */
function buildBlogDirectAnswer(
    rawAnswer: string,
    categoryName: string,
    readTimeLabel: string,
): string {
    const cleaned = rawAnswer.replace(/\s+/g, " ").trim();
    const words = cleaned.split(" ").filter(Boolean);

    if (words.length > 60) {
        return `${words.slice(0, 56).join(" ").replace(/[.,;:!?-]+$/, "")}.`;
    }

    if (words.length < 40) {
        const base = cleaned.replace(/[.!?]+$/, "");
        const suffixes = [
            `This updated 2026–2027 ${categoryName.toLowerCase()} resource from YouTube Tools Hub breaks down verified payout data, channel benchmarks, and practical steps so creators can apply every strategy quickly during a focused ${readTimeLabel} session.`,
            `Explore verified 2026–2027 ${categoryName.toLowerCase()} workflows, real creator benchmarks, and key revenue takeaways in this concise ${readTimeLabel} playbook.`,
            `Explore verified 2026–2027 ${categoryName.toLowerCase()} insights and real creator benchmarks in this ${readTimeLabel} guide.`,
            `Covers verified 2026–2027 ${categoryName.toLowerCase()} benchmarks and actionable creator strategies.`,
        ];
        for (const suffix of suffixes) {
            const candidate = `${base}. ${suffix}`;
            const count = candidate.split(/\s+/).filter(Boolean).length;
            if (count >= 40 && count <= 60) {
                return candidate;
            }
        }
        const fallback = `${base}. Verified 2026–2027 creator benchmarks, monetization rules, and practical step-by-step workflows reviewed by YouTube Tools Hub editorial specialists to help channels grow faster and capture higher Tier-1 revenue.`;
        const fbWords = fallback.split(/\s+/).filter(Boolean);
        return fbWords.length > 60
            ? `${fbWords.slice(0, 56).join(" ").replace(/[.,;:!?-]+$/, "")}.`
            : fallback;
    }

    return cleaned;
}

// Generate static params
export function generateStaticParams() {
    const posts = getAllBlogPosts();
    return posts.map((post) => ({ slug: post.slug }));
}

// Generate metadata
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const post = getBlogPostBySlug(slug);

    if (!post) {
        return {
            title: "Post Not Found",
            robots: { index: false, follow: false },
        };
    }

    const isoDate = toBlogIsoDate(post.date);
    // dateModified only moves when the post was genuinely revised — never
    // fake freshness by copying the publish date into modified fields.
    const modifiedIso = post.updatedAt ? toBlogIsoDate(post.updatedAt) : isoDate;
    const discoverImage = resolveBlogDiscoverImage(post);
    const pinterestDims = post.pinterestImage
        ? getCoverDimensions(post.pinterestImage)
        : undefined;
    const author = resolveAuthor(post.author);
    const authorUrl = `${siteConfig.url}${getAuthorPageUrl(author)}`;

    // Prefer absolute titles so long post names are not double-padded by a long template.
    // Priority: hand-written post.seoTitle > full title + brand > bare title >
    // word-boundary shortening. Never a mid-word slice with an ellipsis — that
    // renders as "… Requirements, Payouts &…" and depresses CTR.
    const fullTitle = `${post.title} | YouTube Tools Hub`;
    const shortenToWord = (value: string, max: number) => {
        if (value.length <= max) return value;
        const cut = value.slice(0, max);
        const lastSpace = cut.lastIndexOf(" ");
        return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut)
            // Drop dangling punctuation so we never end on "&", ":" or ",".
            .replace(/[\s\-–—:,;&|(]+$/, "");
    };
    const serTitle =
        post.seoTitle?.trim() ||
        (fullTitle.length <= 62
            ? fullTitle
            : post.title.length <= 62
                ? post.title
                : shortenToWord(post.title, 60));

    return {
        title: { absolute: serTitle },
        description: post.metaDescription,
        keywords: post.keywords,
        authors: [{ name: author.name, url: authorUrl }],
        // noindex, but keep follow: these archived/off-topic posts still link to
        // canonical money pages, and nofollow would throw that internal equity away.
        robots: NOINDEX_BLOG_SLUGS.has(slug)
            ? noIndexRobots
            : {
                index: true,
                follow: true,
                googleBot: {
                    index: true,
                    follow: true,
                    "max-image-preview": "large",
                    "max-snippet": -1,
                    "max-video-preview": -1,
                },
            },
        openGraph: {
            title: post.title,
            description: post.metaDescription,
            type: "article",
            url: `${siteConfig.url}/blog/${slug}`,
            publishedTime: isoDate,
            modifiedTime: modifiedIso,
            authors: [author.name],
            section: post.category,
            tags: post.keywords,
            images: [
                {
                    url: discoverImage.url,
                    width: discoverImage.width,
                    height: discoverImage.height,
                    alt: post.imageAlt || post.title,
                },
                ...(post.pinterestImage
                    ? [
                        {
                            url: `${siteConfig.url}${post.pinterestImage}`,
                            ...(pinterestDims
                                ? { width: pinterestDims.width, height: pinterestDims.height }
                                : {}),
                            alt: post.pinterestImageAlt || `${post.title} Pinterest guide`,
                        },
                    ]
                    : []),
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: post.title,
            description: post.metaDescription,
            images: [discoverImage.url],
        },
        alternates: getGlobalAlternates(`/blog/${slug}`),
        other: {
            "article:author": authorUrl,
            "article:published_time": isoDate,
            "article:modified_time": modifiedIso,
            "article:section": post.category,
        },
    };
}



export default async function BlogPostPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const post = getBlogPostBySlug(slug);

    if (!post) {
        notFound();
    }

    const relatedPosts = getRelatedPosts(slug, 4);
    const relatedTools = getRelatedToolsForPost(post, 4);
    const priorityTools = getPriorityTools(6);
    const showEarningsCta = isMonetizationPost(post);
    const isoDate = toBlogIsoDate(post.date);
    // dateModified only moves when the post was genuinely revised — never
    // fake freshness by copying the publish date into modified fields.
    const modifiedIso = post.updatedAt ? toBlogIsoDate(post.updatedAt) : isoDate;
    const discoverImage = resolveBlogDiscoverImage(post);
    const pinterestDims = post.pinterestImage
        ? getCoverDimensions(post.pinterestImage)
        : undefined;
    const author = resolveAuthor(post.author);
    const authorUrl = `${siteConfig.url}${getAuthorPageUrl(author)}`;
    const categoryName = getCategoryDisplayName(post);
    const readTimeLabel = /read$/i.test(String(post.readTime || ""))
        ? String(post.readTime)
        : `${post.readTime} read`;
    const blogDirectAnswer = buildBlogDirectAnswer(
        post.directAnswer ?? post.excerpt,
        categoryName,
        readTimeLabel,
    );
    const pairedTool = relatedTools[0];
    const ymylType = getYmylDisclaimerType(post);
    const primarySources = getPrimarySourcesForPost(post);
    const displayUpdatedDate = post.updatedAt ?? post.date;
    const defaultBenchmark = showEarningsCta
        ? "Formula: Est. Earnings = (Views ÷ 1,000) × RPM · Tier-1 Avg $4–$12 RPM"
        : `Paired Utility: ${pairedTool ? `${pairedTool.name} ($0, No Signup)` : "YouTube Tools Hub Browser Suite ($0)"}`;
    const quickAnswerBenchmark = post.quickAnswerBenchmark || defaultBenchmark;

    const tocHeadings: TocHeading[] = extractTocHeadings(post.content);

    // Generate structured data for SEO
    const articleSchema = getArticleSchema({
        title: post.title,
        description: post.metaDescription,
        author: author.name,
        authorRole: author.role,
        authorUrl,
        authorId: `${authorUrl}#person`,
        datePublished: isoDate,
        dateModified: modifiedIso,
        url: `${siteConfig.url}/blog/${slug}`,
        keywords: post.keywords,
        imageUrl: discoverImage.url,
        imageWidth: discoverImage.width,
        imageHeight: discoverImage.height,
        imageAlt: post.imageAlt || post.title,
        secondaryImageUrl: post.pinterestImage
            ? `${siteConfig.url}${post.pinterestImage}`
            : undefined,
        secondaryImageWidth: pinterestDims?.width,
        secondaryImageHeight: pinterestDims?.height,
        secondaryImageAlt: post.pinterestImageAlt || post.title,
        section: post.category,
        inLanguage: "en",
        // Entity edges: the free tools this guide covers, so AI engines
        // associate the article's answer with those tool URLs.
        mentions: relatedTools.map((tool) => ({
            "@id": `${siteConfig.url}/tools/${tool.slug}#software`,
            name: tool.name,
        })),
    });

    const breadcrumbSchema = getBreadcrumbSchema([
        { name: "Home", url: siteConfig.url },
        { name: "Blog", url: `${siteConfig.url}/blog` },
        { name: post.title, url: `${siteConfig.url}/blog/${slug}` },
    ]);

    const faqSchema = post.faq && post.faq.length >= 2 ? getFAQSchema(post.faq) : null;
    const howToSchema =
        post.howTo && post.howTo.steps.length >= 2
            ? getHowToSchema({
                name: post.howTo.name,
                description: post.howTo.description,
                totalTime: post.howTo.totalTime,
                steps: post.howTo.steps,
            })
            : null;
    const pairedSoftwareSchema = pairedTool
        ? getSoftwareApplicationSchema({
            name: pairedTool.name,
            description: pairedTool.shortDescription,
            url: `${siteConfig.url}/tools/${pairedTool.slug}`,
            category: pairedTool.category,
            dateModified: DATA_LAST_REVIEWED,
        })
        : null;

    const authorSchema = getPersonSchema({
        name: author.name,
        id: `${authorUrl}#person`,
        url: authorUrl,
        jobTitle: author.role,
        description: author.bio,
        image: author.photo ? `${siteConfig.url}${author.photo}` : undefined,
        sameAs: [siteConfig.url, ...(author.socialLinks ?? []).map((link) => link.url)],
    });

    // Plain-text cluster siblings for topical authority (no new UI chrome)
    const clusterSiblings = getClusterSiblings(`/blog/${slug}`, 5);

    const videoIds = extractYoutubeVideoIds(post.content);
    const declaredDuration = post.video?.duration;
    const videoSchemas = videoIds.map((id) => getVideoObjectSchema({
        name: `${post.title} (Video)`,
        description: `Video content from: ${post.title}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
        uploadDate: isoDate,
        duration: declaredDuration ?? "PT10M",
        embedUrl: `https://www.youtube.com/embed/${id}`,
        contentUrl: `https://www.youtube.com/watch?v=${id}`
    }));

    const datasetSchema = post.dataset
        ? getDatasetSchema({
            name: post.dataset.name,
            description: post.dataset.description,
            url: `${siteConfig.url}/blog/${slug}`,
            dateModified: modifiedIso,
            temporalCoverage: post.dataset.temporalCoverage,
            variableMeasured: post.dataset.variableMeasured,
            spatialCoverage: post.dataset.spatialCoverage,
        })
        : null;

    const blogSchemasToCombine: Record<string, unknown>[] = [
        articleSchema,
        breadcrumbSchema,
        authorSchema,
    ];
    if (pairedSoftwareSchema) blogSchemasToCombine.push(pairedSoftwareSchema);
    if (faqSchema) blogSchemasToCombine.push(faqSchema);
    if (howToSchema) blogSchemasToCombine.push(howToSchema);
    if (datasetSchema) blogSchemasToCombine.push(datasetSchema);
    if (videoSchemas.length > 0) blogSchemasToCombine.push(...videoSchemas);

    const combinedBlogGraphSchema = {
        "@context": "https://schema.org",
        "@graph": blogSchemasToCombine.map((item) =>
            Object.fromEntries(Object.entries(item).filter(([k]) => k !== "@context")),
        ),
    };

    return (
        <>
            {/* GEO/AEO Head for AI discoverability */}
            <GeoAeoHead {...GEO_AEO_PRESETS.blogPost(
                post.title,
                post.metaDescription,
                author.name,
                author.role,
                modifiedIso,
            )} pathname={`/blog/${post.slug}`} />
            {/* Consolidated JSON-LD Structured Data Graph for AI Answer Engines & Search Crawlers */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(combinedBlogGraphSchema),
                }}
            />

            <div className="min-h-screen bg-slate-50 overflow-x-clip">
                <ReadingProgressBar />
                {/* Header */}
                <header className="google-anno-skip py-8 lg:py-12 relative overflow-hidden text-center lg:text-left">
                    <div className="absolute top-0 left-0 w-full h-full bg-white/50 backdrop-blur-3xl -z-10" />
                    <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-200/20 blur-[100px] rounded-full -z-10" />

                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                        {/* Back Link */}
                        <AdSectionIgnore>
                            <Link
                                href="/blog"
                                className="inline-flex items-center gap-2 text-slate-600 hover:text-purple-700 mb-6 group transition-colors font-semibold"
                            >
                                <FaArrowLeft className="group-hover:-translate-x-1 transition-transform" />
                                Back to Blog
                            </Link>
                        </AdSectionIgnore>

                        <AdSectionPrioritize>
                            <div className="max-w-4xl mx-auto text-center">
                                {/* Category */}
                                <div className="mb-5 flex justify-center">
                                    <Link
                                        href={`/blog/category/${getCanonicalCategorySlug(post)}`}
                                        className="inline-block px-4 py-1.5 text-sm font-bold bg-purple-100 text-purple-700 rounded-full tracking-wide hover:bg-purple-200 transition-colors"
                                    >
                                        {getCategoryDisplayName(post)}
                                    </Link>
                                </div>

                                {/* Title */}
                                <h1 className="text-3xl md:text-4xl lg:text-5xl font-black font-outfit text-slate-900 mb-5 leading-tight tracking-tight" data-speakable>
                                    {post.title}
                                </h1>

                                {/* Visible Last Updated Badge near top of every blog post */}
                                <div className="mb-5 flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-800">
                                        <FaCalendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        <span>
                                            Last Updated:{" "}
                                            <time dateTime={modifiedIso}>{displayUpdatedDate}</time>
                                        </span>
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-slate-700">
                                        <FaClock className="w-3 h-3 text-purple-600 shrink-0" aria-hidden="true" />
                                        <span>{readTimeLabel}</span>
                                    </span>
                                </div>

                                <QuickAnswerBox
                                    eyebrow={`${categoryName} · Quick Answer`}
                                    answer={blogDirectAnswer}
                                    benchmark={quickAnswerBenchmark}
                                    pairedTool={
                                        pairedTool
                                            ? {
                                                href: `/tools/${pairedTool.slug}`,
                                                label: `Try ${pairedTool.name.replace(/^YouTube\s+/i, "")}`,
                                            }
                                            : undefined
                                    }
                                    className="mb-6"
                                />

                                <div className="summary text-lg text-slate-700 leading-relaxed max-w-2xl mx-auto mb-8" data-speakable>
                                    {post.metaDescription}
                                </div>

                                {/* Meta */}
                                <div className="flex flex-wrap items-center justify-center gap-6 text-slate-600 border-t border-slate-200 pt-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center text-white font-bold text-lg shadow-md">
                                            {author.name.charAt(0)}
                                        </div>
                                        <div className="text-left">
                                            <Link
                                                href={getAuthorPageUrl(author)}
                                                className="block text-slate-900 font-bold hover:text-purple-700 transition-colors"
                                            >
                                                {author.name}
                                            </Link>
                                            <span className="text-sm text-slate-600">{author.role}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-6">
                                        <span className="flex items-center gap-2">
                                            <FaCalendar className="w-4 h-4 text-purple-600" />
                                            <time dateTime={isoDate}>{post.date}</time>
                                        </span>
                                        {post.updatedAt && (
                                            <span className="flex items-center gap-2">
                                                <FaCalendar className="w-4 h-4 text-purple-600" />
                                                <span>
                                                    Updated{" "}
                                                    <time dateTime={modifiedIso}>{post.updatedAt}</time>
                                                </span>
                                            </span>
                                        )}
                                        <span className="flex items-center gap-2">
                                            <FaClock className="w-4 h-4 text-purple-600" />
                                            {post.readTime}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </AdSectionPrioritize>
                    </div>
                </header>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">

                        {/* Main Content Column */}
                        <div className="lg:col-span-8 min-w-0">
                            {/* Featured Image — explicit width/height >= 1200px for Google Discover & Googlebot-Image */}
                            <div className="relative w-full rounded-2xl overflow-hidden shadow-2xl shadow-purple-900/10 mb-10">
                                <NextImage
                                    src={discoverImage.localSrc}
                                    alt={post.imageAlt || post.title}
                                    width={discoverImage.width}
                                    height={discoverImage.height}
                                    sizes="(max-width: 768px) 100vw, 1200px"
                                    className="w-full h-auto aspect-video object-cover"
                                    priority
                                    fetchPriority="high"
                                    unoptimized={discoverImage.isFallback}
                                />
                            </div>

                            {/* Money posts: calculator CTA above the fold for SEO + conversion */}
                            {showEarningsCta && (
                                <EarningsCalculatorCTA
                                    variant="card"
                                    contextLabel="Related free tool for this guide"
                                />
                            )}

                            {/* AI Answer Capsule for LLMs and Featured Snippets */}
                            <AdSectionPrioritize>
                                <QuickAnswerCapsule
                                    question={`Quick Takeaways: Key insights from "${post.title}"`}
                                    answer={post.metaDescription}
                                    keyPoints={[
                                        `Topic: ${post.category} · Estimated read time: ${post.readTime}`,
                                        `Includes practical benchmarks, templates & data reviewed ${DATA_LAST_REVIEWED}`,
                                        `Written by ${author.name} (${author.role})`,
                                        `Actionable creator strategies with zero fluff or filler`,
                                    ]}
                                    badgeText="AI Article Summary"
                                    verifiedNote={`Written and reviewed by ${author.name} — last full review ${DATA_LAST_REVIEWED}`}
                                    className="mb-8"
                                />

                                {/* High-viewability post-summary unit for mobile Discover & Search visitors
                                    (lazy=true lifts inart01 Active View Viewability above 27% & Coverage above 36%) */}
                                <AdSlot
                                    slot={AD_SLOTS.IN_ARTICLE[0]}
                                    preset="in-article"
                                    lazy={true}
                                    className="mb-8"
                                />
                            </AdSectionPrioritize>

                            {/* In-Article Table of Contents for Google Jump-to sitelinks */}
                            {tocHeadings.length >= 2 && (
                                <div className="google-anno-skip">
                                    <TableOfContents headings={tocHeadings} className="mb-8" />
                                </div>
                            )}

                            {ymylType && <YmylDisclaimer type={ymylType} className="mb-8" />}

                            <article>
                                <AdSectionPrioritize>
                                {/* Article Content */}
                                <div className="article-prose max-w-none">
                                    {processContent(post.content, {
                                        // Mid-article touch right after first H2 on every post
                                        injectEarningsCtaAfterH2: showEarningsCta
                                            ? 1
                                            : 0,
                                        pairedTool: pairedTool
                                            ? {
                                                slug: pairedTool.slug,
                                                name: pairedTool.name,
                                                shortDescription: pairedTool.shortDescription,
                                            }
                                            : undefined,
                                    })}
                                </div>
                                </AdSectionPrioritize>

                                {post.pinterestImage && (
                                    <figure className="max-w-sm mx-auto my-10 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
                                        <NextImage
                                            src={post.pinterestImage}
                                            alt={post.pinterestImageAlt || post.title}
                                            width={pinterestDims?.width ?? 1024}
                                            height={pinterestDims?.height ?? 1536}
                                            sizes="(min-width: 1024px) 384px, 80vw"
                                            className="w-full h-auto"
                                        />
                                        <figcaption className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-slate-600">
                                            <span>
                                                {post.pinterestImageAlt || `Save this ${post.category} reference guide to Pinterest.`}
                                            </span>
                                            <a
                                                href={`https://pinterest.com/pin/create/button/?url=${encodeURIComponent(`${siteConfig.url}/blog/${post.slug}`)}&media=${encodeURIComponent(`${siteConfig.url}${post.pinterestImage}`)}&description=${encodeURIComponent(post.pinterestImageAlt || post.title)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition-colors"
                                            >
                                                Pin it
                                            </a>
                                        </figcaption>
                                    </figure>
                                )}

                                {/* Topic-cluster internal links (plain text, no new component) */}
                                {clusterSiblings.length > 0 && (
                                    <p className="mt-10 text-slate-600 leading-relaxed">
                                        Related guides on this topic:{" "}
                                        {clusterSiblings.map((sib, i) => (
                                            <span key={sib.path}>
                                                <Link
                                                    href={sib.path}
                                                    className="text-purple-600 font-semibold hover:underline"
                                                >
                                                    {sib.title}
                                                </Link>
                                                {i < clusterSiblings.length - 1 ? " · " : ""}
                                            </span>
                                        ))}
                                        .
                                    </p>
                                )}

                                {/* End money CTA — final conversion touch */}
                                {showEarningsCta && (
                                    <AdSectionPrioritize>
                                        <div className="space-y-8 my-8">
                                            <EarningsCalculatorCTA variant="banner" />
                                            <InternationalPayoutCallout />
                                        </div>
                                    </AdSectionPrioritize>
                                )}

                                {/* Tags */}
                                {post.keywords && post.keywords.length > 0 && (
                                    <div className="mt-12 pt-8 border-t border-slate-200">
                                        <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4">Topics</h3>
                                        <div className="flex flex-wrap gap-2">
                                            {post.keywords.slice(0, 8).map((keyword, index) => (
                                                <span
                                                    key={index}
                                                    className="px-4 py-2 bg-slate-100 text-slate-700 rounded-full text-sm font-medium hover:bg-purple-100 hover:text-purple-700 transition-colors cursor-default"
                                                >
                                                    {keyword}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* FAQ Section */}
                                {post.faq && post.faq.length > 0 && (
                                    <div className="mt-14 p-6 sm:p-8 bg-slate-100/70 rounded-3xl border border-slate-200/70">
                                        <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3 font-outfit">
                                            <FaQuestionCircle className="w-6 h-6 text-purple-600 shrink-0" />
                                            Frequently Asked Questions
                                        </h2>
                                        <FaqAccordion items={post.faq} headingLevel="h3" />
                                    </div>
                                )}

                                {/* Related free tools CTA — strong internal links for SEO */}
                                {relatedTools.length > 0 && (
                                    <div className="mt-12 p-6 md:p-8 rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50 to-white">
                                        <h2 className="text-xl md:text-2xl font-bold text-slate-900 mb-2 flex items-center gap-2">
                                            <FaTools className="text-purple-600" />
                                            Free tools for this topic
                                        </h2>
                                        <p className="text-slate-600 mb-6">
                                            Apply what you just read with free creator tools — no signup required.
                                        </p>
                                        <div className="grid sm:grid-cols-2 gap-3">
                                            {relatedTools.map((tool) => (
                                                <Link
                                                    key={tool.slug}
                                                    href={`/tools/${tool.slug}`}
                                                    className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-purple-400 hover:shadow-md transition-all"
                                                >
                                                    <span className="font-semibold text-slate-800 group-hover:text-purple-700 text-sm md:text-base">
                                                        {tool.name}
                                                    </span>
                                                    <FaArrowRight className="text-purple-600 group-hover:translate-x-1 transition-transform shrink-0" />
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Primary Sources & Official References (YMYL E-E-A-T) */}
                                <PrimarySources
                                    sources={primarySources}
                                    reviewedDate={displayUpdatedDate}
                                />

                                {/* Share */}
                                <AdSectionIgnore>
                                    <div className="mt-12 pt-8 border-t border-slate-200">
                                        <ShareButtons
                                            url={`${siteConfig.url}/blog/${post.slug}`}
                                            title={post.title}
                                            description={post.metaDescription}
                                            pinterestImage={post.pinterestImage ? `${siteConfig.url}${post.pinterestImage}` : undefined}
                                        />
                                    </div>
                                </AdSectionIgnore>
                            </article>

                            {/* Recommended Content / Multiplex Ad Unit */}
                            <AdSlot slot={AD_SLOTS.MULTIPLEX} preset="multiplex" label="Recommended For Creators" className="my-10" />

                            {/* Newsletter CTA */}
                            <AdSectionIgnore>
                                <div className="my-12">
                                    <NewsletterSignup />
                                </div>
                            </AdSectionIgnore>

                            {/* Related Posts */}
                            <AdSectionIgnore>
                                <div className="mt-16">
                                    {relatedPosts.length > 0 && (
                                        <>
                                            <h2 className="text-2xl font-bold text-slate-900 mb-8">
                                                Keep Reading
                                            </h2>
                                            <div className="grid md:grid-cols-2 gap-6">
                                                {relatedPosts.map((relatedPost) => (
                                                    <Link key={relatedPost.slug} href={`/blog/${relatedPost.slug}`} className="group">
                                                        <article className="h-full bg-white rounded-2xl p-5 border border-slate-100 hover:shadow-xl hover:shadow-purple-900/5 hover:-translate-y-1 transition-all duration-300">
                                                            <span className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded-md uppercase tracking-wide">
                                                                {getCategoryDisplayName(relatedPost)}
                                                            </span>
                                                            <h3 className="text-lg font-bold text-slate-900 mt-3 mb-2 group-hover:text-purple-600 transition-colors leading-tight">
                                                                {relatedPost.title}
                                                            </h3>
                                                            <p className="text-sm text-slate-600 line-clamp-2">
                                                                {relatedPost.excerpt}
                                                            </p>
                                                        </article>
                                                    </Link>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </AdSectionIgnore>
                        </div>

                        <HighRpmSidebar
                            stateTaxHref="/tools/creator-tax-calculator"
                            stateTaxLabel="Compare 50 US State Creator Taxes"
                        />
                    </div>
                </div>

                {/* CTA with specific high-intent tools */}
                <AdSectionIgnore>
                <section className="py-20 bg-slate-50">
                    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="bg-white rounded-[2.5rem] p-8 md:p-12 text-center border border-slate-200 shadow-2xl shadow-purple-900/5 relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-100/50 rounded-bl-full -z-0 opacity-50" />

                            <div className="relative z-10">
                                <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-6">
                                    Ready to Level Up Your Channel?
                                </h2>
                                <p className="text-lg text-slate-600 mb-8 max-w-xl mx-auto">
                                    Put these tips into action with free YouTube tools — titles, tags, thumbnails, and earnings estimates.
                                </p>
                                <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-center mb-6">
                                    {(relatedTools.length > 0 ? relatedTools : priorityTools).slice(0, 3).map((tool) => (
                                        <Link
                                            key={tool.slug}
                                            href={`/tools/${tool.slug}`}
                                            className="inline-flex items-center gap-2 px-5 py-3 bg-purple-50 text-purple-800 rounded-xl font-semibold hover:bg-purple-100 transition-colors text-sm"
                                        >
                                            {tool.name.replace(/^YouTube\s+/i, "")}
                                        </Link>
                                    ))}
                                </div>
                                <Link
                                    href="/tools"
                                    className="inline-flex items-center gap-2 px-10 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
                                >
                                    Explore All Free Tools
                                    <FaArrowRight />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>
                </AdSectionIgnore>
            </div>
        </>
    );
}
