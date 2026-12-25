import { z } from "zod";
import { getCatalog } from "@/lib/catalog";
import { json, jsonError, readJson } from "@/lib/http";
import { requestStockAlert } from "@/lib/marketing";
import { availability } from "@/lib/product-rules";
import { allow, TOO_MANY } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

const schema = z.object({
  productId: z.uuid(),
  email: z.email("Enter a valid email address").trim().toLowerCase().max(200),
  consent: z.literal(true, "Please tick the box so we have your permission to email you"),
});

export async function POST(request: Request) {
  const body = await readJson(request, schema);
  if (!body.ok) return body.response;
  if (!(await allow("form"))) return jsonError(TOO_MANY, 429);
  const product = (await getCatalog()).find((p) => p.id === body.data.productId);
  if (!product) return jsonError("That item is no longer listed.", 404);
  if (availability(product) === "in_stock") return jsonError("Good news: this item is available now.", 409);
  await requestStockAlert(product.id, body.data.email, await getSettings());
  return json({ ok: true });
}
