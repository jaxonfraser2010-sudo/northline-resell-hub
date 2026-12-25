import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotifyForm } from "@/components/store/notify-form";
import { ProductCard, StockLabels } from "@/components/store/product-card";
import { BuyBlock } from "@/components/store/sticky-buy";
import { getCatalog, getProduct, toCard, type CatalogProduct } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";
import { consentText } from "@/lib/marketing";
import { formatPrice } from "@/lib/money";
import { fullName, shortName } from "@/lib/names";
import { pageMetadata } from "@/lib/page-metadata";
import { productJsonLd } from "@/lib/product-jsonld";
import { availability, canAddToCart, claimLabel, maxQuantity } from "@/lib/product-rules";
import { getSettings } from "@/lib/settings";
import { fillTokens } from "@/lib/settings-schema";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getCatalog()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  const title = fullName(p.brand, p.name);
  return pageMetadata({ title, description: p.description, path: `/products/${p.slug}`, image: { url: `/og/products/${p.slug}`, alt: title } });
}

function Facts({ p }: { p: CatalogProduct }) {
  const rows: [string, string][] = [];
  if (p.requiresSize) rows.push(["Bottle size", p.size ?? "Being confirmed"]);
  else if (p.size) rows.push(["Size", p.size]);
  if (p.color) rows.push(["Colour", p.color]);
  rows.push(
    ["Authenticity", [claimLabel("authenticity", p.authenticity), p.authenticityNote].filter(Boolean).join(". ")],
    ["Condition", claimLabel("condition", p.condition)],
    ["Packaging", claimLabel("packaging", p.packaging)],
    ["Seal", claimLabel("seal", p.seal)],
  );
  if (p.includes) rows.push(["Included", p.includes]);
  return (
    <dl className="text-sm">
      {rows.map(([term, value]) => (
        <div key={term} className="grid grid-cols-[8.5rem_1fr] gap-4 border-b border-line py-2.5 last:border-0">
          <dt className="text-graphite">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Panel({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex list-none items-center justify-between py-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="relative size-3 before:absolute before:top-1/2 before:h-px before:w-3 before:bg-ink after:absolute after:left-1/2 after:h-3 after:w-px after:bg-ink after:transition-transform group-open:after:scale-y-0" />
      </summary>
      <div className="space-y-3 pb-6 text-sm text-charcoal">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [p, catalog, settings] = await Promise.all([getProduct(slug), getCatalog(), getSettings()]);
  if (!p) notFound();

  const state = availability(p);
  const siblings = p.groupKey ? catalog.filter((c) => c.groupKey === p.groupKey) : [];
  const others = catalog.filter((c) => c.id !== p.id);
  const score = (c: CatalogProduct) => (c.brand === p.brand ? 2 : 0) + (c.categoryId === p.categoryId ? 2 : 0) + (availability(c) === "in_stock" ? 1 : 0);
  const related = others.sort((a, b) => score(b) - score(a) || a.position - b.position).slice(0, 4);
  const illustrated = p.images.some((i) => i.isIllustration);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd(p, siteUrl()) }} />
      <div className="mx-auto grid max-w-[110rem] lg:grid-cols-[minmax(0,1.35fr)_minmax(26rem,1fr)]">
        <div className="relative">
          <ul className="rail flex snap-x snap-mandatory overflow-x-auto lg:block lg:space-y-px" tabIndex={p.images.length > 1 ? 0 : undefined} aria-label="Product pictures">
            {p.images.map((image, i) => (
              <li key={image.id} className="relative aspect-4/5 w-full shrink-0 snap-center bg-plate lg:aspect-auto">
                <Image src={image.url} alt={image.alt} width={image.width} height={image.height} sizes="(min-width: 1024px) 58vw, 100vw" quality={85} preload={i === 0} className="size-full object-cover" />
              </li>
            ))}
          </ul>
          {p.images.length > 1 && <p className="px-5 pt-2 text-xs text-graphite lg:hidden">Swipe for {p.images.length} pictures</p>}
        </div>

        <div className="px-[clamp(1.25rem,4vw,4.5rem)] pt-8 pb-16 lg:pt-16">
          <div className="lg:sticky lg:top-28">
            <nav aria-label="Breadcrumb" className="mb-6 text-xs text-graphite">
              <Link href="/shop" className="hover:underline">
                Shop all
              </Link>
              <span aria-hidden="true"> / </span>
              <Link href={`/collections/${p.category.slug}`} className="hover:underline">
                {p.category.name}
              </Link>
            </nav>
            <StockLabels availability={state} className="mb-4 *:border *:border-ink" />
            <h1>
              <span className="block font-sans text-sm font-semibold">{p.brand}</span>
              <span className="display-lg mt-1.5 block">{shortName(p.brand, p.name)}</span>
            </h1>
            <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {p.priceCents !== null && state !== "coming_soon" && <p className="text-lg tabular-nums">{formatPrice(p.priceCents)}</p>}
              <p className="text-sm text-graphite">
                {state !== "in_stock" ? "Currently unavailable." : p.stockQty === null ? "In stock, subject to inventory confirmation" : "In stock"}
              </p>
            </div>
            {(p.requiresSize || p.size) && (
              <p className="mt-2 text-sm">
                <span className="text-graphite">Size </span>
                {p.size ?? "Being confirmed"}
              </p>
            )}

            {siblings.length > 1 && (
              <div className="mt-6">
                <p className="text-sm">
                  <span className="text-graphite">Colour </span>
                  {p.color}
                </p>
                <ul className="mt-3 flex gap-2">
                  {siblings.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/products/${s.slug}`}
                        aria-current={s.id === p.id ? "true" : undefined}
                        aria-label={s.color ?? s.name}
                        className={`relative block h-20 w-16 bg-plate outline-offset-2 ${s.id === p.id ? "ring-1 ring-ink ring-offset-2" : "opacity-80 hover:opacity-100"}`}
                      >
                        {s.images[0] && <Image src={s.images[0].url} alt="" fill sizes="64px" className="object-cover" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-8">
              {canAddToCart(p) ? (
                <BuyBlock id={p.id} name={p.name} max={maxQuantity(p)} price={formatPrice(p.priceCents!)} />
              ) : (
                <div className="space-y-4">
                  <button type="button" disabled className="btn w-full">
                    Out of stock
                  </button>
                  <NotifyForm productId={p.id} consent={consentText.stockAlert(settings.brand.name)} />
                </div>
              )}
            </div>

            <p className="mt-8 text-charcoal">{p.description}</p>
            {illustrated && (
              <p className="mt-5 border-l border-ink pl-4 text-xs text-graphite">
                Pictures are illustrations, not photographs of the item. They do not show the real bottle, garment or packaging. Please rely on the details below.
              </p>
            )}

            <div className="mt-8 border-t border-line">
              <Panel title="Details" open>
                <Facts p={p} />
                <p className="text-xs">
                  <Link href="/policies/authenticity" className="underline underline-offset-2">
                    What these statements mean
                  </Link>
                </p>
              </Panel>
              {p.information && (
                <Panel title="Product information">
                  <p className="whitespace-pre-line">{p.information}</p>
                </Panel>
              )}
              <Panel title="Shipping">
                <p>We ship within Canada. {fillTokens("{{shipping_rates}}.", settings)}</p>
                {p.requiresSize && <p>Fragrance travels by ground, with carriers that accept it.</p>}
                <p>
                  <Link href="/policies/shipping" className="underline underline-offset-2">
                    Shipping policy
                  </Link>
                </p>
              </Panel>
              <Panel title="Returns">
                <p>{settings.sections.returnsNote}</p>
                <p>
                  <Link href="/policies/returns" className="underline underline-offset-2">
                    Refund and return policy
                  </Link>
                </p>
              </Panel>
            </div>
            <p className="mt-6 text-xs text-graphite">We are an independent reseller. We are not affiliated with or authorized by {p.brand}.</p>
          </div>
        </div>
      </div>

      <section className="frame border-t border-line py-16 lg:py-24">
        <h2 className="display-md mb-8">You may also like</h2>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
          {related.map((r) => (
            <li key={r.id} className="flex *:flex-1">
              <ProductCard product={toCard(r)} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
