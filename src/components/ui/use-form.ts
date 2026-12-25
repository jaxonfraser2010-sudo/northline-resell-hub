"use client";

import { useState } from "react";

type Status = "idle" | "sending" | "done" | "error";

/** Posts JSON and collects field-level errors from the server's validation. */
export function useApiForm(url: string) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function send(body: unknown): Promise<boolean> {
    setStatus("sending");
    setError(null);
    setFields({});
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus("done");
        return true;
      }
      setFields(data.fields ?? {});
      setError(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setError("We could not connect. Check your connection and try again.");
    }
    setStatus("error");
    return false;
  }
  return { status, error, fields, send, reset: () => setStatus("idle") };
}
