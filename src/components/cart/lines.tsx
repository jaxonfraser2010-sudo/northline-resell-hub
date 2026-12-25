"use client";

import { AnimatePresence, domAnimation, LazyMotion } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { formatAmount } from "@/lib/money";
import { shortName } from "@/lib/names";
import { bag, type CartQuote } from "./store";

const NOTES: Record<CartQuote["lines"][number]["state"], string | null> = {
  ok: null,
  reduced: "We have fewer of these than you asked for, so we changed the quantity.",
  unavailable: "No longer available. Remove it to continue.",
  confirming: "We are confirming details for this item. It cannot be paid for yet.",
};

export function CartLines({ quote, compact = false, onNavigate }: { quote: CartQuote; compact?: boolean; onNavigate?: () => void }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <ul className="border-t border-line">
        <AnimatePresence initial={false}>
          {quote.lines.map((line) => (
            <m.li
              key={line.id}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
              className="overflow-hidden border-b border-line"
            >
              <div className={`grid gap-4 py-5 ${compact ? "grid-cols-[5.5rem_1fr]" : "grid-cols-[6.5rem_1fr] sm:grid-cols-[8.5rem_1fr] sm:gap-7"}`}>
                <Link href={`/products/${line.slug}`} onClick={onNavigate} className="relative block aspect-4/5 bg-plate" tabIndex={-1} aria-hidden="true">
                  {line.image && <Image src={line.image.url} alt="" fill sizes="140px" className="object-cover" />}
                </Link>
                <div className="flex min-w-0 flex-col">
                  <div className="flex justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{line.brand}</p>
                      <Link href={`/products/${line.slug}`} onClick={onNavigate} className="text-sm text-charcoal hover:underline">
                        {shortName(line.brand, line.name)}
                      </Link>
                      {(line.size || line.color) && <p className="text-xs text-graphite">{[line.size, line.color].filter(Boolean).join(", ")}</p>}
                    </div>
                    {line.state !== "unavailable" && <p className="shrink-0 text-sm tabular-nums">{formatAmount(line.unitCents * line.quantity)}</p>}
                  </div>
                  {NOTES[line.state] && <p className="mt-2 text-xs text-graphite">{NOTES[line.state]}</p>}
                  <div className="mt-auto flex items-center justify-between pt-3">
                    {line.state !== "unavailable" ? (
                      <div className="flex items-center border border-line" role="group" aria-label={`Quantity of ${line.name}`}>
                        <button
                          type="button"
                          className="grid size-11 place-items-center text-lg disabled:text-silver"
                          onClick={() => bag.set(line.id, line.quantity - 1)}
                          aria-label={line.quantity === 1 ? `Remove ${line.name}` : `Decrease quantity of ${line.name}`}
                        >
                          −
                        </button>
                        <span className="min-w-6 text-center text-sm tabular-nums" aria-live="polite">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          className="grid size-11 place-items-center text-lg disabled:text-silver"
                          onClick={() => bag.set(line.id, line.quantity + 1)}
                          disabled={line.quantity >= line.maxQuantity}
                          aria-label={`Increase quantity of ${line.name}`}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}
                    <button type="button" className="link-quiet py-2 text-xs text-graphite" onClick={() => bag.remove(line.id)} aria-label={`Remove ${line.name} from bag`}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </LazyMotion>
  );
}
