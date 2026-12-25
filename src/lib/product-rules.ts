import type { ProductStatus } from "@/db/schema";

type Sellable = {
  status: ProductStatus;
  priceCents: number | null;
  stockQty: number | null;
  size: string | null;
  requiresSize: boolean;
};

export const MAX_PER_ITEM = 5;

/** Can a shopper put this in their bag? */
export function canAddToCart(p: Sellable): boolean {
  return p.status === "in_stock" && p.priceCents !== null && p.stockQty !== 0;
}

/** Highest quantity the bag allows. One until the owner has counted stock. */
export function maxQuantity(p: Sellable): number {
  if (!canAddToCart(p)) return 0;
  return p.stockQty === null ? 1 : Math.min(p.stockQty, MAX_PER_ITEM);
}

/** Facts the owner must confirm before anyone can pay for this item. */
export function missingFacts(p: Sellable): string[] {
  const out: string[] = [];
  if (p.priceCents === null) out.push("price");
  if (p.stockQty === null) out.push("stock count");
  if (p.requiresSize && !p.size?.trim()) out.push("size");
  return out;
}

/** The label shoppers see. An in-stock item with zero left reads as out of stock. */
export function availability(p: Pick<Sellable, "status" | "stockQty">): "in_stock" | "out_of_stock" | "coming_soon" {
  if (p.status === "coming_soon") return "coming_soon";
  if (p.status === "in_stock" && p.stockQty !== 0) return "in_stock";
  return "out_of_stock";
}

export const CLAIMS = {
  authenticity: {
    not_stated: "Not yet stated",
    seller_verified: "Checked by us",
    third_party_verified: "Checked by a third party",
  },
  condition: {
    not_stated: "Not yet stated",
    new: "New, unused",
    opened_unused: "Opened, unused",
    lightly_used: "Lightly used",
    used: "Used",
  },
  packaging: {
    not_stated: "Not yet stated",
    original: "Original packaging included",
    original_damaged: "Original packaging, with wear",
    none: "No original packaging",
  },
  seal: {
    not_stated: "Not yet stated",
    sealed: "Sealed",
    unsealed: "Unsealed",
    not_applicable: "Not applicable",
  },
} as const;

export type ClaimField = keyof typeof CLAIMS;
export const claimLabel = (field: ClaimField, value: string): string =>
  (CLAIMS[field] as Record<string, string>)[value] ?? CLAIMS[field].not_stated;
