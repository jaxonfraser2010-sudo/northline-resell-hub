import "server-only";
import { stripeMode, type StripeMode } from "./env";
import type { Settings } from "./settings-schema";

export type CheckoutState = { mode: Exclude<StripeMode, "none">; open: true } | { mode: StripeMode; open: false };

export type Step = { key: string; done: boolean; title: string; help: string; href: string };

/** What must be true before anyone can pay. Shown to the owner in the admin dashboard. */
export function checkoutSteps(s: Settings): Step[] {
  const mode = stripeMode();
  const steps: Step[] = [
    {
      key: "stripe",
      done: mode !== "none",
      title: "Connect Stripe",
      help: "Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to your hosting settings.",
      href: "/admin",
    },
    {
      key: "business",
      done: Boolean(s.business.legalName && s.business.email && s.business.address),
      title: "Add your legal business name, contact email and mailing address",
      help: "Customers must be able to see who they are buying from.",
      href: "/admin/settings#business",
    },
    {
      key: "shipping",
      done: s.shipping.flatCents !== null,
      title: "Set your shipping rate",
      help: "Shoppers see it before they pay.",
      href: "/admin/settings#shipping",
    },
    {
      key: "tax",
      done: s.tax.status === "not_registered" || (s.tax.status === "registered" && Boolean(s.tax.gstHstNumber)),
      title: "Say whether you are registered for GST/HST",
      help: "If you are, add your registration number. Ask an accountant if you are unsure.",
      href: "/admin/settings#tax",
    },
  ];
  if (mode !== "test") {
    steps.push({
      key: "policies",
      done: s.checkout.policiesReviewed,
      title: "Have your policies reviewed",
      help: "Read each policy, ask a lawyer to check them, then confirm it in settings.",
      href: "/admin/settings#checkout",
    });
  }
  steps.push({
    key: "open",
    done: s.checkout.open,
    title: "Open checkout",
    help: "Turn this on last. Until then nobody can pay.",
    href: "/admin/settings#checkout",
  });
  return steps;
}

export function checkoutState(s: Settings): CheckoutState {
  const mode = stripeMode();
  if (mode === "none" || !checkoutSteps(s).every((step) => step.done)) return { mode, open: false };
  return { mode, open: true };
}
