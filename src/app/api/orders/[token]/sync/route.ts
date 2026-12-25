import { revalidatePath } from "next/cache";
import { json, jsonError, sameOrigin } from "@/lib/http";
import { getOrderByToken, reconcile } from "@/lib/orders";
import { allow, TOO_MANY } from "@/lib/rate-limit";

/** The confirmation page calls this if the customer returns before Stripe's webhook does. */
export async function POST(request: Request, { params }: RouteContext<"/api/orders/[token]/sync">) {
  if (!sameOrigin(request)) return jsonError("Request refused.", 403);
  if (!(await allow("order"))) return jsonError(TOO_MANY, 429);
  const found = await getOrderByToken((await params).token);
  if (!found) return jsonError("Order not found.", 404);
  try {
    const outcome = await reconcile(found.order, { giveUp: false });
    if (outcome === "paid") revalidatePath("/", "layout");
    return json({ outcome });
  } catch {
    return json({ outcome: "waiting" });
  }
}
