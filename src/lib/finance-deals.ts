// Finance's view of every deal in the system (Mo, 2026-12-20): the finance
// screens read approved contract terms only, so won deals and tenders, priced or
// not, never appeared there. Stage and value follow the same rules as the board
// (toRec): a project quoted to several contractors counts its value once.
import { toRec, type ClosingOpp } from "@/lib/board-closing";
import { CONTRACT_STAGES, dealTrack, type Track } from "@/lib/bd-dashboard";
import type { TermsStatus } from "@/lib/contract-terms";
import type { Lang } from "@/lib/i18n";
import type { Bi } from "@/lib/pricing-text";
import type { CanonicalStage } from "@/lib/stage-canonical";

export const FINANCE_GROUPS = ["contracts", "verbal", "submitted", "priced", "unpriced", "on_hold", "lost"] as const;
export type FinanceGroup = (typeof FINANCE_GROUPS)[number];
export const FINANCE_GROUP_LABEL: Record<FinanceGroup, Bi> = {
  contracts: { en: "Contracts", ar: "العقود" },
  verbal: { en: "Verbally awarded", ar: "ترسية شفهية" },
  submitted: { en: "Submitted", ar: "مقدَّمة" },
  priced: { en: "Priced, not submitted", ar: "مسعّرة ولم تُقدَّم" },
  unpriced: { en: "Not priced yet", ar: "لم تُسعَّر بعد" },
  on_hold: { en: "On hold", ar: "متوقفة" },
  lost: { en: "Lost", ar: "خاسرة" },
};

export type FinanceOpp = ClosingOpp & {
  client?: string | null;
  project_code?: string | null;
  flow_type?: string | null;
  rfqs?: { classification?: string | null }[] | null;
  contracts?: { terms_status: TermsStatus | null }[] | null;
};
/** A Tender Monitor record that has no deal yet. */
export type FinanceTender = { id: string; tender_name: string | null; main_contractor?: { name: string | null } | null };

export type FinanceDeal = {
  id: string;
  kind: "deal" | "tender";
  code: string | null;
  name: string;
  client: string | null;
  track: Track | null;
  stage: CanonicalStage | null;
  group: FinanceGroup;
  /** What this record quoted; shown on the row. */
  amount: number | null;
  /** What counts in totals: null on another contractor's copy of the same project. */
  counted: number | null;
  secondary: boolean;
  terms: TermsStatus | null;
};

const SUBMITTED: readonly (CanonicalStage | null)[] = ["jih", "jih_bafo", "under_negotiation"];

function groupOf(stage: CanonicalStage | null, amount: number | null): FinanceGroup {
  if ((CONTRACT_STAGES as readonly (string | null)[]).includes(stage)) return "contracts";
  if (stage === "verbally_awarded") return "verbal";
  if (stage === "on_hold" || stage === "lost") return stage;
  if (SUBMITTED.includes(stage)) return "submitted";
  return amount == null ? "unpriced" : "priced";
}

export function financeDeals(opps: FinanceOpp[], tenders: FinanceTender[]): FinanceDeal[] {
  const deals = opps.map((o): FinanceDeal => {
    const r = toRec(o);
    return {
      id: o.id, kind: "deal", code: o.project_code ?? r.code, name: r.project, client: o.client ?? null,
      track: dealTrack(o), stage: r.stage, group: groupOf(r.stage, r.quoted),
      amount: r.quoted, counted: r.value, secondary: r.secondary,
      terms: o.contracts?.find((c) => c.terms_status)?.terms_status ?? null,
    };
  });
  const early = tenders.map((t): FinanceDeal => ({
    id: t.id, kind: "tender", code: null, name: t.tender_name ?? "—", client: t.main_contractor?.name ?? null,
    track: "tender", stage: null, group: "unpriced", amount: null, counted: null, secondary: false, terms: null,
  }));
  return [...deals, ...early].sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
}

export function financeTotals(rows: FinanceDeal[]): Record<FinanceGroup, { count: number; value: number }> {
  const out = Object.fromEntries(FINANCE_GROUPS.map((g) => [g, { count: 0, value: 0 }])) as Record<FinanceGroup, { count: number; value: number }>;
  for (const r of rows) {
    out[r.group].count += 1;
    out[r.group].value += r.counted ?? 0;
  }
  return out;
}

/** The Excel the Export button writes: the rows on screen, with the labels the user reads. */
export function financeSheetRows(
  rows: FinanceDeal[], lang: Lang, stageLabel: (s: CanonicalStage) => string,
): (string | number | null)[][] {
  const ar = lang === "ar";
  const head = ar
    ? ["المشروع", "الكود", "العميل", "النوع", "المرحلة", "الحالة", "القيمة (ر.س)", "محسوبة في الإجمالي"]
    : ["Project", "Code", "Client", "Type", "Stage", "Status", "Value (SAR)", "Counted in total"];
  const track = (r: FinanceDeal) => (r.track === "jih" ? "JIH" : r.track === "tender" ? (ar ? "مناقصة" : "Tender") : "");
  return [
    head,
    ...rows.map((r) => [
      r.name, r.code, r.client, track(r), r.stage ? stageLabel(r.stage) : (r.kind === "tender" ? (ar ? "متابعة المناقصات" : "Tender Monitor") : ""),
      pickLabel(FINANCE_GROUP_LABEL[r.group], lang), r.amount, r.counted,
    ]),
  ];
}
const pickLabel = (b: Bi, lang: Lang) => (lang === "ar" ? b.ar : b.en);
