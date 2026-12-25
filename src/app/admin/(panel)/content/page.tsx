import Image from "next/image";
import Link from "next/link";
import { ActionForm, Area, Check, Input } from "@/components/admin/action-form";
import { ImagePicker } from "@/components/admin/image-picker";
import { Card, PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getPages } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { saveBanner, saveContent } from "../../actions/site";

export const metadata = { title: "Homepage and pages" };

export default async function ContentPage() {
  await requireStaff("content");
  const [{ hero, sections, announcement }, pages] = await Promise.all([getSettings(), getPages()]);
  const parts = [
    ["exclusive", "Exclusive collection"],
    ["comingSoon", "Coming soon"],
    ["intro", "Brand introduction"],
    ["newsletter", "Newsletter"],
  ] as const;
  return (
    <>
      <PageHead title="Homepage and pages" />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <ActionForm action={saveContent} submit="Save homepage" className="space-y-6">
          <Card title="Banner">
            <div className="space-y-5">
              <Input label="Announcement line" name="announcement" defaultValue={announcement.text} optional hint="The thin black line above the menu. Leave blank to hide it." />
              <Input label="Headline" name="headline" defaultValue={hero.headline} />
              <Area label="Supporting text" name="heroText" rows={2} defaultValue={hero.text} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Button text" name="ctaLabel" defaultValue={hero.ctaLabel} />
                <Input label="Button link" name="ctaHref" defaultValue={hero.ctaHref} hint="For example /shop or /collections/fragrances" />
              </div>
            </div>
          </Card>
          <Card title="Sections" note="Choose which products are featured, new or exclusive on each product's own page.">
            <div className="space-y-8">
              {parts.map(([key, label]) => (
                <fieldset key={key} className="space-y-4">
                  <legend className="mb-3 text-sm font-semibold">{label}</legend>
                  <Input label="Title" name={`${key}Title`} defaultValue={sections[key].title} />
                  <Area label="Text" name={`${key}Body`} rows={3} defaultValue={sections[key].body} />
                </fieldset>
              ))}
              <Area label="Returns note on product pages" name="returnsNote" rows={3} defaultValue={sections.returnsNote} hint="Keep this in line with your refund and return policy." />
            </div>
          </Card>
        </ActionForm>
        <div className="space-y-6">
          <Card title="Pages and policies" note="Shipping, returns, privacy and the rest.">
            <ul className="divide-y divide-line border-y border-line text-sm">
              {pages.map((p) => (
                <li key={p.slug}>
                  <Link href={`/admin/pages/${p.slug}`} className="block py-3 hover:underline">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {(
            [
              ["desktop", "Banner picture, computers", hero.imageUrl, "aspect-video"],
              ["mobile", "Banner picture, phones", hero.mobileImageUrl, "aspect-4/5 max-w-40"],
            ] as const
          ).map(([slot, title, url, shape]) => (
            <Card key={slot} title={title} note={slot === "desktop" ? "Wide picture. Keep the left side quiet, because the headline sits there." : "Tall picture. The headline sits at the bottom."}>
              <span className={`relative mb-5 block bg-plate ${shape}`}>
                <Image src={url} alt="Current banner" fill sizes="360px" className="object-cover" />
              </span>
              <ActionForm key={url} action={saveBanner} hidden={{ slot }} submit="Replace picture" tone="line">
                <ImagePicker />
                <Check name="rights">I took this picture, or I have permission to use it.</Check>
              </ActionForm>
              {!url.startsWith("/images/") && <ActionForm action={saveBanner} hidden={{ slot, do: "reset" }} submit="Use the original picture" tone="plain" className="mt-3" />}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
