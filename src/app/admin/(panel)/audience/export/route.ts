import { isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit, can, currentStaff } from "@/lib/auth";
import { siteUrl } from "@/lib/env";

/** Quotes a cell, and defuses text a spreadsheet would run as a formula. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export async function GET() {
  const staff = await currentStaff();
  if (!staff || !can(staff, "audience")) return new Response("Not allowed", { status: 403 });
  const { subscribers } = schema;
  const rows = await db().select().from(subscribers).where(isNull(subscribers.unsubscribedAt));
  const lines = [
    ["email", "consent_given_at", "source", "consent_wording", "unsubscribe_link"],
    ...rows.map((r) => [r.email, r.consentAt.toISOString(), r.source, r.consentText, `${siteUrl()}/unsubscribe?token=${r.unsubscribeToken}`]),
  ];
  await audit(staff, "Downloaded the newsletter list", `${rows.length} people`);
  return new Response(`\ufeff${lines.map((l) => l.map(cell).join(",")).join("\r\n")}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="newsletter.csv"', "Cache-Control": "no-store" },
  });
}
