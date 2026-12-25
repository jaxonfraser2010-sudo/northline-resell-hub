import { cronSecret } from "../../src/lib/cron-secret";

/** Netlify runs this once a day. The work itself is in src/app/api/cron/daily. */
export default async function daily() {
  const secret = cronSecret();
  if (!secret) throw new Error("Set ADMIN_SETUP_TOKEN or CRON_SECRET, or the daily clean-up cannot run.");
  const res = await fetch(`${process.env.URL}/api/cron/daily`, { headers: { Authorization: `Bearer ${secret}` } });
  if (!res.ok) throw new Error(`The daily clean-up answered ${res.status}.`);
}

export const config = { schedule: "0 9 * * *" };
