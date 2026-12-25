import { sql } from "drizzle-orm";
import { db } from "@/db";
import { json, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db().execute(sql`select 1`);
    return json({ ok: true });
  } catch {
    return jsonError("Database unreachable.", 503);
  }
}
