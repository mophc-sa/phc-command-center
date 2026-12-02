import { test, expect } from "bun:test";
import { awardYears, bdSummary, dealTrack, type BdOpp } from "@/lib/bd-dashboard";
import { matchesOpportunitySearch, parseOpportunitySearch } from "@/lib/drilldown";

const opp = (o: Partial<BdOpp> & { id: string }): BdOpp =>
  ({ project_name: o.id, owner_id: null, stage: "quotation", contract_value: null, quotation_value: null, ...o }) as BdOpp;

test("dealTrack: live RFQ classification, then master-list route, then tender conversion", () => {
  expect(dealTrack({ rfqs: [{ classification: "tender" }], extra_data: { jih_tender: "JIH - Direct" } })).toBe("tender");
  expect(dealTrack({ extra_data: { master_list_2026_11: { route: "JIH - Contractor" } } })).toBe("jih");
  expect(dealTrack({ extra_data: { jih_tender: "Tender" } })).toBe("tender");
  expect(dealTrack({ flow_type: "tender_converted" })).toBe("tender");
  expect(dealTrack({ flow_type: "direct_rfq" })).toBeNull();
});

test("bdSummary: cards by stage and track, awarded against SAR 40M", () => {
  const today = "2026-12-02";
  const s = bdSummary([
    opp({ id: "v", sales_stage: "verbally_awarded", quotation_value: 1_000_000 }),
    opp({ id: "j1", sales_stage: "pricing", quotation_value: 300_000, extra_data: { jih_tender: "JIH - Direct" } }),
    opp({ id: "j2", sales_stage: "jih_bafo", quotation_value: 200_000, rfqs: [{ classification: "jih" }] }),
    opp({ id: "t1", sales_stage: "jih_bafo", quotation_value: 5_000_000, extra_data: { jih_tender: "Tender" } }),
    opp({ id: "lost", sales_stage: "lost", quotation_value: 9_000_000, extra_data: { jih_tender: "Tender" } }),
    opp({ id: "w", sales_stage: "won", stage: "won", contract_value: 18_674_102, won_at: "2026-03-01T00:00:00Z",
      contract_signed_date: "2026-03-01", contract_status: "close", contract_note: "pending_advance_payment", project_code: "AB25096" }),
  ], today);
  expect(s.verbal).toEqual({ count: 1, value: 1_000_000 });
  expect(s.jih).toEqual({ count: 2, value: 500_000 });
  expect(s.tender).toEqual({ count: 1, value: 5_000_000 });
  expect(s.awarded).toBe(18_674_102);
  expect(s.achievementPct).toBe(46.7);
  expect(s.contracts).toEqual([{ id: "w", code: "AB25096", name: "w", amount: 18_674_102, status: "close", note: "pending_advance_payment", year: null }]);
});

test("the list's track filter matches the card", () => {
  const s = parseOpportunitySearch({ track: "tender", stage: "jih_bafo" });
  expect(matchesOpportunitySearch({ sales_stage: "jih_bafo", extra_data: { jih_tender: "Tender" } }, s)).toBe(true);
  expect(matchesOpportunitySearch({ sales_stage: "jih_bafo", extra_data: { jih_tender: "JIH - Direct" } }, s)).toBe(false);
  expect(parseOpportunitySearch({ track: "nope" }).track).toBeUndefined();
});

test("award years run from 2020 to next year", () => {
  const ys = awardYears("2026-12-02");
  expect(ys[0]).toBe("2020");
  expect(ys.at(-1)).toBe("2027");
});
