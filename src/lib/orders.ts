import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { db, schema, type Tx } from "@/db";
import type { Order, OrderItem } from "@/db/schema";
import type { Address, CheckoutRequest } from "./checkout-schema";
import { emailLayout, escapeHtml, sendEmail } from "./email";
import { siteUrl, stripeMode } from "./env";
import { formatAmount } from "./money";
import { calculateTotals, PROVINCES, type Province } from "./pricing";
import { canAddToCart, maxQuantity, missingFacts } from "./product-rules";
import { getSettings } from "./settings";
import type { Settings } from "./settings-schema";
import { stripe } from "./stripe";

const { orders, orderItems, orderEvents, products, productImages, categories } = schema;

/** Stripe allows no less than 30 minutes; the extra minute absorbs clock drift. */
const HOLD_SECONDS = 31 * 60;

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly code: "stock" | "changed" | "closed" | "payment",
  ) {
    super(message);
  }
}

const note = (tx: Tx, orderId: string, message: string, actor = "system") =>
  tx.insert(orderEvents).values({ orderId, message, actor });

/**
 * Prices the bag from the database, sets the stock aside and records a pending order.
 * Rows are locked, so two shoppers can never both buy the last one.
 */
export async function createPendingOrder(
  input: { items: CheckoutRequest["items"]; address: Address; expectedTotalCents: number },
  settings: Settings,
): Promise<{ order: Order; items: OrderItem[] }> {
  const mode = stripeMode();
  return db().transaction(async (tx) => {
    const ids = input.items.map((i) => i.id).sort();
    // Locked in id order, so two overlapping bags wait for each other instead of deadlocking.
    const locked = await tx.select().from(products).where(inArray(products.id, ids)).orderBy(asc(products.id)).for("update");
    const cats = await tx.select().from(categories);
    const byId = new Map(
      locked.map((p) => [p.id, { ...p, requiresSize: cats.find((c) => c.id === p.categoryId)?.requiresSize ?? true }]),
    );

    const lines = input.items.map(({ id, quantity }) => {
      const p = byId.get(id);
      if (!p || !canAddToCart(p)) throw new CheckoutError(`${p ? p.name : "An item"} is no longer available.`, "stock");
      if (missingFacts(p).length > 0) throw new CheckoutError(`We are still confirming details for ${p.name}, so it cannot be bought yet.`, "stock");
      if (quantity > maxQuantity(p)) throw new CheckoutError(`Only ${maxQuantity(p)} of ${p.name} can be ordered right now.`, "stock");
      return { product: p, quantity, unitCents: p.priceCents! };
    });

    const totals = calculateTotals(lines, settings, input.address.province);
    if (totals.shippingCents === null || totals.taxCents === null || totals.totalCents === null) {
      throw new CheckoutError("Checkout is not open yet.", "closed");
    }
    if (totals.totalCents !== input.expectedTotalCents) {
      throw new CheckoutError("The price of your order has changed. Please review the new total.", "changed");
    }

    for (const { product, quantity } of lines) {
      const held = await tx
        .update(products)
        .set({ stockQty: sql`${products.stockQty} - ${quantity}`, updatedAt: new Date() })
        .where(and(eq(products.id, product.id), sql`${products.stockQty} >= ${quantity}`))
        .returning({ id: products.id });
      if (held.length === 0) throw new CheckoutError(`${product.name} has just sold out.`, "stock");
    }

    const images = await tx
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, ids))
      .orderBy(asc(productImages.position));
    const a = input.address;
    const [order] = await tx
      .insert(orders)
      .values({
        accessToken: randomBytes(24).toString("base64url"),
        livemode: mode === "live",
        email: a.email,
        fullName: a.fullName,
        phone: a.phone || null,
        line1: a.line1,
        line2: a.line2 || null,
        city: a.city,
        province: a.province,
        postalCode: a.postalCode,
        subtotalCents: totals.subtotalCents,
        shippingCents: totals.shippingCents,
        taxCents: totals.taxCents,
        taxLabel: totals.taxLabel,
        totalCents: totals.totalCents,
        stockHeld: true,
        termsAcceptedAt: new Date(),
      })
      .returning();
    const items = await tx
      .insert(orderItems)
      .values(
        lines.map(({ product, quantity, unitCents }) => ({
          orderId: order!.id,
          productId: product.id,
          brand: product.brand,
          name: product.name,
          size: product.size,
          color: product.color,
          imageUrl: images.find((i) => i.productId === product.id)?.url ?? null,
          unitCents,
          quantity,
        })),
      )
      .returning();
    await note(tx, order!.id, "Checkout started. Stock set aside.");
    return { order: order!, items };
  });
}

