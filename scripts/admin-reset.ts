/** Emergency use: sets a new password for an existing dashboard account.
 *  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' npm run admin:reset */
import { randomBytes, scryptSync } from "node:crypto";
import { connect } from "../src/db/connection";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || password.length < 12) throw new Error("Set ADMIN_EMAIL, and ADMIN_PASSWORD with at least 12 characters.");
  const [N, r, p] = [2 ** 16, 8, 2];
  const salt = randomBytes(16);
  const key = scryptSync(password.normalize("NFKC"), salt, 64, { N, r, p, maxmem: 128 * 1024 * 1024 });
  const hash = ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");
  const sql = connect("direct", 1);
  try {
    const [user] = await sql`update shop.admin_users set password_hash = ${hash}, disabled_at = null where email = ${email} returning id`;
    if (!user) throw new Error("No dashboard account uses that email.");
    await sql`delete from shop.admin_sessions where user_id = ${user.id}`;
    console.log("Password updated. Every device has been signed out.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
