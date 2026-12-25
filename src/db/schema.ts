import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Everything lives in a private schema, not `public`. Supabase exposes `public`
 * through its browser-facing API; keeping customer data out of it (and enabling row
 * level security in the migration) means only this server can read these tables.
 */
export const shop = pgSchema("shop");

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const settings = shop.table("settings", {
  id: text("id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: updatedAt(),
});

export const pages = shop.table("pages", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull(),
  updatedAt: updatedAt(),
});

export const categories = shop.table("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  position: integer("position").notNull().default(0),
  /** When true, a listing cannot be bought until its size has been filled in. */
  requiresSize: boolean("requires_size").notNull().default(false),
});

export const PRODUCT_STATUSES = ["draft", "in_stock", "out_of_stock", "coming_soon"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const products = shop.table(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    brand: text("brand").notNull(),
    name: text("name").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    description: text("description").notNull().default(""),
    information: text("information").notNull().default(""),
    /** Null means "no price announced". Always Canadian cents. */
    priceCents: integer("price_cents"),
    status: text("status").$type<ProductStatus>().notNull().default("draft"),
    /** Null means the owner has not counted stock yet. Such items cannot be paid for. */
    stockQty: integer("stock_qty"),
    size: text("size"),
    color: text("color"),
    /** Listings that share a group link to each other as colour options. */
    groupKey: text("group_key"),

    // Claims about the item. "not_stated" is the default and is shown as unconfirmed.
    authenticity: text("authenticity").notNull().default("not_stated"),
    authenticityNote: text("authenticity_note"),
    condition: text("condition").notNull().default("not_stated"),
    packaging: text("packaging").notNull().default("not_stated"),
    seal: text("seal").notNull().default("not_stated"),
    includes: text("includes"),

    featured: boolean("featured").notNull().default(false),
    newArrival: boolean("new_arrival").notNull().default(false),
    exclusive: boolean("exclusive").notNull().default(false),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_status_idx").on(t.status),
    index("products_category_idx").on(t.categoryId),
    check("products_price_positive", sql`${t.priceCents} is null or ${t.priceCents} > 0`),
    check("products_stock_not_negative", sql`${t.stockQty} is null or ${t.stockQty} >= 0`),
    check("products_status_valid", sql`${t.status} in ('draft','in_stock','out_of_stock','coming_soon')`),
  ],
);

export const productImages = shop.table(
  "product_images",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    alt: text("alt").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    position: integer("position").notNull().default(0),
    /** True for stand-in artwork, which the storefront labels as an illustration. */
    isIllustration: boolean("is_illustration").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("product_images_product_idx").on(t.productId, t.position)],
);

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
  "expired",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orderNumberSeq = shop.sequence("order_number_seq", { startWith: 1001 });

export const orders = shop.table(
  "orders",
  {
    id: id(),
    number: integer("number")
      .notNull()
      .unique()
      .default(sql`nextval('shop.order_number_seq')`),
    /** Unguessable token used in the customer's confirmation link. */
    accessToken: text("access_token").notNull().unique(),
    status: text("status").$type<OrderStatus>().notNull().default("pending_payment"),
    /** False for Stripe test-mode orders, which move no money. */
    livemode: boolean("livemode").notNull(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    line1: text("line1").notNull(),
    line2: text("line2"),
    city: text("city").notNull(),
    province: text("province").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("CA"),
    currency: text("currency").notNull().default("cad"),
    subtotalCents: integer("subtotal_cents").notNull(),
    shippingCents: integer("shipping_cents").notNull(),
    taxCents: integer("tax_cents").notNull(),
    taxLabel: text("tax_label").notNull(),
    totalCents: integer("total_cents").notNull(),
    refundedCents: integer("refunded_cents").notNull().default(0),
    stripeSessionId: text("stripe_session_id").unique(),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    stockHeld: boolean("stock_held").notNull().default(false),
    needsAttention: text("needs_attention"),
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_status_idx").on(t.status, t.createdAt), index("orders_payment_intent_idx").on(t.stripePaymentIntentId)],
);

export const orderItems = shop.table(
  "order_items",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    // Copied at purchase time so later edits never rewrite a past order.
    brand: text("brand").notNull(),
    name: text("name").notNull(),
    size: text("size"),
    color: text("color"),
    imageUrl: text("image_url"),
    unitCents: integer("unit_cents").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), check("order_items_quantity_positive", sql`${t.quantity} > 0`)],
);

export const orderEvents = shop.table(
  "order_events",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    actor: text("actor").notNull().default("system"),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId, t.createdAt)],
);

/** Processed webhook ids, so a redelivered event is never applied twice. */
export const stripeEvents = shop.table("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: createdAt(),
});

export const subscribers = shop.table("subscribers", {
  id: id(),
  email: text("email").notNull().unique(),
  source: text("source").notNull(),
  // CASL puts the burden of proving consent on the sender, so keep the wording shown.
  consentText: text("consent_text").notNull(),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

export const stockAlerts = shop.table(
  "stock_alerts",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    consentText: text("consent_text").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    unsubscribeToken: text("unsubscribe_token").notNull().unique(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("stock_alerts_product_email_idx").on(t.productId, t.email)],
);

export const messages = shop.table(
  "messages",
  {
    id: id(),
    kind: text("kind").notNull(), // general | order
    name: text("name").notNull(),
    email: text("email").notNull(),
    orderNumber: text("order_number"),
    topic: text("topic").notNull(),
    body: text("body").notNull(),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("messages_created_idx").on(t.createdAt)],
);

export const ROLES = ["owner", "manager", "fulfilment"] as const;
export type Role = (typeof ROLES)[number];

export const adminUsers = shop.table("admin_users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").$type<Role>().notNull(),
  passwordHash: text("password_hash").notNull(),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const adminSessions = shop.table(
  "admin_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("admin_sessions_user_idx").on(t.userId)],
);

export const auditLog = shop.table(
  "audit_log",
  {
    id: id(),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    detail: text("detail").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt)],
);

export const rateLimits = shop.table(
  "rate_limits",
  {
    bucket: text("bucket").notNull(),
    subject: text("subject").notNull(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.bucket, t.subject] })],
);

export type Product = typeof products.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type Page = typeof pages.$inferSelect;
