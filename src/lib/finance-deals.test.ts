import { expect, test } from "bun:test";
import { financeDeals, financeSheetRows, financeTotals, type FinanceOpp } from "@/lib/finance-deals";

const opp = (o: Partial<FinanceOpp> & { id: string }): FinanceOpp =>
  ({ project_name: o.id, owner_id: null, stage: "quotation", contract_value: null, quotation_value: null, ...o }) as FinanceOpp;

const rows = financeDeals(
  [
    opp({ id: "won", stage: "won", sales_stage: "won", quotation_value: 90, contract_value: 100, contracts: [{ terms_status: null }, { terms_status: "in_review" }] }),
    opp({ id: "verbal", sales_stage: "verbally_awarded", quotation_value: 50 }),
    opp({ id: "sent", sales_stage: "jih", quotation_value: 30 }),
    opp({ id: "copy", sales_stage: "jih", extra_data: { value_counted_on: "sent", contractor_quote_value: 31 } }),
    opp({ id: "priced", sales_stage: "pricing", quotation_value: 20 }),
    opp({ id: "new", sales_stage: "rfq_received" }),
    opp({ id: "held", sales_stage: "on_hold", quotation_value: 10 }),
    opp({ id: "lost", stage: "lost", sales_stage: "lost", quotation_value: 5 }),
  ],
  [{ id: "t", tender_name: "Early tender", main_contractor: { name: "Main Co" } }],
);
const by = (id: string) => rows.find((r) => r.id === id)!;

test("every deal lands in one group, priced and submitted or not", () => {
  expect(Object.fromEntries(rows.map((r) => [r.id, r.group]))).toEqual({
    won: "contracts", verbal: "verbal", sent: "submitted", copy: "submitted", priced: "priced",
    new: "unpriced", t: "unpriced", held: "on_hold", lost: "lost",
  });
});

test("a project quoted to two contractors shows both quotes and counts once", () => {
  expect(by("copy")).toMatchObject({ amount: 31, counted: null, secondary: true });
  expect(financeTotals(rows).submitted).toEqual({ count: 2, value: 30 });
});

test("a contract counts its contract value and carries its terms status", () => {
  expect(by("won").terms).toBe("in_review");
  expect(financeTotals(rows).contracts).toEqual({ count: 1, value: 100 });
});

test("a tender with no deal is listed without a price", () => {
  expect(by("t")).toMatchObject({ kind: "tender", client: "Main Co", amount: null });
});

test("the Excel has a header and one row per record, with counted value blank on a second copy", () => {
  const sheet = financeSheetRows([by("sent"), by("copy")], "en", (s) => s);
  expect(sheet).toHaveLength(3);
  expect(sheet[0]![0]).toBe("Project");
  expect(sheet[1]!.slice(6)).toEqual([30, 30]);
  expect(sheet[2]!.slice(6)).toEqual([31, null]);
});
