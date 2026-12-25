"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { checked, fail, invalid, ok, text, type ActionState } from "@/lib/action";
import { audit, requireStaff } from "@/lib/auth";
import { parseDollars } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { settingsSchema, type Settings } from "@/lib/settings-schema";
import { MAX_UPLOAD_BYTES, saveImage } from "@/lib/storage";

const refresh = () => revalidatePath("/", "layout");
const orNull = (v: string) => v || null;

async function write(next: Settings): Promise<ActionState> {
  const parsed = settingsSchema.safeParse(next);
  if (!parsed.success) return invalid(parsed.error);
  await db()
    .insert(schema.settings)
    .values({ id: "site", data: parsed.data })
    .onConflictDoUpdate({ target: schema.settings.id, set: { data: parsed.data, updatedAt: new Date() } });
  refresh();
  return null;
}

export async function saveContent(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("content");
  const s = structuredClone(await getSettings());
  const get = (k: string) => text(form, k);
  s.announcement.text = get("announcement");
  s.hero = { ...s.hero, headline: get("headline"), text: get("heroText"), ctaLabel: get("ctaLabel"), ctaHref: get("ctaHref") };
  for (const key of ["exclusive", "comingSoon", "intro", "newsletter"] as const) s.sections[key] = { title: get(`${key}Title`), body: get(`${key}Body`) };
  s.sections.returnsNote = get("returnsNote");
  const error = await write(s);
  if (error) return error;
  await audit(staff, "Edited homepage content");
  return ok("Saved. The homepage is up to date.");
}

export async function saveBanner(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("content");
  const s = structuredClone(await getSettings());
  const slot = text(form, "slot") === "mobile" ? "mobileImageUrl" : "imageUrl";
  if (text(form, "do") === "reset") {
    s.hero[slot] = settingsSchema.parse({}).hero[slot];
  } else {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return fail("Choose a picture first.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("That picture is larger than 4 MB.");
    if (!checked(form, "rights")) return fail("Confirm that you may use this picture.", { rights: "Only upload pictures you own or have permission to use" });
    try {
      s.hero[slot] = (await saveImage(Buffer.from(await file.arrayBuffer()))).url;
    } catch (e) {
      return fail(e instanceof Error && /storage/i.test(e.message) ? e.message : "That file could not be read as a picture.");
    }
  }
  const error = await write(s);
  if (error) return error;
  await audit(staff, "Changed the homepage banner");
  return ok("Banner updated.");
}

export async function savePage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("content");
  const parsed = z
    .object({ title: z.string().min(1, "Enter a title").max(120), summary: z.string().max(200), body: z.string().min(20, "This page is almost empty").max(40_000) })
    .safeParse({ title: text(form, "title"), summary: text(form, "summary"), body: text(form, "body").replace(/\r\n/g, "\n") });
  if (!parsed.success) return invalid(parsed.error);
  const slug = text(form, "slug");
  const [page] = await db().update(schema.pages).set({ ...parsed.data, updatedAt: new Date() }).where(eq(schema.pages.slug, slug)).returning();
  if (!page) return fail("That page no longer exists.");
  await audit(staff, "Edited a page", page.title);
  refresh();
  return ok("Saved. The page is live.");
}

/** One action per settings card, so saving one never disturbs another. */
export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("settings");
  const s = structuredClone(await getSettings());
  const get = (k: string) => text(form, k);
  const card = get("card");
  try {
    switch (card) {
      case "brand":
        s.brand = { name: get("name"), tagline: get("tagline"), description: get("description"), instagramUrl: orNull(get("instagramUrl")) };
        break;
      case "business":
        s.business = {
          legalName: orNull(get("legalName")), email: orNull(get("email")), phone: orNull(get("phone")),
          address: orNull(get("address")), hours: orNull(get("hours")), responseTime: orNull(get("responseTime")),
        };
        break;
      case "shipping":
        s.shipping = {
          flatCents: parseDollars(get("flat")), territoriesCents: parseDollars(get("territories")), freeOverCents: parseDollars(get("freeOver")) || null,
          dispatchEstimate: orNull(get("dispatchEstimate")), deliveryEstimate: orNull(get("deliveryEstimate")),
        };
        break;
      case "tax":
        s.tax = { status: get("status") as Settings["tax"]["status"], gstHstNumber: orNull(get("gstHstNumber")) };
        if (s.tax.status === "registered" && !s.tax.gstHstNumber) return fail("Add your GST/HST registration number.", { gstHstNumber: "Required when you are registered" });
        break;
      case "checkout":
        s.checkout = { open: checked(form, "open"), policiesReviewed: checked(form, "policiesReviewed") };
        break;
      default:
        return fail("Unknown section.");
    }
  } catch (e) {
    return fail((e as Error).message);
  }
  const error = await write(s);
  if (error) return error;
  await audit(staff, "Changed settings", card);
  return ok("Saved.");
}
