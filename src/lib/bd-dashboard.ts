// BD dashboard (Marie, 2026-12-02): the three pipeline cards, the 2026 awarded
// figure against the SAR 40M target, and the received-contracts table. The
// cards and the lists they link to share one definition (stage + track), so a
// card's total and its list never disagree.
import { routeOf, toRec, type ClosingOpp } from "@/lib/board-closing";
import { opportunityClassification } from "@/lib/opportunity-classification";
import { forecastVsTarget, yearToDate, type OppRow } from "@/lib/sales-kpis";
import { resolveCanonicalStage } from "@/lib/stage-canonical";

/** Confirmed by Marie on 2026-12-02. shortcut: a constant, not a sales_targets row; move it there if it changes yearly. */
export const BD_ANNUAL_TARGET = 40_000_000;

export type Track = "jih" | "tender";

/** Live RFQ classification first, then the master-list route, then tender conversion. */
export function dealTrack(o: {
  rfqs?: { classification?: string | null }[] | null;
  extra_data?: Record<string, unknown> | null;
  flow_type?: string | null;
}): Track | null {
  const live = opportunityClassification(o.rfqs?.find((r) => r.classification)?.classification, o.extra_data);
  if (live === "jih" || live === "tender") return live;
  const x = (o.extra_data ?? {}) as Record<string, Record<string, unknown> | unknown>;
  const label = [(x.master_list_2026_11 as Record<string, unknown> | undefined)?.route, x.jih_tender, (x.master_list as Record<string, unknown> | undefined)?.route]
    .find((v) => typeof v === "string" && v.trim() !== "") as string | undefined;
  const route = routeOf(label ?? null);
  if (route === "jih" || route === "tender") return route;
  return o.flow_type === "tender_converted" ? "tender" : null;
}

/** Before the award: what "All JIH" and "All Tenders" add up. */
export const PRE_AWARD_STAGES = ["qualified", "rfq_received", "pricing", "jih", "jih_bafo", "under_negotiation"] as const;
export const CONTRACT_STAGES = ["contract_received", "contract_signed", "won"] as const;

export const CONTRACT_STATUSES = [
  { value: "open", en: "Open", ar: "مفتوح" },
  { value: "close", en: "Close", ar: "مغلق" },
] as const;
export const CONTRACT_NOTES = [
  { value: "pending_contract_signature", en: "Pending contract signature", ar: "بانتظار توقيع العقد" },
  { value: "engineering_stage", en: "Engineering Stage", ar: "مرحلة الهندسة" },
  { value: "fabrication_stage", en: "Fabrication Stage", ar: "مرحلة التصنيع" },
  { value: "installation_stage", en: "Installation Stage", ar: "مرحلة التركيب" },
  { value: "pending_advance_payment", en: "Pending advance payment", ar: "بانتظار الدفعة المقدمة" },
  { value: "project_on_hold", en: "Project on-hold", ar: "المشروع متوقف" },
  { value: "project_completed", en: "Project Completed", ar: "اكتمل المشروع" },
] as const;

/** Year Awarded choices: 2020 to next year. */
export const awardYears = (today: string) =>
  Array.from({ length: Number(today.slice(0, 4)) + 2 - 2020 }, (_, i) => String(2020 + i));

export type BdOpp = OppRow & ClosingOpp & {
  project_code?: string | null;
  flow_type?: string | null;
  contract_status?: string | null;
  contract_note?: string | null;
  contract_year_awarded?: number | null;
  rfqs?: { classification?: string | null; rfq_number?: string | null }[] | null;
};

export type ContractRow = { id: string; code: string; name: string; amount: number | null; status: string | null; note: string | null; year: string | null };

const sum = (xs: (number | null)[]) => xs.reduce<number>((a, v) => a + (v ?? 0), 0);

export function bdSummary(opps: BdOpp[], today: string, target = BD_ANNUAL_TARGET) {
  const rows = opps.map((o) => ({ o, rec: toRec(o), stage: resolveCanonicalStage(o).stage, track: dealTrack(o) }));
  const preAward = (t: Track) => rows.filter((r) => r.track === t && (PRE_AWARD_STAGES as readonly string[]).includes(r.stage ?? ""));
  const card = (xs: typeof rows) => ({ count: xs.length, value: sum(xs.map((r) => r.rec.value)) });
  const awarded = forecastVsTarget(opps, { today, period: yearToDate(today) }, target).won.value ?? 0;
  const contracts: ContractRow[] = rows
    .filter((r) => (CONTRACT_STAGES as readonly string[]).includes(r.stage ?? ""))
    .map(({ o, rec }) => ({
      id: o.id,
      code: o.rfqs?.find((r) => r.rfq_number)?.rfq_number ?? o.project_code ?? rec.code ?? "—",
      name: o.project_name ?? "—",
      amount: rec.value ?? rec.quoted,
      status: o.contract_status ?? null,
      note: o.contract_note ?? null,
      year: o.contract_year_awarded != null ? String(o.contract_year_awarded) : null,
    }));
  return {
    verbal: card(rows.filter((r) => r.stage === "verbally_awarded")),
    jih: card(preAward("jih")),
    tender: card(preAward("tender")),
    awarded,
    target,
    achievementPct: Math.round((awarded / target) * 1000) / 10,
    contracts,
  };
}
