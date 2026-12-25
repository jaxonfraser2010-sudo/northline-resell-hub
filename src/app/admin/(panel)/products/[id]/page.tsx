import { and, asc, count, eq, isNull } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, Input } from "@/components/admin/action-form";
import { ImagePicker } from "@/components/admin/image-picker";
import { ProductForm } from "@/components/admin/product-form";
import { Card, PageHead } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { fullName } from "@/lib/names";
import { changeImage, deleteProduct, sendStockAlerts, uploadImage } from "../../../actions/products";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireStaff("products");
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { products, productImages, categories, stockAlerts } = schema;
  const [[product], images, cats, [waiting]] = await Promise.all([
    db().select().from(products).where(eq(products.id, id)),
    db().select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.position)),
    db().select().from(categories).orderBy(asc(categories.position)),
    db().select({ n: count() }).from(stockAlerts).where(and(eq(stockAlerts.productId, id), isNull(stockAlerts.notifiedAt))),
  ]);
  if (!product) notFound();
  const n = waiting?.n ?? 0;
  return (
    <>
      <PageHead title={fullName(product.brand, product.name)} back={{ href: "/admin/products", label: "Products" }}>
        {product.status !== "draft" && (
          <Link href={`/products/${product.slug}`} className="link text-sm" target="_blank">
            View in store
          </Link>
        )}
      </PageHead>
      {created && <p className="mb-6 border border-ink bg-white p-4 text-sm">Product added. Now add its pictures below.</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <ProductForm product={product} categories={cats} />
        <div className="space-y-6">
          <Card title="Pictures" note="The first picture is the main one. Adding a real photograph removes the stand-in illustrations.">
            <ul className="grid grid-cols-2 gap-4">
              {images.map((image, i) => (
                <li key={image.id} className="text-xs">
                  <span className="relative block aspect-4/5 bg-plate">
                    <Image src={image.url} alt={image.alt} fill sizes="180px" className="object-cover" />
                  </span>
                  <p className="mt-2 text-graphite first-letter:uppercase">{[i === 0 && "main picture", image.isIllustration ? "illustration" : "photograph"].filter(Boolean).join(", ")}</p>
                  <ActionForm action={changeImage} hidden={{ id: image.id }} tone="none" className="mt-1 flex flex-wrap gap-x-4">
                    {i > 0 && (
                      <button type="submit" name="do" value="first" className="py-1 underline underline-offset-2">
                        Make first
                      </button>
                    )}
                    <button type="submit" name="do" value="delete" className="py-1 text-alert underline underline-offset-2">
                      Remove
                    </button>
                  </ActionForm>
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-line pt-6">
              <ActionForm key={images.length} action={uploadImage} hidden={{ productId: product.id }} submit="Upload picture" tone="line">
                <ImagePicker />
                <Input label="Describe the picture" name="alt" hint="Read aloud to shoppers who cannot see it." />
                <Check name="rights">I took this picture, or I have permission to use it to sell.</Check>
                <Check name="isIllustration">This is an illustration, not a photograph of the item</Check>
              </ActionForm>
            </div>
          </Card>
          <Card title="Waiting for this item" note={`${n} ${n === 1 ? "person has" : "people have"} asked to be told when it is available.`}>
            {n > 0 ? (
              <ActionForm action={sendStockAlerts} hidden={{ id: product.id }} submit={`Email ${n} ${n === 1 ? "person" : "people"}`} tone="line" confirm={`Email ${n} ${n === 1 ? "person" : "people"} that this item is available?`} />
            ) : (
              <p className="text-sm text-graphite">Nobody is waiting.</p>
            )}
          </Card>
          <Card title="Delete product" note="Past orders keep their own copy of its details. To hide it for now, set availability to Draft instead.">
            <ActionForm action={deleteProduct} hidden={{ id: product.id }} submit="Delete product" tone="line">
              <Check name="confirm">Yes, delete this product and its pictures</Check>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
