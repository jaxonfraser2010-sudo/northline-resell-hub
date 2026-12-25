import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ActionForm, Input } from "@/components/admin/action-form";
import { hasAnyStaff } from "@/lib/auth";
import { setup } from "../actions/session";

export const metadata: Metadata = { title: "First-time setup" };

export default async function SetupPage() {
  // Decide on every request: a page built before the owner existed must never be served later.
  await connection();
  if (await hasAnyStaff()) redirect("/admin/login");
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-16">
      <h1 className="display-lg">Create your owner account</h1>
      <p className="mt-3 mb-8 text-sm text-charcoal">This page works once. The setup token is the value of ADMIN_SETUP_TOKEN in your hosting settings.</p>
      <ActionForm action={setup} submit="Create account">
        <Input label="Setup token" name="token" type="password" autoComplete="off" />
        <Input label="Your name" name="name" autoComplete="name" />
        <Input label="Email" name="email" type="email" autoComplete="username" />
        <Input label="Password" name="password" type="password" autoComplete="new-password" hint="At least 12 characters. A few unrelated words work well." />
      </ActionForm>
    </main>
  );
}
