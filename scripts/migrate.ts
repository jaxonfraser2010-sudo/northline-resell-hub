import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connect } from "../src/db/connection";

async function main() {
  const sql = connect("direct", 1);
  try {
    await migrate(drizzle(sql), { migrationsFolder: "./drizzle", migrationsSchema: "shop_migrations" });
    // Deny by default: no policies are defined, so only the table owner (this server) has access.
    const tables = await sql<{ tablename: string }[]>`select tablename from pg_tables where schemaname = 'shop' and not rowsecurity`;
    for (const { tablename } of tables) await sql`alter table shop.${sql(tablename)} enable row level security`;
    console.log("Database schema is up to date.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