/** Opens Stripe's hosted payment page for an order. Amounts come from the order, never the browser. */
export async function openPayment(order: Order, items: OrderItem[]): Promise<string> {
  const line = (name: string, unit_amount: number, quantity = 1): Stripe.Checkout.SessionCreateParams.LineItem => ({
    quantity,
    price_data: { currency: "cad", unit_amount, product_data: { name } },
  });
  const line_items = items.map((i) =>
    line([`${i.brand} ${i.name.replace(`${i.brand} `, "")}`, i.size].filter(Boolean).join(", ").slice(0, 250), i.unitCents, i.quantity),
  );
  if (order.shippingCents > 0) line_items.push(line("Shipping within Canada", order.shippingCents));
  if (order.taxCents > 0) line_items.push(line(order.taxLabel, order.taxCents));

  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"], // includes Apple Pay and Google Pay
      adaptive_pricing: { enabled: false }, // keep every charge in Canadian dollars
      line_items,
      customer_email: order.email,
      client_reference_id: order.id,
      metadata: { order_id: order.id, order_number: String(order.number) },
      payment_intent_data: {
        description: `Order ${order.number}`,
        metadata: { order_id: order.id, order_number: String(order.number) },
        shipping: {
          name: order.fullName,
          ...(order.phone ? { phone: order.phone } : {}),
          address: {
            line1: order.line1,
            ...(order.line2 ? { line2: order.line2 } : {}),
            city: order.city,
            state: order.province,
            postal_code: order.postalCode,
            country: "CA",
          },
        },
      },
      expires_at: Math.floor(Date.now() / 1000) + HOLD_SECONDS,
      success_url: `${siteUrl()}/order/${order.accessToken}`,
      cancel_url: `${siteUrl()}/cart`,
    },
    { idempotencyKey: `order-${order.id}` },
  );
  if (!session.url) throw new Error("Stripe did not return a payment page.");
  await db().update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, order.id));
  return session.url;
}

/** Puts held stock back. Does nothing if the order was already paid or released. */
export async function releaseOrder(orderId: string, reason: string, status: "expired" | "cancelled" = "expired"): Promise<boolean> {
  return db().transaction(async (tx) => {
    const [released] = await tx
      .update(orders)
      .set({ status, stockHeld: false, updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.status, "pending_payment")))
      .returning({ id: orders.id });
    if (!released) return false;
    await returnStock(tx, orderId);
    await note(tx, orderId, reason);
    return true;
  });
}

async function returnStock(tx: Tx, orderId: string) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    if (!item.productId) continue;
    await tx
      .update(products)
      .set({ stockQty: sql`${products.stockQty} + ${item.quantity}`, updatedAt: new Date() })
      .where(eq(products.id, item.productId));
  }
}

/**
 * Marks an order paid, but only on Stripe's word and only once. `session` must come from
 * a signature-checked webhook or straight from Stripe's API.
 */
export async function recordPayment(session: Stripe.Checkout.Session): Promise<"paid" | "already" | "ignored"> {
  if (session.payment_status !== "paid") return "ignored";
  const result = await db().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.stripeSessionId, session.id)).for("update");
    if (!order || order.livemode !== session.livemode) return null;
    if (!["pending_payment", "expired", "cancelled"].includes(order.status) || order.paidAt) return "already" as const;

    const problems: string[] = [];
    if (session.amount_total !== order.totalCents || session.currency !== order.currency) {
      problems.push(`Stripe collected ${formatAmount(session.amount_total ?? 0)} but the order total is ${formatAmount(order.totalCents)}.`);
    }
    if (!order.stockHeld) {
      // The hold ran out before payment landed. Take the stock again if it is still there.
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      for (const item of items) {
        const taken = item.productId
          ? await tx
              .update(products)
              .set({ stockQty: sql`${products.stockQty} - ${item.quantity}` })
              .where(and(eq(products.id, item.productId), sql`${products.stockQty} >= ${item.quantity}`))
              .returning({ id: products.id })
          : [];
        if (taken.length === 0) problems.push(`${item.name} may have sold to someone else. Check stock before shipping.`);
      }
    }
    const [paid] = await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: new Date(),
        stockHeld: false,
        stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null),
        needsAttention: problems.join(" ") || null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();
    await note(tx, order.id, `Payment confirmed by Stripe (${formatAmount(session.amount_total ?? 0)}).`);
    return paid!;
  });
  if (result === null) return "ignored";
  if (result === "already") return "already";
  await sendConfirmation(result);
  return "paid";
}

