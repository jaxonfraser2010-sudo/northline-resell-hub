import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/store/markdown";
import { getPage, getPages } from "@/lib/catalog";
import { pageMetadata } from "@/lib/page-metadata";
import { getSettings } from "@/lib/settings";
import { fillTokens } from "@/lib/settings-schema";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getPages()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page) return {};
  return pageMetadata({ title: page.title, description: page.summary, path: `/policies/${page.slug}` });
}

export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  const [page, pages, settings] = await Promise.all([getPage(slug), getPages(), getSettings()]);
  if (!page) notFound();
  const body = fillTokens(page.body, settings);
  const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Moncton" }).format(page.updatedAt);
  const faq = slug === "faq";
  const questions = faq
    ? body
        .split(/^## /m)
        .slice(1)
        .map((part) => {
          const [title = "", ...rest] = part.split("\n");
          return { title: title.trim(), body: rest.join("\n").trim() };
        })
    : [];
  return (
    <div className="frame grid gap-12 pt-10 pb-24 lg:grid-cols-[15rem_1fr] lg:gap-24 lg:pt-16">
      <nav aria-label="Policies" className="order-last text-sm lg:order-none lg:sticky lg:top-32 lg:self-start">
        <ul className="border-t border-line lg:border-0">
          {pages.map((p) => (
            <li key={p.slug} className="border-b border-line lg:border-0">
              <Link href={`/policies/${p.slug}`} aria-current={p.slug === slug ? "page" : undefined} className={`block py-3 lg:py-1.5 ${p.slug === slug ? "font-semibold" : "text-graphite hover:text-ink"}`}>
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article>
        <h1 className="display-lg">{page.title}</h1>
        <p className="mt-3 text-sm text-graphite">Last updated {date}</p>
        {!settings.checkout.policiesReviewed && !faq && (
          <p className="mt-6 max-w-[68ch] border border-line p-4 text-sm">This policy is a draft. It will be reviewed before the store starts taking orders.</p>
        )}
        {faq ? (
          <div className="mt-10 max-w-3xl border-t border-line">
            {questions.map((q) => (
              <details key={q.title} className="group border-b border-line">
                <summary className="display-md flex list-none items-baseline justify-between gap-8 py-5 [&::-webkit-details-marker]:hidden">
                  {q.title}
                  <span aria-hidden="true" className="relative size-3 shrink-0 before:absolute before:top-1/2 before:h-px before:w-3 before:bg-ink after:absolute after:left-1/2 after:h-3 after:w-px after:bg-ink after:transition-transform group-open:after:scale-y-0" />
                </summary>
                <div className="prose pb-7">
                  <Markdown>{q.body}</Markdown>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="prose mt-10">
            <Markdown>{body}</Markdown>
          </div>
        )}
      </article>
    </div>
  );
}
