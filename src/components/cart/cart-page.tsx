"use client";

import Link from "next/link";
import { formatAmount } from "@/lib/money";
import { CartLines } from "./lines";
import { useBag, useHydrated } from "./store";
import { useQuote } from "./use-quote";

export function CartPage() {
  const items = useBag();
  const hydrated = useHydrated();
  const { quote, error, loading, retry } = useQuote(items, null);

  if (!hydrated || (items.length > 0 && !quote && !error)) {
    return <div className="loading-bar relative h-px overflow-hidden bg-line" role="status" aria-label="Loading your bag" />;
  }
  if (items.length === 0) {
    return (
      <div className="py-10">
        <p className="display-md">Nothing here yet.</p>
        <Link href="/shop" className="btn btn-ink mt-8">
          Shop all
        </Link>
      </div>
    );
  }
  if (!quote) {
    return (
      <div className="py-10 text-sm">
        <p>{error}</p>
        <button type="button" onClick={retry} className="link mt-4">
          Try again
        </button>
      </div>
    );
  }
  const { totals, checkout, lines } = quote;
  const blocked = lines.some((l) => l.state === "unavailable" || l.state === "confirming");
  return (
    <div className="grid gap-12 lg:grid-cols-[1.7fr_1fr] lg:gap-20">
      <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
        <CartLines quote={quote} />
      </div>
      <aside aria-label="Order summary" className="self-start bg-paper p-6 lg:sticky lg:top-28 lg:p-8">
        <h2 className="display-md">Summary</h2>
        <dl className="mt-6 space-y-3 text-sm tabular-nums">
          <div className="flex justify-between gap-6">
            <dt>Subtotal</dt>
            <dd>{formatAmount(totals.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt>Shipping</dt>
            <dd className="text-right">{totals.shippingCents === null ? "Shown at checkout" : totals.shippingCents === 0 ? "Free" : formatAmount(totals.shippingCents)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt>{totals.taxLabel}</dt>
            <dd className="text-right">{totals.taxCents === null ? "Depends on your province" : formatAmount(totals.taxCents)}</dd>
          </div>
          {totals.totalCents !== null && (
            <div className="flex justify-between gap-6 border-t border-line pt-3 font-semibold">
              <dt>Total (CAD)</dt>
              <dd>{formatAmount(totals.totalCents)}</dd>
            </div>
          )}
        </dl>
        {checkout.open && !blocked ? (
          <Link href="/checkout" className="btn btn-ink mt-7 w-full">
            Checkout
          </Link>
        ) : (
          <>
            <button type="button" disabled className="btn mt-7 w-full">
              Checkout
            </button>
            <p className="mt-3 text-sm" role="status">
              {!checkout.open ? "Checkout is not open yet, so no payment can be taken. Your bag is saved on this device." : "Resolve the notes beside your items to continue."}
            </p>
          </>
        )}
        {checkout.open && checkout.test && <p className="mt-4 border border-ink p-3 text-xs">Test mode. No real payment will be taken and nothing will ship.</p>}
        <p className="mt-5 text-xs text-graphite">Prices are in Canadian dollars. You pay by card on Stripe&apos;s secure page.</p>
      </aside>
    </div>
  );
}
