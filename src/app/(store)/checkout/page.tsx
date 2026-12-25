import type { Metadata } from "next";
import { connection } from "next/server";
import { CheckoutForm } from "@/components/cart/checkout-form";
import { consentText } from "@/lib/marketing";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  await connection(); // rendered per request so the page can carry a script nonce
  const { brand } = await getSettings();
  return (
    <div className="frame min-h-[60vh] pt-10 pb-24 lg:pt-16">
      <h1 className="display-lg mb-8 lg:mb-12">Checkout</h1>
      <CheckoutForm marketingConsent={consentText.newsletter(brand.name)} />
    </div>
  );
}
