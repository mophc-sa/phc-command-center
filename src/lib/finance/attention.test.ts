import { expect, test } from "bun:test";
import { financeAttention, type AttentionInput } from "./attention";

const base: AttentionInput = {
  today: "2026-12-23", receivables: [], duesToInvoice: [], certifiedInvoiceIds: new Set(), lastAcceptedPeriodEnd: "2026-12-10",
  unmappedAccounts: 0, untaggedLines: 0, budgetsAwaitingApproval: 0,
};
const keys = (i: Partial<AttentionInput>) => financeAttention({ ...base, ...i }).map((x) => `${x.urgent ? "U" : "R"}:${x.key}`);

test("nothing to do gives an empty list", () => expect(keys({})).toEqual([]));

test("late collections and overdue dues are urgent and come before routine items", () => {
  const r = keys({
    receivables: [{ invoice_id: "a", days_late: 12, outstanding: 100, invoice_date: "2026-12-20" }],
    duesToInvoice: [{ due_on: "2026-12-01" }, { due_on: "2027-01-05" }],
    untaggedLines: 4,
  });
  expect(r).toEqual(["U:late", "U:dues", "R:untagged"]);
});

test("a certified or recent invoice is not waiting on certification; an old uncertified one is routine", () => {
  const old = { invoice_id: "o", days_late: 0, outstanding: 50, invoice_date: "2026-10-01" };
  expect(keys({ receivables: [old] })).toEqual(["R:cert"]);
  expect(keys({ receivables: [old], certifiedInvoiceIds: new Set(["o"]) })).toEqual([]);
  expect(keys({ receivables: [{ ...old, invoice_date: "2026-12-15" }] })).toEqual([]);
});

test("a mirror last updated more than 40 days ago is urgent; none uploaded yet is not flagged here", () => {
  expect(keys({ lastAcceptedPeriodEnd: "2026-10-31" })).toEqual(["U:stale"]);
  expect(keys({ lastAcceptedPeriodEnd: null })).toEqual([]);
});

test("amounts are summed over outstanding late invoices only", () => {
  const items = financeAttention({ ...base, receivables: [
    { invoice_id: "a", days_late: 5, outstanding: 100, invoice_date: "2026-12-01" },
    { invoice_id: "b", days_late: 0, outstanding: 900, invoice_date: "2026-12-20" },
  ] });
  expect(items[0].amount).toBe(100);
});
