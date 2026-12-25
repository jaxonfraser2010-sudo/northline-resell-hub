import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { db, schema } from "@/db";
import { checkoutRequestSchema } from "@/lib/checkout-schema";
import { json, jsonError, readJson } from "@/lib/http";
import { subscribe } from "@/lib/marketing";
import { CHECKOUT_COOKIE, CheckoutError, createPendingOrder, openPayment, reconcile, releaseOrder, releaseStaleOrders } from "@/lib/orders";
import { allow, TOO_MANY } from "@/lib/rate-limit";
import { checkoutState } from "@/lib/readiness";
import { getSettings } from "@/lib/settings";

export async function POST(request: Request) {
  const body = await readJson(request, checkoutRequestSchema);
  if (!body.ok) return body.response;
  if (!(await allow("checkout"))) return jsonError(TOO_MANY, 429);

  const settings = await getSettings();
  if (!checkoutState(settings).open) return jsonError("Checkout is not open yet. No payment has been taken.", 503);

  // One shopper holds stock for one checkout at a time.
  const jar = await cookies();
  const previous = jar.get(CHECKOUT_COOKIE)?.value;
  if (previous) {
    const [order] = await db().select().from(schema.orders).where(eq(schema.orders.accessToken, previous));
    if (order?.status === "pending_payment") {
      const outcome = await reconcile(order, { giveUp: true }).catch(() => "waiting" as const);
      if (outcome === "paid") return json({ url: `/order/${order.accessToken}` });
    }
  }

  const attempt = () => createPendingOrder(body.data, settings);
  let created: Awaited<ReturnType<typeof createPendingOrder>>;
  try {
    created = await attempt().catch(async (error) => {
      // Stock may be tied up in checkouts that were abandoned. Free those and try once more.
      if (error instanceof CheckoutError && error.code === "stock" && (await releaseStaleOrders()) > 0) return attempt();
      throw error;
    });
  } catch (error) {
    if (error instanceof CheckoutError) return jsonError(error.message, 409, { code: error.code });
    console.error("Could not create order", error);
    return jsonError("Something went wrong on our side. No payment has been taken.", 500);
  }

  const { order, items } = created;
  try {
    const url = await openPayment(order, items);
    jar.set(CHECKOUT_COOKIE, order.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api",
      maxAge: 60 * 60,
    });
    if (body.data.marketingConsent) await subscribe(order.email, "checkout", settings);
    revalidatePath("/", "layout");
    return json({ url });
  } catch (error) {
    console.error("Could not open Stripe Checkout", error instanceof Error ? error.message : error);
    await releaseOrder(order.id, "The payment page could not be opened. Stock returned.", "cancelled");
    return jsonError("We could not reach our payment provider. No payment has been taken. Please try again.", 502, { code: "payment" });
  }
}
