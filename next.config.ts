import type { NextConfig } from "next";

const supabase = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const dev = process.env.NODE_ENV === "development";

/**
 * Policy for the public pages. They are pre-rendered for speed, so they cannot carry a
 * per-request nonce. /admin, /checkout and /order get a stricter policy in src/proxy.ts.
 */
const publicCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  env: { BUILT_ON: process.env.NETLIFY ? "netlify" : process.env.VERCEL ? "vercel" : "" },
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    remotePatterns: supabase
      ? [{ protocol: "https", hostname: new URL(supabase).hostname, pathname: "/storage/v1/object/public/product-images/**" }]
      : [],
  },
  outputFileTracingIncludes: { "/og/*": ["./public/images/**/*.jpg", "./src/fonts/*.woff"], "/og/products/*": ["./public/images/**/*.jpg", "./src/fonts/*.woff"] },
  experimental: { serverActions: { bodySizeLimit: "4500kb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/((?!admin|checkout|order/).*)",
        headers: [{ key: "Content-Security-Policy", value: publicCsp }],
      },
    ];
  },
};

export default config;
