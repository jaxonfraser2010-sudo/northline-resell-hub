import { RESALE_DISCLAIMER } from "./disclaimer";

/**
 * Starting text for the policy pages. These are drafts for a lawyer to review, not
 * legal advice. {{tokens}} are filled from Admin > Settings when the page is shown.
 */
export const POLICY_PAGES = [
  {
    slug: "shipping",
    title: "Shipping policy",
    summary: "Where we ship, what it costs and how fragrance travels.",
    body: `## Where we ship

We ship to addresses in Canada. We do not ship to other countries.

## Cost

{{shipping_rates}}.

You will see the exact shipping charge, along with any sales tax and the full total, before you enter payment details.

## Timing

- **Dispatch:** {{dispatch}}
- **Delivery after dispatch:** {{delivery}}

These are estimates. If your order has not been delivered within 30 days of the date you ordered, or of a later date we agreed with you, you can cancel it for a full refund. Write to {{email}} and we will refund you within 15 days of your cancellation.

## How fragrance travels

Most perfume contains alcohol, which Canadian transport rules treat as a flammable liquid. We send fragrance only with services that accept it, packed and marked the way the carrier requires. This normally means ground delivery, and some remote addresses may not be reachable. If we cannot ship to your address we will tell you and refund you in full.

## Tracking

When your order ships we add the carrier and tracking number to your order page.

## Lost or damaged in transit

Your order is our responsibility until it reaches you. If it arrives damaged or does not arrive, write to {{email}}. Photographs of the parcel and the item help us resolve it quickly.`,
  },
  {
    slug: "returns",
    title: "Refund and return policy",
    summary: "What can come back, how to start a return and who pays.",
    body: `## Your legal rights come first

Consumer law gives you rights that no store policy can take away, including under New Brunswick's *Consumer Product Warranty and Liability Act* and, where it applies, the *Consumer Protection Act*. If you live in another province, its consumer law may also protect you. This policy adds to those rights. Nothing in it limits them.

## If something is wrong

If an item arrives damaged, is not what you ordered, or does not match its listing, write to {{email}} as soon as you can, ideally within 14 days of delivery. Include your order number and photographs.

We will offer a full refund or, if we have one, a replacement. We pay the return shipping, and we refund your original shipping charge.

## If you change your mind

You can return an item within **14 days of delivery** if it is in the same condition as when it reached you:

- **Fragrance** must be unopened and unused. If it arrived sealed, the seal must be intact.
- **Accessories** must be unworn, unwashed and with any tags still attached.

For these returns you pay the return shipping, and the original shipping charge is not refunded.

## How to return something

1. Write to {{email}} with your order number, or use the order form on our [contact page](/contact).
2. Wait for our reply before sending anything. Perfume is regulated in transit, so we will tell you which service to use.
3. Pack the item securely and keep your proof of postage.

## Refunds

We inspect returns when they arrive and refund the card you paid with within 5 business days of approving the return. Your bank may take a few more days to show it.

If we do not accept a return, we will explain why and send the item back to you.

## Cancelling an order

If your order has not shipped, write to {{email}} and we will cancel it and refund you in full.`,
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    summary: "What we collect, why, who handles it and how to have it removed.",
    body: `This policy explains how {{brand}}, operated by {{legal_name}}, handles personal information. We follow the principles in Canada's *Personal Information Protection and Electronic Documents Act* (PIPEDA).

## What we collect and why

| Information | Why we need it |
| --- | --- |
| Name, email, delivery address and, if you give it, phone number | To fulfil your order and contact you about it |
| What you ordered, and the amounts paid | To fulfil orders, handle returns and keep tax records |
| Messages you send us | To answer you |
| Your email, if you join the newsletter | To send you the emails you asked for |
| Your email, if you ask to be notified about an item | To write to you once, when that item is available |
| A scrambled form of your network address, for up to a day | To limit abuse of our forms and checkout |

We do not ask for anything else, and we do not buy information about you.

## Payment details

Card payments are handled by Stripe on Stripe's own payment page. We never see or store your card number. Stripe tells us whether the payment succeeded and gives us a reference number.

## Who else handles your information

We share only what each service needs to do its work:

- **Stripe** processes payments.
- **Vercel** hosts this website.
- **Supabase** hosts our database.
- **Resend** delivers our emails.
- **The delivery carrier** receives your name, address and, if needed, your phone number.

Some of these companies store information outside Canada, where it is subject to the laws of that country. We do not sell or rent personal information. We may disclose it if the law requires us to.

## Emails

We send marketing email only if you ticked a box asking for it. The box is never ticked for you. Every marketing email has an unsubscribe link, and you can also write to {{email}}. We act on requests within 10 business days at most.

Emails about an order you placed are not marketing, and you will receive them either way.

## Cookies and storage

We use only what the store needs to work. Your bag is saved in your own browser, and one short-lived cookie remembers a checkout in progress. We do not use advertising or analytics cookies. Stripe sets its own cookies on its payment page to prevent fraud.

## How long we keep it

- **Orders:** six years after the end of the tax year they relate to, because tax law requires it.
- **Checkouts you did not finish:** 30 days.
- **Messages:** two years.
- **Marketing and notification emails:** until you unsubscribe. We keep a record that you unsubscribed so that we do not write to you again.

## How we protect it

The site uses encrypted connections. Access to customer information is limited to staff accounts with passwords and assigned roles, and passwords are stored only in hashed form. No system is perfectly secure. If a breach creates a real risk of significant harm to you, we will tell you and the Privacy Commissioner of Canada.

## Your choices

You can ask to see the personal information we hold about you, correct it, or have it deleted. We may need to keep some records, such as orders, where the law requires it. Write to the person responsible for privacy at {{legal_name}}, at {{email}}. We will respond within 30 days.

If you are not satisfied, you can contact the [Office of the Privacy Commissioner of Canada](https://www.priv.gc.ca/).

## Changes

If we change this policy we will update this page and the date shown on it.`,
  },
  {
    slug: "terms",
    title: "Terms and conditions",
    summary: "The agreement between you and us when you order.",
    body: `These terms apply when you use this website or place an order. The seller is {{legal_name}}, operating as {{brand}}.

- **Address:** {{address}}
- **Email:** {{email}}
- **Phone:** {{phone}}

## Independent resale

${RESALE_DISCLAIMER}

## Products

We resell items made by others. Each listing states the brand, product, price and, where we have confirmed them, the size, condition, packaging and how the item was checked. Where something is not yet confirmed, the listing says so. Please ask before ordering if a detail matters to you.

Some pictures are illustrations rather than photographs. They are labelled, and they do not show the item you will receive. Rely on the written details.

## Prices, tax and shipping

Prices are in Canadian dollars. {{tax}}

Shipping: {{shipping_rates}}. You will see every charge and the final total before you pay.

If a price is plainly wrong because of an error, we will contact you before taking the order further. You can choose to continue at the correct price or cancel for a full refund.

## Placing an order

Before paying, you can review your order, correct any mistake, and decide whether to go ahead. Your order is a contract once your payment is confirmed and we show you an order confirmation. We will also email you a copy if our email service is active. Please keep or print the confirmation.

If we cannot supply something you paid for, we will tell you promptly and refund you in full.

## Payment

Stripe processes payments. We do not receive your card number.

## Delivery, returns and cancellation

Our [shipping policy](/policies/shipping) and [refund and return policy](/policies/returns) form part of these terms.

## Your legal rights

Nothing in these terms limits rights you have under the consumer protection laws of New Brunswick or of the province where you live. If a term conflicts with those laws, the law applies.

## Using the website

Please do not interfere with the site, try to access areas meant for staff, or copy our text and pictures for commercial use without permission.

## Law

These terms are governed by the laws of New Brunswick and the laws of Canada that apply there. If you are a consumer in another province, you keep any protections that province's law gives you.

## Contact

Questions about these terms: {{email}}.`,
  },
  {
    slug: "authenticity",
    title: "Authenticity and condition",
    summary: "What each statement on a listing means, and what it does not.",
    body: `We would rather leave a line blank than print something we have not confirmed. Every listing carries the same set of statements, and each one has a precise meaning.

## Authenticity

- **Not yet stated** means we have not published an authenticity statement for this item. Ask us before ordering if this matters to you.
- **Checked by us** means we examined the item ourselves. The listing says how.
- **Checked by a third party** means someone independent examined it. The listing says who.

We are not the brand, and our checks are not a certificate from the brand.

## Condition

- **New, unused** means the item has not been used by us or, to our knowledge, by anyone else.
- **Opened, unused** means the packaging was opened but the item was not used.
- **Lightly used** and **Used** are described in detail on the listing.
- **Not yet stated** means we have not confirmed the condition.

## Packaging and seal

The listing says whether original packaging is included and whether the item is sealed. A missing or opened box is not a fault if the listing said so.

## If an item does not match its listing

Write to {{email}}. If an item is not what we described, you will get a full refund and we will pay the return shipping. See our [refund and return policy](/policies/returns).

## Independent resale

${RESALE_DISCLAIMER}`,
  },
  {
    slug: "faq",
    title: "Frequently asked questions",
    summary: "Short answers to the things people ask most.",
    body: `## Are you an official retailer for these brands?

No. We are an independent resale business. We are not affiliated with, or authorized by, the brands we list.

## How do I know an item is genuine?

Each listing states whether and how the item was checked. If a listing says "Not yet stated", we have not published a claim, and you are welcome to ask us before you order. See [Authenticity and condition](/policies/authenticity).

## Are the pictures of the actual item?

Not always. Pictures labelled "Illustration" are artwork standing in until we photograph the real item. Rely on the written details, and ask us for photographs if you would like them.

## Which currency are prices in?

Canadian dollars.

## What will I pay in total?

Your bag shows the subtotal. Checkout shows shipping, any sales tax and the final total before you enter payment details.

## Where do you ship?

Within Canada only. See our [shipping policy](/policies/shipping).

## How do I pay?

By card, through Stripe's secure payment page. We never see your card number.

## Can I return something?

Yes, within the limits in our [refund and return policy](/policies/returns). Unopened fragrance and unworn accessories can come back within 14 days of delivery. If we made a mistake, we put it right at our cost.

## When will a coming soon item arrive?

We do not guess at dates. Choose "Notify me" on the item and we will write to you once, when it is available.

## How do I track my order?

Your order page shows the carrier and tracking number once it ships. You will find the link on your confirmation.`,
  },
] as const;
