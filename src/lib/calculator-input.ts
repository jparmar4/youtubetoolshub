/** Strict decimal input with optional k/m shorthand: reject partial parses, negatives and non-finite values. */
export function parseCalculatorInput(value: string): number {
    const text = value.trim();
    if (!text) return 0;
    const match = /^((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)([km])?$/i.exec(text);
    if (!match) return NaN;
    const cleaned = match[1].replace(/,/g, "");
    const suffix = match[2]?.toLowerCase();
    const exponent = suffix === "k" ? 3 : suffix === "m" ? 6 : 0;
    const number = exponent ? Number(`${cleaned}e${exponent}`) : Number(cleaned);
    return Number.isFinite(number) && number <= 1e12 ? number : NaN;
}
