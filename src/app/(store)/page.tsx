import type { Metadata } from "next";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { AddToCart } from "@/components/cart/add-button";
import { ExclusiveIndex } from "@/components/store/exclusive-index";
import { NewsletterForm } from "@/components/store/newsletter-form";
import { ProductCard } from "@/components/store/product-card";
import { getCatalog, getCategories, toCard, type CatalogProduct, type ProductCardData } from "@/lib/catalog";
import { consentText } from "@/lib/marketing";
import { formatPrice } from "@/lib/money";
import { shortName } from "@/lib/names";
import { getSettings } from "@/lib/settings";
import type { Settings } from "@/lib/settings-schema";

export const revalidate = 300;
export const metadata: Metadata = { alternates: { canonical: "/" } };

const CATEGORY_IMAGES: Record<string, string> = {
  fragrances: "/images/fragrance.jpg",
  accessories: "/images/accessories.jpg",
};

// Statements about how the shop works. Each one is true of the software as built.
const TRUST = [
  { title: "Paid through Stripe", body: "Card details are entered on Stripe's own page. We never see or store them." },
  { title: "One clear total", body: "Shipping and any sales tax are shown before you pay, in Canadian dollars." },
  { title: "Stated plainly", body: "Every listing says what we have confirmed about the item, and what we have not." },
  { title: "Independent", body: "We are a resale business. We are not affiliated with the brands we list." },
];

/** Splits words into lines whose longest line is as short as possible, so it reads as a poster. */
function balance(words: string[], count: number): string[] {
  if (count <= 1 || words.length <= 1) return [words.join(" ")];
  let best: string[] = [words.join(" ")];
  const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), ...balance(words.slice(i), count - 1)];
    if (longest(lines) < longest(best)) best = lines;
  }
  return best;
}

