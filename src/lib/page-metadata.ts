import "server-only";
import type { Metadata } from "next";
import { getSettings } from "./settings";

/**
 * Title, description, canonical link and share card for one page. Next.js replaces the whole
 * Open Graph block rather than merging it, so every page has to restate the brand.
 */
export async function pageMetadata({
  title,
  description,
  path,
  image,
}: {
  title: string;
  description: string;
  path: string;
  image?: { url: string; alt: string };
}): Promise<Metadata> {
  const { brand } = await getSettings();
  const text = (description || brand.description).replace(/\s+/g, " ").trim();
  const short = text.length > 158 ? `${text.slice(0, 155).trimEnd()}…` : text;
  const card = { width: 1200, height: 630, ...(image ?? { url: "/og/site.jpg", alt: `${brand.name}. ${brand.tagline}` }) };
  return {
    title,
    description: short,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: brand.name, locale: "en_CA", title: `${title} | ${brand.name}`, description: short, url: path, images: [card] },
    twitter: { card: "summary_large_image", title: `${title} | ${brand.name}`, description: short, images: [card] },
  };
}
