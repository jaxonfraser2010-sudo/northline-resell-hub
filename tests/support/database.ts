import { execFileSync } from "node:child_process";
import postgres from "postgres";

/** Drops and rebuilds a test database. Refuses anything not clearly named as one. */
export async function resetDatabase(url: string) {
  const name = new URL(url).pathname.slice(1);
  if (!/_(test|e2e)$/.test(name)) throw new Error(`Refusing to reset "${name}". Test databases must end in _test or _e2e.`);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql`drop schema if exists shop cascade`;
  await sql`drop schema if exists shop_migrations cascade`;
  await sql.end();
  const env = { ...process.env, DATABASE_URL: url, POSTGRES_URL: "", POSTGRES_URL_NON_POOLING: "", NETLIFY_DB_URL: "" };
  for (const script of ["scripts/migrate.ts", "scripts/seed.ts"]) execFileSync("npx", ["tsx", script], { env, stdio: "pipe" });
}
