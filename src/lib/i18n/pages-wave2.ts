import { countryCPMData } from "@/lib/cpm-data";
import { tools } from "@/config/tools";
import type { LocalizedCpmPageConfig, LocalizedHubConfig } from "./types";

function fmtCpm(code: string, comma = false): { cpm: string; rpm: string } {
  const row = countryCPMData.find((c) => c.code === code);
  const cpm = row ? row.cpmRange.avg.toFixed(2) : "0.00";
  const rpm = row ? row.rpmRange.avg.toFixed(2) : "0.00";
  return {
    cpm: comma ? `$${cpm.replace(".", ",")}` : `$${cpm}`,
    rpm: comma ? `$${rpm.replace(".", ",")}` : `$${rpm}`,
  };
}

const US_EU = fmtCpm("US", true);
const NO_EU = fmtCpm("NO", true);
const AU_EU = fmtCpm("AU", true);
const DE_EU = fmtCpm("DE", true);
const FR_EU = fmtCpm("FR", true);
const US_EN = fmtCpm("US");
const NO_EN = fmtCpm("NO");
const AU_EN = fmtCpm("AU");
const IN_EN = fmtCpm("IN");

export const WAVE2_HUB_CONFIG: Record<"de" | "fr" | "hi", LocalizedHubConfig> = {
  de: {
    locale: "de",
    htmlLang: "de",
    ogLocale: "de_DE",
    label: "Deutsch",
    seoTitle: "Kostenlose YouTube Tools 2027 | YouTube Tools Hub",
    seoDescription:
      "Kostenlose YouTube-Tools auf Deutsch: Geld- & RPM-Rechner, HD-Thumbnail-Downloader, SEO-Tags, KI-Titel & Transkripte im Browser ohne Login.",
    badge: "Deutsche Edition · Ohne Login 2027",
    headline: "Kostenlose YouTube-Tools für Creator (DACH)",
    subheadline:
      "Berechne echte YouTube-Einnahmen für Deutschland, Österreich & die Schweiz, lade 4K/HD-Thumbnails herunter, lies versteckte Tags aus und erstelle High-CTR-Titel.",
    quickAnswerQuestion: "Welche YouTube-Tools bietet YouTube Tools Hub auf Deutsch?",
    quickAnswerParagraph:
      "Die deutsche Edition umfasst unsere 10 wichtigsten Creator-Werkzeuge inklusive vollständiger 52-Länder-CPM/RPM-Tabelle komplett kostenlos im Browser: AdSense-Geldrechner mit Live-@Handle-Check, Thumbnail Downloader, Tag-Extractor, KI-Titelgenerator und SRT/TXT-Transkript-Downloader.",
    quickAnswerBullets: [
      "100 % browserbasiert – ohne Google-Login oder Chrome-Erweiterung.",
      "Aktuelle 2027er DACH-Werbepreise (Deutschland, Schweiz, Österreich) + W-8BEN-Infos.",
      "Geeignet für klassische Langvideos, YouTube Shorts und Podcasts.",
    ],
    toolsHeading: "Top 10 YouTube-Tools auf Deutsch",
    toolsSubheading:
      "Direkter Zugriff auf die interaktiven Rechner und Extraktoren mit praxisnahen DACH-Leitfäden und FAQs.",
    cpmBannerBadge: `Datensatz 2027 · ${countryCPMData.length} Länder`,
    cpmBannerTitle: "YouTube CPM- & RPM-Tabelle nach Ländern (Deutschland, Schweiz, Österreich, USA)",
    cpmBannerDesc:
      "Vergleiche Vergütungssätze pro 1.000 Aufrufe in 52 globalen Märkten inklusive Doppelbesteuerungsabkommen (W-8BEN).",
    cpmBannerCta: "CPM-Tabelle 2027 öffnen",
    useToolCta: "Tool starten",
    englishNotice:
      `Hinweis: Die Bedienelemente im interaktiven Studio laufen sofort im Browser und werden von vollständigen deutschen Anleitungen begleitet. Alle ${tools.length} Tools stehen zudem auf Englisch bereit.`,
    breadcrumbsHome: "Startseite",
    breadcrumbsTools: "Tools auf Deutsch",
    faqs: [
      {
        question: "Sind die YouTube-Tools wirklich kostenlos ohne Registrierung?",
        answer:
          "Ja. Geld-Rechner, Thumbnail Downloader, Tag-Extractor und Transkript-Tools laufen ohne Passwort und ohne Browser-Addon.",
      },
      {
        question: "Gelten die RPM-Daten speziell für Deutschland, Österreich und die Schweiz?",
        answer:
          "Ja. Unser Rechner und die CPM-Datenbank berücksichtigen separate Durchschnittswerte für Deutschland, Schweiz, Österreich und die USA sowie das 55 % / 45 % AdSense-Modell.",
      },
      {
        question: "Funktionieren die Tools auch mit YouTube Shorts?",
        answer:
          "Ja – sowohl der Thumbnail Downloader als auch der Tag-Extractor, Transkript-Downloader und der Shorts-vs.-Langvideo-Rechner unterstützen /shorts/-URLs.",
      },
      {
        question: "Kann ich meinen eigenen Kanal automatisch einschätzen lassen?",
        answer:
          "Ja. Gib im Geld-Rechner deinen @Kanalnamen ein, um die monatlichen Aufrufe anhand öffentlicher Kanaldaten direkt schätzen zu lassen.",
      },
    ],
    keywords: [
      "youtube tools kostenlos deutsch",
      "youtube geld rechner deutschland",
      "youtube thumbnail downloader",
      "youtube tags auslesen",
      "youtube cpm tabelle 2027",
    ],
  },
  fr: {
    locale: "fr",
    htmlLang: "fr",
    ogLocale: "fr_FR",
    label: "Français",
    seoTitle: "Outils YouTube Gratuits 2027 | YouTube Tools Hub",
    seoDescription:
      "Suite gratuite en français : calculateur revenus YouTube et RPM, téléchargement miniature HD, extracteur de tags, titres IA et transcriptions.",
    badge: "Édition Française · Sans Compte 2027",
    headline: "Outils YouTube Gratuits pour Créateurs Francophones",
    subheadline:
      "Estimez vos revenus en France, au Canada et en Suisse, téléchargez vos miniatures 4K/HD, espionnez les tags SEO et créez des titres à fort CTR sans inscription.",
    quickAnswerQuestion: "Quels outils gratuits sont disponibles en français sur YouTube Tools Hub ?",
    quickAnswerParagraph:
      "Notre version française réunit nos 10 outils phares ainsi que le tableau complet des CPM et RPM par pays : calculateur AdSense avec recherche par @handle, téléchargeur de miniatures avec mode sombre, extracteur de tags, générateur de titres IA et export de sous-titres TXT/SRT.",
    quickAnswerBullets: [
      "100 % en ligne dans votre navigateur – sans connexion Google ni extension Chrome.",
      "Données 2027 calibrées pour la France, le Canada, la Belgique et la Suisse.",
      "Conçu pour vidéos longues, YouTube Shorts et podcasts.",
    ],
    toolsHeading: "Top 10 des Outils YouTube en Français",
    toolsSubheading:
      "Accédez directement aux calculateurs et extracteurs interactifs accompagnés de guides francophones complets.",
    cpmBannerBadge: `Base 2027 · ${countryCPMData.length} pays`,
    cpmBannerTitle: "Tableau des Taux CPM et RPM YouTube (France, Canada, Suisse, États-Unis)",
    cpmBannerDesc:
      "Comparez la rémunération pour 1 000 vues sur 52 marchés mondiaux ainsi que la retenue fiscale W-8BEN.",
    cpmBannerCta: "Voir le tableau CPM",
    useToolCta: "Ouvrir l’outil",
    englishNotice:
      `Remarque : les contrôles numériques fonctionnent instantanément dans votre navigateur avec guides et FAQ intégralement en français. Les ${tools.length} outils complets restent accessibles en anglais.`,
    breadcrumbsHome: "Accueil",
    breadcrumbsTools: "Outils en Français",
    faqs: [
      {
        question: "Faut-il créer un compte ou installer une extension ?",
        answer:
          "Non. Chaque outil fonctionne sans mot de passe ni extension Chrome sur ordinateur comme sur mobile.",
      },
      {
        question: "Les estimations sont-elles fiables pour la France et le Québec ?",
        answer:
          "Oui. Les calculateurs tiennent compte du partage 55 % / 45 % et distinguent les marchés à fort CPM comme la Suisse, le Canada, la France et les États-Unis.",
      },
      {
        question: "Puis-je récupérer les sous-titres et miniatures des YouTube Shorts ?",
        answer:
          "Oui, il suffit de coller le lien /shorts/ correspondant.",
      },
      {
        question: "Y a-t-il une limite d’utilisation sur les calculateurs ?",
        answer:
          "Aucune limite sur les calculateurs financiers, miniatures, transcriptions et extracteurs.",
      },
    ],
    keywords: [
      "outils youtube gratuits français",
      "calculateur revenus youtube france",
      "telecharger miniature youtube hd",
      "extracteur tags youtube",
      "cpm youtube france canada 2027",
    ],
  },
  hi: {
    locale: "hi",
    htmlLang: "hi",
    ogLocale: "hi_IN",
    label: "हिन्दी",
    seoTitle: "Free YouTube Tools Hindi 2027 | YouTube Tools Hub",
    seoDescription:
      "YouTube क्रिएटर्स के लिए 100% फ्री टूल्स: कमाई (RPM) कैलकुलेटर, 4K थंबनेल डाउनलोड, वायरल SEO टैग्स, AI टाइटल और ट्रांसक्रिप्ट बिना लॉगिन के।",
    badge: "हिंदी एडिशन · बिना लॉगिन 2027",
    headline: "भारतीय YouTube क्रिएटर्स के लिए मुफ़्त SEO व कमाई टूल्स",
    subheadline:
      "भारत व ग्लोबल व्यूज़ की असली कमाई (₹/$) जोड़ें, 4K थंबनेल सेव करें, वायरल वीडियो के टैग्स देखें और High-CTR टाइटल बनाएं — सीधे ब्राउज़र में बिना पासवर्ड दिए।",
    quickAnswerQuestion: "YouTube Tools Hub हिंदी में कौन-से मुफ्त टूल्स देता है?",
    quickAnswerParagraph:
      "इस हिंदी हब में भारतीय क्रिएटर्स के लिए सबसे ज़रूरी 10 टूल्स और 52 देशों की CPM/RPM रेट टेबल बिल्कुल मुफ्त हैं: YouTube Earning कैलकुलेटर (@handle जांच के साथ), 4K थंबनेल डाउनलोडर, वायरल टैग एक्सट्रैक्टर, AI टाइटल व डिस्क्रिप्शन जनरेटर, और TXT/SRT स्क्रिप्ट डाउनलोडर।",
    quickAnswerBullets: [
      "100% फ्री ब्राउज़र इंजन — Google लॉगिन या Chrome Extension की ज़रूरत नहीं।",
      "भारत (India), USA और 52 देशों के अपडेटेड 2027 CPM/RPM और W-8BEN टैक्स नियम।",
      "YouTube Shorts, व्लॉग्स, टेक, फाइनेंस और एजुकेशन सभी चैनलों के लिए उपयोगी।",
    ],
    toolsHeading: "Top 10 ज़रूरी YouTube टूल्स (हिंदी गाइड सहित)",
    toolsSubheading:
      "हर टूल के साथ भारतीय मार्केट की जानकारी, असली उदाहरण और जरूरी सवाल-जवाब दिए गए हैं।",
    cpmBannerBadge: `2027 डेटा · ${countryCPMData.length} देश`,
    cpmBannerTitle: "YouTube CPM व RPM रेट लिस्ट 2027 (India, USA, UK और 52 देश)",
    cpmBannerDesc:
      "देखें किस देश और किस टॉपिक पर YouTube प्रति 1,000 views पर कितने डॉलर व रुपये देता है, India–US टैक्स ट्रीटी के साथ।",
    cpmBannerCta: "CPM टेबल देखें",
    useToolCta: "टूल खोलें",
    englishNotice:
      `नोट: सभी कैलकुलेटर और एक्सट्रैक्टर तुरंत ब्राउज़र में काम करते हैं और पूरी हिंदी गाइड के साथ आते हैं। सभी ${tools.length} टूल्स का पूरा इंग्लिश कैटलॉग भी उपलब्ध है।`,
    breadcrumbsHome: "होम",
    breadcrumbsTools: "हिंदी टूल्स",
    faqs: [
      {
        question: "क्या इन टूल्स के लिए YouTube अकाउंट लॉगिन करना पड़ता है?",
        answer:
          "नहीं। कोई भी टूल आपका Google पासवर्ड, ओटीपी या चैनल एक्सेस नहीं मांगता।",
      },
      {
        question: "क्या ये कमाई के आंकड़े भारत (India) के लिए सही बैठते हैं?",
        answer:
          "हाँ, इसमें भारत के अलग CPM/RPM रेंज, रुपये-डॉलर संदर्भ और India–US 15% W-8BEN टैक्स ट्रीटी की जानकारी शामिल है।",
      },
      {
        question: "क्या मोबाइल फोन पर भी टैग्स और थंबनेल निकाल सकते हैं?",
        answer:
          "हाँ, Android और iPhone के किसी भी ब्राउज़र में बिना एक्सटेंशन के सीधे चलता है।",
      },
      {
        question: "क्या Shorts और लॉन्ग वीडियो दोनों के लिए टूल्स उपलब्ध हैं?",
        answer:
          "जी हाँ, Shorts vs Long Video तुलना कैलकुलेटर, Shorts हैशटैग जनरेटर और Shorts थंबनेल/स्क्रिप्ट एक्सट्रैक्टर सब शामिल हैं।",
      },
    ],
    keywords: [
      "youtube tools hindi free",
      "youtube earning calculator india",
      "youtube thumbnail download kaise kare",
      "youtube viral tag extractor",
      "youtube cpm india 2027",
    ],
  },
};

