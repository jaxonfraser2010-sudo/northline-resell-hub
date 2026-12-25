"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useId, useMemo } from "react";
import type { ProductCardData } from "@/lib/catalog";
import { ProductCard } from "./product-card";

type Props = { products: ProductCardData[]; categories?: { slug: string; name: string }[]; showAvailability?: boolean };

const SORTS = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  name: "Name, A to Z",
} as const;
type Sort = keyof typeof SORTS;

const strip = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/['’]/g, "").toLowerCase();

function arrange(products: ProductCardData[], q: string, category: string, stock: string, sort: Sort) {
  const words = strip(q).split(/\s+/).filter(Boolean);
  const list = products.filter((p) => {
    if (category && p.category.slug !== category) return false;
    if (stock === "available" && p.availability !== "in_stock") return false;
    if (stock === "soon" && p.availability !== "coming_soon") return false;
    const text = strip([p.brand, p.name, p.category.name, p.color, p.size].filter(Boolean).join(" "));
    return words.every((w) => text.includes(w));
  });
  const available = (p: ProductCardData) => (p.availability === "in_stock" ? 0 : 1);
  const price = (p: ProductCardData, missing: number) => p.priceCents ?? missing;
  const by: Record<Sort, (a: ProductCardData, b: ProductCardData) => number> = {
    featured: (a, b) => available(a) - available(b) || a.position - b.position,
    newest: (a, b) => b.createdAt - a.createdAt || a.position - b.position,
    "price-asc": (a, b) => price(a, Infinity) - price(b, Infinity) || a.position - b.position,
    "price-desc": (a, b) => price(b, -1) - price(a, -1) || a.position - b.position,
    name: (a, b) => `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`, "en-CA"),
  };
  return list.sort(by[sort]);
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-y-14">
      {products.map((p, i) => (
        <li key={p.id} className="flex *:flex-1">
          <ProductCard product={p} priority={i < 2} heading="h2" />
        </li>
      ))}
    </ul>
  );
}

function Browser({ products, categories = [], showAvailability = false }: Props) {
  const params = useSearchParams();
  const pathname = usePathname();
  const ids = useId();
  const q = params.get("q") ?? "";
  const category = categories.some((c) => c.slug === params.get("category")) ? params.get("category")! : "";
  const stock = ["available", "soon"].includes(params.get("stock") ?? "") ? params.get("stock")! : "";
  const sort: Sort = (params.get("sort") ?? "") in SORTS ? (params.get("sort") as Sort) : "featured";
  const shown = useMemo(() => arrange(products, q, category, stock, sort), [products, q, category, stock, sort]);

  // Filters live in the address bar, so a filtered view can be shared or bookmarked.
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", next.size ? `${pathname}?${next}` : pathname);
  };

  const choice = (key: string, value: string, label: string, active: boolean) => (
    <button key={value || "all"} type="button" aria-pressed={active} onClick={() => update(key, value)} className={`py-2 text-sm whitespace-nowrap transition-colors ${active ? "text-ink underline underline-offset-8" : "text-graphite hover:text-ink"}`}>
      {label}
    </button>
  );

  return (
    <>
      <div className="mb-8 flex flex-col gap-x-10 gap-y-3 border-y border-line py-3 lg:flex-row lg:items-center">
        {(categories.length > 0 || showAvailability) && (
          <div className="rail -mx-5 flex gap-8 overflow-x-auto px-5 lg:mx-0 lg:gap-10 lg:px-0">
            {categories.length > 0 && (
              <div role="group" aria-label="Category" className="flex gap-5">
                {choice("category", "", "All", !category)}
                {categories.map((c) => choice("category", c.slug, c.name, category === c.slug))}
              </div>
            )}
            {showAvailability && (
              <div role="group" aria-label="Availability" className="flex gap-5 border-l border-line pl-8 lg:pl-10">
                {choice("stock", "", "Everything", !stock)}
                {choice("stock", "available", "Available now", stock === "available")}
                {choice("stock", "soon", "Coming soon", stock === "soon")}
              </div>
            )}
          </div>
        )}
        <div className="flex flex-1 items-center gap-4 lg:justify-end">
          <label className="flex-1 lg:max-w-60" htmlFor={`${ids}-q`}>
            <span className="sr-only">Search this collection</span>
            <input
              id={`${ids}-q`}
              type="search"
              value={q}
              maxLength={80}
              onChange={(e) => update("q", e.target.value)}
              placeholder="Search"
              className="w-full appearance-none rounded-none border-b border-silver bg-transparent py-2 text-base outline-none placeholder:text-graphite focus:border-ink lg:text-sm"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-graphite">Sort</span>
            <select value={sort} onChange={(e) => update("sort", e.target.value === "featured" ? "" : e.target.value)} className="max-w-40 bg-transparent py-2 text-base text-ink lg:text-sm">
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <p className="mb-6 text-sm text-graphite" aria-live="polite">
        {shown.length} {shown.length === 1 ? "item" : "items"}
        {q && ` for “${q}”`}
      </p>
      {shown.length > 0 ? (
        <ProductGrid products={shown} />
      ) : (
        <div className="py-20">
          <p className="display-md">Nothing matches that.</p>
          <button type="button" className="link mt-5 text-sm" onClick={() => window.history.replaceState(null, "", pathname)}>
            Clear search and filters
          </button>
        </div>
      )}
    </>
  );
}

/** The plain grid is what gets pre-rendered, so the page is useful before any script runs. */
export function ProductBrowser(props: Props) {
  return (
    <Suspense
      fallback={
        <div className="pt-30">
          <ProductGrid products={arrange(props.products, "", "", "", "featured")} />
        </div>
      }
    >
      <Browser {...props} />
    </Suspense>
  );
}
