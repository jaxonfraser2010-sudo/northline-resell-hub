import Link from "next/link";
import { RESALE_DISCLAIMER } from "@/content/disclaimer";
import type { Category } from "@/db/schema";
import type { Settings } from "@/lib/settings-schema";
import { Wordmark } from "./wordmark";

export function Footer({ settings, categories }: { settings: Settings; categories: Category[] }) {
  const { brand, business } = settings;
  const columns = [
    {
      title: "Shop",
      links: [
        { href: "/shop", label: "Shop all" },
        ...categories.map((c) => ({ href: `/collections/${c.slug}`, label: c.name })),
        { href: "/collections/new-arrivals", label: "New arrivals" },
        { href: "/collections/coming-soon", label: "Coming soon" },
      ],
    },
    {
      title: "Help",
      links: [
        { href: "/contact", label: "Contact us" },
        { href: "/policies/faq", label: "Questions" },
        { href: "/policies/shipping", label: "Shipping" },
        { href: "/policies/returns", label: "Refunds and returns" },
      ],
    },
    {
      title: "About",
      links: [
        { href: "/policies/authenticity", label: "Authenticity and condition" },
        { href: "/policies/terms", label: "Terms and conditions" },
        { href: "/policies/privacy", label: "Privacy" },
      ],
    },
  ];
  return (
    <footer className="no-print bg-white">
      <div className="frame grid gap-12 pt-16 pb-14 sm:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:pt-24">
        <div className="max-w-xs text-sm sm:col-span-3 lg:col-span-1">
          <p>{brand.description}</p>
          <div className="mt-5 flex flex-col items-start gap-1.5">
            {business.email && (
              <a href={`mailto:${business.email}`} className="link">
                {business.email}
              </a>
            )}
            {brand.instagramUrl && (
              <a href={brand.instagramUrl} target="_blank" rel="noopener noreferrer" className="link">
                Instagram
              </a>
            )}
          </div>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title} className="text-sm">
            <h2 className="font-sans text-sm font-semibold">{column.title}</h2>
            <ul className="mt-3">
              {column.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-block py-1.5 text-charcoal hover:underline hover:underline-offset-4">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="frame">
        <Wordmark name={brand.name} size="xl" />
        <div className="mt-8 grid gap-6 border-t border-line py-8 text-xs text-graphite lg:grid-cols-[1.4fr_3fr]">
          <p>
            © {new Date().getFullYear()} {business.legalName ?? brand.name}. New Brunswick, Canada.
          </p>
          <p className="max-w-4xl">{RESALE_DISCLAIMER}</p>
        </div>
      </div>
    </footer>
  );
}