function Hero({ hero }: { hero: Settings["hero"] }) {
  const common = { alt: "", sizes: "100vw", quality: 85, preload: true };
  const { props: wide } = getImageProps({ ...common, src: hero.imageUrl, width: 2200, height: 1238 });
  const { props: tall } = getImageProps({ ...common, src: hero.mobileImageUrl, width: 1080, height: 1620 });
  const lines = balance(hero.headline.split(/\s+/).filter(Boolean), 3);
  return (
    <section className="relative -mt-[65px] flex min-h-[calc(100svh-2.4rem)] flex-col justify-end overflow-hidden bg-ink text-white lg:-mt-[81px]">
      {/* Upright screens stack picture over words. Very short ones take the wide picture, whose bottles sit smaller. */}
      <div className="absolute inset-x-0 top-0 h-[80%] tiny:h-[calc((100svh-331px)/0.745)] landscape:h-full" aria-hidden="true">
        <picture className="block size-full overflow-hidden">
          <source media="(orientation: landscape)" srcSet={wide.srcSet} sizes="100vw" />
          <source media="(max-height: 620px)" srcSet={wide.srcSet} sizes="620px" />
          <source srcSet={tall.srcSet} sizes="100vw" />
          {/* eslint-disable-next-line jsx-a11y/alt-text -- alt="" comes from getImageProps: the picture is decorative */}
          <img {...tall} fetchPriority="high" loading="eager" className="hero-image size-full object-cover object-[50%_15%] tiny:object-right landscape:object-right" />
        </picture>
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-ink to-transparent tiny:h-[30%] landscape:hidden" />
      </div>
      <div className="frame relative pt-24 pb-12 short:pb-6 landscape:md:pb-[clamp(3rem,9vh,7rem)] flat:pt-20 flat:pb-5">
        <h1 className="display-xl flat:text-4xl">
          {lines.map((line, i) => (
            <span key={line} className="hero-line" style={{ "--i": i } as React.CSSProperties}>
              <span>{line} </span>
            </span>
          ))}
        </h1>
        <div className="hero-fade mt-6 short:mt-4 md:mt-8 flat:mt-4">
          <p className="max-w-88 text-white/85 md:max-w-sm">{hero.text}</p>
          <Link href={hero.ctaHref} className="btn btn-white mt-8 w-full short:mt-5 sm:w-auto sm:px-12 flat:mt-4">
            {hero.ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

function SectionHead({ title, href, action }: { title: string; href: string; action: string }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-6 lg:mb-10">
      <h2 className="display-lg">{title}</h2>
      <Link href={href} className="link shrink-0 text-sm">
        {action}
      </Link>
    </div>
  );
}

function FeaturedPanel({ product: p, card, flip }: { product: CatalogProduct; card: ProductCardData; flip: boolean }) {
  const image = p.images[1] ?? p.images[0];
  return (
    <article className="grid items-center md:grid-cols-2">
      <Link href={`/products/${p.slug}`} tabIndex={-1} aria-hidden="true" className={`relative block aspect-4/5 overflow-hidden bg-plate md:aspect-square lg:aspect-5/4 ${flip ? "md:order-2" : ""}`}>
        {image && <Image src={image.url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-1000 ease-(--ease-out-soft) hover:scale-[1.02]" />}
      </Link>
      <div className="px-[clamp(1.25rem,6vw,7rem)] py-10 md:py-8">
        <p className="text-sm font-semibold">{p.brand}</p>
        <h3 className="display-lg mt-1">
          <Link href={`/products/${p.slug}`}>{shortName(p.brand, p.name)}</Link>
        </h3>
        <p className="mt-5 max-w-md text-charcoal">{p.description}</p>
        {p.priceCents !== null && <p className="mt-5 tabular-nums">{formatPrice(p.priceCents)}</p>}
        <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
          {card.canAdd && <AddToCart id={p.id} name={p.name} max={card.maxQuantity} className="btn btn-ink px-10" />}
          <Link href={`/products/${p.slug}`} className="link text-sm">
            View details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default async function HomePage() {
  const [settings, catalog, categories] = await Promise.all([getSettings(), getCatalog(), getCategories()]);
  const { sections } = settings;
  const arrivals = catalog.filter((p) => p.newArrival && p.status === "in_stock").slice(0, 8).map(toCard);
  const featured = catalog.filter((p) => p.featured && p.status !== "coming_soon").slice(0, 2);
  const exclusive = catalog.filter((p) => p.exclusive).slice(0, 6).map(toCard);
  const soon = catalog.filter((p) => p.status === "coming_soon");
  const soonShown = [...soon.filter((p) => !p.exclusive), ...soon.filter((p) => p.exclusive)].slice(0, 8).map(toCard);

  return (
    <>
      <Hero hero={settings.hero} />

      {arrivals.length > 0 && (
        <section className="frame py-16 lg:py-28">
          <SectionHead title="New arrivals" href="/collections/new-arrivals" action="View all" />
          <ul className="rail -mx-[clamp(1.25rem,4vw,3.5rem)] flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-[clamp(1.25rem,4vw,3.5rem)] px-[clamp(1.25rem,4vw,3.5rem)] sm:gap-5" tabIndex={0} aria-label="New arrivals">
            {arrivals.map((p) => (
              <li key={p.id} className="flex w-[62vw] shrink-0 snap-start *:flex-1 sm:w-[38vw] lg:w-[calc((min(100vw,100rem)-clamp(1.25rem,4vw,3.5rem)*2-5rem)/4.35)]">
                <ProductCard product={p} sizes="(min-width: 1024px) 23vw, (min-width: 640px) 38vw, 62vw" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Shop by category" className="grid gap-px md:grid-cols-2">
        {categories.slice(0, 2).map((c) => (
          <Link key={c.id} href={`/collections/${c.slug}`} className="group flex flex-col bg-paper">
            <span className="relative block aspect-square overflow-hidden bg-plate lg:aspect-5/4">
              {CATEGORY_IMAGES[c.slug] && (
                <Image src={CATEGORY_IMAGES[c.slug]!} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[50%_62%] transition-transform duration-1000 ease-(--ease-out-soft) group-hover:scale-[1.025]" />
              )}
            </span>
            <span className="block px-[clamp(1.25rem,4vw,3.5rem)] py-8 lg:py-10">
              <h2 className="display-lg">{c.name}</h2>
              <span className="mt-2 block max-w-md text-sm text-charcoal">{c.description}</span>
              <span className="link mt-5 inline-block text-sm">Shop {c.name.toLowerCase()}</span>
            </span>
          </Link>
        ))}
      </section>

      {featured.length > 0 && (
        <section className="py-16 lg:py-28">
          <div className="frame">
            <SectionHead title="Featured" href="/shop" action="Shop all" />
          </div>
          <div className="md:space-y-px">
            {featured.map((p, i) => (
              <FeaturedPanel key={p.id} product={p} card={toCard(p)} flip={i % 2 === 1} />
            ))}
          </div>
        </section>
      )}

      {exclusive.length > 0 && (
        <section className="bg-ink text-white">
          <ExclusiveIndex products={exclusive} title={sections.exclusive.title} body={sections.exclusive.body} cover="/images/exclusive.jpg" />
        </section>
      )}

      {soonShown.length > 0 && (
        <section className="frame py-16 lg:py-28">
          <SectionHead title={sections.comingSoon.title} href="/collections/coming-soon" action={`View all ${soon.length}`} />
          <p className="-mt-3 mb-9 max-w-lg text-charcoal lg:-mt-5 lg:mb-12">{sections.comingSoon.body}</p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4 lg:gap-y-14">
            {soonShown.map((p) => (
              <li key={p.id} className="rise flex *:flex-1">
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-paper">
        <div className="grid items-center lg:grid-cols-[6fr_5fr]">
          <div className="px-[clamp(1.25rem,8vw,9rem)] py-16 lg:order-2 lg:py-24">
            <h2 className="display-lg">{sections.intro.title}</h2>
            <p className="mt-6 max-w-md text-charcoal">{sections.intro.body}</p>
            <Link href="/policies/authenticity" className="link mt-8 inline-block text-sm">
              How we describe items
            </Link>
          </div>
          <div className="relative aspect-4/5 bg-ink sm:aspect-square lg:aspect-6/5">
            <Image src="/images/house.jpg" alt="" fill sizes="(min-width: 1024px) 54vw, 100vw" className="object-cover object-[50%_60%]" />
          </div>
        </div>
      </section>

      <section aria-label="Buying with confidence" className="frame py-16 lg:py-24">
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.title} className="border-t border-ink pt-5">
              <h2 className="font-sans text-sm font-semibold">{t.title}</h2>
              <p className="mt-2 text-sm text-graphite">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-charcoal text-white">
        <div className="frame grid gap-10 py-16 lg:grid-cols-2 lg:gap-24 lg:py-24">
          <div>
            <h2 className="display-lg">{sections.newsletter.title}</h2>
            <p className="mt-4 max-w-sm text-silver">{sections.newsletter.body}</p>
          </div>
          <NewsletterForm consent={consentText.newsletter(settings.brand.name)} />
        </div>
      </section>
    </>
  );
}
