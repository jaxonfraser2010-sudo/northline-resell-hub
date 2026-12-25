export const E2E = {
  site: "http://localhost:3100",
  database: process.env.E2E_DATABASE_URL ?? "postgres://postgres@localhost:5433/store_e2e",
  stripePort: 12121,
  setupToken: "e2e-setup-token-0123456789abcdef",
  cronSecret: "e2e-cron-secret",
  webhookSecret: "whsec_e2e_secret",
};

export const PAGES = [
  "/", "/shop", "/collections/fragrances", "/collections/accessories", "/collections/new-arrivals", "/collections/exclusive",
  "/collections/coming-soon", "/products/xerjoff-naxos", "/products/maison-francis-kurkdjian-baccarat-rouge-540",
  "/products/arcteryx-beanie-black", "/products/creed-aventus", "/cart", "/contact", "/policies/terms", "/policies/privacy",
  "/policies/returns", "/policies/shipping", "/policies/faq", "/policies/authenticity",
];
