import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, Input } from "@/components/admin/action-form";
import { Card, ORDER_STATUS, PageHead, Tag, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { formatAmount } from "@/lib/money";
import { fullName } from "@/lib/names";
import { PROVINCES, type Province } from "@/lib/pricing";
import { cancelUnpaid, moveOrder, resolveAttention, shipOrder } from "../../../actions/orders";

export const metadata = { title: "Order" };

export default async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireStaff("orders");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { orders, orderItems, orderEvents } = schema;
  const [[order], items, events] = await Promise.all([
    db().select().from(orders).where(eq(orders.id, id)),
    db().select().from(orderItems).where(eq(orderItems.orderId, id)),
    db().select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt)),
  ]);
  if (!order) notFound();
  const move = (status: string, label: string, tone: "ink" | "line" = "line") => <ActionForm key={status} action={moveOrder} hidden={{ id, status }} submit={label} tone={tone} className="space-y-2" />;
  const shippable = ["paid", "processing"].includes(order.status);
  const shipped = ["shipped", "delivered"].includes(order.status);
  return (
    <>
      <PageHead title={`Order ${order.number}`} back={{ href: "/admin/orders", label: "Orders" }}>
        <div className="flex gap-2">
          {!order.livemode && <Tag>Test order, do not ship</Tag>}
          <Tag strong>{ORDER_STATUS[order.status]}</Tag>
        </div>
      </PageHead>
      {order.needsAttention && (
        <div className="mb-6 border border-alert bg-white p-4 text-sm">
          <p className="text-alert">{order.needsAttention}</p>
          <ActionForm action={resolveAttention} hidden={{ id }} submit="I have dealt with this" tone="plain" className="mt-2" />
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Card title="Items">
            <ul className="divide-y divide-line border-y border-line text-sm">
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-6 py-3">
                  <span>
                    {fullName(i.brand, i.name)}
                    <span className="block text-xs text-graphite">{[i.size, i.color, `${i.quantity} × ${formatAmount(i.unitCents)}`].filter(Boolean).join(", ")}</span>
                  </span>
                  <span className="tabular-nums">{formatAmount(i.unitCents * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 text-sm tabular-nums">
              {[
                ["Subtotal", order.subtotalCents],
                ["Shipping", order.shippingCents],
                [order.taxLabel, order.taxCents],
                ["Total (CAD)", order.totalCents],
                ...(order.refundedCents > 0 ? [["Refunded", order.refundedCents]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between last:font-semibold">
                  <dt>{k}</dt>
                  <dd>{formatAmount(Number(v))}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {(shippable || shipped) && (
            <Card title={shipped ? "Tracking" : "Ship this order"} note={shipped ? undefined : "Perfume is a dangerous good in transit. Use a service that accepts it, by ground."}>
              <ActionForm action={shipOrder} hidden={{ id }} submit={shipped ? "Update tracking" : "Mark as shipped"} tone={shipped ? "line" : "ink"}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input label="Carrier" name="carrier" defaultValue={order.carrier ?? ""} />
                  <Input label="Tracking number" name="trackingNumber" defaultValue={order.trackingNumber ?? ""} optional />
                </div>
                <Input label="Tracking link" name="trackingUrl" type="url" defaultValue={order.trackingUrl ?? ""} optional hint="A full https:// address" />
                <Check name="notify" defaultChecked={!shipped}>
                  Email the customer
                </Check>
              </ActionForm>
            </Card>
          )}
          <Card title="History">
            <ul className="divide-y divide-line text-sm">
              {events.map((e) => (
                <li key={e.id} className="py-2.5">
                  {e.message}
                  <span className="block text-xs text-graphite">
                    {when(e.createdAt)}
                    {e.actor !== "system" && `, ${e.actor}`}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Status">
            <div className="flex flex-wrap gap-3">
              {order.status === "paid" && move("processing", "Mark as processing", "ink")}
              {order.status === "processing" && move("paid", "Back to paid")}
              {order.status === "shipped" && move("delivered", "Mark as delivered", "ink")}
              {order.status === "shipped" && move("processing", "Back to processing")}
              {order.status === "delivered" && move("shipped", "Back to shipped")}
              {order.status === "pending_payment" && (
                <ActionForm action={cancelUnpaid} hidden={{ id }} submit="End checkout and return stock" tone="line" confirm="End this unpaid checkout?" />
              )}
            </div>
            {order.paidAt && order.status !== "refunded" && (
              <p className="mt-5 text-sm text-graphite">
                To refund, open the payment in Stripe. The refund then appears here by itself. If the item is back in your hands, update its stock count too.
              </p>
            )}
            {order.stripePaymentIntentId && (
              <a href={`https://dashboard.stripe.com/${order.livemode ? "" : "test/"}payments/${encodeURIComponent(order.stripePaymentIntentId)}`} target="_blank" rel="noopener noreferrer" className="link mt-3 inline-block text-sm">
                Open payment in Stripe
              </a>
            )}
          </Card>
          <Card title="Customer">
            <address className="space-y-0.5 text-sm not-italic">
              {[order.fullName, order.line1, order.line2, `${order.city}, ${PROVINCES[order.province as Province]}`, order.postalCode, "Canada"].filter(Boolean).map((l, i) => (
                <span key={i} className="block">
                  {l}
                </span>
              ))}
              <a href={`mailto:${order.email}`} className="block pt-3 underline underline-offset-2">
                {order.email}
              </a>
              {order.phone && <span className="block">{order.phone}</span>}
            </address>
            <Link href={`/order/${order.accessToken}`} target="_blank" className="link mt-4 inline-block text-sm">
              See what the customer sees
            </Link>
          </Card>
        </div>
      </div>
    </>
  );
}
