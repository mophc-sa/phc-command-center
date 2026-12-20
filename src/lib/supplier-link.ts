// Supplier link helpers (design 2026-12-20): the URL, the message the pricer sends, and the
// supplier's own copy of what they priced (Excel rows). Pure; the page and the panel call them.
import type { Lang } from "@/lib/i18n";
import type { PortalInvitation } from "@/lib/supplier-portal";

export const quoteLink = (origin: string, token: string): string => `${origin.replace(/\/+$/, "")}/quote/${token}`;

/** The email body: the link, the code, the reply-by date. No project details beyond the code the supplier sees anyway. */
export function linkMessage(link: string, code: string, replyBy: string, lang: Lang): string {
  return lang === "ar"
    ? `أرسلت لكم PHC طلب تسعير جديداً.\nافتحوا الرابط: ${link}\nالرمز: ${code}\nموعد الرد: ${replyBy}`
    : `PHC has sent you a new pricing request.\nOpen this link: ${link}\nCode: ${code}\nReply by: ${replyBy}`;
}

export const linkSubject = (projectCode: string, lang: Lang): string =>
  lang === "ar" ? `طلب تسعير من PHC — ${projectCode}` : `PHC pricing request — ${projectCode}`;

/** The supplier's copy: one row per line with what it entered, plus the terms at the top. */
export function copyRows(inv: PortalInvitation, lang: Lang): (string | number | null)[][] {
  const ar = lang === "ar";
  const head = ar
    ? ["#", "البند", "الكمية", "الوحدة", "سعر الوحدة", "مع الشاشة", "ملاحظة"]
    : ["#", "Item", "Qty", "Unit", "Unit price", "With screen", "Note"];
  return [
    [ar ? "الطلب" : "Request", inv.project_code],
    [ar ? "مدة التوريد (أيام)" : "Lead time (days)", inv.terms.lead_time_days ?? null],
    [ar ? "شروط الدفع" : "Payment terms", inv.terms.payment_terms ?? null],
    [ar ? "العرض صالح حتى" : "Valid until", inv.terms.valid_until ?? null],
    [],
    head,
    ...inv.lines.map((l) => [l.line_number ?? null, l.sign_type ?? l.description ?? null, l.quantity ?? null, l.unit ?? null,
      l.unit_cost ?? null, l.unit_cost_with_screen ?? null, l.spec_difference ?? null]),
  ];
}
