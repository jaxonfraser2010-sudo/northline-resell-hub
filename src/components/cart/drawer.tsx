"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatAmount } from "@/lib/money";
import { CartLines } from "./lines";
import { useBag } from "./store";
import { useQuote } from "./use-quote";

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const items = useBag();
  const { quote, loading, error, retry } = useQuote(items, null, open);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const count = items.reduce((n, i) => n + i.quantity, 0);
  return (
    <dialog ref={ref} className="sheet" aria-label="Your bag" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-panel from-right flex w-full max-w-md flex-col">
        <div className="flex items-center justify-between px-6 py-5">
          <h2 className="display-md">Your bag{count > 0 && <span className="ml-2 font-sans text-sm text-graphite tabular-nums">{count}</span>}</h2>
          <button type="button" onClick={onClose} className="link-quiet -mr-2 p-2 text-sm">
            Close
          </button>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-6 px-6 pb-24">
            <p className="display-md max-w-64">Nothing here yet.</p>
            <Link href="/shop" onClick={onClose} className="btn btn-ink">
              Shop all
            </Link>
          </div>
        ) : (
          <>
            <div className={`flex-1 overflow-y-auto overscroll-contain px-6 transition-opacity ${loading && quote ? "opacity-60" : ""}`} aria-busy={loading}>
              {quote ? (
                <CartLines quote={quote} compact onNavigate={onClose} />
              ) : error ? (
                <div className="py-8 text-sm">
                  <p>{error}</p>
                  <button type="button" onClick={retry} className="link mt-3">
                    Try again
                  </button>
                </div>
              ) : (
                <div className="loading-bar relative mt-6 h-px overflow-hidden bg-line" role="status" aria-label="Loading your bag" />
              )}
            </div>
            <div className="border-t border-line px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span className="tabular-nums">{quote ? `${formatAmount(quote.totals.subtotalCents)} CAD` : "…"}</span>
              </div>
              <p className="mt-1 text-xs text-graphite">Shipping and any sales tax are shown before you pay.</p>
              <Link href="/checkout" onClick={onClose} className="btn btn-ink mt-5 w-full">
                Checkout
              </Link>
              <Link href="/cart" onClick={onClose} className="mt-3 block py-2 text-center text-sm">
                <span className="link">View bag</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
