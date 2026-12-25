"use client";

import type { FormEvent } from "react";
import { CheckField, TextField } from "../ui/field";
import { useApiForm } from "../ui/use-form";

export function NotifyForm({ productId, consent }: { productId: string; consent: string }) {
  const form = useApiForm("/api/notify");
  if (form.status === "done") {
    return (
      <p role="status" className="border border-line p-5 text-sm">
        Thank you. We will email you once, when this item is available.
      </p>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void form.send({ productId, email: data.get("email"), consent: data.get("consent") === "on" });
  };
  const known = Object.keys(form.fields).length > 0;
  return (
    <form onSubmit={submit} noValidate className="space-y-4 border border-line p-5">
      <h2 className="display-md">Notify me when available</h2>
      <TextField label="Email address" name="email" type="email" autoComplete="email" inputMode="email" error={form.fields.email} />
      <CheckField name="consent" error={form.fields.consent}>
        {consent}
      </CheckField>
      {form.error && !known && (
        <p role="alert" className="text-sm text-alert">
          {form.error}
        </p>
      )}
      <button type="submit" disabled={form.status === "sending"} className="btn btn-line w-full">
        {form.status === "sending" ? "Sending" : "Notify me"}
      </button>
    </form>
  );
}
