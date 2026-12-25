import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";
import { Wordmark } from "@/components/store/wordmark";
import { getCategories } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const links = [
    { href: "/shop", label: "Shop all" },
    ...categories.map((c) => ({ href: `/collections/${c.slug}`, label: c.name })),
    { href: "/collections/new-arrivals", label: "New arrivals" },
    { href: "/collections/coming-soon", label: "Coming soon" },
  ];
  return (
    <>
      <a href="#main" className="caps sr-only bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">
        Skip to content
      </a>
      {settings.announcement.text && <p className="no-print bg-ink px-4 py-2.5 text-center text-xs text-white">{settings.announcement.text}</p>}
      <Header brand={settings.brand.name} logo={<Wordmark name={settings.brand.name} />} links={links} instagramUrl={settings.brand.instagramUrl} />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Footer settings={settings} categories={categories} />
    </>
  );
}
