import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Area, Input } from "@/components/admin/action-form";
import { Card, PageHead, when } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getPage } from "@/lib/catalog";
import { savePage } from "../../../actions/site";

export const metadata = { title: "Edit page" };

const TOKENS = [
  ["{{brand}}", "Store name"],
  ["{{legal_name}}", "Legal business name"],
  ["{{email}}", "Contact email"],
  ["{{phone}}", "Phone number"],
  ["{{address}}", "Mailing address"],
  ["{{shipping_rates}}", "Shipping rates"],
  ["{{dispatch}}", "Dispatch time"],
  ["{{delivery}}", "Delivery estimate"],
  ["{{tax}}", "Sales tax statement"],
];

export default async function EditPage({ params }: PageProps<"/admin/pages/[slug]">) {
  await requireStaff("content");
  const page = await getPage((await params).slug);
  if (!page) notFound();
  return (
    <>
      <PageHead title={page.title} back={{ href: "/admin/content", label: "Homepage and pages" }}>
        <Link href={`/policies/${page.slug}`} target="_blank" className="link text-sm">
          View page
        </Link>
      </PageHead>
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Card title="Text" note={`Last saved ${when(page.updatedAt)}.`}>
          <ActionForm action={savePage} hidden={{ slug: page.slug }} submit="Save page">
            <Input label="Title" name="title" defaultValue={page.title} />
            <Input label="Summary" name="summary" defaultValue={page.summary} hint="Shown in search results." />
            <Area label="Text" name="body" rows={28} defaultValue={page.body} />
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Formatting">
            <ul className="space-y-2 text-sm">
              <li>
                <code>## Heading</code>
              </li>
              <li>
                <code>**bold**</code>
              </li>
              <li>
                <code>- list item</code>
              </li>
              <li>
                <code>[link text](/contact)</code>
              </li>
              {page.slug === "faq" && <li className="text-graphite">Each heading becomes a question that opens to show its answer.</li>}
            </ul>
          </Card>
          <Card title="Details that fill in by themselves" note="These come from Settings, so you change them once.">
            <dl className="space-y-2 text-sm">
              {TOKENS.map(([token, label]) => (
                <div key={token}>
                  <dt>
                    <code>{token}</code>
                  </dt>
                  <dd className="text-xs text-graphite">{label}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
