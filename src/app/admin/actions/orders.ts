"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { checked, fail, ok, text, type ActionState } from "@/lib/action";
import { audit, requireStaff } from "@/lib/auth";
import { reconcile, sendShippedEmail } from "@/lib/orders";

const { orders, orderEvents, messages } = schema;

/** The only moves staff can make. "Paid" and "refunded" come from Stripe, never from here. */
const MOVES: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ["processing", "shipped"],
  processing: ["shipped", "paid"],
  shipped: ["delivered", "processing"],
  delivered: ["shipped"],
};

export async function moveOrder(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("orders");
  const id = z.uuid().parse(text(form, "id"));
  const next = text(form, "status") as OrderStatus;
  const [order] = await db().select().from(orders).where(eq(orders.id, id));
  if (!order) return fail("That order no longer exists.");
  if (!MOVES[order.status]?.includes(next)) return fail("That change is not possible from the current status.");
  const moved = await db()
    .update(orders)
    .set({ status: next, updatedAt: new Date(), ...(next === "shipped" && !order.shippedAt && { shippedAt: new Date() }) })
    // A refund can arrive from Stripe at any moment and must not be overwritten.
    .where(and(eq(orders.id, id), eq(orders.status, order.status)))
    .returning({ id: orders.id });
  if (moved.length === 0) return fail("This order just changed. Reload the page and try again.");
  await db().insert(orderEvents).values({ orderId: id, message: `Marked as ${next}.`, actor: staff.email });
  await audit(staff, "Changed an order", `${order.number}: ${next}`);
  revalidatePath("/admin", "layout");
  return ok(`Marked as ${next}.`);
}

const shipping = z.object({
  carrier: z.string().min(1, "Enter the carrier").max(60),
  trackingNumber: z.string().max(80),
  trackingUrl: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Enter a full https:// link, or leave it blank" }).max(400)]),
});

export async function shipOrder(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("orders");
  const id = z.uuid().parse(text(form, "id"));
  const parsed = shipping.safeParse({ carrier: text(form, "carrier"), trackingNumber: text(form, "trackingNumber"), trackingUrl: text(form, "trackingUrl") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return fail(issue.message, { [String(issue.path[0])]: issue.message });
  }
  const [order] = await db().select().from(orders).where(eq(orders.id, id));
  if (!order) return fail("That order no longer exists.");
  if (!["paid", "processing", "shipped", "delivered"].includes(order.status)) return fail("Only a paid order can be shipped.");
  const first = ["paid", "processing"].includes(order.status);
  const [updated] = await db()
    .update(orders)
    .set({
      carrier: parsed.data.carrier,
      trackingNumber: parsed.data.trackingNumber || null,
      trackingUrl: parsed.data.trackingUrl || null,
      updatedAt: new Date(),
      ...(first && { status: "shipped" as const, shippedAt: new Date() }),
    })
    .where(eq(orders.id, id))
    .returning();
  await db().insert(orderEvents).values({ orderId: id, message: `${first ? "Shipped" : "Tracking updated"}: ${parsed.data.carrier} ${parsed.data.trackingNumber}`.trim(), actor: staff.email });
  await audit(staff, first ? "Shipped an order" : "Updated tracking", String(order.number));
  const mail = checked(form, "notify") ? await sendShippedEmail(updated!) : null;
  revalidatePath("/admin", "layout");
  if (mail && !mail.sent) return ok(`Saved, but the customer was not emailed: ${mail.reason}.`);
  return ok(mail ? "Saved, and the customer was emailed." : "Saved.");
}

export async function cancelUnpaid(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("orders");
  const id = z.uuid().parse(text(form, "id"));
  const [order] = await db().select().from(orders).where(eq(orders.id, id));
  if (!order || order.status !== "pending_payment") return fail("Only an unpaid checkout can be ended here.");
  const outcome = await reconcile(order, { giveUp: true }).catch(() => null);
  if (!outcome) return fail("Stripe could not be reached. Try again shortly.");
  await audit(staff, "Ended a checkout", String(order.number));
  revalidatePath("/", "layout");
  return outcome === "paid" ? ok("The customer had just paid, so the order is now confirmed.") : ok("Checkout ended and stock returned.");
}

export async function resolveAttention(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("orders");
  const id = z.uuid().parse(text(form, "id"));
  const [order] = await db().update(orders).set({ needsAttention: null }).where(eq(orders.id, id)).returning();
  if (order) await db().insert(orderEvents).values({ orderId: id, message: "Warning cleared.", actor: staff.email });
  revalidatePath("/admin", "layout");
  return ok("Cleared.");
}

export async function handleMessage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("messages");
  const id = z.uuid().parse(text(form, "id"));
  if (text(form, "do") === "delete") {
    await db().delete(messages).where(eq(messages.id, id));
    await audit(staff, "Deleted a message");
  } else {
    const [message] = await db().select().from(messages).where(eq(messages.id, id));
    if (message) await db().update(messages).set({ handledAt: message.handledAt ? null : new Date() }).where(eq(messages.id, id));
  }
  revalidatePath("/admin", "layout");
  return ok("Done.");
}
