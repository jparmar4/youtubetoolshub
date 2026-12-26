export interface BlogPost {
  slug: string;
  title: string;
  /**
   * Optional hand-written `<title>` for search results, used verbatim.
   * Set this when `title` is longer than ~60 characters: automatic shortening
   * can only cut on a word boundary, which often leaves a dangling phrase
   * ("… Create Professional"). Aim for 50–60 chars, keyword front-loaded.
   */
  seoTitle?: string;
  excerpt: string;
  /** Optional concise 40-60 word direct answer for AI Overviews & citation cards */
  directAnswer?: string;
  date: string;
  /**
   * Editorial "Last updated" date (e.g. "September 24, 2026"). Same format as
   * `date`. Only set when content was materially revised — a real value drives
   * dateModified, sitemap lastmod, and the visible "Updated" line. Leave
   * undefined rather than fabricating freshness.
   */
  updatedAt?: string;
  category: string;
  author: string;
  authorRole: string;
  readTime: string;
  content: string;
  metaDescription: string;
  keywords: string[];
  coverImage: string;
  imageAlt: string;
  /** Optional portrait image prepared for Pinterest sharing. */
  pinterestImage?: string;
  pinterestImageAlt?: string;
  faq: {
    question: string;
    answer: string;
  }[];
  /**
   * Optional step procedure for posts built around a task ("how to X").
   * When present it is emitted as HowTo JSON-LD on the post page. Only add
   * steps the article body genuinely walks through — the schema must
   * reflect visible content, not summarize the topic.
   */
  howTo?: {
    name: string;
    description: string;
    totalTime?: string;
    steps: { name: string; text: string }[];
  };
  video?: {
    title: string;
    description: string;
    thumbnailUrl: string;
    uploadDate: string;
    duration: string;
    embedUrl: string;
  };
  /**
   * Optional Dataset JSON-LD metadata for original benchmark studies and
   * multi-country / multi-niche data tables (GEO & Google Dataset Search).
   */
  dataset?: {
    name: string;
    description: string;
    temporalCoverage?: string;
    variableMeasured?: string[];
    spatialCoverage?: string;
  };
  /**
   * Optional explicit YMYL compliance banner override for Finance/Tax/Banking/
   * Valuation/Insurance or Copyright/Trademark/Legal articles.
   */
  ymylType?: "finance" | "legal" | "none";
  /**
   * Optional single benchmark or formula string surfaced inside <QuickAnswerBox />.
   */
  quickAnswerBenchmark?: string;
  /**
   * Optional authoritative primary sources displayed in the footer block.
   */
  sources?: {
    title: string;
    url: string;
    publisher?: string;
  }[];
}
