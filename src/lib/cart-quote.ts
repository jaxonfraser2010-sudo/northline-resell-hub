import "server-only";
import { getCatalog } from "./catalog";
import { calculateTotals, type Province, type Totals } from "./pricing";
import { canAddToCart, maxQuantity, missingFacts } from "./product-rules";
import { checkoutState } from "./readiness";
import { getSettings } from "./settings";

export type QuoteLine = {
  id: string;
  slug: string;
  brand: string;
  name: string;
  size: string | null;
  color: string | null;
  image: { url: string; alt: string } | null;
  unitCents: number;
  quantity: number;
  maxQuantity: number;
  /** "unavailable" lines are priced at nothing; "confirming" lines block checkout. */
  state: "ok" | "reduced" | "unavailable" | "confirming";
};

export type CartQuote = {
  lines: QuoteLine[];
  totals: Totals;
  checkout: { open: boolean; test: boolean };
};

/**
 * Prices a bag from the database. The browser only ever sends ids and quantities.
 * `held` is stock this shopper's own unfinished checkout has set aside. It counts as available
 * to them, or stepping back from the payment page would tell them their item had sold.
 */
export async function quoteCart(items: { id: string; quantity: number }[], province: Province | null, held: ReadonlyMap<string, number> = new Map()): Promise<CartQuote> {
  const [catalog, settings] = await Promise.all([getCatalog(), getSettings()]);
  const lines: QuoteLine[] = [];
  for (const item of items) {
    const listed = catalog.find((c) => c.id === item.id);
    if (!listed) continue; // deleted or unpublished: silently drops out of the bag
    const p = listed.stockQty === null ? listed : { ...listed, stockQty: listed.stockQty + (held.get(listed.id) ?? 0) };
    const max = maxQuantity(p);
    const sellable = canAddToCart(p);
    const quantity = Math.min(item.quantity, Math.max(max, 1));
    const image = p.images[0];
    lines.push({
      id: p.id,
      slug: p.slug,
      brand: p.brand,
      name: p.name,
      size: p.size,
      color: p.color,
      image: image ? { url: image.url, alt: image.alt } : null,
      unitCents: p.priceCents ?? 0,
      quantity,
      maxQuantity: max,
      state: !sellable ? "unavailable" : missingFacts(p).length > 0 ? "confirming" : quantity < item.quantity ? "reduced" : "ok",
    });
  }
  const payable = lines.filter((l) => l.state !== "unavailable");
  const state = checkoutState(settings);
  return {
    lines,
    totals: calculateTotals(payable, settings, province),
    checkout: { open: state.open, test: state.mode === "test" },
  };
}
