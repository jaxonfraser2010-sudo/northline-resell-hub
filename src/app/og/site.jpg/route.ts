import { siteCard } from "@/lib/og";
import { getSettings } from "@/lib/settings";

export const revalidate = 3600;

export async function GET() {
  const { brand, hero } = await getSettings();
  return siteCard(brand.name, hero.headline, hero.imageUrl);
}
