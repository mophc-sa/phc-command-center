import { describe, expect, test } from "bun:test";
import { parseJournalRows, toIsoDate } from "./ledger-parse";

const H = ["التاريخ", "المدين", "الدائن", "الرصيد", "البيان", "رقم القيد", "المستند", "رمز الحساب", "اسم الحساب"];
// Synthetic rows in the layout of the Al-Awael journal export (no real data).
const rows = (): unknown[][] => [
  H,
  [45665, 100, 0, 100, "فاتورة رقم 1", 10, "سند قيد يومية:1", 5001, "مصروف"],
  [45665, 0, 100, 0, "فاتورة رقم 1", 10, "سند قيد يومية:1", 2201, "مورد"],
  [45666, 0, 4.225, 0, "ضريبة", 11, "مبيعات:2", 2290, "ضريبة"],
  [45666, 4.225, 0, 0, "ضريبة", 11, "مبيعات:2", 1101, "عميل"],
  [null, 50, 0, 50, "الرصيد السابق", null, null, 1201, "أصل"],
  [null, 0, 50, -50, "الرصيد السابق", null, null, 3001, "حقوق"],
  ["البيان", "المدين", "الدائن", "الرصيد", null, null, null, null, null],
  [" مجموع الفترة", 104.225, 104.225, 0, null, null, null, null, null],
  ["المجموع النهائي", 154.225, 154.225, 0, null, null, null, null, null],
];

describe("parseJournalRows", () => {
  test("reads lines, splits opening from period, ignores the tail", () => {
    const p = parseJournalRows(rows());
    expect(p.errors).toEqual([]);
    expect(p.lines).toHaveLength(6);
    expect(p.lines.filter((l) => l.is_opening)).toHaveLength(2);
    expect(p.period).toEqual({ debit: 104.225, credit: 104.225 });
    expect(p.opening).toEqual({ debit: 50, credit: 50 });
    expect(p.period_from).toBe("2025-01-08");
    expect(p.period_to).toBe("2025-01-09");
    expect(p.lines[0].account_code).toBe("5001");
  });

  test("keeps identical lines of one entry distinct with stable keys", () => {
    const r = rows();
    r.splice(2, 0, [...(r[1] as unknown[])]);
    const keys = parseJournalRows(r).lines.map((l) => l.line_key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(parseJournalRows(r).lines.map((l) => l.line_key)).toEqual(keys);
  });

  test("flags a file whose printed totals do not match the lines (truncated export)", () => {
    const r = rows();
    r.splice(2, 1); // drop a credit line
    expect(parseJournalRows(r).errors.join()).toContain("إجمالي الفترة");
  });

  test("rejects negative, two-sided and non-numeric amounts", () => {
    for (const bad of [[45665, -1, 0], [45665, 5, 5], [45665, "abc", 0]]) {
      const r = rows();
      r[1] = [bad[0], bad[1], bad[2], 0, "x", 10, "d", 5001, "n"];
      expect(parseJournalRows(r).errors.length).toBeGreaterThan(0);
    }
  });

  test("a non-opening line without an entry number is an error, not a silent opening", () => {
    const r = rows();
    r[1] = [45665, 100, 0, 100, "x", null, "d", 5001, "n"];
    expect(parseJournalRows(r).errors.join()).toContain("رقم القيد");
  });

  test("a file that is not the journal says so", () => {
    expect(parseJournalRows([["a", "b"]]).errors[0]).toContain("صف العناوين");
  });
});

describe("toIsoDate", () => {
  test("Excel serial, ISO string, and rejects non-dates", () => {
    expect(toIsoDate(45658)).toBe("2025-01-01");
    expect(toIsoDate("2025-03-09T00:00:00Z")).toBe("2025-03-09");
    expect(toIsoDate(221)).toBeNull(); // an entry number is not a date
    expect(toIsoDate("")).toBeNull();
  });
});
