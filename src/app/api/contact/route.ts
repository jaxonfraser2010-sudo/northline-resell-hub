import { z } from "zod";
import { db, schema } from "@/db";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { json, jsonError, readJson } from "@/lib/http";
import { allow, TOO_MANY } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

const contactSchema = z.object({
  kind: z.enum(["general", "order"]),
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.email("Enter a valid email address").trim().toLowerCase().max(200),
  orderNumber: z.string().trim().max(20).default(""),
  topic: z.string().trim().min(1, "Choose a topic").max(80),
  body: z.string().trim().min(10, "Please add a little more detail").max(4000, "Please keep this under 4,000 characters"),
  /** Hidden from people. Only automated form-fillers complete it. */
  website: z.string().max(200).default(""),
});

export async function POST(request: Request) {
  const body = await readJson(request, contactSchema);
  if (!body.ok) return body.response;
  const { website, orderNumber, ...message } = body.data;
  if (message.kind === "order" && !orderNumber) {
    return jsonError("Enter your order number", 422, { fields: { orderNumber: "Enter your order number" } });
  }
  if (!(await allow("form"))) return jsonError(TOO_MANY, 429);
  if (website) return json({ ok: true });

  await db().insert(schema.messages).values({ ...message, orderNumber: orderNumber || null });
  const settings = await getSettings();
  if (settings.business.email) {
    await sendEmail({
      to: settings.business.email,
      replyTo: message.email,
      subject: `Message from ${message.name}: ${message.topic}`,
      html: emailLayout(
        settings,
        `<p style="font-size:14px"><strong>${escapeHtml(message.name)}</strong> (${escapeHtml(message.email)})${orderNumber ? `<br>Order ${escapeHtml(orderNumber)}` : ""}</p><p style="font-size:14px;line-height:1.7;white-space:pre-wrap">${escapeHtml(message.body)}</p>`,
      ),
    });
  }
  return json({ ok: true });
}
