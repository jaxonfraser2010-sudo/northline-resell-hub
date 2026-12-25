"use server";

import { timingSafeEqual } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { checked, fail, invalid, ok, text, type ActionState } from "@/lib/action";
import { audit, currentStaff, decoyHash, endSession, hashPassword, requireStaff, startSession, verifyPassword } from "@/lib/auth";
import { allow, TOO_MANY } from "@/lib/rate-limit";

const password = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(200, "That password is too long")
  .refine((v) => new Set(v.toLowerCase()).size >= 6, "That password is too repetitive");
const email = z.email("Enter a valid email address").trim().toLowerCase().max(200);
const name = z.string().trim().min(1, "Enter a name").max(100);

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = email.safeParse(text(form, "email"));
  const secret = String(form.get("password") ?? "");
  const wrong = "That email and password do not match.";
  if (!parsed.success || !secret || secret.length > 200) return fail(wrong);
  if (!(await allow("login")) || !(await allow("loginAccount", parsed.data))) return fail(TOO_MANY);

  const [user] = await db().select().from(schema.adminUsers).where(eq(schema.adminUsers.email, parsed.data));
  const valid = await verifyPassword(secret, user?.passwordHash ?? (await decoyHash()));
  if (!user || !valid || user.disabledAt) return fail(wrong);
  await startSession(user.id);
  await audit(user, "Signed in");
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const staff = await currentStaff();
  await endSession();
  if (staff) await audit(staff, "Signed out");
  redirect("/admin/login");
}

/** Creates the first owner. Needs the token from the hosting settings, and works only once. */
export async function setup(_: ActionState, form: FormData): Promise<ActionState> {
  if (!(await allow("setup"))) return fail(TOO_MANY);
  const expected = process.env.ADMIN_SETUP_TOKEN ?? "";
  if (expected.length < 24) return fail("Set ADMIN_SETUP_TOKEN (at least 24 characters) in your hosting settings first.");
  const given = Buffer.from(text(form, "token"));
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return fail("That setup token is not right.", { token: "Check the token in your hosting settings" });

  const parsed = z.object({ email, name, password }).safeParse({ email: text(form, "email"), name: text(form, "name"), password: String(form.get("password") ?? "") });
  if (!parsed.success) return invalid(parsed.error);
  const passwordHash = await hashPassword(parsed.data.password);
  const user = await db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7461001)`);
    if ((await tx.select({ id: schema.adminUsers.id }).from(schema.adminUsers).limit(1)).length > 0) return null;
    const [row] = await tx
      .insert(schema.adminUsers)
      .values({ email: parsed.data.email, name: parsed.data.name, role: "owner", passwordHash })
      .returning();
    return row!;
  });
  if (!user) return fail("An owner account already exists. Please sign in.");
  await startSession(user.id);
  await audit(user, "Created the owner account");
  redirect("/admin");
}

export async function changeOwnPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  if (!(await allow("loginAccount", staff.email))) return fail(TOO_MANY);
  const [user] = await db().select().from(schema.adminUsers).where(eq(schema.adminUsers.id, staff.id));
  if (!user || !(await verifyPassword(String(form.get("current") ?? ""), user.passwordHash))) return fail("Your current password is not right.", { current: "Try again" });
  const next = password.safeParse(String(form.get("password") ?? ""));
  if (!next.success) return fail(next.error.issues[0]!.message, { password: next.error.issues[0]!.message });
  await db().update(schema.adminUsers).set({ passwordHash: await hashPassword(next.data) }).where(eq(schema.adminUsers.id, staff.id));
  await db().delete(schema.adminSessions).where(eq(schema.adminSessions.userId, staff.id));
  await startSession(staff.id);
  await audit(staff, "Changed their password");
  return ok("Password changed. Other devices have been signed out.");
}

const role = z.enum(schema.ROLES, "Choose a role");

export async function addStaff(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("staff");
  const parsed = z
    .object({ email, name, role, password })
    .safeParse({ email: text(form, "email"), name: text(form, "name"), role: text(form, "role"), password: String(form.get("password") ?? "") });
  if (!parsed.success) return invalid(parsed.error);
  const { password: plain, ...rest } = parsed.data;
  const added = await db()
    .insert(schema.adminUsers)
    .values({ ...rest, passwordHash: await hashPassword(plain) })
    .onConflictDoNothing()
    .returning({ id: schema.adminUsers.id });
  if (added.length === 0) return fail("Someone already uses that email.", { email: "Already in use" });
  await audit(staff, "Added a staff member", `${rest.email} (${rest.role})`);
  revalidatePath("/admin/staff");
  return ok(`${rest.name} can now sign in.`);
}

export async function updateStaff(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("staff");
  const id = z.uuid().safeParse(text(form, "id"));
  const nextRole = role.safeParse(text(form, "role"));
  if (!id.success || !nextRole.success) return fail("Please check the form.");
  if (id.data === staff.id) return fail("You cannot change your own access. Ask another owner.");
  const disabled = checked(form, "disabled");
  const plain = String(form.get("password") ?? "");
  let passwordHash: string | undefined;
  if (plain) {
    const next = password.safeParse(plain);
    if (!next.success) return fail(next.error.issues[0]!.message, { password: next.error.issues[0]!.message });
    passwordHash = await hashPassword(next.data);
  }
  const [user] = await db()
    .update(schema.adminUsers)
    .set({ role: nextRole.data, disabledAt: disabled ? new Date() : null, ...(passwordHash && { passwordHash }) })
    .where(eq(schema.adminUsers.id, id.data))
    .returning();
  if (!user) return fail("That person no longer exists.");
  // Any change of access takes effect at once.
  await db().delete(schema.adminSessions).where(eq(schema.adminSessions.userId, user.id));
  await audit(staff, "Changed staff access", `${user.email}: ${user.role}${disabled ? ", disabled" : ""}${passwordHash ? ", new password" : ""}`);
  revalidatePath("/admin/staff");
  return ok("Saved. They will need to sign in again.");
}
