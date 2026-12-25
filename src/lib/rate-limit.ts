import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { host } from "./env";

const LIMITS = {
  login: { max: 8, seconds: 15 * 60 },
  loginAccount: { max: 20, seconds: 60 * 60 },
  setup: { max: 5, seconds: 15 * 60 },
  cart: { max: 120, seconds: 60 },
  checkout: { max: 12, seconds: 10 * 60 },
  form: { max: 6, seconds: 10 * 60 },
  order: { max: 60, seconds: 60 },
} as const;

export async function clientAddress(): Promise<string> {
  const h = await headers();
  // Each host overwrites its own header, so a visitor cannot forge it there. Any other
  // host's header is just something a visitor typed, and must not be believed.
  if (host() === "netlify") return h.get("x-nf-client-connection-ip") || "unknown";
  if (host() === "vercel") return h.get("x-vercel-forwarded-for") || h.get("x-real-ip") || "unknown";
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** Fixed-window counter in the database, so it holds across serverless instances. */
export async function allow(bucket: keyof typeof LIMITS, subject?: string): Promise<boolean> {
  const { max, seconds } = LIMITS[bucket];
  const key = createHash("sha256").update(`${bucket}:${subject ?? (await clientAddress())}`).digest("hex");
  const rows = await db().execute<{ count: number }>(sql`
    insert into shop.rate_limits as r (bucket, subject, count, reset_at)
    values (${bucket}, ${key}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (bucket, subject) do update set
      count = case when r.reset_at < now() then 1 else r.count + 1 end,
      reset_at = case when r.reset_at < now() then excluded.reset_at else r.reset_at end
    returning count`);
  return Number(rows[0]?.count ?? 1) <= max;
}

export const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";
