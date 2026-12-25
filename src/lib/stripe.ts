import "server-only";
import Stripe from "stripe";

let client: Stripe | undefined;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured.");
  // STRIPE_API_BASE exists only so tests can point at Stripe's own mock server.
  const base = process.env.NODE_ENV === "test" || process.env.E2E === "1" ? process.env.STRIPE_API_BASE : undefined;
  const override = base ? new URL(base) : null;
  return (client ??= new Stripe(key, {
    maxNetworkRetries: 2,
    timeout: 20_000,
    ...(override && {
      protocol: override.protocol.replace(":", "") as "http" | "https",
      host: override.hostname,
      port: override.port,
    }),
  }));
}
