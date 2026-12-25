import { z } from "zod";

const optional = (max: number) => z.string().trim().max(max).nullable().default(null);
const href = z
  .string()
  .trim()
  .max(300)
  .regex(/^(\/(?!\/)|https:\/\/)/, "Use a path like /shop or a full https:// address");
const optionalUrl = z.url({ protocol: /^https$/ }).max(300).nullable().default(null);
const cents = z.number().int().min(0).max(100_000).nullable().default(null);
const block = (title: string, body: string) =>
  z.object({ title: z.string().trim().max(120).default(title), body: z.string().trim().max(900).default(body) }).prefault({});

/**
 * Everything the owner can change without touching code. A null contact, shipping or
 * tax value means "not provided yet": the storefront says so and checkout stays closed.
 */
export const settingsSchema = z.object({
  brand: z
    .object({
      name: z.string().trim().min(1).max(40).default("Northline"),
      tagline: z.string().trim().max(120).default("Designer fragrance and accessories, resold independently"),
      description: z
        .string()
        .trim()
        .max(200)
        .default("A curated selection of designer fragrances and premium accessories, from an independent Canadian reseller."),
      instagramUrl: optionalUrl,
    })
    .prefault({}),
  announcement: z
    .object({ text: z.string().trim().max(140).default("Prices in Canadian dollars. Shipping within Canada.") })
    .prefault({}),
  hero: z
    .object({
      headline: z.string().trim().min(1).max(80).default("THE NEXT STANDARD IN LUXURY."),
      text: z.string().trim().max(240).default("Discover a curated selection of designer fragrances and premium accessories."),
      ctaLabel: z.string().trim().min(1).max(30).default("Shop now"),
      ctaHref: href.default("/shop"),
      imageUrl: z.string().max(500).default("/images/hero.jpg"),
      mobileImageUrl: z.string().max(500).default("/images/hero-portrait.jpg"),
    })
    .prefault({}),
  sections: z
    .object({
      exclusive: block(
        "The exclusive collection",
        "The pieces we chase hardest. Sought-after releases, chosen one at a time and listed here first.",
      ),
      comingSoon: block("Coming soon", "On our list and not yet in our hands. Leave your email and we will write to you once, when a piece arrives."),
      intro: block(
        "Chosen, not stocked",
        "We are a small, independent resale house in New Brunswick. We buy selectively, describe each piece plainly, and tell you what we have confirmed about it and what we have not.",
      ),
      returnsNote: z
        .string()
        .trim()
        .max(400)
        .default(
          "Unopened, unused fragrance and unworn accessories can be returned within 14 days of delivery. If something is wrong with your order, we put it right at our cost.",
        ),
      newsletter: block("First to know", "New arrivals and restocks, by email. Leave whenever you like."),
    })
    .prefault({}),
  business: z
    .object({
      legalName: optional(120),
      email: z.email().max(200).nullable().default(null),
      phone: optional(40),
      address: optional(300),
      hours: optional(200),
      responseTime: optional(120),
    })
    .prefault({}),
  shipping: z
    .object({
      flatCents: cents,
      territoriesCents: cents,
      freeOverCents: z.number().int().min(1).max(1_000_000).nullable().default(null),
      dispatchEstimate: optional(120),
      deliveryEstimate: optional(160),
    })
    .prefault({}),
  tax: z
    .object({
      status: z.enum(["undecided", "not_registered", "registered"]).default("undecided"),
      gstHstNumber: optional(30),
    })
    .prefault({}),
  checkout: z
    .object({
      open: z.boolean().default(false),
      policiesReviewed: z.boolean().default(false),
    })
    .prefault({}),
});

export type Settings = z.infer<typeof settingsSchema>;
export const defaultSettings = (): Settings => settingsSchema.parse({});

/** Values a policy page can reference as {{token}}, so contact details live in one place. */
export function fillTokens(text: string, s: Settings): string {
  const missing = (label: string) => `[${label} to be added]`;
  const money = (c: number) => `$${(c / 100).toFixed(2)} CAD`;
  const { business: b, shipping: sh, tax } = s;
  const rates =
    sh.flatCents === null
      ? missing("Shipping rate")
      : [
          `${sh.flatCents === 0 ? "Free" : money(sh.flatCents)} per order within Canada`,
          sh.territoriesCents !== null ? `${money(sh.territoriesCents)} to Yukon, the Northwest Territories and Nunavut` : null,
          sh.freeOverCents !== null ? `free on orders over ${money(sh.freeOverCents)}` : null,
        ]
          .filter(Boolean)
          .join("; ");
  const taxText = {
    undecided: missing("Sales tax status"),
    not_registered: "We are not currently registered to collect GST/HST, so no sales tax is added to your order.",
    registered: `We collect GST/HST at the rate for the province your order is delivered to. Our registration number is ${tax.gstHstNumber || missing("GST/HST number")}.`,
  }[tax.status];
  const map: Record<string, string> = {
    brand: s.brand.name,
    legal_name: b.legalName || missing("Legal business name"),
    email: b.email || missing("Contact email"),
    phone: b.phone || missing("Phone number"),
    address: b.address || missing("Mailing address"),
    response_time: b.responseTime || missing("Response time"),
    shipping_rates: rates,
    dispatch: sh.dispatchEstimate || missing("Dispatch time"),
    delivery: sh.deliveryEstimate || missing("Delivery estimate"),
    tax: taxText,
  };
  return text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => map[key] ?? whole);
}
