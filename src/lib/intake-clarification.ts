/**
 * The clarification email for a request the intake gate sent back for
 * information. A person copies and sends it; nothing is sent from here.
 *
 * Built from the reviewer's own items (info_required_items, which carry the
 * detail: "the structural drawings only"), else from the gate's missing keys.
 * Deterministic on purpose: a template cannot invent an ask, and no tender text
 * goes to an AI provider for it.
 */
import { missingIntakeFields, type IntakeRecord } from "@/lib/intake-assessment";

type Lang = "en" | "ar";

// Only what the client can answer. request_type and sales_owner are ours to set.
const CLIENT_ASKS: Record<string, { en: string; ar: string }> = {
  project: { en: "The project name", ar: "اسم المشروع" },
  client: { en: "The company name the quotation should be addressed to", ar: "اسم الجهة التي يُوجَّه إليها عرض السعر" },
  contact: { en: "A contact person with email or phone", ar: "شخص للتواصل مع البريد أو الهاتف" },
  deadline: { en: "The submission deadline", ar: "موعد التقديم" },
  location: { en: "The project location (city)", ar: "موقع المشروع (المدينة)" },
  scope: { en: "The signage scope required", ar: "نطاق أعمال اللوحات المطلوب" },
  boq: { en: "The BOQ (bill of quantities)", ar: "جدول الكميات (BOQ)" },
  drawings: { en: "The signage drawings and location plan", ar: "مخططات اللوحات ومخطط المواقع" },
  specs: { en: "The specifications", ar: "المواصفات" },
  owner_entity: { en: "The project owner (government entity)", ar: "مالك المشروع (الجهة الحكومية)" },
  main_contractor: { en: "The main contractor", ar: "المقاول الرئيسي" },
};

export type ClarificationRecord = IntakeRecord & {
  info_required_items?: string[] | null;
  info_due_date?: string | null;
};

export function clarificationItems(r: ClarificationRecord, lang: Lang): string[] {
  const typed = (r.info_required_items ?? []).map((s) => s.trim()).filter(Boolean);
  if (typed.length > 0) return typed;
  return missingIntakeFields(r).flatMap((m) => (CLIENT_ASKS[m.key] ? [CLIENT_ASKS[m.key][lang]] : []));
}

export function clarificationEmail(r: ClarificationRecord, lang: Lang): string {
  const items = clarificationItems(r, lang);
  const ref = [r.project_name?.trim(), r.client_rfq_reference?.trim()].filter(Boolean).join(" — ");
  const name = r.contact_name?.trim();
  const list = items.map((i) => `- ${i}`).join("\n");
  if (lang === "ar") {
    return [
      `الموضوع: طلب استيضاح${ref ? ` — ${ref}` : ""}`,
      "",
      `${name ? `الأستاذ/ة ${name}` : "السادة الكرام"}، تحية طيبة،`,
      "",
      `شكرًا لطلبكم${ref ? ` بخصوص ${ref}` : ""}. لإكمال تسعير أعمال اللوحات نحتاج ما يلي:`,
      list,
      "",
      r.info_due_date ? `نرجو التكرم بإرسالها قبل ${r.info_due_date} حتى نلتزم بموعد التقديم.` : "نرجو التكرم بإرسالها في أقرب وقت حتى نلتزم بموعد التقديم.",
      "",
      "مع التحية،",
      "PHC",
    ].join("\n");
  }
  return [
    `Subject: Clarification request${ref ? ` — ${ref}` : ""}`,
    "",
    `Dear ${name || "Sir/Madam"},`,
    "",
    `Thank you for your enquiry${ref ? ` for ${ref}` : ""}. To complete our pricing of the signage works we need:`,
    list,
    "",
    r.info_due_date ? `Could you please send them by ${r.info_due_date}, so we can meet the submission date?` : "Could you please send them at your earliest convenience, so we can meet the submission date?",
    "",
    "Best regards,",
    "PHC",
  ].join("\n");
}
