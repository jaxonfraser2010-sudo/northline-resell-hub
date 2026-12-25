import type { Category, Product } from "@/db/schema";
import { CLAIMS, type ClaimField } from "@/lib/product-rules";
import { saveProduct } from "@/app/admin/actions/products";
import { ActionForm, Area, Check, Input, Select } from "./action-form";
import { Card, PRODUCT_STATUS } from "./ui";

function ClaimSelect({ field, label, value }: { field: ClaimField; label: string; value?: string }) {
  return (
    <Select label={label} name={field} defaultValue={value ?? "not_stated"}>
      {Object.entries(CLAIMS[field]).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </Select>
  );
}

export function ProductForm({ product: p, categories }: { product?: Product; categories: Category[] }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Save product" : "Add product"} className="space-y-6" hidden={p ? { id: p.id, stockSeen: p.stockQty === null ? "" : String(p.stockQty) } : { id: "" }}>
      <Card title="Basics">
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Brand" name="brand" defaultValue={p?.brand} />
            <Input label="Product name" name="name" defaultValue={p?.name} />
          </div>
          <Area label="Description" name="description" rows={5} defaultValue={p?.description} />
          <Area label="Product information" name="information" rows={3} defaultValue={p?.information} optional hint="Model, fit, materials or anything else worth knowing." />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Category" name="categoryId" defaultValue={p?.categoryId ?? categories[0]?.id}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Input label="Web address" name="slug" defaultValue={p?.slug} optional hint="The part after /products/. Changing it breaks links you have already shared." />
          </div>
        </div>
      </Card>
      <Card title="Price and stock" note="Only mark an item in stock when you have it in hand.">
        <div className="grid gap-5 sm:grid-cols-3">
          <Select label="Availability" name="status" defaultValue={p?.status ?? "draft"}>
            {Object.entries(PRODUCT_STATUS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Input label="Price in CAD" name="price" inputMode="decimal" defaultValue={p?.priceCents ? (p.priceCents / 100).toFixed(2) : ""} hint="For example 250 or 49.99" />
          {/* Keyed so a sale that lands meanwhile replaces the old number on screen. */}
          <Input key={`stock-${p?.stockQty}`} label="Quantity in stock" name="stockQty" inputMode="numeric" defaultValue={p?.stockQty ?? ""} hint="Blank means not counted yet. It cannot be bought until counted." />
          <Input label="Size" name="size" defaultValue={p?.size ?? ""} hint="For example 100 ml" />
          <Input label="Colour" name="color" defaultValue={p?.color ?? ""} />
          <Input label="Colour group" name="groupKey" defaultValue={p?.groupKey ?? ""} optional hint="Listings sharing a group link to each other as colours." />
        </div>
      </Card>
      <Card title="Authenticity and condition" note="Shoppers rely on these. State only what you have checked and could prove. Leave the rest as “Not yet stated”.">
        <div className="grid gap-5 sm:grid-cols-2">
          <ClaimSelect field="authenticity" label="Authenticity" value={p?.authenticity} />
          <Input label="How, or by whom" name="authenticityNote" defaultValue={p?.authenticityNote ?? ""} hint="For example: batch code and packaging compared with the maker's." />
          <ClaimSelect field="condition" label="Condition" value={p?.condition} />
          <ClaimSelect field="packaging" label="Packaging" value={p?.packaging} />
          <ClaimSelect field="seal" label="Seal" value={p?.seal} />
          <Input label="Included with the item" name="includes" defaultValue={p?.includes ?? ""} optional hint="For example: box, travel case, tags." />
        </div>
      </Card>
      <Card title="Where it appears">
        <div className="space-y-4">
          <Check name="featured" defaultChecked={p?.featured}>
            Featured on the homepage
          </Check>
          <Check name="newArrival" defaultChecked={p?.newArrival}>
            New arrivals
          </Check>
          <Check name="exclusive" defaultChecked={p?.exclusive}>
            Exclusive collection
          </Check>
          <div className="max-w-40 pt-2">
            <Input label="Order" name="position" inputMode="numeric" defaultValue={p?.position ?? 0} hint="Lower numbers come first." />
          </div>
        </div>
      </Card>
    </ActionForm>
  );
}
