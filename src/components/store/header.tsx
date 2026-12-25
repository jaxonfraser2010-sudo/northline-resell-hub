"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useBag, useHydrated } from "../cart/store";

const CartDrawer = dynamic(() => import("../cart/drawer").then((mod) => mod.CartDrawer), { ssr: false });

type NavLink = { href: string; label: string };

export function Header({ brand, logo, links, instagramUrl }: { brand: string; logo: React.ReactNode; links: NavLink[]; instagramUrl: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const items = useBag();
  const hydrated = useHydrated();
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartLoaded, setCartLoaded] = useState(false);

  const openCart = useCallback(() => {
    setCartLoaded(true);
    setCartOpen(true);
  }, []);
  const closeCart = useCallback(() => setCartOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("bag:open", openCart);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("bag:open", openCart);
    };
  }, [openCart]);

  const closeMenus = () => {
    menu.current?.close();
    search.current?.close();
  };
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    closeMenus();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };
  const openSearch = () => {
    menu.current?.close();
    search.current?.showModal();
    searchInput.current?.focus();
  };

  const count = hydrated ? items.reduce((n, i) => n + i.quantity, 0) : 0;
  const clear = pathname === "/" && !scrolled;
  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <>
      <header
        className={`no-print sticky top-0 z-40 transition-[background-color,color,border-color] duration-500 ${
          clear ? "border-b border-transparent bg-transparent text-white" : "border-b border-line bg-white text-ink"
        }`}
      >
        <div className="frame grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 lg:h-20">
          <div className="flex items-center">
            <button type="button" className="link-quiet -ml-2 p-2 text-sm xl:hidden" onClick={() => menu.current?.showModal()}>
              Menu
            </button>
            <nav aria-label="Main" className="hidden gap-5 text-sm whitespace-nowrap xl:flex min-[1440px]:gap-7">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="link-quiet" aria-current={current(l.href)}>
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
          <Link href="/" aria-label={`${brand} home`} className="block py-2">
            {logo}
          </Link>
          <div className="flex items-center justify-end gap-1 text-sm lg:gap-4">
            <button type="button" className="link-quiet hidden p-2 sm:block" onClick={openSearch}>
              Search
            </button>
            <button
              type="button"
              className="link-quiet -mr-2 p-2 whitespace-nowrap tabular-nums"
              onClick={openCart}
              onPointerEnter={() => setCartLoaded(true)}
              aria-label={count > 0 ? `Bag, ${count} ${count === 1 ? "item" : "items"}` : "Bag, empty"}
            >
              Bag{count > 0 && ` (${count})`}
            </button>
          </div>
        </div>
      </header>

      {cartLoaded && <CartDrawer open={cartOpen} onClose={closeCart} />}

      <dialog ref={menu} className="sheet" aria-label="Menu" onClick={(e) => e.target === menu.current && closeMenus()}>
        <div className="sheet-panel from-left flex w-[88%] max-w-sm flex-col px-6 pb-8">
          <div className="flex h-16 items-center justify-between">
            <button type="button" className="link-quiet -ml-2 p-2 text-sm" onClick={closeMenus}>
              Close
            </button>
            <button type="button" className="link-quiet -mr-2 p-2 text-sm" onClick={openSearch}>
              Search
            </button>
          </div>
          <nav aria-label="Mobile" className="mt-6 flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={closeMenus} className="display-md border-b border-line py-4" aria-current={current(l.href)}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-1 text-sm">
            <Link href="/contact" onClick={closeMenus} className="py-2">
              Contact
            </Link>
            <Link href="/policies/faq" onClick={closeMenus} className="py-2">
              Questions
            </Link>
            {instagramUrl && (
              <a href={instagramUrl} className="py-2" rel="noopener noreferrer" target="_blank">
                Instagram
              </a>
            )}
          </div>
        </div>
      </dialog>

      <dialog ref={search} className="sheet" aria-label="Search" onClick={(e) => e.target === search.current && closeMenus()}>
        <form role="search" onSubmit={submitSearch} className="absolute inset-x-0 top-0 bg-white">
          <div className="frame flex items-end gap-6 pt-10 pb-10 lg:pt-16 lg:pb-16">
            <label className="flex-1">
              <span className="text-sm text-graphite">Search by brand, name or colour</span>
              <input
                ref={searchInput}
                name="q"
                type="search"
                autoComplete="off"
                maxLength={80}
                className="display-lg mt-2 block w-full appearance-none rounded-none border-b border-ink bg-transparent pb-2 outline-none"
              />
            </label>
            <button type="submit" className="btn btn-ink hidden sm:inline-flex">
              Search
            </button>
            <button type="button" className="link-quiet pb-3 text-sm" onClick={closeMenus}>
              Close
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
