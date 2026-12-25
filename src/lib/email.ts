import "server-only";
import { RESALE_DISCLAIMER } from "@/content/disclaimer";
import { emailConfigured } from "./env";
import { logoText } from "./names";
import type { Settings } from "./settings-schema";

export type EmailResult = { sent: true } | { sent: false; reason: string };

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sends through Resend. Never throws: a mail problem must not undo a paid order. */
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | null;
  unsubscribeUrl?: string;
}): Promise<EmailResult> {
  if (!emailConfigured()) return { sent: false, reason: "email is not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject.replace(/[\r\n]+/g, " "),
        html: input.html,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        ...(input.unsubscribeUrl
          ? { headers: { "List-Unsubscribe": `<${input.unsubscribeUrl}>` } }
          : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { sent: true };
    return { sent: false, reason: `email provider answered ${res.status}` };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : "network error" };
  }
}

/** Shared frame. The footer carries the sender details CASL requires. */
export function emailLayout(settings: Settings, body: string, unsubscribeUrl?: string): string {
  const { brand, business } = settings;
  const sender = [business.legalName, business.address, business.email, business.phone].filter(Boolean).map((v) => escapeHtml(v!));
  return `<!doctype html><html lang="en"><body style="margin:0;background:#f4f4f5;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#0c0c0d">
<div style="max-width:560px;margin:0 auto;background:#fff;padding:40px 32px">
<p style="margin:0 0 32px;font-size:18px;letter-spacing:6px">${escapeHtml(logoText(brand.name))}</p>
${body}
<p style="margin:40px 0 0;padding-top:20px;border-top:1px solid #dcdde0;font-size:12px;line-height:1.6;color:#5d5f64">${sender.join("<br>")}</p>
${unsubscribeUrl ? `<p style="font-size:12px;color:#5d5f64"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#5d5f64">Unsubscribe</a></p>` : ""}
<p style="font-size:11px;line-height:1.6;color:#5d5f64">${escapeHtml(RESALE_DISCLAIMER)}</p>
</div></body></html>`;
}
