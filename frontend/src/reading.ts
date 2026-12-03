// Break only at whitespace after sentence punctuation, preserving decimal prices and dates.
export function speechLines(text: string) {
  return text
    .trim()
    .split(/\n+|(?<=[.!?।])\s+/u)
    .map((line) => line.trim())
    .filter(Boolean);
}
export type LabelField = "price" | "expiry";
const fieldPatterns = {
  price:
    /(?:\bMRP\b|M\.R\.P\.|printed price|price|₹|\brs\.?|कीमत|मूल्य|ಬೆಲೆ)\s*[:.\-]?\s*(?:(?:₹|rs\.?)\s*)?[\d०-९೦-೯]+(?:[,\.]\d+)*/iu,
  expiry:
    /(?:\bexp(?:iry|ires|iration)?\.?|use by|best before|समाप्ति|ಮುಕ್ತಾಯ)\s*(?:date)?\s*[:.\-]?\s*(?:[a-z]{3,9}[ -]?)?[\d०-९೦-೯]{1,4}(?:[\s./-](?:[a-z]{3,9}|[\d०-९೦-೯]{1,4})){0,2}/iu,
};
export function labelField(text: string, field: LabelField) {
  return text.match(fieldPatterns[field])?.[0]?.trim() || null;
}
