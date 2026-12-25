"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ links }: { links: { href: string; label: string; count?: number }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="rail flex gap-1 overflow-x-auto px-4 py-2 text-sm lg:flex-col lg:px-3">
      {links.map((l) => {
        const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={`flex items-center justify-between gap-3 px-3 py-2.5 whitespace-nowrap ${active ? "bg-white text-ink" : "text-silver hover:text-white"}`}>
            {l.label}
            {l.count ? <span className={`text-xs tabular-nums ${active ? "text-ink" : "text-white"}`}>{l.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
