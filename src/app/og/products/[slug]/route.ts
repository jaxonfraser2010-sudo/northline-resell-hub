import { getProduct } from "@/lib/catalog";
import { formatPrice } from "@/lib/money";
import { shortName } from "@/lib/names";
import { productCard } from "@/lib/og";
import { availability } from "@/lib/product-rules";
import { getSettings } from "@/lib/settings";

export const revalidate = 3600;
export const generateStaticParams = async () => [];

export async function GET(_request: Request, { params }: RouteContext<"/og/products/[slug]">) {
  const [p, settings] = await Promise.all([getProduct((await params).slug), getSettings()]);
  if (!p) return new Response("Not found", { status: 404 });
  const state = availability(p);
  const line = state === "in_stock" && p.priceCents !== null ? formatPrice(p.priceCents) : state === "coming_soon" ? "Coming soon" : "Out of stock";
  return productCard({ store: settings.brand.name, brand: p.brand, name: shortName(p.brand, p.name), line, imageUrl: p.images[0]?.url });
}
