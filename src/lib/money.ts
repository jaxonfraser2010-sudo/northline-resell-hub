const cad = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", currencyDisplay: "narrowSymbol" });
const cadWhole = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

/** "$250 CAD" for whole dollars, "$12.50 CAD" otherwise. */
export function formatPrice(cents: number): string {
  return `${(cents % 100 === 0 ? cadWhole : cad).format(cents / 100)} CAD`;
}

/** Always two decimals, for totals that line up in a column. */
export function formatAmount(cents: number): string {
  return cad.format(cents / 100);
}

/** Parses "250", "$1,250.00" or "" (null). Throws on anything else. */
export function parseDollars(input: string): number | null {
  const text = input.replace(/[$,\s]/g, "");
  if (!text) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) throw new Error("Enter an amount such as 250 or 49.99");
  const [whole = "0", part = ""] = text.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}
