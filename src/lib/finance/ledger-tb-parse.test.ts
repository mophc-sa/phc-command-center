import { describe, expect, test } from "bun:test";
import { parseTrialBalanceRows, suggestMap, toNumber } from "./ledger-tb-parse";

const H = ["رمز الحساب", "اسم الحساب", "مجموع مدين", "مجموع دائن", "مجموع رصيد مدين", "مجموع رصيد دائن", "رصيد مدين", "رصيد دائن"];
const TAIL = [[], ["البيان", "مجموع مدين"], ["الاجمالي", "300٫5", "300٫5", "190", "190", "0", "0"]];
// Synthetic, in the export's shape: Arabic decimals, trailing empties dropped, a leaf whose code is not prefixed by its parent's.
const rows = (): unknown[][] => [
  H,
  ["1", "أصول", "200", "100", "100", "", "100"],
  ["11", "متداولة", "200", "100", "100", "", "100"],
  ["112", "عملاء", "200", "100", "100", "", "100"],
  ["1210001", "عميل أ", "150", "100", "50", "", "50"],
  ["1210002", "عميل ب", "50", "", "50", "", "50"],
  ["2", "خصوم", "100٫5", "200٫5", "", "100", "", "100"],
  ["221", "موردون", "100٫5", "200٫5", "", "100", "", "100"],
  ["2211001", "مورد أ", "100٫5", "200٫5", "", "100", "", "100"],
  ...TAIL,
];

describe("toNumber", () => {
  test("Arabic decimal mark, Arabic exponent, digits, blanks", () => {
    expect(toNumber("1٫5")).toBe(1.5);
    expect(toNumber("3٫35أس-08")).toBeCloseTo(3.35e-8, 12);
    expect(toNumber("١٢٫٥")).toBe(12.5);
    expect(toNumber("")).toBe(0);
    expect(toNumber(undefined)).toBe(0);
    expect(toNumber("abc")).toBeNull();
  });
});

describe("parseTrialBalanceRows", () => {
  test("rebuilds the tree from the sums, not from the code prefix", () => {
    const p = parseTrialBalanceRows(rows());
    expect(p.errors).toEqual([]);
    const parent = (c: string) => p.accounts.find((a) => a.code === c)?.parent_code;
    expect(parent("1210001")).toBe("112");
    expect(parent("112")).toBe("11");
    expect(parent("11")).toBe("1");
    expect(parent("1")).toBeNull();
    expect(p.balances.map((b) => b.code)).toEqual(["1210001", "1210002", "2211001"]);
    expect(p.balances[0]).toEqual({ code: "1210001", debit: 50, credit: 0 });
    expect(p.total).toEqual({ debit: 300.5, credit: 300.5 });
  });

  test("a sibling that happens to equal the next rows is not made a parent (child code must be longer)", () => {
    const r = rows();
    // two leaves with the same code length: 1210001 (150/100) then 1210002 (50/0) never nest
    expect(parseTrialBalanceRows(r).accounts.find((a) => a.code === "1210001")?.is_leaf).toBe(true);
  });

  test("a file cut short is refused, not half-loaded", () => {
    const r = rows();
    r.splice(5, 1); // drop one of two sibling leaves: the parent no longer adds up
    expect(parseTrialBalanceRows(r).errors.length).toBeGreaterThan(0);
  });

  test("no grand-total row, bad header, bad number", () => {
    expect(parseTrialBalanceRows(rows().slice(0, 9)).errors.join()).toContain("الإجمالي");
    expect(parseTrialBalanceRows([["a"]]).errors[0]).toContain("صف العناوين");
    const r = rows();
    r[4] = ["1210001", "x", "oops", "100"];
    expect(parseTrialBalanceRows(r).errors.join()).toContain("غير رقمية");
  });

  test("duplicate codes are an error", () => {
    const r = rows();
    r.splice(5, 0, ["1210002", "x", "0", "0"]);
    expect(parseTrialBalanceRows(r).errors.join()).toContain("مكررة");
  });
});

describe("suggestMap", () => {
  test("classes come from the tree; receivables and payables from their ancestors", () => {
    const m = Object.fromEntries(suggestMap(parseTrialBalanceRows(rows()).accounts).map((x) => [x.code, `${x.cls}/${x.item}`]));
    expect(m["1210001"]).toBe("asset/receivables");
    expect(m["2211001"]).toBe("liability/payables");
    expect(m["112"]).toBeUndefined(); // parents get nothing
  });
});
