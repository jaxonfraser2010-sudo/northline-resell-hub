import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStripe } from "../support/fake-stripe";
import { resetDatabase } from "../support/database";

const DB = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/store_test";
const SECRET = "whsec_test_secret";
Object.assign(process.env, {
  DATABASE_URL: DB, POSTGRES_URL: "", POSTGRES_URL_NON_POOLING: "", NETLIFY_DB_URL: "", RESEND_API_KEY: "", EMAIL_FROM: "",
  STRIPE_SECRET_KEY: "sk_test_123", STRIPE_WEBHOOK_SECRET: SECRET, STRIPE_API_BASE: "http://localhost:12120",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3999",
});
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (f: unknown) => f }));

const stripe = new FakeStripe({ port: 12120, validator: process.env.STRIPE_MOCK_URL });
const { db, schema } = await import("@/db");
const O = await import("@/lib/orders");
const { settingsSchema } = await import("@/lib/settings-schema");
const { checkoutState } = await import("@/lib/readiness");
const webhook = (await import("@/app/api/stripe/webhook/route")).POST;

const settings = settingsSchema.parse({
  business: { legalName: "Test Co", email: "shop@example.com", address: "1 Test St" },
  shipping: { flatCents: 1500 }, tax: { status: "registered", gstHstNumber: "123456789RT0001" }, checkout: { open: true },
});
const address = { email: "a@example.com", fullName: "A Buyer", phone: "", line1: "1 Main St", line2: "", city: "Moncton", province: "NB" as const, postalCode: "E1C 4Z6" };
const { products, orders, stripeEvents, orderEvents } = schema;

const product = async (slug: string) => (await db().select().from(products).where(eq(products.slug, slug)))[0]!;
const setStock = (slug: string, stockQty: number | null, extra: object = {}) => db().update(products).set({ stockQty, ...extra }).where(eq(products.slug, slug));
const order = async (id: string) => (await db().select().from(orders).where(eq(orders.id, id)))[0]!;
/** Naxos with 15% HST on 250 + 15 shipping */
const NAXOS = 30475;
const buy = async (slug = "xerjoff-naxos", quantity = 1, expectedTotalCents = NAXOS) =>
  O.createPendingOrder({ items: [{ id: (await product(slug)).id, quantity }], address, expectedTotalCents }, settings);
const open = async () => {
  const made = await buy();
  const url = await O.openPayment(made.order, made.items);
  return { id: made.order.id, session: url.split("/pay/")[1]! };
};
const post = (e: { payload: string; signature?: string }) =>
  webhook(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: e.payload, headers: e.signature ? { "stripe-signature": e.signature } : {} }));

beforeAll(async () => {
  await resetDatabase(DB);
  await stripe.start();
}, 60_000);
afterAll(() => stripe.stop());
beforeEach(async () => {
  await db().delete(orders);
  await setStock("xerjoff-naxos", 1);
});

describe("placing an order", () => {
  it("prices from the database and sets the stock aside", async () => {
    const { order: o, items } = await buy();
    expect(o).toMatchObject({ status: "pending_payment", subtotalCents: 25000, shippingCents: 1500, taxCents: 3975, totalCents: NAXOS, livemode: false });
    expect(items[0]).toMatchObject({ unitCents: 25000, quantity: 1 });
    expect((await product("xerjoff-naxos")).stockQty).toBe(0);
  });

  it("refuses a total that does not match, and holds nothing", async () => {
    await expect(buy("xerjoff-naxos", 1, 100)).rejects.toMatchObject({ code: "changed" });
    expect((await product("xerjoff-naxos")).stockQty).toBe(1);
  });

  it("sells the last one to exactly one of ten simultaneous buyers", async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => buy()));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected").every((r) => (r as PromiseRejectedResult).reason.code === "stock")).toBe(true);
    expect((await product("xerjoff-naxos")).stockQty).toBe(0);
  });

  it("never sells more than is in stock", async () => {
    await expect(buy("xerjoff-naxos", 2, 59225)).rejects.toMatchObject({ code: "stock" });
  });

  it("refuses coming soon, out of stock, draft and unknown items", async () => {
    await expect(buy("creed-aventus")).rejects.toMatchObject({ code: "stock" });
    for (const status of ["out_of_stock", "draft", "coming_soon"] as const) {
      await setStock("arcteryx-beanie-black", 5, { status });
      await expect(buy("arcteryx-beanie-black")).rejects.toMatchObject({ code: "stock" });
    }
    await setStock("arcteryx-beanie-black", null, { status: "in_stock" });
    await expect(
      O.createPendingOrder({ items: [{ id: "00000000-0000-4000-8000-000000000000", quantity: 1 }], address, expectedTotalCents: 1 }, settings),
    ).rejects.toMatchObject({ code: "stock" });
  });

  it("will not take money for an uncounted item or an unconfirmed bottle size", async () => {
    await expect(buy("arcteryx-beanie-black")).rejects.toThrow(/still confirming/);
    await setStock("maison-francis-kurkdjian-baccarat-rouge-540", 2);
    await expect(buy("maison-francis-kurkdjian-baccarat-rouge-540")).rejects.toThrow(/still confirming/);
  });
});

