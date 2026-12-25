"use server";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { checked, fail, invalid, ok, text, type ActionState } from "@/lib/action";
import { audit, requireStaff } from "@/lib/auth";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { emailConfigured, siteUrl } from "@/lib/env";
import { parseDollars } from "@/lib/money";
import { fullName } from "@/lib/names";
import { CLAIMS, canAddToCart } from "@/lib/product-rules";
import { getSettings } from "@/lib/settings";
import { deleteImage, MAX_UPLOAD_BYTES, saveImage } from "@/lib/storage";

const { products, productImages, categories, stockAlerts } = schema;
const refresh = () => revalidatePath("/", "layout");
const slugify = (v: string) =>
  v.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/['’]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);

const optional = (max: number) => z.string().max(max, "That is too long").transform((v) => v || null);
const claim = (field: keyof typeof CLAIMS) => z.string().refine((v) => v in CLAIMS[field], "Choose an option");

const productSchema = z
  .object({
    brand: z.string().min(1, "Enter the brand").max(80),
    name: z.string().min(1, "Enter the product name").max(160),
    slug: z.string().max(90),
    categoryId: z.uuid("Choose a category"),
    status: z.enum(schema.PRODUCT_STATUSES),
    priceCents: z.number().int().positive("Enter a price above zero").nullable(),
    stockQty: z.number().int().min(0).max(9999).nullable(),
    size: optional(60),
    color: optional(60),
    groupKey: optional(60),
    description: z.string().max(3000),
    information: z.string().max(3000),
    authenticity: claim("authenticity"),
    authenticityNote: optional(300),
    condition: claim("condition"),
    packaging: claim("packaging"),
    seal: claim("seal"),
    includes: optional(300),
    featured: z.boolean(),
    newArrival: z.boolean(),
    exclusive: z.boolean(),
    position: z.number().int().min(0).max(9999),
  })
  .superRefine((p, ctx) => {
    if (p.status === "in_stock" && p.priceCents === null) ctx.addIssue({ code: "custom", path: ["price"], message: "An in-stock product needs a price" });
    if (p.authenticity !== "not_stated" && !p.authenticityNote)
      ctx.addIssue({ code: "custom", path: ["authenticityNote"], message: "Say how it was checked, or by whom. Shoppers see this next to the claim." });
  });

export async function saveProduct(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  let priceCents: number | null;
  try {
    priceCents = parseDollars(text(form, "price"));
  } catch (e) {
    return fail((e as Error).message, { price: (e as Error).message });
  }
  const stockText = text(form, "stockQty");
  if (stockText && !/^\d{1,4}$/.test(stockText)) return fail("Enter stock as a whole number.", { stockQty: "Enter a whole number, or leave blank" });

  const get = (k: string) => text(form, k);
  const parsed = productSchema.safeParse({
    brand: get("brand"), name: get("name"), slug: get("slug"), categoryId: get("categoryId"), status: get("status"),
    priceCents, stockQty: stockText ? Number(stockText) : null,
    size: get("size"), color: get("color"), groupKey: slugify(get("groupKey")),
    description: get("description"), information: get("information"),
    authenticity: get("authenticity"), authenticityNote: get("authenticityNote"),
    condition: get("condition"), packaging: get("packaging"), seal: get("seal"), includes: get("includes"),
    featured: checked(form, "featured"), newArrival: checked(form, "newArrival"), exclusive: checked(form, "exclusive"),
    position: Number(get("position") || 0),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { stockQty, ...data } = parsed.data;
  const slug = slugify(data.slug || fullName(data.brand, data.name));
  if (!slug) return fail("Enter a web address using letters or numbers.", { slug: "Use letters or numbers" });

  const id = get("id");
  const [clash] = await db().select({ id: products.id }).from(products).where(eq(products.slug, slug));
  if (clash && clash.id !== id) return fail("Another product already uses that web address.", { slug: "Already in use" });

  if (!id) {
    const [created] = await db().insert(products).values({ ...data, slug, stockQty }).returning({ id: products.id });
    await audit(staff, "Added a product", fullName(data.brand, data.name));
    refresh();
    redirect(`/admin/products/${created!.id}?created=1`);
  }

  // Orders change stock while this form is open. Only overwrite the count the editor saw.
  const seen = get("stockSeen") === "" ? null : Number(get("stockSeen"));
  const result = await db().transaction(async (tx) => {
    const [current] = await tx.select({ stockQty: products.stockQty }).from(products).where(eq(products.id, id)).for("update");
    if (!current) return { error: "That product no longer exists." };
    if (stockQty !== seen && current.stockQty !== seen) return { error: `Stock changed to ${current.stockQty ?? "uncounted"} while you were editing. Reload and try again.` };
    await tx
      .update(products)
      .set({ ...data, slug, updatedAt: new Date(), ...(stockQty !== seen && { stockQty }) })
      .where(eq(products.id, id));
    return {};
  });
  if (result.error) return fail(result.error);
  await audit(staff, "Edited a product", fullName(data.brand, data.name));
  refresh();
  return ok("Saved. The store is up to date.");
}

export async function deleteProduct(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  const id = z.uuid().parse(text(form, "id"));
  if (!checked(form, "confirm")) return fail("Tick the box to confirm.");
  const images = await db().select().from(productImages).where(eq(productImages.productId, id));
  const [gone] = await db().delete(products).where(eq(products.id, id)).returning();
  if (gone) {
    await Promise.allSettled(images.map((i) => (i.storageKey ? deleteImage(i.storageKey) : null)));
    await audit(staff, "Deleted a product", fullName(gone.brand, gone.name));
    refresh();
  }
  redirect("/admin/products");
}

export async function uploadImage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  const productId = z.uuid().parse(text(form, "productId"));
  const file = form.get("file");
  const alt = text(form, "alt");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a picture first.");
  if (file.size > MAX_UPLOAD_BYTES) return fail("That picture is larger than 4 MB.");
  if (!alt || alt.length > 200) return fail("Describe the picture for shoppers who cannot see it.", { alt: "Add a short description" });
  if (!checked(form, "rights")) return fail("Confirm that you may use this picture.", { rights: "Only upload pictures you own or have permission to use" });

  const [product] = await db().select().from(products).where(eq(products.id, productId));
  if (!product) return fail("That product no longer exists.");
  let saved: Awaited<ReturnType<typeof saveImage>>;
  try {
    saved = await saveImage(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    return fail(e instanceof Error && /storage/i.test(e.message) ? e.message : "That file could not be read as a picture. Use JPEG, PNG or WebP.");
  }
  const isIllustration = checked(form, "isIllustration");
  const removed = await db().transaction(async (tx) => {
    const existing = await tx.select().from(productImages).where(eq(productImages.productId, productId)).orderBy(asc(productImages.position));
    // The first real photograph replaces the stand-in artwork.
    const standIns = isIllustration ? [] : existing.filter((i) => i.isIllustration);
    if (standIns.length > 0) await tx.delete(productImages).where(inArray(productImages.id, standIns.map((i) => i.id)));
    const last = Math.max(-1, ...existing.filter((i) => !standIns.includes(i)).map((i) => i.position));
    await tx.insert(productImages).values({ productId, url: saved.url, storageKey: saved.key, alt, width: saved.width, height: saved.height, position: last + 1, isIllustration });
    return standIns;
  });
  await Promise.allSettled(removed.map((i) => (i.storageKey ? deleteImage(i.storageKey) : null)));
  await audit(staff, "Uploaded a picture", fullName(product.brand, product.name));
  refresh();
  return ok(removed.length > 0 ? "Uploaded. It replaced the stand-in illustration." : "Uploaded.");
}

export async function changeImage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  const id = z.uuid().parse(text(form, "id"));
  const [image] = await db().select().from(productImages).where(eq(productImages.id, id));
  if (!image) return fail("That picture no longer exists.");
  if (text(form, "do") === "delete") {
    await db().delete(productImages).where(eq(productImages.id, id));
    if (image.storageKey) await deleteImage(image.storageKey).catch(() => {});
    await audit(staff, "Removed a picture", image.alt);
    refresh();
    return ok("Picture removed.");
  }
  // "Make first": everything else keeps its order behind it.
  const all = await db().select().from(productImages).where(eq(productImages.productId, image.productId)).orderBy(asc(productImages.position));
  const order = [image, ...all.filter((i) => i.id !== id)];
  await db().transaction(async (tx) => {
    for (const [position, i] of order.entries()) await tx.update(productImages).set({ position }).where(eq(productImages.id, i.id));
  });
  refresh();
  return ok("That is now the main picture.");
}

export async function saveCategory(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  const name = text(form, "name");
  if (!name || name.length > 60) return fail("Enter a category name.", { name: "Enter a name" });
  const data = { name, description: text(form, "description").slice(0, 300), position: Number(text(form, "position")) || 0, requiresSize: checked(form, "requiresSize") };
  const id = text(form, "id");
  if (id && text(form, "do") === "delete") {
    const [used] = await db().select({ id: products.id }).from(products).where(eq(products.categoryId, id)).limit(1);
    if (used) return fail("Move or delete the products in this category first.");
    await db().delete(categories).where(eq(categories.id, id));
    await audit(staff, "Deleted a category", name);
  } else if (id) {
    await db().update(categories).set(data).where(eq(categories.id, id));
    await audit(staff, "Edited a category", name);
  } else {
    const slug = slugify(name);
    const reserved = ["new-arrivals", "coming-soon", "exclusive"];
    const added = !slug || reserved.includes(slug) ? [] : await db().insert(categories).values({ ...data, slug }).onConflictDoNothing().returning({ id: categories.id });
    if (added.length === 0) return fail("That name is already in use.", { name: "Choose another name" });
    await audit(staff, "Added a category", name);
  }
  refresh();
  return ok("Saved.");
}

export async function sendStockAlerts(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("products");
  const id = z.uuid().parse(text(form, "id"));
  const [product] = await db().select().from(products).where(eq(products.id, id));
  if (!product) return fail("That product no longer exists.");
  if (!canAddToCart({ ...product, requiresSize: false })) return fail("Mark the product in stock, with a price, before writing to people.");
  if (!emailConfigured()) return fail("Email is not set up yet, so nothing was sent.");
  const settings = await getSettings();
  if (!settings.business.address || !settings.business.email) return fail("Add your mailing address and contact email in Settings first. Canadian law requires them in these emails.");
  const waiting = await db().select().from(stockAlerts).where(and(eq(stockAlerts.productId, id), isNull(stockAlerts.notifiedAt))).limit(80);
  const title = fullName(product.brand, product.name);
  let sent = 0;
  for (const alert of waiting) {
    const unsubscribeUrl = `${siteUrl()}/unsubscribe?token=${alert.unsubscribeToken}`;
    const result = await sendEmail({
      to: alert.email,
      subject: `${title} is available`,
      unsubscribeUrl,
      replyTo: settings.business.email,
      html: emailLayout(
        settings,
        `<h1 style="font-weight:400;font-size:24px;margin:0 0 16px">${escapeHtml(title)} is available</h1><p style="font-size:14px;line-height:1.7">You asked us to write once when this item became available. We have not set one aside, so it is first come, first served.</p><p style="font-size:14px"><a href="${siteUrl()}/products/${product.slug}" style="color:#0c0c0d">View the item</a></p>`,
        unsubscribeUrl,
      ),
    });
    if (!result.sent) break;
    await db().update(stockAlerts).set({ notifiedAt: new Date() }).where(eq(stockAlerts.id, alert.id));
    sent += 1;
  }
  await audit(staff, "Sent availability emails", `${title}: ${sent} of ${waiting.length}`);
  revalidatePath("/admin", "layout");
  return sent === waiting.length ? ok(`Sent ${sent} ${sent === 1 ? "email" : "emails"}.`) : fail(`Sent ${sent} of ${waiting.length}. The email service stopped accepting messages, so try again later.`);
}
