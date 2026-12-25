import { asc } from "drizzle-orm";
import { ActionForm, Check, Input, Select } from "@/components/admin/action-form";
import { Card, PageHead, Tag, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { addStaff, updateStaff } from "../../actions/session";

export const metadata = { title: "Staff" };

const ROLES: Record<Role, string> = {
  owner: "Owner: everything",
  manager: "Manager: products, orders, homepage, messages",
  fulfilment: "Fulfilment: orders and messages only",
};

const RoleOptions = () =>
  Object.entries(ROLES).map(([v, l]) => (
    <option key={v} value={v}>
      {l}
    </option>
  ));

export default async function StaffPage() {
  const me = await requireStaff("staff");
  const users = await db().select().from(schema.adminUsers).orderBy(asc(schema.adminUsers.createdAt));
  return (
    <>
      <PageHead title="Staff" />
      <div className="max-w-3xl space-y-6">
        <Card title="People">
          <ul className="space-y-3">
            {users.map((u) => (
              <li key={u.id} className="border border-line text-sm">
                <details>
                  <summary className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <span>
                      <span className="font-semibold">{u.name}</span>
                      <span className="block text-xs text-graphite">
                        {u.email}
                        {u.lastLoginAt && `, last signed in ${when(u.lastLoginAt)}`}
                      </span>
                    </span>
                    <span className="flex gap-2">
                      {u.disabledAt && <Tag>Disabled</Tag>}
                      <Tag strong={u.role === "owner"}>{u.role}</Tag>
                    </span>
                  </summary>
                  <div className="border-t border-line p-4">
                    {u.id === me.id ? (
                      <p className="text-graphite">This is you. Change your password under Your account.</p>
                    ) : (
                      <ActionForm action={updateStaff} hidden={{ id: u.id }} tone="line">
                        <Select label="Role" name="role" defaultValue={u.role}>
                          <RoleOptions />
                        </Select>
                        <Input label="New password" name="password" type="password" autoComplete="new-password" optional />
                        <Check name="disabled" defaultChecked={Boolean(u.disabledAt)}>
                          Block this person from signing in
                        </Check>
                      </ActionForm>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Add someone" note="Give them their password in person or by phone, and ask them to change it.">
          <ActionForm key={users.length} action={addStaff} submit="Add person">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Name" name="name" autoComplete="off" />
              <Input label="Email" name="email" type="email" autoComplete="off" />
            </div>
            <Select label="Role" name="role" defaultValue="fulfilment">
              <RoleOptions />
            </Select>
            <Input label="Temporary password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters." />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