describe("Stripe session", () => {
  it("charges exactly the order total in CAD, and carries the address", async () => {
    const { id, session } = await open();
    const s = stripe.sessions.get(session)!;
    expect(s.amount_total).toBe(NAXOS);
    expect(s.currency).toBe("cad");
    expect(s.params["payment_intent_data[shipping][address][postal_code]"]).toBe("E1C 4Z6");
    expect(s.success_url).toBe(`http://localhost:3999/order/${(await order(id)).accessToken}`);
    const minutes = (Number(s.params.expires_at) - Date.now() / 1000) / 60;
    expect(minutes).toBeGreaterThan(30);
    expect(minutes).toBeLessThan(32);
  });
});

describe("webhooks", () => {
  it("rejects missing, forged and altered signatures", async () => {
    const { id, session } = await open();
    const paid = stripe.pay(session);
    const good = FakeStripe.event("checkout.session.completed", paid, SECRET);
    expect((await post({ payload: good.payload })).status).toBe(400);
    expect((await post(FakeStripe.event("checkout.session.completed", paid, "whsec_wrong"))).status).toBe(400);
    expect((await post({ payload: good.payload.replace("30475", "1"), signature: good.signature })).status).toBe(400);
    expect((await order(id)).status).toBe("pending_payment");
  });

  it("confirms once, even when Stripe delivers the event many times at once", async () => {
    const { id, session } = await open();
    const e = FakeStripe.event("checkout.session.completed", stripe.pay(session), SECRET);
    const replies = await Promise.all([post(e), post(e), post(e)]);
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await (await post(e)).json()).toMatchObject({ duplicate: true });
    expect(await order(id)).toMatchObject({ status: "paid", stockHeld: false, needsAttention: null });
    expect((await product("xerjoff-naxos")).stockQty).toBe(0);
    expect(await db().select().from(stripeEvents).where(eq(stripeEvents.id, e.id))).toHaveLength(1);
    const events = await db().select().from(orderEvents).where(eq(orderEvents.orderId, id));
    expect(events.filter((x) => x.message.startsWith("Payment confirmed"))).toHaveLength(1);
    expect(events.some((x) => x.message.includes("NOT sent"))).toBe(true); // honest about missing email setup
  });

  it("ignores a completed session that is not paid", async () => {
    const { id, session } = await open();
    await post(FakeStripe.event("checkout.session.completed", stripe.sessions.get(session), SECRET));
    expect((await order(id)).status).toBe("pending_payment");
  });

  it("returns stock when a checkout expires, only once", async () => {
    const { id, session } = await open();
    const s = stripe.sessions.get(session);
    await post(FakeStripe.event("checkout.session.expired", s, SECRET));
    await post(FakeStripe.event("checkout.session.expired", s, SECRET));
    expect((await order(id)).status).toBe("expired");
    expect((await product("xerjoff-naxos")).stockQty).toBe(1);
  });

  it("flags an order when the amount collected differs", async () => {
    const { id, session } = await open();
    await post(FakeStripe.event("checkout.session.completed", stripe.pay(session, 100), SECRET));
    expect((await order(id)).needsAttention).toMatch(/collected \$1\.00/);
  });

  it("handles payment landing after the hold ran out", async () => {
    const { id, session } = await open();
    await O.releaseOrder(id, "test");
    expect((await product("xerjoff-naxos")).stockQty).toBe(1);
    await post(FakeStripe.event("checkout.session.completed", stripe.pay(session), SECRET));
    expect(await order(id)).toMatchObject({ status: "paid", needsAttention: null });
    expect((await product("xerjoff-naxos")).stockQty).toBe(0);

    await setStock("xerjoff-naxos", 1);
    const second = await open();
    await O.releaseOrder(second.id, "test");
    await setStock("xerjoff-naxos", 0); // sold to someone else meanwhile
    await post(FakeStripe.event("checkout.session.completed", stripe.pay(second.session), SECRET));
    expect((await order(second.id)).needsAttention).toMatch(/sold to someone else/);
    expect((await product("xerjoff-naxos")).stockQty).toBe(0);
  });

  it("records partial, then full refunds, and ignores stale ones", async () => {
    const { id, session } = await open();
    const s = stripe.pay(session);
    await post(FakeStripe.event("checkout.session.completed", s, SECRET));
    const refund = (amount_refunded: number) => post(FakeStripe.event("charge.refunded", { object: "charge", payment_intent: s.payment_intent, amount_refunded }, SECRET));
    await refund(1000);
    expect(await order(id)).toMatchObject({ status: "paid", refundedCents: 1000 });
    await refund(NAXOS);
    await refund(1000);
    expect(await order(id)).toMatchObject({ status: "refunded", refundedCents: NAXOS });
  });
});

