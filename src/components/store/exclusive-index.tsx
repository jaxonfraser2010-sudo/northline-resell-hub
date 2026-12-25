"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { ProductCardData } from "@/lib/catalog";
import { shortName } from "@/lib/names";

/** A typographic index. Resting on a name brings its picture forward. */
export function ExclusiveIndex({ products, title, body, cover }: { products: ProductCardData[]; title: string; body: string; cover: string }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <div className="grid lg:grid-cols-[5fr_6fr]">
      <div className="relative aspect-4/5 overflow-hidden lg:aspect-auto lg:min-h-[46rem]">
        <Image src={cover} alt="" fill sizes="(min-width: 1024px) 46vw, 100vw" className="object-cover" />
        {products.map((p, i) =>
          p.images[0] ? (
            <Image
              key={p.id}
              src={p.images[0].url}
              alt=""
              fill
              sizes="46vw"
              className={`object-cover transition-opacity duration-700 max-lg:hidden ${active === i ? "opacity-100" : "opacity-0"}`}
            />
          ) : null,
        )}
      </div>
      <div className="flex flex-col justify-center px-[clamp(1.25rem,5vw,6rem)] py-16 lg:py-24">
        <h2 className="display-lg">{title}</h2>
        <p className="mt-4 max-w-md text-silver">{body}</p>
        <ul className="mt-10 border-t border-white/20 lg:mt-14" onPointerLeave={() => setActive(null)}>
          {products.map((p, i) => (
            <li key={p.id} className="border-b border-white/20">
              <Link
                href={`/products/${p.slug}`}
                className="group flex items-baseline justify-between gap-6 py-4 transition-[padding] duration-500 ease-(--ease-out-soft) lg:py-5 lg:hover:pl-4 lg:focus-visible:pl-4"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span className="min-w-0">
                  <span className="display-md block">{shortName(p.brand, p.name)}</span>
                  <span className="text-sm text-silver">{p.brand}</span>
                </span>
                <span className="caps shrink-0 text-silver">{p.availability === "in_stock" ? "In stock" : p.availability === "coming_soon" ? "Coming soon" : "Out of stock"}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/collections/exclusive" className="btn btn-white mt-10 self-start lg:mt-14">
          View the collection
        </Link>
      </div>
    </div>
  );
}
