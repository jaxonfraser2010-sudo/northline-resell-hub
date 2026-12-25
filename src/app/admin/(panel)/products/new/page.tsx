import { asc } from "drizzle-orm";
import { ProductForm } from "@/components/admin/product-form";
import { PageHead } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireStaff("products");
  const categories = await db().select().from(schema.categories).orderBy(asc(schema.categories.position));
  return (
    <>
      <PageHead title="Add product" back={{ href: "/admin/products", label: "Products" }} />
      <p className="mb-6 text-sm text-graphite">Save it first, then add pictures.</p>
      <ProductForm categories={categories} />
    </>
  );
}
