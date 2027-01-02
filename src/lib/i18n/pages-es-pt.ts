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

const US = fmtCpm("US");
const NO = fmtCpm("NO");
const AU = fmtCpm("AU");
const ES = fmtCpm("ES");
const MX = fmtCpm("MX");
const US_PT = fmtCpm("US", true);
const NO_PT = fmtCpm("NO", true);
const AU_PT = fmtCpm("AU", true);
const PT_DATA = fmtCpm("PT", true);
const BR_DATA = fmtCpm("BR", true);

export const WAVE1_HUB_CONFIG: Record<"es" | "pt", LocalizedHubConfig> = {
  es: {
    locale: "es",
    htmlLang: "es",
    ogLocale: "es_ES",
    label: "Español",
    seoTitle: "Herramientas Gratis de YouTube 2027 | YouTube Tools Hub",
    seoDescription:
      "Suite gratuita en español para creadores: calculadora de dinero y RPM, descargar miniaturas HD, etiquetas SEO, títulos IA y transcripciones sin registro.",
    badge: "Edición Español · Sin Registro 2027",
    headline: "Herramientas Gratis de YouTube para Creadores en Español",
    subheadline:
      "Calcula ingresos reales por país, descarga miniaturas HD/4K, espía etiquetas SEO y redacta títulos y descripciones de alto CTR directamente en tu navegador.",
    quickAnswerQuestion: "¿Qué herramientas gratuitas ofrece YouTube Tools Hub en español?",
    quickAnswerParagraph:
      "YouTube Tools Hub ofrece nuestras 10 herramientas más usadas y la tabla comparativa de CPM/RPM en español sin login ni extensiones de Chrome: calculadora de ingresos AdSense, descargador de miniaturas 4K, extractor de tags, generadores IA y extractor de transcripciones SRT/TXT.",
    quickAnswerBullets: [
      "100 % gratis en navegador — sin conectar tu cuenta de Google ni pedir contraseñas.",
      "Datos actualizados de CPM/RPM 2027 para España, México, Colombia, Argentina y EE. UU.",
      "Ideal para creadores de videos horizontales, YouTube Shorts y podcasts.",
    ],
    toolsHeading: "Las 10 Herramientas Esenciales en Español",
    toolsSubheading:
      "Accede directo al espacio de trabajo interactivo con guías locales y preguntas frecuentes actualizadas para 2027.",
    cpmBannerBadge: `Base de datos 2027 · ${countryCPMData.length} países`,
    cpmBannerTitle: "Tabla de CPM y RPM de YouTube por País (España, México, LATAM y EE. UU.)",
    cpmBannerDesc:
      "Compara exactamente cuánto pagan los anunciantes por cada 1,000 vistas en 52 mercados, con retención fiscal W-8BEN y multiplicadores por nicho.",
    cpmBannerCta: "Ver tabla CPM 2027",
    useToolCta: "Abrir herramienta",
    englishNotice:
      `Nota: la interfaz interactiva de cada calculadora funciona al instante en tu navegador con guías y análisis completamente en español. También puedes consultar las ${tools.length} herramientas en inglés cuando lo necesites.`,
    breadcrumbsHome: "Inicio",
    breadcrumbsTools: "Herramientas en Español",
    faqs: [
      {
        question: "¿Estas herramientas de YouTube son gratuitas y sin cuenta?",
        answer:
          "Sí. Todas las calculadoras financieras, descargadores de miniaturas, extractores de etiquetas y transcripciones funcionan gratis en tu navegador sin crear cuenta ni instalar extensiones.",
      },
      {
        question: "¿Son confiables los cálculos de dinero para España y Latinoamérica?",
        answer:
          "Sí. Nuestro modelo pondera el CPM bruto, el reparto oficial del 55 % en videos largos (45 % en Shorts) y datos reales por país incluyendo España, México, Colombia, Argentina, Chile y público hispano en Estados Unidos.",
      },
      {
        question: "¿Puedo descargar la miniatura o subtítulos de mis propios videos?",
        answer:
          "Sí. Solo pega el enlace del video o YouTube Short y descarga al instante miniaturas HD MaxRes (1280×720) o transcripciones limpias en TXT y SRT.",
      },
      {
        question: "¿Necesito instalar alguna extensión en Chrome para ver tags ocultas?",
        answer:
          "No. Nuestro Extractor de Etiquetas analiza directamente los metadatos públicos desde cualquier ordenador o teléfono móvil.",
      },
    ],
    keywords: [
      "herramientas youtube gratis español",
      "calculadora dinero youtube españa mexico",
      "descargar miniatura youtube hd",
      "extractor tags youtube",
      "cpm youtube latam 2027",
    ],
  },
  pt: {
    locale: "pt",
    htmlLang: "pt",
    ogLocale: "pt_BR",
    label: "Português",
    seoTitle: "Ferramentas Grátis para YouTube 2027 | YouTube Tools Hub",
    seoDescription:
      "Ferramentas grátis para youtubers: calculadora de ganhos e RPM, baixar thumbnail HD, extrator de tags, títulos com IA e transcrições sem login.",
    badge: "Edição Português · Sem Login 2027",
    headline: "Ferramentas Grátis para Criadores de YouTube em Português",
    subheadline:
      "Calcule receitas reais no Brasil e Portugal, baixe thumbnails em HD/4K, extraia tags SEO ocultas e crie títulos e descrições com alto CTR direto no navegador.",
    quickAnswerQuestion: "Quais ferramentas do YouTube Tools Hub estão disponíveis em português?",
    quickAnswerParagraph:
      "Nossa edição em português reúne as 10 ferramentas mais procuradas por criadores e a tabela completa de CPM/RPM por país (Brasil, Portugal, EUA e 52 mercados), sem precisar conectar sua conta Google ou baixar extensões.",
    quickAnswerBullets: [
      "100 % gratuito no navegador — sem login OAuth e sem limite de acesso às calculadoras.",
      "Estimativas calibradas para Brasil, Portugal e audiência internacional em 2027.",
      "Suporta vídeos horizontais, YouTube Shorts, legendas SRT e simulação de publis.",
    ],
    toolsHeading: "Top 10 Ferramentas em Português",
    toolsSubheading:
      "Calculadoras, extratores e geradores com guias práticos e FAQs completas para crescer seu canal em 2027.",
    cpmBannerBadge: `Dataset 2027 · ${countryCPMData.length} países`,
    cpmBannerTitle: "Tabela Completa de CPM e RPM do YouTube (Brasil, Portugal e Tier 1)",
    cpmBannerDesc:
      "Compare quanto o YouTube paga a cada 1.000 visualizações por mercado, taxas de imposto W-8BEN dos EUA e nichos mais lucrativos.",
    cpmBannerCta: "Ver tabela CPM 2027",
    useToolCta: "Abrir ferramenta",
    englishNotice:
      `Observação: os controles numéricos das calculadoras operam instantaneamente no navegador com suporte total e explicações em português. Acesse também o catálogo completo de ${tools.length} utilitários em inglês.`,
    breadcrumbsHome: "Início",
    breadcrumbsTools: "Ferramentas em Português",
    faqs: [
      {
        question: "Preciso conectar minha conta do Google ou YouTube Studio?",
        answer:
          "Não. Nenhuma das ferramentas solicita senha, login OAuth ou instalação de extensões no Chrome.",
      },
      {
        question: "A calculadora de ganhos funciona com valores para o Brasil?",
        answer:
          "Sim. Você pode simular visualizações e ajustar o RPM realista para audiência brasileira, portuguesa ou americana, além de preencher automaticamente com o @handle público do canal.",
      },
      {
        question: "Consigo baixar thumbnails e legendas de Shorts também?",
        answer:
          "Sim! Tanto o extrator de thumbnails quanto o de transcrições e tags aceitam links tradicionais e URLs /shorts/.",
      },
      {
        question: "Como estimar quanto cobrar por publi em meu canal?",
        answer:
          "Use nossa Calculadora de Publis e Patrocínios informando suas visualizações médias dos últimos vídeos para obter faixas justas de mercado.",
      },
    ],
    keywords: [
      "ferramentas youtube gratis portugues",
      "calculadora ganhos youtube brasil",
      "baixar thumbnail youtube hd",
      "extrator tags youtube",
      "cpm youtube brasil 2027",
    ],
  },
};

