"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatAmount } from "@/lib/money";
import { fullName } from "@/lib/names";
import { PROVINCES, type Province } from "@/lib/pricing";
import { CheckField, SelectField, TextField } from "../ui/field";
import { useBag, useHydrated } from "./store";
import { useQuote } from "./use-quote";

export function CheckoutForm({ marketingConsent }: { marketingConsent: string }) {
  const items = useBag();
  const hydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const [province, setProvince] = useState<Province | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const { quote, loading, error: quoteError, retry } = useQuote(items, province);

  // Going back from the payment page can restore this page exactly as it was left, mid-send.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && setSending(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (!hydrated || (items.length > 0 && !quote && !quoteError)) {
    return <div className="loading-bar relative h-px overflow-hidden bg-line" role="status" aria-label="Loading checkout" />;
  }
  if (items.length === 0) {
    return (
      <div className="py-10">
        <p className="display-md">Your bag is empty.</p>
        <Link href="/shop" className="btn btn-ink mt-8">
          Shop all
        </Link>
      </div>
    );
  }
  if (!quote) {
    return (
      <div className="py-10 text-sm">
        <p>{quoteError}</p>
        <button type="button" onClick={retry} className="link mt-4">
          Try again
        </button>
      </div>
    );
  }

  const { totals, checkout, lines } = quote;
  const blocked = lines.some((l) => l.state === "unavailable" || l.state === "confirming");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "");
    setSending(true);
    setError(null);
    setFields({});
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((l) => ({ id: l.id, quantity: l.quantity })),
          address: {
            email: text("email"),
            fullName: text("fullName"),
            phone: text("phone"),
            line1: text("line1"),
            line2: text("line2"),
            city: text("city"),
            province: text("province"),
            postalCode: text("postalCode"),
          },
          acceptTerms: data.get("acceptTerms") === "on",
          marketingConsent: data.get("marketingConsent") === "on",
          expectedTotalCents: totals.totalCents ?? 0,
        }),
      });
      const body = await res.json();
      if (res.ok && body.url) {
        window.location.assign(body.url);
        return; // keep the button busy while the browser leaves
      }
      setFields(body.fields ?? {});
      setError(body.fields ? "Please check the highlighted details." : body.error);
      if (body.code === "changed" || body.code === "stock") retry();
      const first = Object.keys(body.fields ?? {})[0];
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    } catch {
      setError("We could not connect. No payment has been taken. Please try again.");
    }
    setSending(false);
  };

  // A message about a field goes away as soon as the shopper starts fixing it.
  const clearError = (event: FormEvent<HTMLFormElement>) => {
    const { name } = event.target as HTMLInputElement;
    if (name in fields) setFields((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== name)));
  };

  const summary = (
    <aside aria-label="Order summary" className="self-start bg-paper p-6 lg:sticky lg:top-28 lg:p-8">
      <div className="flex items-baseline justify-between">
        <h2 className="display-md">Your order</h2>
        <Link href="/cart" className="link text-sm">
          Edit bag
        </Link>
      </div>
      <ul className="mt-6 space-y-4">
        {lines.map((l) => (
          <li key={l.id} className="grid grid-cols-[3.5rem_1fr_auto] gap-4 text-sm">
            <span className="relative block aspect-4/5 bg-plate">{l.image && <Image src={l.image.url} alt="" fill sizes="56px" className="object-cover" />}</span>
            <span>
              {fullName(l.brand, l.name)}
              <span className="block text-xs text-graphite">{[l.size, l.color, `Quantity ${l.quantity}`].filter(Boolean).join(", ")}</span>
              {l.state === "confirming" && <span className="mt-1 block text-xs">We are still confirming details for this item.</span>}
              {l.state === "unavailable" && <span className="mt-1 block text-xs">No longer available. Please remove it.</span>}
            </span>
            <span className="tabular-nums">{formatAmount(l.unitCents * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className={`mt-6 space-y-3 border-t border-line pt-5 text-sm tabular-nums transition-opacity ${loading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={loading}>
        <div className="flex justify-between gap-6">
          <dt>Subtotal</dt>
          <dd>{formatAmount(totals.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between gap-6">
          <dt>Shipping</dt>
          <dd className="text-right">{totals.shippingCents === null ? "Choose a province" : totals.shippingCents === 0 ? "Free" : formatAmount(totals.shippingCents)}</dd>
        </div>
        <div className="flex justify-between gap-6">
          <dt>{totals.taxLabel}</dt>
          <dd className="text-right">{totals.taxCents === null ? "Choose a province" : formatAmount(totals.taxCents)}</dd>
        </div>
        <div className="flex justify-between gap-6 border-t border-line pt-3 text-base font-semibold">
          <dt>Total (CAD)</dt>
          <dd>{totals.totalCents === null ? "…" : formatAmount(totals.totalCents)}</dd>
        </div>
      </dl>
    </aside>
  );

  if (!checkout.open) {
    return (
      <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
        <div role="status">
          <p className="display-md">Checkout is not open yet.</p>
          <p className="mt-4 max-w-md text-charcoal">We are finishing the setup of our store, so no payment can be taken. Your bag is saved on this device.</p>
          <Link href="/contact" className="btn btn-line mt-8">
            Contact us
          </Link>
        </div>
        {summary}
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} onInput={clearError} noValidate className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
      <div className="space-y-12">
        {checkout.test && <p className="border border-ink p-4 text-sm">Test mode. No real payment will be taken and nothing will ship.</p>}
        <fieldset className="space-y-5">
          <legend className="display-md mb-5">Contact</legend>
          <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" error={fields.email} hint="For your order confirmation." />
          <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={fields.phone} hint="Only used if the carrier needs to reach you." />
        </fieldset>
        <fieldset className="space-y-5">
          <legend className="display-md mb-5">Delivery address</legend>
          <TextField label="Full name" name="fullName" autoComplete="name" error={fields.fullName} />
          <TextField label="Street address" name="line1" autoComplete="address-line1" error={fields.line1} />
          <TextField label="Apartment, suite or unit" name="line2" autoComplete="address-line2" optional error={fields.line2} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="City" name="city" autoComplete="address-level2" error={fields.city} />
            <TextField label="Postal code" name="postalCode" autoComplete="postal-code" autoCapitalize="characters" placeholder="A1A 1A1" error={fields.postalCode} />
          </div>
          <SelectField label="Province or territory" name="province" autoComplete="address-level1" value={province ?? ""} onChange={(e) => setProvince((e.target.value || null) as Province | null)} error={fields.province}>
            <option value="">Choose</option>
            {Object.entries(PROVINCES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </SelectField>
          <p className="text-sm text-graphite">We ship within Canada only.</p>
        </fieldset>
        <div className="space-y-5 border-t border-line pt-8">
          <CheckField name="acceptTerms" error={fields.acceptTerms}>
            I have checked my order and agree to the{" "}
            <Link href="/policies/terms" target="_blank" className="underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/policies/returns" target="_blank" className="underline underline-offset-2">
              return policy
            </Link>
            .
          </CheckField>
          <CheckField name="marketingConsent">{marketingConsent} (Optional)</CheckField>
          {(error || quoteError) && (
            <p role="alert" className="border-l-2 border-alert pl-4 text-sm text-alert">
              {error ?? quoteError}
            </p>
          )}
          <button type="submit" disabled={sending || loading || blocked || (province !== null && totals.totalCents === null)} className="btn btn-ink w-full">
            {sending ? "Opening secure payment" : totals.totalCents === null ? "Continue to payment" : `Continue to payment, ${formatAmount(totals.totalCents)} CAD`}
          </button>
          <p className="text-xs text-graphite">You will enter your card on Stripe&apos;s secure page. We hold your items for 30 minutes while you pay. You are not charged until you confirm there.</p>
        </div>
      </div>
      <div className="max-lg:-order-1">{summary}</div>
    </form>
  );
}
