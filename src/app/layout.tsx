import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { siteUrl } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import "./globals.css";

const tenor = localFont({ src: "../fonts/tenor-sans.woff2", variable: "--font-tenor", display: "swap", weight: "400" });
const hanken = localFont({ src: "../fonts/hanken-grotesk.woff2", variable: "--font-hanken", display: "swap", weight: "100 900" });

export const viewport: Viewport = { themeColor: "#0b0b0c", width: "device-width", initialScale: 1 };

export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await getSettings();
  const image = { url: "/og/site.jpg", width: 1200, height: 630, alt: `${brand.name}. ${brand.tagline}` };
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${brand.name} | ${brand.tagline}`, template: `%s | ${brand.name}` },
    description: brand.description,
    applicationName: brand.name,
    openGraph: { type: "website", siteName: brand.name, locale: "en_CA", title: brand.name, description: brand.description, images: [image] },
    twitter: { card: "summary_large_image", title: brand.name, description: brand.description, images: [image] },
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" className={`${tenor.variable} ${hanken.variable}`}>
      <body>{children}</body>
    </html>
  );
}
