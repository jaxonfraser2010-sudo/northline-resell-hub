import Link from "next/link";
import type { OrderStatus, ProductStatus } from "@/db/schema";

export function PageHead({ title, children, back }: { title: string; children?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && (
          <Link href={back.href} className="mb-2 inline-block text-sm text-graphite hover:underline">
            {back.label}
          </Link>
        )}
        <h1 className="display-lg">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Card({ title, note, id, children }: { title: string; note?: React.ReactNode; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border border-line bg-white p-5 lg:p-7">
      <h2 className="display-md">{title}</h2>
      {note && <p className="mt-1.5 max-w-prose text-sm text-graphite">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export const PRODUCT_STATUS: Record<ProductStatus, string> = { draft: "Draft (hidden)", in_stock: "In stock", out_of_stock: "Out of stock", coming_soon: "Coming soon" };
export const ORDER_STATUS: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid, to prepare",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  expired: "Not completed",
};

export function Tag({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return <span className={`inline-block border px-2 py-0.5 text-xs whitespace-nowrap ${strong ? "border-ink bg-ink text-white" : "border-silver"}`}>{children}</span>;
}

export const when = (date: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Moncton" }).format(date);

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="border border-line bg-white p-8 text-sm text-graphite">{children}</p>;
}
