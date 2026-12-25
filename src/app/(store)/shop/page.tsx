import { ProductBrowser } from "@/components/store/product-browser";
import { getCatalog, getCategories, toCard } from "@/lib/catalog";
import { pageMetadata } from "@/lib/page-metadata";

export const revalidate = 300;
export const generateMetadata = () =>
  pageMetadata({ title: "Shop all", description: "Designer fragrances and premium accessories, with prices in Canadian dollars.", path: "/shop" });

export default async function ShopPage() {
  const [catalog, categories] = await Promise.all([getCatalog(), getCategories()]);
  return (
    <div className="frame pt-10 pb-24 lg:pt-16">
      <h1 className="display-lg mb-8 lg:mb-12">Shop all</h1>
      <ProductBrowser products={catalog.map(toCard)} categories={categories.map(({ slug, name }) => ({ slug, name }))} showAvailability />
    </div>
  );
}
