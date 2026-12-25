import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductBrowser } from "@/components/store/product-browser";
import { getCatalog, getCategories, toCard, type CatalogProduct } from "@/lib/catalog";
import { pageMetadata } from "@/lib/page-metadata";
import { getSettings } from "@/lib/settings";

export const revalidate = 300;

type Collection = { title: string; description: string; products: CatalogProduct[]; mixed: boolean };

async function getCollection(slug: string): Promise<Collection | null> {
  const [catalog, categories, { sections }] = await Promise.all([getCatalog(), getCategories(), getSettings()]);
  switch (slug) {
    case "new-arrivals":
      return { title: "New arrivals", description: "The latest pieces to reach us.", products: catalog.filter((p) => p.newArrival), mixed: false };
    case "coming-soon":
      return { title: sections.comingSoon.title, description: sections.comingSoon.body, products: catalog.filter((p) => p.status === "coming_soon"), mixed: false };
    case "exclusive":
      return { title: sections.exclusive.title, description: sections.exclusive.body, products: catalog.filter((p) => p.exclusive), mixed: false };
  }
  const category = categories.find((c) => c.slug === slug);
  if (!category) return null;
  return { title: category.name, description: category.description, products: catalog.filter((p) => p.categoryId === category.id), mixed: true };
}

export async function generateStaticParams() {
  const categories = await getCategories();
  return ["new-arrivals", "coming-soon", "exclusive", ...categories.map((c) => c.slug)].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const collection = await getCollection(slug);
  if (!collection) return {};
  return pageMetadata({ title: collection.title, description: collection.description, path: `/collections/${slug}` });
}

export default async function CollectionPage({ params }: PageProps<"/collections/[slug]">) {
  const collection = await getCollection((await params).slug);
  if (!collection) notFound();
  return (
    <div className="frame pt-10 pb-24 lg:pt-16">
      <div className="mb-8 max-w-2xl lg:mb-12">
        <h1 className="display-lg">{collection.title}</h1>
        {collection.description && <p className="mt-3 max-w-lg text-charcoal">{collection.description}</p>}
      </div>
      <ProductBrowser products={collection.products.map(toCard)} showAvailability={collection.mixed} />
    </div>
  );
}
