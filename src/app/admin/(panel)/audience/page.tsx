import { and, count, desc, eq, isNull } from "drizzle-orm";
import { Card, Empty, PageHead, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { fullName } from "@/lib/names";

export const metadata = { title: "Email lists" };

export default async function AudiencePage() {
  await requireStaff("audience");
  const { subscribers, stockAlerts, products } = schema;
  const [people, waiting] = await Promise.all([
    db().select().from(subscribers).orderBy(desc(subscribers.consentAt)).limit(500),
    db()
      .select({ brand: products.brand, name: products.name, id: products.id, n: count() })
      .from(stockAlerts)
      .innerJoin(products, eq(stockAlerts.productId, products.id))
      .where(and(isNull(stockAlerts.notifiedAt)))
      .groupBy(products.id)
      .orderBy(desc(count())),
  ]);
  const active = people.filter((p) => !p.unsubscribedAt);
  return (
    <>
      <PageHead title="Email lists">
        {/* A plain link: <Link> would prefetch the file. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/admin/audience/export" className="btn btn-line min-h-11">
          Download newsletter list
        </a>
      </PageHead>
      <div className="space-y-6">
        <Card title="Waiting for an item" note="Open the product to write to them once it is in stock.">
          {waiting.length === 0 ? (
            <p className="text-sm text-graphite">Nobody is waiting yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {waiting.map((w) => (
                <li key={w.id}>
                  <a href={`/admin/products/${w.id}`} className="flex justify-between py-2.5 hover:underline">
                    {fullName(w.brand, w.name)}
                    <span className="tabular-nums">{w.n}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={`Newsletter (${active.length})`} note="Everyone here ticked the box themselves. The time and exact wording are kept as proof of consent. The download leaves out anyone who unsubscribed and gives each person their own unsubscribe link, which every marketing email must carry.">
          {people.length === 0 ? (
            <Empty>No subscribers yet.</Empty>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {people.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5">
                  <span className={p.unsubscribedAt ? "text-graphite line-through" : ""}>{p.email}</span>
                  <span className="text-xs text-graphite">{p.unsubscribedAt ? `Unsubscribed ${when(p.unsubscribedAt)}` : `Joined ${when(p.consentAt)}, ${p.source}`}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
