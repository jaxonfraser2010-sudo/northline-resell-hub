import "server-only";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Settings } from "./settings-schema";

const token = () => randomBytes(24).toString("base64url");

/** The exact wording beside each box. It is stored with the consent as proof (CASL). */
export const consentText = {
  newsletter: (brand: string) => `Yes, email me about new arrivals, restocks and offers from ${brand}. I can unsubscribe at any time.`,
  stockAlert: (brand: string) => `Yes, ${brand} may email me once when this item becomes available.`,
};

export async function subscribe(email: string, source: string, settings: Settings): Promise<void> {
  const { subscribers } = schema;
  const wording = consentText.newsletter(settings.brand.name);
  await db()
    .insert(subscribers)
    .values({ email, source, consentText: wording, unsubscribeToken: token() })
    .onConflictDoUpdate({
      target: subscribers.email,
      // Signing up again after leaving is fresh consent. An active subscription is left alone.
      set: { source, consentText: wording, consentAt: new Date(), unsubscribedAt: null },
      setWhere: sql`${subscribers.unsubscribedAt} is not null`,
    });
}

export async function requestStockAlert(productId: string, email: string, settings: Settings): Promise<void> {
  const { stockAlerts } = schema;
  await db()
    .insert(stockAlerts)
    .values({ productId, email, consentText: consentText.stockAlert(settings.brand.name), unsubscribeToken: token() })
    .onConflictDoUpdate({
      target: [stockAlerts.productId, stockAlerts.email],
      set: { consentAt: new Date(), notifiedAt: null },
      setWhere: sql`${stockAlerts.notifiedAt} is not null`,
    });
}

/** Works for both newsletter and one-off alert links. */
export async function unsubscribe(value: string): Promise<boolean> {
  if (!/^[\w-]{32}$/.test(value)) return false;
  const left = await db()
    .update(schema.subscribers)
    .set({ unsubscribedAt: new Date() })
    .where(eq(schema.subscribers.unsubscribeToken, value))
    .returning({ id: schema.subscribers.id });
  if (left.length > 0) return true;
  const removed = await db()
    .delete(schema.stockAlerts)
    .where(eq(schema.stockAlerts.unsubscribeToken, value))
    .returning({ id: schema.stockAlerts.id });
  return removed.length > 0;
}
