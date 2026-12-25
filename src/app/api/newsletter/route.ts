import { z } from "zod";
import { json, jsonError, readJson } from "@/lib/http";
import { subscribe } from "@/lib/marketing";
import { allow, TOO_MANY } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

const schema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase().max(200),
  consent: z.literal(true, "Please tick the box so we have your permission to email you"),
});

export async function POST(request: Request) {
  const body = await readJson(request, schema);
  if (!body.ok) return body.response;
  if (!(await allow("form"))) return jsonError(TOO_MANY, 429);
  await subscribe(body.data.email, "website", await getSettings());
  return json({ ok: true });
}
