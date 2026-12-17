import { describe, expect, test } from "bun:test";
import { SHEET_COLS, cellPatch, cellText, parseCell, parsePaste, planPaste, sheetCols } from "./boq-sheet";
import type { BoqLineRow } from "./pricing-actions";

const col = (k: string) => SHEET_COLS.find((c) => c.key === k)!;
const line = (id: string, over: Partial<BoqLineRow> = {}): BoqLineRow => ({
  id, revision_id: "r", line_number: 1, sign_type: "Wall A", description: null, dimensions: null, material: null, location: null,
  quantity: 2, unit: null, install_type: null, width_mm: null, height_mm: null, weight_kg: null, mount_height_m: null,
  has_screen: false, needs_floor_cut: false, finish: null, comply: null, comply_note: null, drawing_ref: null, drawing_missing: false, extra: {}, ...over,
});

describe("parseCell", () => {
  test("a required text cell cannot be blank; an optional one clears", () => {
    expect(parseCell(col("sign_type"), "  ").ok).toBe(false);
    expect(parseCell(col("description"), " ")).toEqual({ ok: true, value: null });
    expect(parseCell(col("description"), " Lit ")).toEqual({ ok: true, value: "Lit" });
  });
  test("numbers accept Excel commas and Arabic-Indic digits; quantity must be above zero", () => {
    expect(parseCell(col("width_mm"), "1,250.5")).toEqual({ ok: true, value: 1250.5 });
    expect(parseCell(col("quantity"), "\u0663")).toEqual({ ok: true, value: 3 });
    expect(parseCell(col("quantity"), "0").ok).toBe(false);
    expect(parseCell(col("quantity"), "abc").ok).toBe(false);
    expect(parseCell(col("height_mm"), "")).toEqual({ ok: true, value: null });
  });
  test("install type by key, English or Arabic label", () => {
    expect(parseCell(col("install_type"), "pylon")).toEqual({ ok: true, value: "pylon" });
    expect(parseCell(col("install_type"), "Pylon")).toEqual({ ok: true, value: "pylon" });
    expect(parseCell(col("install_type"), "بايلون")).toEqual({ ok: true, value: "pylon" });
    expect(parseCell(col("install_type"), "roof").ok).toBe(false);
  });
  test("a checkbox cell reads yes, no, نعم and blank", () => {
    expect(parseCell(col("has_screen"), "yes")).toEqual({ ok: true, value: true });
    expect(parseCell(col("has_screen"), "نعم")).toEqual({ ok: true, value: true });
    expect(parseCell(col("has_screen"), "")).toEqual({ ok: true, value: false });
    expect(parseCell(col("has_screen"), "maybe").ok).toBe(false);
  });
});

describe("parsePaste", () => {
  test("rows and cells from Excel's text", () => {
    expect(parsePaste("A\t1\nB\t2\n")).toEqual([["A", "1"], ["B", "2"]]);
  });
  test("a quoted cell keeps its tab, quote and line break", () => {
    expect(parsePaste('"a\tb"\t"say ""hi"""\n"x\ny"\t3')).toEqual([["a\tb", 'say "hi"'], ["x\ny", "3"]]);
  });
});

describe("planPaste", () => {
  const lines = [line("l1"), line("l2")];
  test("rows over existing lines update them, rows beyond become new lines", () => {
    const p = planPaste(lines, 1, 0, [["Wall B", "x", "4"], ["Sign C", "", "5"]]);
    expect(p.updates).toEqual([{ lineId: "l2", patch: { sign_type: "Wall B", description: "x", quantity: 4 }, row: 1 }]);
    expect(p.adds).toEqual([{ sign_type: "Sign C", description: null, quantity: 5 }]);
    expect(p.errors).toEqual([]);
  });
  test("a bad cell skips its whole row and names it", () => {
    const p = planPaste(lines, 0, 2, [["abc"], ["7"]]);
    expect(p.errors.map((e) => [e.row, e.col.key])).toEqual([[1, "quantity"]]);
    expect(p.updates).toEqual([{ lineId: "l2", patch: { quantity: 7 }, row: 2 }]);
  });
  test("a new row without a sign type or quantity is named, not guessed", () => {
    const p = planPaste([], 0, 1, [["only a description"]]);
    expect(p.adds).toEqual([]);
    expect(p.errors.map((e) => e.col.key)).toEqual(["sign_type"]);
  });
});

describe("cellText", () => {
  test("empty for null, yes for a ticked box", () => {
    expect(cellText(col("unit"), line("x"))).toBe("");
    expect(cellText(col("has_screen"), line("x", { has_screen: true }))).toBe("yes");
    expect(cellText(col("quantity"), line("x"))).toBe("2");
  });
});

describe("comply, drawing and free columns", () => {
  const free = [{ key: "cabc12345", name: "Supplier ref", type: "text" as const }, { key: "cnum00001", name: "Weight", type: "number" as const }];
  const cols = sheetCols(free);
  const fc = (key: string) => cols.find((c) => c.key === key)!;

  test("comply is yes, no or not stated", () => {
    expect(parseCell(fc("comply"), "yes")).toEqual({ ok: true, value: true });
    expect(parseCell(fc("comply"), "no")).toEqual({ ok: true, value: false });
    expect(parseCell(fc("comply"), "")).toEqual({ ok: true, value: null });
    expect(parseCell(fc("comply"), "maybe").ok).toBe(false);
    expect(cellText(fc("comply"), line("a", { comply: false }))).toBe("no");
    expect(cellText(fc("comply"), line("a"))).toBe("");
  });
  test("a free column goes inside extra, a fixed one by name", () => {
    expect(cellPatch(fc("cabc12345"), "x")).toEqual({ extra: { cabc12345: "x" } });
    expect(cellPatch(fc("finish"), "matt")).toEqual({ finish: "matt" });
    expect(cellText(fc("cabc12345"), line("a", { extra: { cabc12345: "ref-9" } }))).toBe("ref-9");
  });
  test("a free number keeps the four decimals the database stores", () => {
    expect(parseCell(fc("cnum00001"), "0.30000000000000004")).toEqual({ ok: true, value: 0.3 });
  });
  test("paste lands in the new columns of an existing line", () => {
    const start = cols.findIndex((c) => c.key === "comply");
    const plan = planPaste([line("a")], 0, start, [["yes", "note", "A-1", "", "ref-1"]], cols);
    expect(plan.updates[0].patch).toMatchObject({ comply: true, comply_note: "note", drawing_ref: "A-1", extra: { cabc12345: "ref-1" } });
  });
  test("a new row names the columns it cannot take yet instead of dropping them", () => {
    const start = cols.findIndex((c) => c.key === "sign_type");
    const lastIdx = cols.findIndex((c) => c.key === "comply_note");
    const row = Array(lastIdx - start + 1).fill("");
    row[0] = "Pylon"; row[2] = "3"; row[lastIdx - start] = "see spec";
    const plan = planPaste([], 0, start, [row], cols);
    expect(plan.adds).toHaveLength(1);
    expect(plan.adds[0]).not.toHaveProperty("comply_note");
    expect(plan.errors.map((e) => e.col.key)).toEqual(["comply_note"]);
  });
});
