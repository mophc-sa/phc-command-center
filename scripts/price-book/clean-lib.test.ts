import { describe, expect, it } from "bun:test";
import { buildBook, codeYear, itemKey, type RawRow } from "./clean-lib";

// Classification (family, size, mounting, UoM) is SQL and tested in supabase/tests/price_book_lines.test.sql.
const row = (over: Partial<RawRow> = {}): RawRow => ({
  code: "FA26034", contractor: null, path: "PHC DATA/2026/FA26034/Quotation/BOQ.xlsx", revision: "RV.01",
  sheet: "BOQ", row: 10, item_code: "1", description: "Wall mounted room identification sign",
  dimensions_text: "200mmW x 300mmH x 3mm", width_m: null, height_m: null, depth_m: null, material: null,
  uom: "nr", qty: 4, rate_sar: 350, rate_usd: 15, is_lump_sum: false, ...over,
});

describe("keys", () => {
  it("ignores case, punctuation and spacing, keeps the size", () => {
    expect(itemKey(row({ description: "Wall-mounted  ROOM sign", dimensions_text: "200 x 300" })))
      .toBe(itemKey(row({ description: "wall mounted room sign", dimensions_text: "200x300" })));
    expect(itemKey(row({ dimensions_text: "200x300" }))).not.toBe(itemKey(row({ dimensions_text: "300x450" })));
  });
  it("falls back to the extractor's sides when there is no size text", () => {
    expect(itemKey(row({ dimensions_text: null, width_m: 0.2, height_m: 0.3 }))).toEndWith("|0.2x0.3x");
    expect(itemKey(row({ dimensions_text: null }))).toEndWith("|");
  });
  it("takes the year from the code", () => {
    expect(codeYear("OM24189")).toBe(2024);
    expect(codeYear("FA26034-B")).toBe(2026);
  });
});

describe("buildBook", () => {
  it("drops excluded projects, lump sums, rows with no USD cost, hidden and other-trade sheets", () => {
    const { lines, dropped } = buildBook([
      row({ code: "AH26085" }), row({ is_lump_sum: true }), row({ rate_usd: null }),
      row({ sheet: "Specialty Equipment Scheduleift [hidden]" }), row({ code: null }),
      row({ code: "OM25014", sheet: "PVT_BUILD(SAR)_DIV" }), row({ rate_usd: 0.5 }), row(),
    ]);
    expect(lines).toHaveLength(1);
    expect(dropped).toMatchObject({
      excluded: 1, lump_sum: 1, no_usd_rate: 1, hidden_sheet: 1, no_code: 1, other_trade_sheet: 1, implausible_rate: 1,
    });
  });

  it("collapses identical copies but keeps a revision's different rate as its own price", () => {
    const { lines, prices, dropped } = buildBook([
      row(), row({ path: "PHC DATA/2026/FA26034/Quotation/BOQ-to sales.xlsx" }), row({ revision: "RV.02", rate_usd: 13 }),
    ]);
    expect(lines).toHaveLength(1);
    expect(prices.map((p) => p.rate_usd).sort()).toEqual([13, 15]);
    expect(dropped.exact_copy).toBe(1);
  });

  it("keeps contractor variants as prices on one line, so they never count as extra tenders", () => {
    const { lines, prices } = buildBook([row({ contractor: "ACC" }), row({ contractor: "ALSAAD", rate_usd: 16 })]);
    expect(lines).toHaveLength(1);
    expect(prices).toHaveLength(2);
  });

  it("drops a Marie/ copy the project folder already holds, keeps a unique one", () => {
    const loose = "PHC DATA/2025/Marie/OneDrive_1/BOQ.xlsx";
    const { prices, dropped } = buildBook([row(), row({ path: loose }), row({ path: loose, description: "Unique pylon" })]);
    expect(dropped.loose_folder_copy).toBe(1);
    expect(prices).toHaveLength(2);
  });

  it("counts a cloned tender once", () => {
    const items = Array.from({ length: 6 }, (_, i) => row({ description: `Sign type ${i}`, rate_usd: 10 + i }));
    const copy = items.map((r) => ({ ...r, code: "FA26058" }));
    const { lines, clones, dropped } = buildBook([...items, ...copy]);
    expect(clones).toEqual(["FA26058"]);
    expect(dropped.tender_clone).toBe(6);
    expect(new Set(lines.map((l) => l.tender_code))).toEqual(new Set(["FA26034"]));
  });

  it("keeps the source row as text, since some workbooks label rows with letters", () => {
    expect(buildBook([row({ row: "A" })]).prices[0].source_row).toBe("A");
  });
});
