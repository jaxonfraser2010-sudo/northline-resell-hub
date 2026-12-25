import { and, count, eq, inArray, isNull } from "drizzle-orm";
import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { db, schema } from "@/db";
import { can, requireStaff, type Permission } from "@/lib/auth";
import { logoText } from "@/lib/names";
import { getSettings } from "@/lib/settings";
import { logout } from "../actions/session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const [settings, [toShip], [unread]] = await Promise.all([
    getSettings(),
    db().select({ n: count() }).from(schema.orders).where(and(inArray(schema.orders.status, ["paid", "processing"]), eq(schema.orders.livemode, true))),
    db().select({ n: count() }).from(schema.messages).where(isNull(schema.messages.handledAt)),
  ]);
  const links: { href: string; label: string; permission?: Permission; count?: number }[] = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/orders", label: "Orders", permission: "orders", count: toShip?.n },
    { href: "/admin/products", label: "Products", permission: "products" },
    { href: "/admin/content", label: "Homepage and pages", permission: "content" },
    { href: "/admin/messages", label: "Messages", permission: "messages", count: unread?.n },
    { href: "/admin/audience", label: "Email lists", permission: "audience" },
    { href: "/admin/settings", label: "Settings", permission: "settings" },
    { href: "/admin/staff", label: "Staff", permission: "staff" },
    { href: "/admin/account", label: "Your account" },
  ];
  return (
    <div className="min-h-svh bg-paper lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="bg-ink text-white lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col">
        <div className="flex items-center justify-between px-5 pt-5 pb-2 lg:block lg:px-6 lg:pt-8 lg:pb-6">
          <Link href="/admin" className="font-display text-lg tracking-[0.3em]">
            {logoText(settings.brand.name)}
          </Link>
          <Link href="/" className="text-xs text-silver hover:text-white lg:mt-2 lg:block">
            View store
          </Link>
        </div>
        <AdminNav links={links.filter((l) => !l.permission || can(staff, l.permission)).map(({ href, label, count: n }) => ({ href, label, count: n }))} />
        <form action={logout} className="mt-auto px-6 py-4 text-xs text-silver max-lg:flex max-lg:items-center max-lg:justify-between max-lg:py-2">
          <p>
            {staff.name}, {staff.role}
          </p>
          <button type="submit" className="py-2 text-white underline underline-offset-4">
            Sign out
          </button>
        </form>
      </aside>
      <main className="min-w-0 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