describe("when webhooks go missing", () => {
  it("confirms from Stripe directly", async () => {
    const { id, session } = await open();
    expect(await O.reconcile(await order(id), { giveUp: false })).toBe("waiting");
    stripe.pay(session);
    expect(await O.reconcile(await order(id), { giveUp: true })).toBe("paid");
  });
  it("frees stock from abandoned checkouts", async () => {
    const { id, session } = await open();
    expect(await O.releaseStaleOrders()).toBe(0);
    await db().update(orders).set({ createdAt: new Date(Date.now() - 3600_000) }).where(eq(orders.id, id));
    expect(await O.releaseStaleOrders()).toBe(1);
    expect(stripe.sessions.get(session)!.status).toBe("expired"); // the payment page is closed first
    expect((await product("xerjoff-naxos")).stockQty).toBe(1);
  });
});

describe("stepping back from the payment page", () => {
  it("shows a shopper their own held item as available, and nobody else", async () => {
    const { quoteCart } = await import("@/lib/cart-quote");
    const { id } = await open();
    const { accessToken } = await order(id);
    const item = [{ id: (await product("xerjoff-naxos")).id, quantity: 1 }];
    expect((await quoteCart(item, "NB")).lines[0]!.state).toBe("unavailable");
    expect((await quoteCart(item, "NB", await O.heldBy(accessToken))).lines[0]).toMatchObject({ state: "ok", maxQuantity: 1 });
    expect((await O.heldBy("made-up-token")).size).toBe(0);
    await O.releaseOrder(id, "test");
    expect((await O.heldBy(accessToken)).size).toBe(0); // no double counting once released
  });
});

describe("checkout gate", () => {
  it("stays closed until every requirement is met", () => {
    expect(checkoutState(settings)).toEqual({ open: true, mode: "test" });
    expect(checkoutState(settingsSchema.parse({ checkout: { open: true } })).open).toBe(false);
    const saved = process.env.STRIPE_WEBHOOK_SECRET;
    process.env.STRIPE_WEBHOOK_SECRET = "";
    expect(checkoutState(settings)).toEqual({ open: false, mode: "none" });
    process.env.STRIPE_WEBHOOK_SECRET = saved;
    process.env.STRIPE_SECRET_KEY = "sk_live_x";
    expect(checkoutState(settings).open).toBe(false); // live also needs reviewed policies
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
  });
});