export async function recordRefund(charge: Stripe.Charge): Promise<void> {
  const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!intent) return;
  await db().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.stripePaymentIntentId, intent)).for("update");
    if (!order || charge.amount_refunded <= order.refundedCents) return;
    const full = charge.amount_refunded >= order.totalCents;
    await tx
      .update(orders)
      .set({ refundedCents: charge.amount_refunded, ...(full ? { status: "refunded" as const } : {}), updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await note(tx, order.id, `${full ? "Full" : "Partial"} refund recorded by Stripe (${formatAmount(charge.amount_refunded)} in total).`);
  });
}

/** Asks Stripe where an unpaid order stands, then settles it either way. */
export async function reconcile(order: Order, options: { giveUp: boolean }): Promise<"paid" | "released" | "waiting"> {
  if (order.status !== "pending_payment") return order.paidAt ? "paid" : "released";
  if (!order.stripeSessionId) {
    if (!options.giveUp) return "waiting";
    await releaseOrder(order.id, "Checkout was never opened. Stock returned.");
    return "released";
  }
  let session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
  if (session.status === "open" && options.giveUp) {
    session = await stripe()
      .checkout.sessions.expire(order.stripeSessionId)
      // Paying and expiring can race. Whatever Stripe says now is the truth.
      .catch(() => stripe().checkout.sessions.retrieve(order.stripeSessionId!));
  }
  if (session.payment_status === "paid") {
    await recordPayment(session);
    return "paid";
  }
  if (session.status === "expired") {
    await releaseOrder(order.id, "Checkout ended without payment. Stock returned.");
    return "released";
  }
  return "waiting";
}

/** Backstop for missed webhooks. */
export async function releaseStaleOrders(): Promise<number> {
  const cutoff = new Date(Date.now() - (HOLD_SECONDS + 5 * 60) * 1000);
  const stale = await db()
    .select()
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.createdAt, cutoff)))
    .limit(20);
  let released = 0;
  for (const order of stale) {
    const outcome = await reconcile(order, { giveUp: true }).catch(() => "waiting" as const);
    if (outcome === "released") released += 1;
  }
  return released;
}

export async function getOrderByToken(token: string) {
  if (!/^[\w-]{32}$/.test(token)) return null;
  const [order] = await db().select().from(orders).where(eq(orders.accessToken, token));
  if (!order) return null;
  const items = await db().select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { order, items };
}

/** What a shopper's own unfinished checkout is holding, by product. */
export async function heldBy(token: string | undefined): Promise<Map<string, number>> {
  const found = token ? await getOrderByToken(token) : null;
  if (!found?.order.stockHeld || found.order.status !== "pending_payment") return new Map();
  return new Map(found.items.flatMap((i) => (i.productId ? [[i.productId, i.quantity] as const] : [])));
}

/** Remembers the checkout a shopper has open. Readable by the server only. */
export const CHECKOUT_COOKIE = "checkout";

export const orderUrl = (order: Order) => `${siteUrl()}/order/${order.accessToken}`;

