"use client";

import { useEffect, useState } from "react";
import { bag, useBag } from "./store";

type Props = { id: string; name: string; max: number; className?: string; label?: string };

export function AddToCart({ id, name, max, className = "btn btn-ink w-full", label = "Add to cart" }: Props) {
  const inBag = useBag().find((i) => i.id === id)?.quantity ?? 0;
  const [state, setState] = useState<"idle" | "added">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(timer);
  }, [state]);

  const full = inBag >= max;
  return (
    <button
      type="button"
      className={className}
      aria-label={full ? `${name} is in your bag. View bag` : `${label}: ${name}`}
      onClick={() => {
        if (bag.add(id, max)) setState("added");
        bag.open();
      }}
    >
      <span aria-live="polite">{state === "added" ? "Added" : full ? "In your bag" : label}</span>
    </button>
  );
}
