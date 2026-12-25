"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { bag } from "../cart/store";

/** Empties the bag once the server says the order is paid. */
export function ClearBag() {
  useEffect(() => bag.clear(), []);
  return null;
}

/** Checks with the server, which checks with Stripe, until the payment is settled. */
export function OrderWatch({ token }: { token: string }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const check = async () => {
      tries += 1;
      const outcome = await fetch(`/api/orders/${token}/sync`, { method: "POST" })
        .then((r) => r.json())
        .then((b) => b.outcome as string)
        .catch(() => "waiting");
      if (stopped) return;
      if (outcome === "paid" || outcome === "released") return router.refresh();
      if (tries === 5) setSlow(true);
      if (tries < 40) timer = setTimeout(check, Math.min(1500 * tries, 8000));
    };
    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [token, router]);
  return (
    <div role="status">
      <div className="loading-bar relative mb-6 h-px max-w-md overflow-hidden bg-line" />
      <p className="text-charcoal">
        {slow ? "This is taking longer than usual. If you completed payment, this page will update by itself. If you did not, nothing has been charged." : "We are checking your payment with Stripe."}
      </p>
    </div>
  );
}
