import type { z } from "zod";

export type ActionState = { ok: boolean; message: string; fields?: Record<string, string> } | null;

export const ok = (message: string): ActionState => ({ ok: true, message });
export const fail = (message: string, fields?: Record<string, string>): ActionState => ({ ok: false, message, fields });

export function invalid(error: z.ZodError): ActionState {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[String(issue.path.at(-1) ?? "form")] ??= issue.message;
  return fail(error.issues[0]?.message ?? "Please check the form.", fields);
}

export const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export const checked = (form: FormData, key: string) => form.get(key) === "on";
