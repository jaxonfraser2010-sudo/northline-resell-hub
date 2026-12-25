import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { cronSecret } from "@/lib/cron-secret";
import { json, jsonError } from "@/lib/http";
import { releaseStaleOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Runs daily (see netlify/functions/daily.mts and vercel.json). Keeps the retention promises made in the privacy policy. */
export async function GET(request: Request) {
  const secret = cronSecret();
  if (!secret) return jsonError("Not configured.", 503);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return jsonError("Not allowed.", 401);

  const released = await releaseStaleOrders();
  await db().execute(sql`delete from shop.orders where status in ('expired','cancelled') and paid_at is null and created_at < now() - interval '30 days'`);
  await db().execute(sql`delete from shop.messages where created_at < now() - interval '2 years'`);
  await db().execute(sql`delete from shop.rate_limits where reset_at < now()`);
  await db().execute(sql`delete from shop.admin_sessions where expires_at < now()`);
  await db().execute(sql`delete from shop.stripe_events where created_at < now() - interval '90 days'`);
  if (released > 0) revalidatePath("/", "layout");
  return json({ ok: true, released });
}
