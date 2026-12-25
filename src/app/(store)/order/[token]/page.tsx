import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ClearBag, OrderWatch } from "@/components/store/order-watch";
import type { OrderStatus } from "@/db/schema";
import { formatAmount } from "@/lib/money";
import { fullName } from "@/lib/names";
import { getOrderByToken } from "@/lib/orders";
import { PROVINCES, type Province } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const HEADLINES: Record<OrderStatus, string> = {
  pending_payment: "Confirming your payment",
  paid: "Thank you. Your order is confirmed.",
  processing: "We are preparing your order",
  shipped: "Your order is on its way",
  delivered: "Your order was delivered",
  cancelled: "This order was cancelled",
  refunded: "This order was refunded",
  expired: "This checkout ended without payment",
};

export default async function OrderPage({ params }: PageProps<"/order/[token]">) {
  await connection();
  const { token } = await params;
  const [found, settings] = await Promise.all([getOrderByToken(token), getSettings()]);
  if (!found) notFound();
  const { order, items } = found;
  const paid = order.paidAt !== null;
  const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Moncton" });

  return (
    <div className="frame min-h-[60vh] pt-10 pb-24 lg:pt-16">
      {paid && <ClearBag />}
      {!order.livemode && <p className="mb-8 border border-ink p-4 text-sm">Test order. No money was charged and nothing will ship.</p>}
      <h1 className="display-lg max-w-3xl">{HEADLINES[order.status]}</h1>
      <p className="mt-3 text-sm text-graphite">
        Order {order.number}, {date.format(order.createdAt)}
      </p>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
        <div>
          {order.status === "pending_payment" && <OrderWatch token={token} />}
          {!paid && ["expired", "cancelled"].includes(order.status) && (
            <div className="mb-10">
              <p className="text-charcoal">You have not been charged. The items are back on sale, and your bag is still saved if you want to try again.</p>
              <Link href="/cart" className="btn btn-ink mt-6">
                Return to your bag
              </Link>
            </div>
          )}
          {order.trackingNumber && (
            <div className="mb-10 border border-line p-5 text-sm">
              <p className="font-semibold">Tracking</p>
              <p className="mt-1">
                {order.carrier}{" "}
                {order.trackingUrl ? (
                  <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {order.trackingNumber}
                  </a>
                ) : (
                  order.trackingNumber
                )}
              </p>
            </div>
          )}
          <ul className="border-t border-line">
            {items.map((i) => (
              <li key={i.id} className="grid grid-cols-[4.5rem_1fr_auto] gap-5 border-b border-line py-4 text-sm">
                <span className="relative block aspect-4/5 bg-plate">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="72px" className="object-cover" />}</span>
                <span>
                  {fullName(i.brand, i.name)}
                  <span className="block text-xs text-graphite">{[i.size, i.color, `Quantity ${i.quantity}`].filter(Boolean).join(", ")}</span>
                </span>
                <span className="tabular-nums">{formatAmount(i.unitCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          {paid && (
            <p className="mt-6 text-sm text-charcoal">
              Please print or save this page as your copy of the order. Bookmark it to follow your delivery.
              {settings.business.email && (
                <>
                  {" "}
                  To cancel before it ships, or for any question, write to{" "}
                  <a href={`mailto:${settings.business.email}`} className="underline underline-offset-2">
                    {settings.business.email}
                  </a>
                  .
                </>
              )}{" "}
              See our{" "}
              <Link href="/policies/returns" className="underline underline-offset-2">
                return policy
              </Link>{" "}
              and{" "}
              <Link href="/policies/terms" className="underline underline-offset-2">
                terms
              </Link>
              .
            </p>
          )}
        </div>
        <div className="space-y-8 self-start bg-paper p-6 text-sm lg:p-8">
          <dl className="space-y-3 tabular-nums">
            <div className="flex justify-between gap-6">
              <dt>Subtotal</dt>
              <dd>{formatAmount(order.subtotalCents)}</dd>
            </div>
            <div className="flex justify-between gap-6">
              <dt>Shipping</dt>
              <dd>{order.shippingCents === 0 ? "Free" : formatAmount(order.shippingCents)}</dd>
            </div>
            <div className="flex justify-between gap-6">
              <dt>{order.taxLabel}</dt>
              <dd>{formatAmount(order.taxCents)}</dd>
            </div>
            <div className="flex justify-between gap-6 border-t border-line pt-3 text-base font-semibold">
              <dt>{paid ? "Total paid (CAD)" : "Total (CAD)"}</dt>
              <dd>{formatAmount(order.totalCents)}</dd>
            </div>
            {order.refundedCents > 0 && (
              <div className="flex justify-between gap-6">
                <dt>Refunded</dt>
                <dd>{formatAmount(order.refundedCents)}</dd>
              </div>
            )}
          </dl>
          <div>
            <p className="font-semibold">Delivery address</p>
            <address className="mt-1 text-charcoal not-italic">
              {[order.fullName, order.line1, order.line2, `${order.city}, ${PROVINCES[order.province as Province]}`, order.postalCode, "Canada"].filter(Boolean).map((l, i) => (
                <span key={i} className="block">
                  {l}
                </span>
              ))}
            </address>
          </div>
          <div>
            <p className="font-semibold">Seller</p>
            <p className="mt-1 text-charcoal">
              {[settings.business.legalName ?? settings.brand.name, settings.business.address, settings.business.phone].filter(Boolean).map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
              {settings.tax.status === "registered" && settings.tax.gstHstNumber && <span className="block">GST/HST {settings.tax.gstHstNumber}</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
