import { and, count, desc, eq, gte, inArray, isNotNull, isNull, sql, sum } from "drizzle-orm";
import Link from "next/link";
import { Card, PageHead, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { can, requireStaff } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { emailConfigured, stripeMode } from "@/lib/env";
import { formatAmount } from "@/lib/money";
import { fullName } from "@/lib/names";
import { missingFacts } from "@/lib/product-rules";
import { checkoutSteps } from "@/lib/readiness";
import { getSettings } from "@/lib/settings";
import { cronSecret } from "@/lib/cron-secret";
import { storageReady } from "@/lib/storage";

export default async function Overview({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff();
  const { denied } = await searchParams;
  const { orders, messages, auditLog } = schema;
  const live = eq(orders.livemode, true);
  const [settings, catalog, [ship], [sales], [unread], attention, activity] = await Promise.all([
    getSettings(),
    getCatalog(),
    db().select({ n: count() }).from(orders).where(and(live, inArray(orders.status, ["paid", "processing"]))),
    db().select({ total: sum(orders.totalCents), refunded: sum(orders.refundedCents), n: count() }).from(orders).where(and(live, isNotNull(orders.paidAt), gte(orders.paidAt, sql`now() - interval '30 days'`))),
    db().select({ n: count() }).from(messages).where(isNull(messages.handledAt)),
    db().select().from(orders).where(isNotNull(orders.needsAttention)).limit(10),
    can(staff, "staff") ? db().select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(8) : [],
  ]);
  const steps = checkoutSteps(settings);
  const remaining = steps.filter((s) => !s.done);
  const forSale = catalog.filter((p) => p.status === "in_stock");
  const incomplete = forSale.map((p) => ({ p, missing: missingFacts(p) })).filter((x) => x.missing.length > 0);
  const unverified = forSale.filter((p) => p.authenticity === "not_stated" || p.condition === "not_stated");
  const illustrated = forSale.filter((p) => p.images.every((i) => i.isIllustration));
  const mode = stripeMode();

  const stats = [
    { label: "Orders to ship", value: String(ship?.n ?? 0), href: "/admin/orders?show=open" },
    { label: "Sales, last 30 days", value: formatAmount(Number(sales?.total ?? 0) - Number(sales?.refunded ?? 0)), href: "/admin/orders" },
    { label: "Orders, last 30 days", value: String(sales?.n ?? 0), href: "/admin/orders" },
    { label: "Unanswered messages", value: String(unread?.n ?? 0), href: "/admin/messages" },
  ];

  return (
    <>
      <PageHead title="Overview" />
      {denied && <p className="mb-6 border border-alert bg-white p-4 text-sm text-alert">Your role does not include that page.</p>}
      <div className="space-y-6">
        {attention.map((o) => (
          <p key={o.id} className="border border-alert bg-white p-4 text-sm">
            <Link href={`/admin/orders/${o.id}`} className="font-semibold underline underline-offset-2">
              Order {o.number} needs attention
            </Link>
            . {o.needsAttention}
          </p>
        ))}

        <ul className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
          {stats.map((s) => (
            <li key={s.label} className="bg-white">
              <Link href={s.href} className="block h-full p-5 hover:bg-paper">
                <span className="block text-xs text-graphite">{s.label}</span>
                <span className="mt-2 block font-display text-2xl tabular-nums">{s.value}</span>
              </Link>
            </li>
          ))}
        </ul>

        {can(staff, "settings") && (
          <Card
            title={remaining.length === 0 ? (mode === "live" ? "Your store is taking live payments" : "Checkout is open in test mode") : "Before you can take payments"}
            note={remaining.length === 0 ? (mode === "live" ? "Turn checkout off in settings at any time." : "Test orders move no money. Switch to live Stripe keys when you are ready.") : `${steps.length - remaining.length} of ${steps.length} steps done. Checkout stays closed until all of them are.`}
          >
            <ol className="divide-y divide-line border-y border-line">
              {steps.map((step) => (
                <li key={step.key} className="flex gap-4 py-3.5 text-sm">
                  <span aria-hidden="true" className={`mt-0.5 grid size-5 shrink-0 place-items-center border text-xs ${step.done ? "border-ink bg-ink text-white" : "border-graphite"}`}>
                    {step.done ? "✓" : ""}
                  </span>
                  <span>
                    <span className="sr-only">{step.done ? "Done: " : "To do: "}</span>
                    <Link href={step.href} className={step.done ? "text-graphite" : "font-semibold underline underline-offset-2"}>
                      {step.title}
                    </Link>
                    {!step.done && <span className="block text-graphite">{step.help}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        )}

        {can(staff, "products") && (incomplete.length > 0 || unverified.length > 0 || illustrated.length > 0) && (
          <Card title="Product details to confirm" note="Shoppers can see these items now.">
            <ul className="space-y-6 text-sm">
              {incomplete.length > 0 && (
                <li>
                  <p className="font-semibold">Cannot be bought until you add:</p>
                  <ul className="mt-2 space-y-1">
                    {incomplete.map(({ p, missing }) => (
                      <li key={p.id}>
                        <Link href={`/admin/products/${p.id}`} className="underline underline-offset-2">
                          {fullName(p.brand, p.name)}
                        </Link>
                        : {missing.join(" and ")}
                      </li>
                    ))}
                  </ul>
                </li>
              )}
              {illustrated.length > 0 && (
                <li>
                  <p className="font-semibold">Showing an illustration instead of a photograph</p>
                  <p className="text-graphite">{illustrated.map((p) => fullName(p.brand, p.name)).join("; ")}. Your own photographs of the real item build far more trust.</p>
                </li>
              )}
              {unverified.length > 0 && (
                <li>
                  <p className="font-semibold">No authenticity or condition stated</p>
                  <p className="text-graphite">{unverified.map((p) => fullName(p.brand, p.name)).join("; ")}. Shoppers see “Not yet stated”.</p>
                </li>
              )}
            </ul>
          </Card>
        )}

        {can(staff, "settings") && (
          <Card title="Services">
            <dl className="grid gap-x-10 text-sm sm:grid-cols-2">
              {[
                ["Payments", mode === "live" ? "Stripe, live" : mode === "test" ? "Stripe, test mode" : "Not connected"],
                ["Email", emailConfigured() ? "Connected" : "Not connected. Customers still see their order page."],
                ["Picture uploads", storageReady() ? "Ready" : "Not connected"],
                ["Daily clean-up", cronSecret() ? "Configured" : "Not configured. Set CRON_SECRET."],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[8rem_1fr] gap-3 border-b border-line py-2.5">
                  <dt className="text-graphite">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}

        {activity.length > 0 && (
          <Card title="Recent activity">
            <ul className="divide-y divide-line text-sm">
              {activity.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-x-6 py-2.5">
                  <span>
                    {a.action}
                    {a.detail && <span className="text-graphite">: {a.detail}</span>}
                  </span>
                  <span className="text-xs text-graphite">
                    {a.actor}, {when(a.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
