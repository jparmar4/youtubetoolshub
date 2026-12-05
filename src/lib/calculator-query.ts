import { parseCalculatorInput } from "@/lib/calculator-input";

export type SupportedFinanceCurrency =
  | "USD"
  | "EUR"
  | "GBP"
  | "CAD"
  | "AUD"
  | "CHF"
  | "NZD"
  | "SGD"
  | "NOK"
  | "SEK"
  | "DKK"
  | "AED"
  | "JPY"
  | "KRW"
  | "INR";

export type SupportedTaxRegion = "US" | "UK" | "CA" | "AU" | "EU" | "CH" | "SG";

const COUNTRY_TO_FINANCE_CURRENCY: Record<string, SupportedFinanceCurrency> = {
  US: "USD",
  USA: "USD",
  CA: "CAD",
  AU: "AUD",
  GB: "GBP",
  UK: "GBP",
  CH: "CHF",
  NZ: "NZD",
  SG: "SGD",
  NO: "NOK",
  SE: "SEK",
  DK: "DKK",
  AE: "AED",
  JP: "JPY",
  KR: "KRW",
  IN: "INR",
  DE: "EUR",
  FR: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
  IE: "EUR",
  AT: "EUR",
  BE: "EUR",
  PT: "EUR",
  FI: "EUR",
  GR: "EUR",
  EU: "EUR",
};

const COUNTRY_TO_TAX_REGION: Record<string, SupportedTaxRegion> = {
  US: "US",
  USA: "US",
  GB: "UK",
  UK: "UK",
  CA: "CA",
  AU: "AU",
  CH: "CH",
  SG: "SG",
  DE: "EU",
  FR: "EU",
  ES: "EU",
  IT: "EU",
  NL: "EU",
  IE: "EU",
  AT: "EU",
  BE: "EU",
  PT: "EU",
  FI: "EU",
  GR: "EU",
  PL: "EU",
  SE: "EU",
  DK: "EU",
  CZ: "EU",
  HU: "EU",
  RO: "EU",
  EU: "EU",
};

const CURRENCY_TO_COUNTRY_CODE: Record<string, string> = {
  USD: "US",
  CAD: "CA",
  AUD: "AU",
  GBP: "GB",
  EUR: "DE",
  CHF: "CH",
  NZD: "NZ",
  SGD: "SG",
  NOK: "NO",
  SEK: "SE",
  DKK: "DK",
  AED: "AE",
  JPY: "JP",
  KRW: "KR",
  INR: "IN",
};

/**
 * Clamp a positive numeric input into [min, max], returning null when invalid or <= 0.
 */
export function clampPositiveNumber(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.min(max, Math.max(min, value));
}

/**
 * Read the first valid numeric parameter from URLSearchParams and clamp it safely.
 */
export function readClampedQueryNumber(
  params: URLSearchParams,
  keys: string[],
  min: number,
  max: number,
): number | null {
  for (const key of keys) {
    const raw = params.get(key);
    if (!raw || raw.trim() === "") continue;
    const parsed = parseCalculatorInput(raw);
    const clamped = clampPositiveNumber(parsed, min, max);
    if (clamped !== null) return Math.round(clamped);
  }
  return null;
}

export function resolveFinanceCurrencyFromCountry(
  countryParam: string | null,
): SupportedFinanceCurrency | null {
  if (!countryParam) return null;
  const code = countryParam.trim().toUpperCase();
  return COUNTRY_TO_FINANCE_CURRENCY[code] ?? null;
}

export function resolveTaxRegionFromCountry(
  countryParam: string | null,
): SupportedTaxRegion | null {
  if (!countryParam) return null;
  const code = countryParam.trim().toUpperCase();
  return COUNTRY_TO_TAX_REGION[code] ?? null;
}

export function inferCountryCodeFromCurrency(currency: string): string {
  return CURRENCY_TO_COUNTRY_CODE[currency.toUpperCase()] ?? "US";
}

export interface FinanceWorkflowParams {
  monthlyRevenue: number;
  annualRevenue: number;
  views: number;
  country: string;
}

export function buildFinanceWorkflowHref(
  basePath: string,
  { monthlyRevenue, annualRevenue, views, country }: FinanceWorkflowParams,
): string {
  const qs = new URLSearchParams({
    monthlyRevenue: String(Math.max(1, Math.round(monthlyRevenue))),
    annualRevenue: String(Math.max(12, Math.round(annualRevenue))),
    views: String(Math.max(100, Math.round(views))),
    country: country.trim().toUpperCase() || "US",
  });
  return `${basePath}?${qs.toString()}`;
}
