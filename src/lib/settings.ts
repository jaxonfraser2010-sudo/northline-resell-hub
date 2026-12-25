import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { settingsSchema, type Settings } from "./settings-schema";

/** Reads settings once per request. Missing fields fall back to their defaults. */
export const getSettings = cache(async (): Promise<Settings> => {
  const [row] = await db().select().from(schema.settings).where(eq(schema.settings.id, "site"));
  const parsed = settingsSchema.safeParse(row?.data ?? {});
  if (parsed.success) return parsed.data;
  console.error("Stored settings are invalid; using defaults.", parsed.error.issues);
  return settingsSchema.parse({});
});
