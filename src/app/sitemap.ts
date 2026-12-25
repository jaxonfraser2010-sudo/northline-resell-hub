import type { MetadataRoute } from "next";
import { getCatalog, getCategories, getPages } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [catalog, categories, pages] = await Promise.all([getCatalog(), getCategories(), getPages()]);
  const base = siteUrl();
  return [
    { url: base, priority: 1 },
    { url: `${base}/shop`, priority: 0.9 },
    ...[...categories.map((c) => c.slug), "new-arrivals", "exclusive", "coming-soon"].map((slug) => ({ url: `${base}/collections/${slug}`, priority: 0.8 })),
    ...catalog.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updatedAt, priority: 0.7 })),
    { url: `${base}/contact`, priority: 0.4 },
    ...pages.map((p) => ({ url: `${base}/policies/${p.slug}`, lastModified: p.updatedAt, priority: 0.3 })),
  ];
}
