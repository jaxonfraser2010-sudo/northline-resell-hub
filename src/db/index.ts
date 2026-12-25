import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { connect } from "./connection";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;
const store = globalThis as unknown as { __db?: Db };

/** Created on first use, so importing this file never needs a database. */
export function db(): Db {
  return (store.__db ??= drizzle(connect("pooled", 5), { schema }));
}

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
