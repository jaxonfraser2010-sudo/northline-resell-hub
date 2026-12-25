import { z } from "zod";
import { PROVINCE_CODES, type Province } from "./pricing";

const POSTAL: Record<string, Province[]> = {
  A: ["NL"], B: ["NS"], C: ["PE"], E: ["NB"], G: ["QC"], H: ["QC"], J: ["QC"], K: ["ON"], L: ["ON"], M: ["ON"],
  N: ["ON"], P: ["ON"], R: ["MB"], S: ["SK"], T: ["AB"], V: ["BC"], X: ["NT", "NU"], Y: ["YT"],
};

export const cartItemsSchema = z
  .array(z.object({ id: z.uuid(), quantity: z.number().int().min(1).max(99) }))
  .max(20)
  .refine((items) => new Set(items.map((i) => i.id)).size === items.length, "Duplicate items");

export const cartRequestSchema = z.object({
  items: cartItemsSchema,
  province: z.enum(PROVINCE_CODES).nullable().default(null),
});

const line = (label: string, max: number) =>
  z.string().trim().min(1, `Enter your ${label}`).max(max, `That ${label} is too long`).regex(/^[^\p{Cc}]*$/u, "Remove unusual characters");

export const addressSchema = z
  .object({
    email: z.email("Enter a valid email address").trim().toLowerCase().max(200),
    fullName: line("full name", 120),
    phone: z
      .string()
      .trim()
      .max(30)
      .regex(/^$|^[+()\d\s.-]{7,30}$/, "Enter a valid phone number, or leave this blank")
      .default(""),
    line1: line("street address", 160),
    line2: z.string().trim().max(160).regex(/^[^\p{Cc}]*$/u, "Remove unusual characters").default(""),
    city: line("city", 100),
    province: z.enum(PROVINCE_CODES, "Choose a province or territory"),
    postalCode: z
      .string()
      .transform((v) => v.toUpperCase().replace(/[\s-]/g, ""))
      .pipe(z.string().regex(/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/, "Enter a Canadian postal code, such as E1C 4Z6"))
      .transform((v) => `${v.slice(0, 3)} ${v.slice(3)}`),
  })
  .superRefine((v, ctx) => {
    // Tax depends on the province, so the postal code has to agree with it.
    if (!POSTAL[v.postalCode[0]!]?.includes(v.province)) {
      ctx.addIssue({ code: "custom", path: ["postalCode"], message: "This postal code is not in the province you chose" });
    }
  });

export const checkoutRequestSchema = z.object({
  items: cartItemsSchema.min(1, "Your bag is empty"),
  address: addressSchema,
  acceptTerms: z.literal(true, "Please confirm you agree to the terms before paying"),
  marketingConsent: z.boolean().default(false),
  /** The total the shopper saw. If it no longer matches, they are shown the new one first. */
  expectedTotalCents: z.number().int().min(0),
});

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
export type Address = z.infer<typeof addressSchema>;