export const WAVE1_CPM_CONFIG: Record<"es" | "pt", LocalizedCpmPageConfig> = {
  es: {
    locale: "es",
    ogLocale: "es_ES",
    seoTitle: "Tasas CPM y RPM de YouTube por País 2027 (52 Países)",
    seoDescription:
      "Consulta cuánto paga YouTube por 1,000 visitas en España, México, LATAM y EE. UU. Tabla oficial 2027 de CPM, RPM y retención fiscal W-8BEN.",
    badge: "Reporte Datos 2027 · Actualizado",
    headline: "Tasas de CPM y RPM de YouTube por País (2027)",
    subtitle:
      `Compara ingresos reales por cada 1,000 vistas en ${countryCPMData.length} mercados globales — desde EE. UU., Suiza y España hasta México, Colombia, Argentina y Brasil.`,
    quickAnswerQuestion: "¿Qué países pagan mejor el CPM y RPM en YouTube en 2027?",
    quickAnswerParagraph:
      `Estados Unidos (${US.cpm} CPM promedio / ~${US.rpm} RPM), Noruega (${NO.cpm} CPM), Australia (${AU.cpm} CPM) y Suiza lideran los ingresos globales. En el ámbito hispanohablante destacan España (~${ES.cpm} CPM / ~${ES.rpm} RPM) y México (~${MX.cpm} CPM / ~${MX.rpm} RPM), duplicándose si captas público hispano residente en EE. UU.`,
    quickAnswerBullets: [
      "Tier 1 (EE. UU., UK, Canadá, Australia, Suiza): pagan entre 4x y 10x más por mil vistas.",
      "Tratado fiscal EE. UU. (W-8BEN): España (0–10 % según ingreso) y México (10 %) reducen la retención frente al 30 % estándar.",
      "Haz clic en cualquier país de la tabla para abrir su calculadora específica.",
    ],
    searchPlaceholder: "Buscar país (ej. España, Mexico, United States, Argentina...)",
    allTiersLabel: "Todos los mercados",
    tier1Label: "Tier 1 (Alto pago)",
    tier2Label: "Tier 2 (Medio)",
    tier3Label: "Tier 3 (Emergente)",
    tableHeaders: {
      country: "País / Mercado",
      tier: "Nivel",
      cpm: "CPM Promedio",
      rpm: "RPM Est. (55 %)",
      tax: "Retención EE. UU.",
      action: "Simular",
    },
    calculateCta: "Calcular",
    sections: [
      {
        heading: "Cómo usar esta tabla comparativa para multiplicar los ingresos de tu canal",
        paragraphs: [
          "Si creas contenido educativo, de tecnología, reseñas de software o finanzas en español, optimizar tus títulos y subtítulos en inglés o dirigir temas a herramientas globales atrae espectadores ubicados en Estados Unidos y Europa Occidental, elevando drásticamente tu RPM medio mensual sin aumentar tus costos de producción.",
          "Recuerda presentar el formulario fiscal W-8BEN dentro de Google AdSense para beneficiarte de los tratados de doble imposición (10 % en México, 0–10 % en España) y evitar que Google retenga el 24 % sobre todas tus ganancias globales.",
        ],
      },
    ],
    faqs: [
      {
        question: "¿Por qué Estados Unidos y España pagan más que Latinoamérica?",
        answer:
          "Los anunciantes invierten presupuestos mucho mayores cuando el poder adquisitivo y la tasa de conversión comercial del espectador son más altos en la subasta de Google Ads.",
      },
      {
        question: "¿Qué diferencia hay entre CPM y RPM en esta tabla?",
        answer:
          "El CPM es lo que paga el anunciante antes de comisiones en impresiones monetizadas; el RPM es tu ingreso neto aproximado por cada 1,000 reproducciones totales después del reparto del 55 % y vistas sin anuncio.",
      },
      {
        question: "¿Cómo reduzco la retención de impuestos de Estados Unidos en AdSense?",
        answer:
          "Completa tu perfil fiscal en AdSense con el formulario W-8BEN y solicita los beneficios del tratado fiscal si tu país tiene convenio vigente con Estados Unidos (como México y España).",
      },
      {
        question: "¿Cuánto paga YouTube Shorts comparado con esta tabla?",
        answer:
          "Esta tabla muestra tarifas de videos horizontales largos. Para YouTube Shorts calcula aproximadamente entre $0.03 y $0.09 USD de RPM promedio en español.",
      },
    ],
    keywords: [
      "youtube cpm por pais 2027",
      "cuanto paga youtube españa mexico argentina",
      "paises mejor pagados youtube",
      "rpm youtube tabla 2027",
    ],
  },
  pt: {
    locale: "pt",
    ogLocale: "pt_BR",
    seoTitle: "Taxas de CPM e RPM do YouTube por País 2027 (Tabela)",
    seoDescription:
      "Veja quanto o YouTube paga por 1.000 views no Brasil, Portugal, EUA e 52 países em 2027. Tabela de CPM, RPM por nicho e imposto W-8BEN.",
    badge: "Relatório de Dados 2027 · Atualizado",
    headline: "Taxas de CPM e RPM do YouTube por País (2027)",
    subtitle:
      `Consulte os valores médios por 1.000 visualizações em ${countryCPMData.length} países — comparando Brasil, Portugal, EUA, Suíça e mercados globais.`,
    quickAnswerQuestion: "Quanto o YouTube paga por 1.000 views por país em 2027?",
    quickAnswerParagraph:
      `Estados Unidos (${US_PT.cpm} CPM / ~${US_PT.rpm} RPM), Noruega (${NO_PT.cpm} CPM) e Austrália (${AU_PT.cpm} CPM) lideram o ranking global. No mercado lusófono, Portugal registra cerca de ${PT_DATA.cpm} de CPM (~${PT_DATA.rpm} RPM), enquanto o Brasil apresenta média geral de ${BR_DATA.cpm} CPM (~${BR_DATA.rpm} RPM em geral e $3–$6+ em finanças/B2B).`,
    quickAnswerBullets: [
      "Canais no Brasil que atraem público nos EUA, Suíça ou Portugal multiplicam o RPM em 3x a 8x.",
      "Preencher o formulário W-8BEN evita retenção de 24 % sobre sua receita mundial.",
      "Clique em 'Calcular' em qualquer país para simular cenários completos de views.",
    ],
    searchPlaceholder: "Buscar país (ex. Brazil, Portugal, United States...)",
    allTiersLabel: "Todos os países",
    tier1Label: "Tier 1 (Mais alto)",
    tier2Label: "Tier 2 (Intermediário)",
    tier3Label: "Tier 3 (Emergente)",
    tableHeaders: {
      country: "País / Mercado",
      tier: "Faixa",
      cpm: "CPM Médio",
      rpm: "RPM Est. (55 %)",
      tax: "Imposto EUA",
      action: "Simular",
    },
    calculateCta: "Calcular",
    sections: [
      {
        heading: "Como criadores brasileiros e portugueses elevam o RPM usando dados por país",
        paragraphs: [
          "Além de mirar nichos comerciais como investimentos, software, ferramentas digitais e educação, adicionar legendas revisadas em inglês e gravar vídeos tutoriais universais aumenta a porcentagem de visualizações vindas de mercados Tier 1.",
          "Lembre-se de enviar o formulário W-8BEN dentro do Google AdSense: para o Brasil a alíquota padrão de 30 % incide apenas sobre visualizações dos Estados Unidos (protegendo 100 % das views brasileiras), e Portugal utiliza tratado reduzido de 10 %.",
        ],
      },
    ],
    faqs: [
      {
        question: "Por que o CPM dos Estados Unidos é tão maior que o do Brasil?",
        answer:
          "O leilão do Google Ads reflete a concorrência entre anunciantes e o valor do dólar. Em moedas fortes e nichos de alto ticket médio, as empresas pagam lances muito mais altos por clique e exibição.",
      },
      {
        question: "O que significa RPM estimado na tabela?",
        answer:
          "É a estimativa média líquida recebida pelo canal a cada 1.000 visualizações totais após os 45 % retidos pelo YouTube e considerando views sem anúncio.",
      },
      {
        question: "Como funciona o imposto W-8BEN para quem mora no Brasil?",
        answer:
          "Ao enviar o W-8BEN no AdSense, a receita gerada por espectadores brasileiros não sofre desconto tributário americano — apenas a parcela de visualizações vinda dos EUA sofre retenção de 30 %.",
      },
      {
        question: "Os valores valem para YouTube Shorts?",
        answer:
          "Não. A tabela reflete vídeos horizontais longos; no YouTube Shorts a média costuma ficar entre $0,02 e $0,08 USD por mil views dependendo da geografia.",
      },
    ],
    keywords: [
      "tabela cpm youtube brasil portugal 2027",
      "paises que pagam mais no youtube",
      "rpm youtube por pais",
      "quanto youtube paga por 1000 views brasil",
    ],
  },
};
