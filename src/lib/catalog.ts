import "server-only";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import type { Category, Product, ProductImage } from "@/db/schema";
import { availability, canAddToCart, maxQuantity } from "./product-rules";

export type CatalogProduct = Product & {
  images: ProductImage[];
  category: Category;
  requiresSize: boolean;
};

/** Everything except drafts, in display order. Drafts never leave the server. */
export const getCatalog = cache(async (): Promise<CatalogProduct[]> => {
  const { products, productImages, categories } = schema;
  const rows = await db()
    .select()
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(ne(products.status, "draft"))
    .orderBy(asc(products.position), asc(products.createdAt));
  if (rows.length === 0) return [];
  const images = await db()
    .select()
    .from(productImages)
    .where(inArray(productImages.productId, rows.map((r) => r.products.id)))
    .orderBy(asc(productImages.position));
  const byProduct = new Map<string, ProductImage[]>();
  for (const image of images) byProduct.set(image.productId, [...(byProduct.get(image.productId) ?? []), image]);
  return rows.map((r) => ({
    ...r.products,
    category: r.categories,
    requiresSize: r.categories.requiresSize,
    images: byProduct.get(r.products.id) ?? [],
  }));
});

export const getProduct = cache(async (slug: string) => (await getCatalog()).find((p) => p.slug === slug) ?? null);

export const getCategories = cache(async () =>
  db().select().from(schema.categories).orderBy(asc(schema.categories.position), asc(schema.categories.name)),
);

export const getPage = cache(async (slug: string) => {
  const [page] = await db().select().from(schema.pages).where(and(eq(schema.pages.slug, slug)));
  return page ?? null;
});

export const getPages = cache(async () => db().select().from(schema.pages).orderBy(asc(schema.pages.title)));

/** The trimmed shape sent to the browser. Internal fields such as exact stock stay behind. */
export type ProductCardData = {
  id: string;
  slug: string;
  brand: string;
  name: string;
  priceCents: number | null;
  availability: ReturnType<typeof availability>;
  canAdd: boolean;
  maxQuantity: number;
  size: string | null;
  color: string | null;
  category: { slug: string; name: string };
  images: { url: string; alt: string; isIllustration: boolean }[];
  newArrival: boolean;
  exclusive: boolean;
  createdAt: number;
  position: number;
};

export function toCard(p: CatalogProduct): ProductCardData {
  return {
    id: p.id,
    slug: p.slug,
    brand: p.brand,
    name: p.name,
    priceCents: p.priceCents,
    availability: availability(p),
    canAdd: canAddToCart(p),
    maxQuantity: maxQuantity(p),
    size: p.size,
    color: p.color,
    category: { slug: p.category.slug, name: p.category.name },
    images: p.images.slice(0, 2).map(({ url, alt, isIllustration }) => ({ url, alt, isIllustration })),
    newArrival: p.newArrival,
    exclusive: p.exclusive,
    createdAt: p.createdAt.getTime(),
    position: p.position,
  };
}
