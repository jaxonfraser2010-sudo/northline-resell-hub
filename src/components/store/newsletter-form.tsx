"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useApiForm } from "../ui/use-form";

/** Consent starts unticked and is sent as given. The server refuses a sign-up without it. */
export function NewsletterForm({ consent }: { consent: string }) {
  const form = useApiForm("/api/newsletter");
  if (form.status === "done") {
    return (
      <p className="display-md" role="status">
        Thank you. You are on the list.
      </p>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void form.send({ email: data.get("email"), consent: data.get("consent") === "on" });
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="flex items-end gap-4 border-b border-silver focus-within:border-white">
        <label className="flex-1">
          <span className="text-xs text-silver">Email address</span>
          <input type="email" name="email" autoComplete="email" inputMode="email" required className="block w-full appearance-none rounded-none bg-transparent py-3 text-base outline-none" />
        </label>
        <button type="submit" disabled={form.status === "sending"} className="caps py-4 disabled:opacity-60">
          {form.status === "sending" ? "Joining" : "Join"}
        </button>
      </div>
      <label className="mt-5 flex gap-3 text-sm text-silver">
        <input type="checkbox" name="consent" className="check mt-0.5 border-silver! bg-transparent!" />
        <span>{consent}</span>
      </label>
      <p className="mt-3 pl-8 text-xs text-silver">
        See our{" "}
        <Link href="/policies/privacy" className="underline underline-offset-2">
          privacy policy
        </Link>
        .
      </p>
      <p role="alert" className="mt-3 min-h-5 pl-8 text-sm text-white">
        {form.error}
      </p>
    </form>
  );
}