export const WAVE2_CPM_CONFIG: Record<"de" | "fr" | "hi", LocalizedCpmPageConfig> = {
  de: {
    locale: "de",
    ogLocale: "de_DE",
    seoTitle: "YouTube CPM & RPM Tabelle nach Ländern 2027 (52 Länder)",
    seoDescription:
      "Aktuelle 2027 YouTube CPM- & RPM-Raten für Deutschland, Schweiz, Österreich, USA & 52 Märkte. Inklusive W-8BEN US-Steuertabelle und Rechner.",
    badge: "Datenreport 2027 · Aktualisiert",
    headline: "YouTube CPM- und RPM-Raten nach Ländern (2027)",
    subtitle:
      `Vergleiche durchschnittliche Werbepreise pro 1.000 Aufrufe in ${countryCPMData.length} Ländern – inklusive Deutschland, Schweiz, Österreich, USA und Schwellenländern.`,
    quickAnswerQuestion: "Welche Länder zahlen auf YouTube den höchsten CPM und RPM (2027)?",
    quickAnswerParagraph:
      `Die USA (${US_EU.cpm} CPM / ~${US_EU.rpm} RPM), Norwegen (${NO_EU.cpm} CPM), Australien (${AU_EU.cpm} CPM) und die Schweiz führen weltweit. Im DACH-Raum erzielt Deutschland durchschnittlich ~${DE_EU.cpm} CPM (~${DE_EU.rpm} RPM) und die Schweiz noch höhere Werte – in Finanz- und B2B-Nischen oft deutlich über $12–$20 RPM.`,
    quickAnswerBullets: [
      "Tier 1 (USA, UK, Schweiz, Norwegen, Australien) zahlt 5x–10x mehr pro 1.000 Views.",
      "Deutschland, Österreich und die Schweiz profitieren von 0 % US-Steuerabzug via W-8BEN.",
      "Klicke in der Tabelle auf ein Land für den detaillierten Landesrechner.",
    ],
    searchPlaceholder: "Land suchen (z. B. Germany, Switzerland, Austria, United States...)",
    allTiersLabel: "Alle Märkte",
    tier1Label: "Tier 1 (Höchstwerte)",
    tier2Label: "Tier 2 (Mittel)",
    tier3Label: "Tier 3 (Aufsteigend)",
    tableHeaders: {
      country: "Land / Markt",
      tier: "Stufe",
      cpm: "Ø CPM",
      rpm: "Gesch. RPM (55 %)",
      tax: "US-Quellensteuer",
      action: "Rechner",
    },
    calculateCta: "Berechnen",
    sections: [
      {
        heading: "Wie Creator aus DACH ihren globalen RPM verdoppeln",
        paragraphs: [
          "Wer hochwertige Tutorials zu Software, KI, Fotografie oder Finanzen produziert, kann mittels englischer Titel/Untertitel oder mehrsprachiger Tonspuren (YouTube Multi-Language Audio) kaufkräftige US-, UK- und Schweizer Zuschauer anziehen.",
          "Hinterlege zudem rechtzeitig das Formular W-8BEN in Google AdSense, um dank des Doppelbesteuerungsabkommens 0 % US-Quellensteuer auf amerikanische Aufrufe zu sichern.",
        ],
      },
    ],
    faqs: [
      {
        question: "Warum zahlt die Schweiz oft mehr als Deutschland?",
        answer:
          "Höhere Werbebudgets pro Einwohner und stärkere Kaufkraft lassen Werbetreibende in Google Ads deutlich höhere Gebote für Schweizer Zuschauer abgeben.",
      },
      {
        question: "Was genau beschreibt der geschätzte RPM?",
        answer:
          "Den durchschnittlichen Netto-Ertrag des Creators pro 1.000 Gesamtaufrufe nach YouTubes 45 %-Anteil und nicht monetarisierten Aufrufen.",
      },
      {
        question: "Wie vermeiden deutsche Creator 24 % pauschale US-Steuer?",
        answer:
          "Durch Ausfüllen des W-8BEN-Steuerformulars im AdSense-Zahlungsprofil gilt das deutsch-amerikanische Abkommen mit 0 % US-Einbehalt.",
      },
      {
        question: "Gelten diese Werte auch für YouTube Shorts?",
        answer:
          "Nein, die Tabelle zeigt klassische Langvideos; deutsche Shorts liegen meist bei ~$0,04–$0,11 RPM.",
      },
    ],
    keywords: [
      "youtube cpm nach ländern 2027",
      "youtube rpm deutschland schweiz österreich",
      "welche länder zahlen am meisten youtube",
    ],
  },
  fr: {
    locale: "fr",
    ogLocale: "fr_FR",
    seoTitle: "Taux CPM & RPM YouTube par Pays 2027 (52 Marchés)",
    seoDescription:
      "Comparez les revenus YouTube pour 1 000 vues en France, au Canada, en Suisse et dans 52 pays en 2027. Tableau CPM, RPM par niche et W-8BEN.",
    badge: "Rapport Données 2027 · À jour",
    headline: "Taux de CPM et RPM YouTube par Pays (2027)",
    subtitle:
      `Consultez les moyennes publicitaires pour 1 000 vues sur ${countryCPMData.length} marchés – de la France, du Canada et de la Suisse aux États-Unis et à l’Afrique francophone.`,
    quickAnswerQuestion: "Quels pays offrent les meilleurs CPM et RPM sur YouTube en 2027 ?",
    quickAnswerParagraph:
      `Les États-Unis (~${US_EU.cpm} CPM / ~${US_EU.rpm} RPM), la Norvège (~${NO_EU.cpm} CPM) et l’Australie (~${AU_EU.cpm} CPM) mènent le classement. En francophonie, la Suisse, le Canada (Québec) et la France (~${FR_EU.cpm} CPM / ~${FR_EU.rpm} RPM) offrent les meilleurs revenus publicitaires, notamment sur la finance, le B2B et la tech.`,
    quickAnswerBullets: [
      "Le trafic Tier 1 (US, CA, CH, UK, FR) paie 4x à 10x plus par 1 000 vues.",
      "La France, le Canada, la Belgique et la Suisse bénéficient de 0 % de retenue US via W-8BEN.",
      "Cliquez sur un pays pour ouvrir son simulateur détaillé.",
    ],
    searchPlaceholder: "Rechercher un pays (ex. France, Canada, Switzerland, Belgium...)",
    allTiersLabel: "Tous les marchés",
    tier1Label: "Tier 1 (Élevé)",
    tier2Label: "Tier 2 (Moyen)",
    tier3Label: "Tier 3 (Émergent)",
    tableHeaders: {
      country: "Pays / Marché",
      tier: "Niveau",
      cpm: "CPM Moyen",
      rpm: "RPM Est. (55 %)",
      tax: "Retenue US",
      action: "Simuler",
    },
    calculateCta: "Calculer",
    sections: [
      {
        heading: "Optimiser votre RPM grâce au mix géographique et au W-8BEN",
        paragraphs: [
          "Compléter votre profil fiscal W-8BEN dans AdSense protège 100 % de vos revenus européens et canadiens tout en appliquant la convention fiscale à 0 % sur les vues issues des États-Unis.",
        ],
      },
    ],
    faqs: [
      {
        question: "Pourquoi le Canada ou la Suisse paient-ils plus par vue ?",
        answer:
          "La densité concurrentielle des annonceurs Google Ads et le revenu disponible moyen y sont très élevés, poussant les enchères publicitaires à la hausse.",
      },
      {
        question: "Quelle différence entre CPM et RPM ?",
        answer:
          "Le CPM mesure ce que paie l’annonceur sur les vues monétisées ; le RPM représente ce qui reste pour vous sur 1 000 vues totales après la part de 45 % de YouTube.",
      },
      {
        question: "Que risque-t-on sans formulaire W-8BEN dans AdSense ?",
        answer:
          "Google peut retenir jusqu’à 24 % sur l’ensemble de vos revenus mondiaux par défaut au lieu de 0 % grâce aux conventions fiscales.",
      },
      {
        question: "Ce tableau concerne-t-il aussi les Shorts ?",
        answer:
          "Non, il concerne les vidéos longues classiques ; pour les Shorts, estimez environ $0,03 à $0,10 de RPM selon le pays.",
      },
    ],
    keywords: [
      "cpm youtube par pays 2027",
      "rpm youtube france canada suisse",
      "pays qui paient le mieux youtube",
    ],
  },
  hi: {
    locale: "hi",
    ogLocale: "hi_IN",
    seoTitle: "YouTube CPM & RPM Rates by Country 2027 (India & USA)",
    seoDescription:
      "जानें 2027 में भारत (India), USA, UK और 52 देशों में 1,000 views पर YouTube CPM व RPM कितना मिलता है — निच टेबल और India–US टैक्स जानकारी सहित।",
    badge: "2027 डेटा रिपोर्ट · ताज़ा अपडेट",
    headline: "देश के अनुसार YouTube CPM व RPM रेट्स (India बनाम Tier 1)",
    subtitle:
      `तुलना करें कि ${countryCPMData.length} देशों में प्रति 1,000 views पर विज्ञापनदाता कितना पैसा देते हैं — भारत, USA, UK, कनाडा, UAE और सिंगापुर एक साथ।`,
    quickAnswerQuestion: "2027 में किस देश का YouTube CPM और RPM सबसे ज़्यादा है?",
    quickAnswerParagraph:
      `विश्व में अमेरिका (${US_EN.cpm} औसत CPM / ~${US_EN.rpm} RPM), नॉर्वे (${NO_EN.cpm} CPM) और ऑस्ट्रेलिया (${AU_EN.cpm} CPM) सबसे आगे हैं। भारत में औसत CPM लगभग ${IN_EN.cpm} (~${IN_EN.rpm} RPM) है, हालांकि Finance, Business और Tech चैनलों का RPM इससे काफी ऊपर रहता है।`,
    quickAnswerBullets: [
      "Tier-1 दर्शक (USA, UK, Canada, Australia) भारतीय ट्रैफिक की तुलना में 5x–12x ज़्यादा कमाई देते हैं।",
      "India–US टैक्स संधि (W-8BEN) से भारतीय व्यूज़ पर 0% और अमेरिकी व्यूज़ पर सिर्फ 15% टैक्स कटता है।",
      "किसी भी देश का कैलकुलेटर खोलने के लिए टेबल में 'हिसाब करें' दबाएं।",
    ],
    searchPlaceholder: "देश खोजें (जैसे India, United States, UAE, UK...)",
    allTiersLabel: "सभी देश",
    tier1Label: "Tier 1 (सबसे अधिक)",
    tier2Label: "Tier 2 (मध्यम)",
    tier3Label: "Tier 3 (विकासशील)",
    tableHeaders: {
      country: "देश / मार्केट",
      tier: "श्रेणी",
      cpm: "औसत CPM",
      rpm: "अनुमानित RPM (55%)",
      tax: "US टैक्स कटौती",
      action: "कैलकुलेटर",
    },
    calculateCta: "हिसाब करें",
    sections: [
      {
        heading: "भारतीय क्रिएटर्स ग्लोबल ऑडियंस से 5x–10x कमाई कैसे बढ़ाएं",
        paragraphs: [
          "यदि आप सॉफ्टवेयर ट्यूटोरियल, कोडिंग, AI टूल्स या ग्लोबल टेक न्यूज़ बनाते हैं, तो अंग्रेजी सबटाइटल और YouTube मल्टी-लैंग्वेज डबिंग जोड़ने से अमेरिका, कनाडा और UK से व्यूज़ आते हैं — जिससे चैनल का औसत RPM तेजी से बढ़ता है।",
          "Google AdSense में W-8BEN फॉर्म भरना न भूलें: भारत से आने वाले व्यूज़ पर कोई US टैक्स नहीं कटता और अमेरिका से आने वाले व्यूज़ पर कटौती 30% की जगह केवल 15% रहती है।",
        ],
      },
    ],
    faqs: [
      {
        question: "भारत और अमेरिका के YouTube CPM में इतना फर्क क्यों होता है?",
        answer:
          "अमेरिका व यूरोप में कंपनियों का विज्ञापन बजट, मुद्रा का मूल्य और ऑनलाइन खरीदारी की दर बहुत ज़्यादा है, इसलिए Google Ads की बोली 8x–12x ऊंची जाती है।",
      },
      {
        question: "RPM और CPM में आसान फर्क क्या है?",
        answer:
          "CPM विज्ञापनदाता द्वारा दिया गया रेट है; RPM आपके खाते में प्रति 1,000 कुल views पर आने वाली असली कमाई है (YouTube के 45% हिस्से के बाद)।",
      },
      {
        question: "W-8BEN फॉर्म न भरने पर क्या नुकसान होता है?",
        answer:
          "बिना टैक्स फॉर्म जमा किए Google आपकी कुल दुनियाभर की कमाई पर 24% तक टैक्स काट सकता है। फॉर्म भरने से भारतीय व्यूज़ पूरी तरह सुरक्षित रहते हैं।",
      },
      {
        question: "क्या यह टेबल YouTube Shorts पर भी लागू होती है?",
        answer:
          "नहीं, यह डेटा लॉन्ग-फॉर्म वीडियो का है। भारत में Shorts पर आम तौर पर $0.01 से $0.04 (~₹1–₹3.5) प्रति 1,000 views तक मिलते हैं।",
      },
    ],
    keywords: [
      "youtube cpm rates india 2027",
      "highest paying country on youtube",
      "youtube rpm india vs usa",
    ],
  },
};
