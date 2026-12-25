import { cookies } from "next/headers";
import { quoteCart } from "@/lib/cart-quote";
import { cartRequestSchema } from "@/lib/checkout-schema";
import { json, jsonError, readJson } from "@/lib/http";
import { CHECKOUT_COOKIE, heldBy } from "@/lib/orders";
import { allow, TOO_MANY } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = await readJson(request, cartRequestSchema);
  if (!body.ok) return body.response;
  if (!(await allow("cart"))) return jsonError(TOO_MANY, 429);
  const held = await heldBy((await cookies()).get(CHECKOUT_COOKIE)?.value);
  return json(await quoteCart(body.data.items, body.data.province, held));
}
