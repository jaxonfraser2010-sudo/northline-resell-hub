import type { CatalogProduct } from "./catalog";
import { fullName } from "./names";
import { availability, missingFacts } from "./product-rules";

/** Structured data for search engines. Only states what the listing itself has confirmed. */
export function productJsonLd(p: CatalogProduct, base: string): string {
  const url = `${base}/products/${p.slug}`;
  const photos = p.images.filter((i) => !i.isIllustration).map((i) => new URL(i.url, base).toString());
  const state = availability(p);
  const condition =
    p.condition === "new" ? "https://schema.org/NewCondition" : ["lightly_used", "used"].includes(p.condition) ? "https://schema.org/UsedCondition" : undefined;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: fullName(p.brand, p.name),
    description: p.description,
    url,
    brand: { "@type": "Brand", name: p.brand },
    category: p.category.name,
    ...(photos.length > 0 && { image: photos }),
    ...(p.size && { size: p.size }),
    ...(p.color && { color: p.color }),
    ...(p.priceCents !== null && {
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "CAD",
        price: (p.priceCents / 100).toFixed(2),
        ...(state !== "in_stock"
          ? { availability: "https://schema.org/OutOfStock" }
          : missingFacts(p).length === 0 && { availability: "https://schema.org/InStock" }),
        ...(condition && { itemCondition: condition }),
      },
    }),
  };
  // "<" is escaped so product text can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
