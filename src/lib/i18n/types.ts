export type WaveLocale = "es" | "pt" | "de" | "fr" | "hi";

export interface LocalizedFaqItem {
  question: string;
  answer: string;
}

export interface LocalizedContentSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LocalizedToolContent {
  slug: string;
  /** <= 62 chars strictly for SERP/Bing compliance */
  seoTitle: string;
  /** < 165 chars strictly for SERP compliance */
  seoDescription: string;
  name: string;
  badge: string;
  subtitle: string;
  consoleTitle: string;
  consoleBadge: string;
  quickAnswerQuestion: string;
  quickAnswerParagraph: string;
  quickAnswerBullets: string[];
  keywords: string[];
  sections: LocalizedContentSection[];
  faqs: LocalizedFaqItem[];
}

export interface LocalizedHubConfig {
  locale: WaveLocale;
  htmlLang: "es" | "pt" | "de" | "fr" | "hi";
  ogLocale: "es_ES" | "pt_BR" | "de_DE" | "fr_FR" | "hi_IN";
  label: string;
  seoTitle: string;
  seoDescription: string;
  badge: string;
  headline: string;
  subheadline: string;
  quickAnswerQuestion: string;
  quickAnswerParagraph: string;
  quickAnswerBullets: string[];
  toolsHeading: string;
  toolsSubheading: string;
  cpmBannerBadge: string;
  cpmBannerTitle: string;
  cpmBannerDesc: string;
  cpmBannerCta: string;
  useToolCta: string;
  englishNotice: string;
  breadcrumbsHome: string;
  breadcrumbsTools: string;
  faqs: LocalizedFaqItem[];
  keywords: string[];
}

export interface LocalizedCpmPageConfig {
  locale: WaveLocale;
  ogLocale: "es_ES" | "pt_BR" | "de_DE" | "fr_FR" | "hi_IN";
  seoTitle: string;
  seoDescription: string;
  badge: string;
  headline: string;
  subtitle: string;
  quickAnswerQuestion: string;
  quickAnswerParagraph: string;
  quickAnswerBullets: string[];
  searchPlaceholder: string;
  allTiersLabel: string;
  tier1Label: string;
  tier2Label: string;
  tier3Label: string;
  tableHeaders: {
    country: string;
    tier: string;
    cpm: string;
    rpm: string;
    tax: string;
    action: string;
  };
  calculateCta: string;
  sections: LocalizedContentSection[];
  faqs: LocalizedFaqItem[];
  keywords: string[];
}
