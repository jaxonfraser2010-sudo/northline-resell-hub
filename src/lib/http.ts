import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";

export const jsonError = (message: string, status = 400, extra: object = {}) =>
  NextResponse.json({ error: message, ...extra }, { status, headers: { "Cache-Control": "no-store" } });

export const json = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });

/** Blocks cross-site form posts. Browsers always send Origin on a cross-site POST. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Reads a small JSON body and validates it. */
export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ ok: true; data: z.output<T> } | { ok: false; response: NextResponse }> {
  if (!sameOrigin(request)) return { ok: false, response: jsonError("Request refused.", 403) };
  const text = await request.text();
  if (text.length > 20_000) return { ok: false, response: jsonError("Request too large.", 413) };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: jsonError("Invalid request.") };
  }
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path.at(-1) ?? "form");
    fields[key] ??= issue.message;
  }
  return { ok: false, response: jsonError(parsed.error.issues[0]?.message ?? "Invalid request.", 422, { fields }) };
}
