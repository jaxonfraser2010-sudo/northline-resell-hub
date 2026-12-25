import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { db, schema } from "@/db";
import { jsonError, json } from "@/lib/http";
import { recordPayment, recordRefund, releaseOrder } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

/** Stripe calls this. Nothing here is trusted until the signature checks out. */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !process.env.STRIPE_SECRET_KEY) return jsonError("Payments are not configured.", 503);
  if (!signature) return jsonError("Missing signature.", 400);

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return jsonError("Invalid signature.", 400);
  }

  const { stripeEvents, orders } = schema;
  const [seen] = await db().select().from(stripeEvents).where(eq(stripeEvents.id, event.id));
  if (seen) return json({ received: true, duplicate: true });

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await recordPayment(event.data.object);
      break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const [order] = await db().select().from(orders).where(eq(orders.stripeSessionId, event.data.object.id));
      if (order) await releaseOrder(order.id, "Checkout ended without payment. Stock returned.");
      break;
    }
    case "charge.refunded":
      await recordRefund(event.data.object);
      break;
  }

  // Recorded last: if anything above fails, Stripe retries and the work runs again.
  await db().insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing();
  revalidatePath("/", "layout");
  return json({ received: true });
}
