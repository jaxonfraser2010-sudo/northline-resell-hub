import type { Settings } from "./settings-schema";

export const PROVINCES = {
  AB: "Alberta",
  BC: "British Columbia",
  MB: "Manitoba",
  NB: "New Brunswick",
  NL: "Newfoundland and Labrador",
  NS: "Nova Scotia",
  NT: "Northwest Territories",
  NU: "Nunavut",
  ON: "Ontario",
  PE: "Prince Edward Island",
  QC: "Quebec",
  SK: "Saskatchewan",
  YT: "Yukon",
} as const;
export type Province = keyof typeof PROVINCES;
export const PROVINCE_CODES = Object.keys(PROVINCES) as [Province, ...Province[]];

/**
 * GST/HST by delivery province, in basis points. Checked against canada.ca in
 * December 2026 (Nova Scotia has been 14% since April 1, 2025). Provinces without HST
 * charge 5% GST; their separate provincial taxes (PST, RST, QST) are NOT collected here
 * because they need their own registrations.
 */
const RATES: Record<Province, { label: string; bps: number }> = {
  NB: { label: "HST 15%", bps: 1500 },
  NL: { label: "HST 15%", bps: 1500 },
  PE: { label: "HST 15%", bps: 1500 },
  NS: { label: "HST 14%", bps: 1400 },
  ON: { label: "HST 13%", bps: 1300 },
  AB: { label: "GST 5%", bps: 500 },
  BC: { label: "GST 5%", bps: 500 },
  MB: { label: "GST 5%", bps: 500 },
  QC: { label: "GST 5%", bps: 500 },
  SK: { label: "GST 5%", bps: 500 },
  NT: { label: "GST 5%", bps: 500 },
  NU: { label: "GST 5%", bps: 500 },
  YT: { label: "GST 5%", bps: 500 },
};

const TERRITORIES: Province[] = ["NT", "NU", "YT"];

export type Totals = {
  subtotalCents: number;
  /** Null when the owner has not set a rate, or a destination is still needed. */
  shippingCents: number | null;
  taxCents: number | null;
  taxLabel: string;
  totalCents: number | null;
};

export function calculateTotals(
  lines: { unitCents: number; quantity: number }[],
  settings: Pick<Settings, "shipping" | "tax">,
  province: Province | null,
): Totals {
  const subtotalCents = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0);
  const { flatCents, territoriesCents, freeOverCents } = settings.shipping;

  let shippingCents: number | null = null;
  if (flatCents !== null) {
    const remote = province !== null && TERRITORIES.includes(province);
    const variesByPlace = territoriesCents !== null && territoriesCents !== flatCents;
    if (freeOverCents !== null && subtotalCents >= freeOverCents) shippingCents = 0;
    else if (province !== null || !variesByPlace) shippingCents = remote ? (territoriesCents ?? flatCents) : flatCents;
  }

  let taxCents: number | null = null;
  let taxLabel = "Sales tax";
  if (settings.tax.status === "not_registered") {
    taxCents = 0;
    taxLabel = "Sales tax (not collected)";
  } else if (settings.tax.status === "registered" && province !== null) {
    const rate = RATES[province];
    taxLabel = rate.label;
    // Shipping is part of the taxable supply.
    if (shippingCents !== null) taxCents = Math.round(((subtotalCents + shippingCents) * rate.bps) / 10_000);
  }

  const totalCents = shippingCents === null || taxCents === null ? null : subtotalCents + shippingCents + taxCents;
  return { subtotalCents, shippingCents, taxCents, taxLabel, totalCents };
}
