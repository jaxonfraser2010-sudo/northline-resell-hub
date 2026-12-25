import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Input } from "@/components/admin/action-form";
import { Wordmark } from "@/components/store/wordmark";
import { currentStaff, hasAnyStaff } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { login } from "../actions/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await currentStaff()) redirect("/admin");
  if (!(await hasAnyStaff())) redirect("/admin/setup");
  const { brand } = await getSettings();
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-6 py-16">
      <Link href="/" className="mb-14">
        <Wordmark name={brand.name} />
      </Link>
      <h1 className="display-lg mb-8">Sign in</h1>
      <ActionForm action={login} submit="Sign in">
        <Input label="Email" name="email" type="email" autoComplete="username" />
        <Input label="Password" name="password" type="password" autoComplete="current-password" />
      </ActionForm>
    </main>
  );
}
