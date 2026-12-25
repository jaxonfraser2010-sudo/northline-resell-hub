import postgres from "postgres";

/**
 * Accepts DATABASE_URL, the name Netlify's database sets, and the names Vercel's Supabase
 * integration sets.
 * Query parameters are dropped because poolers add ones PostgreSQL itself rejects.
 */
export function connect(kind: "pooled" | "direct", max: number) {
  const { DATABASE_URL, NETLIFY_DB_URL, POSTGRES_URL, POSTGRES_URL_NON_POOLING } = process.env;
  const direct = kind === "direct" ? POSTGRES_URL_NON_POOLING : undefined;
  const raw = direct || DATABASE_URL || POSTGRES_URL || NETLIFY_DB_URL;
  if (!raw) throw new Error("No database configured. Set DATABASE_URL, or add a database in your hosting account.");
  const url = new URL(raw);
  url.search = "";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return postgres(url.toString(), {
    max,
    ssl: local ? false : "require",
    prepare: false, // transaction poolers do not support prepared statements
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
}
