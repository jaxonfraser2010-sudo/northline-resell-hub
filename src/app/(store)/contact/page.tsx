import Link from "next/link";
import { ContactForms } from "@/components/store/contact-forms";
import { pageMetadata } from "@/lib/page-metadata";
import { getSettings } from "@/lib/settings";

export const revalidate = 300;
export const generateMetadata = () => pageMetadata({ title: "Contact us", description: "Ask about a product or get help with an order.", path: "/contact" });

export default async function ContactPage() {
  const { business } = await getSettings();
  const rows = [
    ["Email", business.email],
    ["Phone", business.phone],
    ["Address", business.address],
    ["Hours", business.hours],
    ["Response time", business.responseTime],
  ] as const;
  return (
    <div className="frame grid gap-14 pt-10 pb-24 lg:grid-cols-[1fr_1.3fr] lg:gap-24 lg:pt-16">
      <div>
        <h1 className="display-lg">Contact us</h1>
        <p className="mt-4 max-w-md text-charcoal">Ask about a product, its condition or an order. We are happy to help before you buy.</p>
        <dl className="mt-10 max-w-md text-sm">
          {rows.map(([label, value]) =>
            // Email and response time always show, so a missing one is obvious. The rest are optional.
            value || label === "Email" || label === "Response time" ? (
              <div key={label} className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3">
                <dt className="text-graphite">{label}</dt>
                <dd className="whitespace-pre-line">
                  {label === "Email" && value ? (
                    <a href={`mailto:${value}`} className="underline underline-offset-2">
                      {value}
                    </a>
                  ) : (
                    (value ?? <span className="text-graphite">To be added</span>)
                  )}
                </dd>
              </div>
            ) : null,
          )}
        </dl>
        <p className="mt-8 text-sm">
          <Link href="/policies/faq" className="link">
            Read frequently asked questions
          </Link>
        </p>
      </div>
      <ContactForms responseTime={business.responseTime ?? "to be confirmed"} />
    </div>
  );
}
