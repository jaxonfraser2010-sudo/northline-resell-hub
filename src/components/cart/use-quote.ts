"use client";

import { useEffect, useState } from "react";
import type { Province } from "@/lib/pricing";
import type { BagItem, CartQuote } from "./store";

type State = { key: string; quote: CartQuote | null; error: string | null };

/** Asks the server to price the bag whenever its contents or destination change. */
export function useQuote(items: BagItem[], province: Province | null, enabled = true) {
  const [state, setState] = useState<State>({ key: "", quote: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([items, province, attempt]);

  useEffect(() => {
    if (!enabled || items.length === 0) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items, province }),
          signal: controller.signal,
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setState({ key, quote: body, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((s) => ({ ...s, key, error: error instanceof Error && error.message ? error.message : "We could not load your bag." }));
      }
    }, 60);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `key` covers items and province by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const empty = items.length === 0;
  return {
    quote: empty ? null : state.quote,
    error: empty ? null : state.error,
    loading: !empty && state.key !== key,
    retry: () => setAttempt((n) => n + 1),
  };
}
