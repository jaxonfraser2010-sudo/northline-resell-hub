"use client";

import { useEffect, useRef, useState } from "react";
import { AddToCart } from "../cart/add-button";

/** Keeps the button within thumb's reach on phones once the main one scrolls away. */
export function BuyBlock({ id, name, max, price }: { id: string; name: string; max: number; price: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry!.isIntersecting && entry!.boundingClientRect.top < 0));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div ref={ref}>
        <AddToCart id={id} name={name} max={max} />
      </div>
      <div
        inert={!stuck}
        className={`fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-500 ease-(--ease-out-soft) lg:hidden ${stuck ? "" : "translate-y-full"}`}
      >
        <span className="text-sm tabular-nums">{price}</span>
        <AddToCart id={id} name={name} max={max} className="btn btn-ink flex-1" />
      </div>
    </>
  );
}