function orderSummaryHtml(order: Order, items: OrderItem[]): string {
  const row = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:8px 0;border-top:1px solid #ececee${strong ? ";font-weight:600" : ""}">${escapeHtml(label)}</td><td align="right" style="padding:8px 0;border-top:1px solid #ececee${strong ? ";font-weight:600" : ""}">${escapeHtml(value)}</td></tr>`;
  const address = [order.fullName, order.line1, order.line2, `${order.city}, ${PROVINCES[order.province as Province]} ${order.postalCode}`, "Canada"];
  return `<table width="100%" cellspacing="0" style="font-size:14px;margin:24px 0">
${items.map((i) => row(`${i.brand} ${i.name.replace(`${i.brand} `, "")}${i.size ? `, ${i.size}` : ""} × ${i.quantity}`, formatAmount(i.unitCents * i.quantity))).join("")}
${row("Shipping", formatAmount(order.shippingCents))}${row(order.taxLabel, formatAmount(order.taxCents))}${row("Total (CAD)", formatAmount(order.totalCents), true)}</table>
<p style="font-size:14px;line-height:1.7"><strong>Delivery address</strong><br>${address.filter(Boolean).map((l) => escapeHtml(l!)).join("<br>")}</p>`;
}

async function logEmail(order: Order, what: string, result: Awaited<ReturnType<typeof sendEmail>>) {
  await db()
    .insert(orderEvents)
    .values({ orderId: order.id, message: result.sent ? `${what} emailed to the customer.` : `${what} email NOT sent: ${result.reason}.` });
}

async function sendConfirmation(order: Order) {
  const settings = await getSettings();
  const items = await db().select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const test = order.livemode ? "" : `<p style="padding:12px;border:1px solid #0c0c0d;font-size:13px">Test order. No money was charged and nothing will ship.</p>`;
  const html = emailLayout(
    settings,
    `<h1 style="font-weight:400;font-size:24px;margin:0 0 16px">Thank you for your order</h1>${test}
<p style="font-size:14px;line-height:1.7">Your payment is confirmed. This email is your copy of the order, so please keep it.</p>
<p style="font-size:14px"><strong>Order ${order.number}</strong></p>${orderSummaryHtml(order, items)}
<p style="font-size:14px;line-height:1.7"><a href="${orderUrl(order)}" style="color:#0c0c0d">View your order and tracking</a></p>
<p style="font-size:13px;line-height:1.7;color:#5d5f64">You can cancel for a full refund at any time before your order ships. See our <a href="${siteUrl()}/policies/returns" style="color:#5d5f64">return policy</a>, <a href="${siteUrl()}/policies/shipping" style="color:#5d5f64">shipping policy</a> and <a href="${siteUrl()}/policies/terms" style="color:#5d5f64">terms</a>.</p>`,
  );
  const result = await sendEmail({
    to: order.email,
    subject: `${order.livemode ? "" : "[TEST] "}Order ${order.number} confirmed`,
    html,
    replyTo: settings.business.email,
  });
  await logEmail(order, "Order confirmation", result);
  if (settings.business.email) {
    await sendEmail({
      to: settings.business.email,
      subject: `${order.livemode ? "" : "[TEST] "}New order ${order.number}: ${formatAmount(order.totalCents)}`,
      html: emailLayout(settings, `<p style="font-size:14px">A new order has been paid.</p>${orderSummaryHtml(order, items)}<p style="font-size:14px"><a href="${siteUrl()}/admin/orders/${order.id}">Open it in the dashboard</a></p>`),
    });
  }
}

export async function sendShippedEmail(order: Order) {
  const settings = await getSettings();
  const tracking = order.trackingNumber
    ? `<p style="font-size:14px;line-height:1.7">${escapeHtml(order.carrier ?? "Carrier")}: ${order.trackingUrl ? `<a href="${escapeHtml(order.trackingUrl)}" style="color:#0c0c0d">${escapeHtml(order.trackingNumber)}</a>` : escapeHtml(order.trackingNumber)}</p>`
    : "";
  const result = await sendEmail({
    to: order.email,
    subject: `${order.livemode ? "" : "[TEST] "}Order ${order.number} has shipped`,
    html: emailLayout(
      settings,
      `<h1 style="font-weight:400;font-size:24px;margin:0 0 16px">Your order is on its way</h1><p style="font-size:14px">Order ${order.number} has shipped.</p>${tracking}<p style="font-size:14px"><a href="${orderUrl(order)}" style="color:#0c0c0d">View your order</a></p>`,
    ),
    replyTo: settings.business.email,
  });
  await logEmail(order, "Shipping notice", result);
  return result;
}
