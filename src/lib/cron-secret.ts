import { createHmac } from "node:crypto";

/**
 * Proves that a request to the daily clean-up came from our own scheduler. Without a
 * CRON_SECRET it is worked out from the setup token, so there is one less value to set.
 */
export function cronSecret(): string | null {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET;
  const token = process.env.ADMIN_SETUP_TOKEN ?? "";
  return token.length >= 24 ? createHmac("sha256", token).update("daily clean-up").digest("hex") : null;
}
