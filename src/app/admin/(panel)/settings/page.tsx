import { ActionForm, Area, Check, Input, Select } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { stripeMode } from "@/lib/env";
import { checkoutSteps } from "@/lib/readiness";
import { getSettings } from "@/lib/settings";
import { saveSettings } from "../../actions/site";

export const metadata = { title: "Settings" };

const dollars = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2));

export default async function SettingsPage() {
  await requireStaff("settings");
  const s = await getSettings();
  const waiting = checkoutSteps(s).filter((step) => !step.done && step.key !== "open");
  return (
    <>
      <PageHead title="Settings" />
      <div className="max-w-3xl space-y-6">
        <Card id="brand" title="Brand" note="Changing the name updates the logo, page titles, emails and link previews everywhere.">
          <ActionForm action={saveSettings} hidden={{ card: "brand" }}>
            <Input label="Store name" name="name" defaultValue={s.brand.name} hint="Up to 40 characters. The logo shows it in capitals. Short names look best." />
            <Input label="Tagline" name="tagline" defaultValue={s.brand.tagline} hint="Shown in browser tabs and search results." />
            <Area label="Short description" name="description" rows={2} defaultValue={s.brand.description} hint="Shown when someone shares your link." />
            <Input label="Instagram link" name="instagramUrl" type="url" defaultValue={s.brand.instagramUrl ?? ""} optional hint="https://www.instagram.com/yourname" />
          </ActionForm>
        </Card>
        <Card id="business" title="Business details" note="Shown on the contact page, in policies, on orders and in emails. Customers must be able to see who they are buying from.">
          <ActionForm action={saveSettings} hidden={{ card: "business" }}>
            <Input label="Legal business name" name="legalName" defaultValue={s.business.legalName ?? ""} hint="Your registered name, or your own full name if you are a sole proprietor." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Contact email" name="email" type="email" defaultValue={s.business.email ?? ""} />
              <Input label="Phone" name="phone" type="tel" defaultValue={s.business.phone ?? ""} optional />
            </div>
            <Area label="Mailing address" name="address" rows={3} defaultValue={s.business.address ?? ""} hint="This is public. Consider a business mailbox rather than your home address." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Hours" name="hours" defaultValue={s.business.hours ?? ""} optional />
              <Input label="Response time" name="responseTime" defaultValue={s.business.responseTime ?? ""} optional hint="Only promise what you can keep." />
            </div>
          </ActionForm>
        </Card>
        <Card id="shipping" title="Shipping" note="The store ships within Canada only. Get a real quote for fragrance, because it needs a service that accepts dangerous goods.">
          <ActionForm action={saveSettings} hidden={{ card: "shipping" }}>
            <div className="grid gap-5 sm:grid-cols-3">
              <Input label="Rate per order" name="flat" inputMode="decimal" defaultValue={dollars(s.shipping.flatCents)} hint="In CAD. Use 0 for free." />
              <Input label="Rate to the territories" name="territories" inputMode="decimal" defaultValue={dollars(s.shipping.territoriesCents)} optional hint="Blank uses the same rate." />
              <Input label="Free shipping over" name="freeOver" inputMode="decimal" defaultValue={dollars(s.shipping.freeOverCents)} optional />
            </div>
            <Input label="Dispatch time" name="dispatchEstimate" defaultValue={s.shipping.dispatchEstimate ?? ""} optional hint="For example: within 2 business days" />
            <Input label="Delivery estimate" name="deliveryEstimate" defaultValue={s.shipping.deliveryEstimate ?? ""} optional hint="For example: 3 to 8 business days" />
          </ActionForm>
        </Card>
        <Card id="tax" title="Sales tax" note="When you are registered, the store charges the GST/HST rate of the delivery province: 15% in New Brunswick, for example. It does not collect separate provincial taxes such as BC PST or Quebec QST. Ask an accountant which registrations you need.">
          <ActionForm action={saveSettings} hidden={{ card: "tax" }}>
            <Select label="GST/HST status" name="status" defaultValue={s.tax.status}>
              <option value="undecided">Not decided yet</option>
              <option value="not_registered">Not registered. Do not charge tax</option>
              <option value="registered">Registered. Charge GST/HST</option>
            </Select>
            <Input label="GST/HST number" name="gstHstNumber" defaultValue={s.tax.gstHstNumber ?? ""} hint="Shown on orders. Leave blank if you are not registered." />
          </ActionForm>
        </Card>
        <Card id="checkout" title="Checkout" note={`Stripe: ${{ live: "live keys. Real cards will be charged", test: "test keys. No real money moves", none: "not connected" }[stripeMode()]}.`}>
          {waiting.length > 0 && (
            <div className="mb-5 border border-line bg-paper p-4 text-sm">
              <p>Still to do before anyone can pay:</p>
              <ul className="mt-2 list-disc pl-5">
                {waiting.map((w) => (
                  <li key={w.key}>{w.title}</li>
                ))}
              </ul>
            </div>
          )}
          <ActionForm action={saveSettings} hidden={{ card: "checkout" }}>
            <Check name="policiesReviewed" defaultChecked={s.checkout.policiesReviewed}>
              I have read every policy page and had them reviewed. This removes the “draft” notice.
            </Check>
            <Check name="open" defaultChecked={s.checkout.open}>
              Checkout is open
            </Check>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
