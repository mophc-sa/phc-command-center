import { describe, expect, test } from "bun:test";
import { accountsFromLines, canReadLedger, canReopenLedger, canWriteLedger, describeReason, gridToLines, linesToGrid, suggestPeriod, type GridRow } from "./ledger-actions";
import type { JournalLine } from "./ledger-parse";

const line = (date: string | null, code = "1", name = "n"): JournalLine => ({
  line_key: `${date}${code}`, entry_date: date, entry_no: date ? 1 : null, doc: "", account_code: code, account_name: name,
  debit: 1, credit: 0, memo: "", is_opening: !date,
});

describe("suggestPeriod", () => {
  test("whole months around the dated lines, ignoring opening lines", () => {
    expect(suggestPeriod([line(null), line("2025-01-08"), line("2025-02-27")])).toEqual({ from: "2025-01-01", to: "2025-02-28" });
    expect(suggestPeriod([line("2024-02-10")])).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });
  test("nothing to suggest without dated lines", () => {
    expect(suggestPeriod([line(null)])).toBeNull();
  });
});

describe("describeReason", () => {
  test("every rule the server can return has its own text in both languages", () => {
    for (const rule of ["period_unbalanced", "opening_unbalanced", "entry_unbalanced", "unknown_accounts", "period_locked", "period_overlap", "tb_mismatch"]) {
      const t = describeReason({ rule, codes: ["1"], months: ["2025-01"], entries: ["3"] });
      expect(t.en).not.toBe(rule);
      expect(t.ar).not.toBe(rule);
    }
  });
});

describe("accountsFromLines", () => {
  test("takes the printed name once per wanted code", () => {
    const ls = [line("2025-01-08", "5001", "مصروف"), line("2025-01-09", "5001", "other"), line("2025-01-09", "2201", "مورد")];
    expect(accountsFromLines(ls, ["5001"])).toEqual([{ code: "5001", name: "مصروف" }]);
  });
});

describe("rights mirror the database", () => {
  test("finance writes; executives read and reopen; others nothing", () => {
    expect(canWriteLedger(["finance_manager"])).toBe(true);
    expect(canWriteLedger(["general_manager"])).toBe(false);
    expect(canReadLedger(["ceo"])).toBe(true);
    expect(canReopenLedger(["finance_manager"])).toBe(false);
    expect(canReopenLedger(["managing_director"])).toBe(true);
    expect(canReadLedger(["salesperson", "system_admin"])).toBe(false);
  });
});

describe("budget grid", () => {
  const row: GridRow = { category: "overhead", line_item: " admin ", months: [300, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 50] };
  test("zero cells are dropped, months are first-of-month dates, names are trimmed", () => {
    expect(gridToLines([row, { category: "revenue", line_item: "  ", months: Array(12).fill(5) }], 2025)).toEqual([
      { category: "overhead", line_item: "admin", month: "2025-01-01", amount: 300 },
      { category: "overhead", line_item: "admin", month: "2025-12-01", amount: 50 },
    ]);
  });
  test("lines come back as one row per category and item, ordered by category", () => {
    const g = linesToGrid([
      { category: "overhead", line_item: "admin", month: "2025-03-01", amount: 7 },
      { category: "revenue", line_item: "sales", month: "2025-01-01", amount: 9 },
      { category: "overhead", line_item: "admin", month: "2025-01-01", amount: 1 },
    ]);
    expect(g.map((r) => `${r.category}/${r.line_item}`)).toEqual(["revenue/sales", "overhead/admin"]);
    expect(g[1].months[0]).toBe(1);
    expect(g[1].months[2]).toBe(7);
  });
});
