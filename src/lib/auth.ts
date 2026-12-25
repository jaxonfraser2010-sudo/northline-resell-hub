import "server-only";
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-admin" : "admin";
const SESSION_HOURS = 12;
const COST = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 } as const;

const scrypt = (password: string, salt: Buffer, params: { N: number; r: number; p: number }) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCallback(password.normalize("NFKC"), salt, 64, { ...params, maxmem: COST.maxmem }, (e, key) => (e ? reject(e) : resolve(key))),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = await scrypt(password, Buffer.from(salt, "base64url"), { N: Number(N), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Spends the same time on an unknown email, so timing does not reveal who has an account. */
let decoy: Promise<string> | undefined;
export const decoyHash = () => (decoy ??= hashPassword(randomBytes(16).toString("hex")));

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  // Only a hash is stored: a leaked database cannot be used to sign in.
  await db().insert(schema.adminSessions).values({ tokenHash: digest(token), userId, expiresAt });
  await db().update(schema.adminUsers).set({ lastLoginAt: new Date() }).where(eq(schema.adminUsers.id, userId));
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().delete(schema.adminSessions).where(eq(schema.adminSessions.tokenHash, digest(token)));
  jar.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

export type Staff = { id: string; email: string; name: string; role: Role };

export const currentStaff = cache(async (): Promise<Staff | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { adminSessions, adminUsers } = schema;
  const [row] = await db()
    .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, role: adminUsers.role })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(and(eq(adminSessions.tokenHash, digest(token)), gt(adminSessions.expiresAt, new Date()), isNull(adminUsers.disabledAt)));
  return row ?? null;
});

/** What each role may do. Checked on the server by every page and every action. */
const PERMISSIONS = {
  orders: ["owner", "manager", "fulfilment"],
  products: ["owner", "manager"],
  content: ["owner", "manager"],
  messages: ["owner", "manager", "fulfilment"],
  audience: ["owner", "manager"],
  settings: ["owner"],
  staff: ["owner"],
} satisfies Record<string, Role[]>;
export type Permission = keyof typeof PERMISSIONS;

export const can = (staff: Staff, permission: Permission) => (PERMISSIONS[permission] as Role[]).includes(staff.role);

/** Use at the top of every admin page and action. Never returns for the wrong person. */
export async function requireStaff(permission?: Permission): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  if (permission && !can(staff, permission)) redirect("/admin?denied=1");
  return staff;
}

export async function hasAnyStaff(): Promise<boolean> {
  return (await db().select({ id: schema.adminUsers.id }).from(schema.adminUsers).limit(1)).length > 0;
}

export async function audit(staff: Staff | { email: string }, action: string, detail = ""): Promise<void> {
  await db().insert(schema.auditLog).values({ actor: staff.email, action, detail: detail.slice(0, 500) });
}
