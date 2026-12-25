"use client";

import { useSyncExternalStore } from "react";
import type { CartQuote } from "@/lib/cart-quote";

export type { CartQuote };
export type BagItem = { id: string; quantity: number };

const KEY = "bag.v1";
const EMPTY: BagItem[] = [];
const listeners = new Set<() => void>();
let snapshot: BagItem[] | null = null;

function read(): BagItem[] {
  if (snapshot) return snapshot;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    snapshot = Array.isArray(raw)
      ? raw.filter((i): i is BagItem => typeof i?.id === "string" && Number.isInteger(i?.quantity) && i.quantity > 0).slice(0, 20)
      : EMPTY;
  } catch {
    snapshot = EMPTY; // storage can be blocked in private or in-app browsers
  }
  return snapshot;
}

function write(next: BagItem[]) {
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The bag still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    snapshot = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useBag = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** False during server rendering and the first paint, so counts never flash wrongly. */
export const useHydrated = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export const bag = {
  /** Returns false when the bag already holds as many as can be ordered. */
  add(id: string, max: number): boolean {
    const items = read();
    const current = items.find((i) => i.id === id);
    if ((current?.quantity ?? 0) >= max) return false;
    write(current ? items.map((i) => (i.id === id ? { ...i, quantity: i.quantity + 1 } : i)) : [...items, { id, quantity: 1 }]);
    return true;
  },
  set(id: string, quantity: number) {
    write(quantity < 1 ? read().filter((i) => i.id !== id) : read().map((i) => (i.id === id ? { ...i, quantity } : i)));
  },
  remove(id: string) {
    write(read().filter((i) => i.id !== id));
  },
  clear() {
    write(EMPTY);
  },
  open() {
    window.dispatchEvent(new Event("bag:open"));
  },
};
