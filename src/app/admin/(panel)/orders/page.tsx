import { and, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import Link from "next/link";
import { Empty, ORDER_STATUS, PageHead, Tag, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { formatAmount } from "@/lib/money";

export const metadata = { title: "Orders" };

const VIEWS: Record<string, { label: string; statuses?: OrderStatus[] }> = {
  open: { label: "To ship", statuses: ["paid", "processing"] },
  shipped: { label: "Shipped", statuses: ["shipped", "delivered"] },
  closed: { label: "Refunded or cancelled", statuses: ["refunded", "cancelled"] },
  unpaid: { label: "Not paid", statuses: ["pending_payment", "expired"] },
  all: { label: "All" },
};

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireStaff("orders");
  const params = await searchParams;
  const show = typeof params.show === "string" && params.show in VIEWS ? params.show : "all";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const { orders } = schema;
  const where: (SQL | undefined)[] = [];
  const statuses = VIEWS[show]!.statuses;
  if (statuses) where.push(inArray(orders.status, statuses));
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(or(ilike(orders.email, like), ilike(orders.fullName, like), ...(/^\d{1,9}$/.test(q) ? [eq(orders.number, Number(q))] : [])));
  }
  const rows = await db().select().from(orders).where(and(...where)).orderBy(desc(orders.createdAt)).limit(200);
  return (
    <>
      <PageHead title="Orders">
        <form className="flex items-end gap-3">
          <input type="hidden" name="show" value={show} />
          <label>
            <span className="sr-only">Search orders</span>
            <input name="q" type="search" defaultValue={q} placeholder="Number, name or email" className="field min-h-11 w-60 py-2 text-sm" />
          </label>
          <button type="submit" className="btn btn-line min-h-11 px-5">
            Search
          </button>
        </form>
      </PageHead>
      <nav aria-label="Filter orders" className="rail mb-5 flex gap-6 overflow-x-auto text-sm">
        {Object.entries(VIEWS).map(([key, v]) => (
          <Link key={key} href={`/admin/orders?show=${key}`} aria-current={key === show ? "page" : undefined} className={`py-1 whitespace-nowrap ${key === show ? "font-semibold underline underline-offset-8" : "text-graphite"}`}>
            {v.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <Empty>No orders here yet.</Empty>
      ) : (
        <ul className="divide-y divide-line border border-line bg-white">
          {rows.map((o) => (
            <li key={o.id} className="relative grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 p-4 text-sm hover:bg-paper sm:grid-cols-[5rem_1fr_7rem_11rem]">
              <Link href={`/admin/orders/${o.id}`} className="font-semibold tabular-nums after:absolute after:inset-0">
                {o.number}
              </Link>
              <span className="max-sm:order-last max-sm:col-span-2">
                {o.fullName}
                <span className="block text-xs text-graphite">{when(o.createdAt)}</span>
              </span>
              <span className="text-right tabular-nums">{formatAmount(o.totalCents)}</span>
              <span className="flex flex-wrap justify-end gap-1.5 max-sm:col-span-2 max-sm:justify-start">
                {!o.livemode && <Tag>Test</Tag>}
                {o.needsAttention && <Tag>Check</Tag>}
                <Tag strong={["paid", "processing"].includes(o.status)}>{ORDER_STATUS[o.status]}</Tag>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
