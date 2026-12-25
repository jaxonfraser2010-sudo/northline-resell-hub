import { ActionForm, Input } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { changeOwnPassword } from "../../actions/session";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const staff = await requireStaff();
  return (
    <>
      <PageHead title="Your account" />
      <div className="max-w-xl">
        <Card title="Change password" note={`${staff.name}, ${staff.email}`}>
          <ActionForm action={changeOwnPassword} submit="Change password">
            <Input label="Current password" name="current" type="password" autoComplete="current-password" />
            <Input label="New password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters. A few unrelated words work well." />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
