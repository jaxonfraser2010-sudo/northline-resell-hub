/**
 * Fills an EMPTY store with the starting catalogue and policies. Anything that already
 * exists is left exactly as it is, so this is safe to run on every deployment.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { CATEGORIES, PRODUCTS } from "../src/content/catalog";
import { POLICY_PAGES } from "../src/content/policies";
import { connect } from "../src/db/connection";
import * as schema from "../src/db/schema";
import { defaultSettings } from "../src/lib/settings-schema";

async function main() {
  const sql = connect("direct", 1);
  const db = drizzle(sql, { schema });
  try {
    await db.transaction(async (tx) => {
      await tx.insert(schema.settings).values({ id: "site", data: defaultSettings() }).onConflictDoNothing();
      await tx.insert(schema.pages).values(POLICY_PAGES.map((p) => ({ ...p }))).onConflictDoNothing();

      const existing = await tx.select({ id: schema.categories.id }).from(schema.categories).limit(1);
      if (existing.length > 0) {
        console.log("Catalogue already present. Nothing changed.");
        return;
      }
      const cats = await tx
        .insert(schema.categories)
        .values(CATEGORIES.map((c, position) => ({ ...c, position })))
        .returning();
      const categoryId = new Map(cats.map((c) => [c.slug, c.id]));

      for (const [position, p] of PRODUCTS.entries()) {
        const { category, image, imageCount, imageAlt, ...fields } = p;
        const [row] = await tx
          .insert(schema.products)
          .values({ ...fields, position, categoryId: categoryId.get(category)! })
          .returning({ id: schema.products.id });
        await tx.insert(schema.productImages).values(
          Array.from({ length: imageCount }, (_, i) => ({
            productId: row!.id,
            url: `/images/products/${image}${i ? `-${i + 1}` : ""}.jpg`,
            alt: `Illustration: ${imageAlt}${i ? ", close view" : ""}`,
            width: 1000,
            height: 1250,
            position: i,
            isIllustration: true,
          })),
        );
      }
      console.log(`Added ${PRODUCTS.length} products, ${CATEGORIES.length} categories and ${POLICY_PAGES.length} pages.`);
    });
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Seeding failed:", error.message);
  process.exit(1);
});
