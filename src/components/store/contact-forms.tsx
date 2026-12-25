"use client";

import { useState, type FormEvent } from "react";
import { SelectField, TextArea, TextField } from "../ui/field";
import { useApiForm } from "../ui/use-form";

const TOPICS = {
  general: ["A product", "Authenticity or condition", "Shipping", "Something else"],
  order: ["Where is my order?", "Cancel an order", "Return an item", "Damaged or incorrect item", "Something else"],
};
type Kind = keyof typeof TOPICS;

export function ContactForms({ responseTime }: { responseTime: string }) {
  const [kind, setKind] = useState<Kind>("general");
  const form = useApiForm("/api/contact");

  if (form.status === "done") {
    return (
      <div role="status" className="border border-line p-8">
        <p className="display-md">Thank you. We have your message.</p>
        <p className="mt-3 text-sm text-charcoal">We will reply to the email address you gave us. Response time: {responseTime}.</p>
        <button type="button" onClick={form.reset} className="link mt-6 text-sm">
          Send another message
        </button>
      </div>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void form.send({ kind, ...Object.fromEntries(new FormData(event.currentTarget)) });
  };
  return (
    <div>
      <div role="group" aria-label="What is this about?" className="mb-8 grid grid-cols-2 border border-ink">
        {(["general", "order"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-12 px-3 text-sm transition-colors ${kind === k ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper"}`}>
            {k === "general" ? "General question" : "About an order"}
          </button>
        ))}
      </div>
      <form key={kind} onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Name" name="name" autoComplete="name" error={form.fields.name} />
          <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" error={form.fields.email} />
        </div>
        {kind === "order" && <TextField label="Order number" name="orderNumber" inputMode="numeric" error={form.fields.orderNumber} hint="It is on your order confirmation." />}
        <SelectField label="Topic" name="topic" error={form.fields.topic}>
          {TOPICS[kind].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectField>
        <TextArea label="Message" name="body" maxLength={4000} error={form.fields.body} />
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <label>
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        {form.error && Object.keys(form.fields).length === 0 && (
          <p role="alert" className="text-sm text-alert">
            {form.error}
          </p>
        )}
        <button type="submit" disabled={form.status === "sending"} className="btn btn-ink w-full sm:w-auto sm:px-14">
          {form.status === "sending" ? "Sending" : "Send message"}
        </button>
        <p className="text-xs text-graphite">We use these details only to answer you.</p>
      </form>
    </div>
  );
}
