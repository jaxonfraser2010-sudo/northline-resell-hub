import { describe, expect, it } from "vitest";
import { formatAmount, formatPrice, parseDollars } from "@/lib/money";
import { calculateTotals, PROVINCE_CODES } from "@/lib/pricing";
import { availability, canAddToCart, maxQuantity, missingFacts } from "@/lib/product-rules";
import { defaultSettings, fillTokens, settingsSchema } from "@/lib/settings-schema";

const lines = [
  { unitCents: 25000, quantity: 1 },
  { unitCents: 5000, quantity: 2 },
];
const make = (shipping: object, tax: object) => settingsSchema.parse({ shipping, tax });

describe("totals", () => {
  it("refuses to guess shipping or tax the owner has not set", () => {
    const t = calculateTotals(lines, defaultSettings(), "NB");
    expect(t).toMatchObject({ subtotalCents: 35000, shippingCents: null, taxCents: null, totalCents: null });
  });

  it("charges each province its own rate on goods plus shipping", () => {
    const s = make({ flatCents: 1500 }, { status: "registered" });
    const tax = (p: (typeof PROVINCE_CODES)[number]) => calculateTotals(lines, s, p).taxCents;
    expect(tax("NB")).toBe(5475);
    expect(tax("NS")).toBe(5110);
    expect(tax("ON")).toBe(4745);
    expect(tax("AB")).toBe(1825);
    expect(calculateTotals(lines, s, "NB").totalCents).toBe(35000 + 1500 + 5475);
  });

  it("has a rate for every province and territory", () => {
    const s = make({ flatCents: 0 }, { status: "registered" });
    for (const p of PROVINCE_CODES) expect(calculateTotals(lines, s, p).taxCents).toBeGreaterThan(0);
  });

  it("adds no tax when the seller is not registered", () => {
    const t = calculateTotals(lines, make({ flatCents: 1500 }, { status: "not_registered" }), "ON");
    expect(t).toMatchObject({ taxCents: 0, totalCents: 36500 });
  });

  it("applies free shipping at the threshold and a separate territories rate", () => {
    const s = make({ flatCents: 1500, territoriesCents: 4000, freeOverCents: 40000 }, { status: "not_registered" });
    expect(calculateTotals(lines, s, "NB").shippingCents).toBe(1500);
    expect(calculateTotals(lines, s, "NU").shippingCents).toBe(4000);
    expect(calculateTotals(lines, s, null).shippingCents).toBeNull();
    expect(calculateTotals([{ unitCents: 40000, quantity: 1 }], s, "NU").shippingCents).toBe(0);
  });

  it("rounds tax to the nearest cent", () => {
    const s = make({ flatCents: 0 }, { status: "registered" });
    expect(calculateTotals([{ unitCents: 4999, quantity: 1 }], s, "NB").taxCents).toBe(750);
  });
});

describe("money", () => {
  it("formats Canadian dollars", () => {
    expect(formatPrice(25000)).toBe("$250 CAD");
    expect(formatPrice(4999)).toBe("$49.99 CAD");
    expect(formatAmount(25000)).toBe("$250.00");
  });
  it("parses dollars without floating point drift", () => {
    expect(parseDollars("$1,250.10")).toBe(125010);
    expect(parseDollars("0.29")).toBe(29);
    expect(parseDollars(" ")).toBeNull();
    expect(() => parseDollars("-5")).toThrow();
    expect(() => parseDollars("1.234")).toThrow();
  });
});

describe("product rules", () => {
  const base = { status: "in_stock" as const, priceCents: 25000, stockQty: 3, size: "100 ml", requiresSize: true };
  it("sells only in-stock, priced, counted items", () => {
    expect(canAddToCart(base)).toBe(true);
    expect(canAddToCart({ ...base, status: "coming_soon" })).toBe(false);
    expect(canAddToCart({ ...base, status: "out_of_stock" })).toBe(false);
    expect(canAddToCart({ ...base, stockQty: 0 })).toBe(false);
    expect(canAddToCart({ ...base, priceCents: null })).toBe(false);
  });
  it("caps quantity at real stock, and at one while uncounted", () => {
    expect(maxQuantity(base)).toBe(3);
    expect(maxQuantity({ ...base, stockQty: 40 })).toBe(5);
    expect(maxQuantity({ ...base, stockQty: null })).toBe(1);
  });
  it("lists what the owner still has to confirm", () => {
    expect(missingFacts({ ...base, stockQty: null, size: null })).toEqual(["stock count", "size"]);
    expect(missingFacts(base)).toEqual([]);
  });
  it("shows sold-through items as out of stock", () => {
    expect(availability({ status: "in_stock", stockQty: 0 })).toBe("out_of_stock");
    expect(availability({ status: "in_stock", stockQty: null })).toBe("in_stock");
  });
});

describe("policy tokens", () => {
  it("shows a visible gap instead of inventing details", () => {
    expect(fillTokens("Write to {{email}}.", defaultSettings())).toBe("Write to [Contact email to be added].");
  });
  it("fills in details once provided", () => {
    const s = settingsSchema.parse({ business: { email: "a@b.ca" }, shipping: { flatCents: 1500, freeOverCents: 30000 } });
    expect(fillTokens("{{email}} / {{shipping_rates}}", s)).toBe(
      "a@b.ca / $15.00 CAD per order within Canada; free on orders over $300.00 CAD",
    );
  });
});
