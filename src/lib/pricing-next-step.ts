// "What now?" for a pricing file: read-only mapping from the file's state to the
// one action that moves it, who owes it and the tab where it is done. It adds no
// rule: SQL decides, pricing-access.ts chooses buttons; this only points at them.
import type { PricingState } from "@/lib/pricing";
import { nextOwner, type NextOwner, type PricingRights, type PricingTab } from "@/lib/pricing-access";
import type { Bi } from "@/lib/pricing-text";

export type NextStep = { owner: NextOwner; mine: boolean; tab: PricingTab; action: Bi };

const ACTION: Record<PricingState, Bi> = {
  received: { en: "Press «Start package review» at the top of the page.", ar: "اضغط «ابدأ دراسة الباكيج» أعلى الصفحة." },
  package_review: {
    en: "Enter or import the BOQ, tick the three checks, then «Freeze and send to the supplier» (or «Price automatically» when history covers it).",
    ar: "أدخل الكميات أو استوردها، علّم البنود الثلاثة، ثم «جمّد وأرسل للمورد» (أو «سعّر تلقائياً» إذا غطّى السجل القديم).",
  },
  needs_info: { en: "Waiting for the rep's answer. When it arrives press «Record the rep's answer».", ar: "بانتظار رد المندوب. عند وصوله اضغط «سجّل رد المندوب»." },
  boq_frozen: { en: "Choose the supplier and the files, then «Send to the supplier».", ar: "اختر المورد والملفات ثم «أرسل للمورد»." },
  at_supplier: { en: "Waiting for the supplier's prices. When they are in, confirm that they go to the GM.", ar: "بانتظار أسعار المورد. عند وصولها أكّد انتقالها للمدير العام." },
  supplier_priced: { en: "Review the supplier prices in Cost review, then build the selling price.", ar: "راجع أسعار المورد في مراجعة التكلفة ثم ابنِ سعر البيع." },
  selling_build: { en: "Set the selling price and send it for finance review.", ar: "حدّد سعر البيع وأرسله لمراجعة المالية." },
  price_review: { en: "Finance reviews the price in Approval: approve, or return lines to the supplier.", ar: "تراجع المالية السعر في الاعتماد: اعتمد، أو أرجع بنوداً للمورد." },
  approved: { en: "Issue the quotation from the Quotations tab.", ar: "أصدر عرض السعر من تبويب عروض الأسعار." },
  quoted: { en: "The quotation is with the client. If they ask for changes, start a client round.", ar: "العرض عند العميل. إن طلب تعديلاً ابدأ جولة عميل." },
  closed: { en: "This file is closed. Nothing to do.", ar: "الملف مغلق. لا شيء مطلوب." },
};
const EXPRESS_ACTION: Bi = {
  en: "Automatic lane: review the one screen in Approval and approve it.",
  ar: "المسار التلقائي: راجع الشاشة الواحدة في الاعتماد واعتمدها.",
};

const TAB: Record<PricingState, PricingTab> = {
  received: "package", package_review: "package", needs_info: "package", boq_frozen: "supplier", at_supplier: "supplier",
  supplier_priced: "cost", selling_build: "selling", price_review: "approval", approved: "quotations", quoted: "quotations", closed: "package",
};

export function nextStep(state: PricingState, r: PricingRights, express = false): NextStep {
  const exp = express && state === "selling_build";
  const owner = exp ? "pricer" : nextOwner(state);
  const mine =
    owner === "pricer" ? r.is_pricer : owner === "gm" ? r.is_gm : owner === "bd" ? r.can_issue_quotation : false;
  return { owner, mine, tab: exp ? "approval" : TAB[state], action: exp ? EXPRESS_ACTION : ACTION[state] };
}
