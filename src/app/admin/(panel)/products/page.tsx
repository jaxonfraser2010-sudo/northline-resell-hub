import { asc, eq } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { ActionForm, Area, Check, Input } from "@/components/admin/action-form";
import { Card, PageHead, PRODUCT_STATUS, Tag } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { formatAmount } from "@/lib/money";
import { fullName } from "@/lib/names";
import { missingFacts } from "@/lib/product-rules";
import { saveCategory } from "../../actions/products";

export const metadata = { title: "Products" };

export default async function ProductsPage() {
  await requireStaff("products");
  const { products, categories, productImages } = schema;
  const [rows, cats, images] = await Promise.all([
    db().select().from(products).innerJoin(categories, eq(products.categoryId, categories.id)).orderBy(asc(products.position), asc(products.createdAt)),
    db().select().from(categories).orderBy(asc(categories.position)),
    db().select().from(productImages).orderBy(asc(productImages.position)),
  ]);
  return (
    <>
      <PageHead title="Products">
        <Link href="/admin/products/new" className="btn btn-ink">
          Add product
        </Link>
      </PageHead>
      <ul className="divide-y divide-line border border-line bg-white">
        {rows.map(({ products: p, categories: c }) => {
          const image = images.find((i) => i.productId === p.id);
          const missing = p.status === "in_stock" ? missingFacts({ ...p, requiresSize: c.requiresSize }) : [];
          return (
            <li key={p.id} className="relative grid grid-cols-[3.25rem_1fr] items-center gap-x-4 gap-y-1 p-3 text-sm hover:bg-paper sm:grid-cols-[3.25rem_1fr_7rem_6rem_9rem] sm:p-4">
              <span className="relative row-span-2 block aspect-4/5 bg-plate sm:row-span-1">{image && <Image src={image.url} alt="" fill sizes="52px" className="object-cover" />}</span>
              <span className="min-w-0">
                <Link href={`/admin/products/${p.id}`} className="font-semibold after:absolute after:inset-0">
                  {fullName(p.brand, p.name)}
                </Link>
                <span className="block text-xs text-graphite">
                  {c.name}
                  {missing.length > 0 && <span className="text-alert">. Needs {missing.join(" and ")}</span>}
                </span>
              </span>
              <span className="text-graphite tabular-nums max-sm:hidden">{p.priceCents === null ? "No price" : formatAmount(p.priceCents)}</span>
              <span className="text-graphite tabular-nums max-sm:hidden">{p.stockQty === null ? "Not counted" : `${p.stockQty} left`}</span>
              <span>
                <Tag strong={p.status === "in_stock" && p.stockQty !== 0}>{p.status === "in_stock" && p.stockQty === 0 ? "Sold out" : PRODUCT_STATUS[p.status]}</Tag>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-10">
        <Card title="Categories" note="Each category gets its own page and menu link.">
          <div className="space-y-3">
            {[...cats, null].map((c) => (
              <details key={c?.id ?? "new"} className="border border-line">
                <summary className="px-4 py-3 text-sm font-semibold">{c ? c.name : "Add a category"}</summary>
                <div className="border-t border-line p-4">
                  <ActionForm action={saveCategory} hidden={c ? { id: c.id } : {}} tone="line" submit={c ? "Save category" : "Add category"}>
                    <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
                      <Input label="Name" name="name" defaultValue={c?.name} />
                      <Input label="Order" name="position" inputMode="numeric" defaultValue={c?.position ?? cats.length} />
                    </div>
                    <Area label="Description" name="description" rows={2} defaultValue={c?.description} />
                    <Check name="requiresSize" defaultChecked={c?.requiresSize}>
                      Items need a size before they can be bought (for example, a bottle size)
                    </Check>
                    {c && (
                      <button type="submit" name="do" value="delete" className="mr-6 text-sm text-alert underline underline-offset-4">
                        Delete category
                      </button>
                    )}
                  </ActionForm>
                </div>
              </details>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
