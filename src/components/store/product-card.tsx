import Image from "next/image";
import Link from "next/link";
import type { ProductCardData } from "@/lib/catalog";
import { formatPrice } from "@/lib/money";
import { shortName } from "@/lib/names";
import { AddToCart } from "../cart/add-button";

export function StockLabels({ availability, className = "" }: { availability: ProductCardData["availability"]; className?: string }) {
  if (availability === "in_stock") return null;
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      <span className="caps bg-ink px-2 py-1.5 text-white">Out of stock</span>
      {availability === "coming_soon" && <span className="caps bg-white px-2 py-1.5 text-ink">Coming soon</span>}
    </div>
  );
}

export function ProductCard({
  product: p,
  priority = false,
  sizes = "(min-width: 1024px) 24vw, 50vw",
  heading: Heading = "h3",
}: {
  product: ProductCardData;
  priority?: boolean;
  sizes?: string;
  heading?: "h2" | "h3";
}) {
  const [first, second] = p.images;
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-4/5 overflow-hidden bg-plate">
        {first && (
          <Image
            src={first.url}
            alt={first.alt}
            fill
            sizes={sizes}
            preload={priority}
            className={`object-cover transition duration-700 ease-(--ease-out-soft) ${second ? "group-hover:opacity-0" : "group-hover:scale-[1.03]"}`}
          />
        )}
        {second && (
          <Image
            src={second.url}
            alt=""
            fill
            sizes={sizes}
            className="object-cover opacity-0 transition duration-700 ease-(--ease-out-soft) group-hover:opacity-100 [@media(hover:none)]:hidden"
          />
        )}
        <StockLabels availability={p.availability} className="absolute inset-2 flex-col items-start justify-between sm:inset-3 sm:flex-row sm:justify-start" />
      </div>
      <div className="flex flex-1 flex-col pt-3.5">
        <Heading className="font-sans text-sm font-semibold">
          <Link href={`/products/${p.slug}`} className="after:absolute after:inset-0 after:z-10">
            {p.brand}
            <span className="block font-normal text-charcoal">{shortName(p.brand, p.name)}</span>
          </Link>
        </Heading>
        <p className="mt-1 text-sm text-graphite tabular-nums">
          {p.availability === "in_stock" && p.priceCents !== null ? formatPrice(p.priceCents) : "Currently unavailable"}
        </p>
        {p.canAdd && (
          <div className="relative z-20 mt-auto pt-4">
            <AddToCart id={p.id} name={p.name} max={p.maxQuantity} className="btn btn-line min-h-11 w-full px-3" />
          </div>
        )}
      </div>
    </article>
  );
}
