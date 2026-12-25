import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { unsubscribe } from "@/lib/marketing";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function leave(formData: FormData) {
  "use server";
  await unsubscribe(String(formData.get("token") ?? ""));
  redirect("/unsubscribe?done=1");
}

// A button, not an instant opt-out: mail scanners open links and would unsubscribe people.
export default async function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  const { token, done } = await searchParams;
  return (
    <div className="frame min-h-[60vh] pt-10 pb-24 lg:pt-16">
      <h1 className="display-lg">{done ? "You are unsubscribed" : "Unsubscribe"}</h1>
      <p className="mt-4 max-w-md text-charcoal">{done ? "We will not send you any more of these emails. Emails about orders you place are not affected." : "Stop receiving these emails from us."}</p>
      {!done && typeof token === "string" && (
        <form action={leave} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn btn-ink">
            Unsubscribe
          </button>
        </form>
      )}
    </div>
  );
}
