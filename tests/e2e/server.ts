/** Builds and serves the store for browser tests: fresh database, stand-in Stripe, no email. */
import { spawn, spawnSync } from "node:child_process";
import { resetDatabase } from "../support/database";
import { FakeStripe } from "../support/fake-stripe";
import { E2E } from "./env";

async function main() {
  const env = {
    ...process.env,
    NODE_ENV: "production" as const,
    E2E: "1",
    DATABASE_URL: E2E.database,
    POSTGRES_URL: "",
    POSTGRES_URL_NON_POOLING: "",
    NETLIFY_DB_URL: "",
    NEXT_PUBLIC_SITE_URL: E2E.site,
    ADMIN_SETUP_TOKEN: E2E.setupToken,
    CRON_SECRET: E2E.cronSecret,
    STRIPE_SECRET_KEY: "sk_test_123",
    STRIPE_WEBHOOK_SECRET: E2E.webhookSecret,
    STRIPE_API_BASE: `http://localhost:${E2E.stripePort}`,
    RESEND_API_KEY: "",
    EMAIL_FROM: "",
    SUPABASE_URL: "",
  };
  await resetDatabase(E2E.database);
  const build = spawnSync("npx", ["next", "build"], { env, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
  if (build.status !== 0) {
    console.error(build.stdout);
    process.exit(1);
  }
  const stripe = new FakeStripe({
    port: E2E.stripePort,
    validator: process.env.STRIPE_MOCK_URL,
    webhookUrl: `${E2E.site}/api/stripe/webhook`,
    webhookSecret: E2E.webhookSecret,
  });
  await stripe.start();
  const next = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", "3100"], { env, stdio: "inherit" });
  const stop = () => {
    stripe.stop();
    next.kill();
    process.exit(0);
  };
  process.on("SIGTERM", stop).on("SIGINT", stop);
  next.on("exit", (code) => process.exit(code ?? 1));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
