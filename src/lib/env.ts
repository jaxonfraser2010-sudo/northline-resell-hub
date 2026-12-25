import "server-only";

/** Which host built this copy of the site. next.config.ts fixes it at build time. */
export const host = (): "netlify" | "vercel" | null => {
  const name = process.env.BUILT_ON;
  return name === "netlify" || name === "vercel" ? name : null;
};

/** Public address of the site, without a trailing slash. */
export function siteUrl(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const hosted = host() === "netlify" ? process.env.URL : vercel ? `https://${vercel}` : null;
  return (process.env.NEXT_PUBLIC_SITE_URL || hosted || "http://localhost:3000").replace(/\/+$/, "");
}

export type StripeMode = "live" | "test" | "none";

/** Which mode the configured key belongs to. Both halves are needed to take payments. */
export function stripeMode(): StripeMode {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!process.env.STRIPE_WEBHOOK_SECRET) return "none";
  if (/^(sk|rk)_live_/.test(key)) return "live";
  if (/^(sk|rk)_test_/.test(key)) return "test";
  return "none";
}

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
