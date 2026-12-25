import type { Metadata } from "next";
import { CartPage } from "@/components/cart/cart-page";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function Page() {
  return (
    <div className="frame min-h-[60vh] pt-10 pb-24 lg:pt-16">
      <h1 className="display-lg mb-8 lg:mb-12">Your bag</h1>
      <CartPage />
    </div>
  );
}
