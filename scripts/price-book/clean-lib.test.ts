import { describe, expect, it } from "bun:test";
import { buildBook, classifyFamily, classifyMount, codeYear, parseDims, uomClass, type RawRow } from "./clean-lib";

const row = (over: Partial<RawRow> = {}): RawRow => ({
  code: "FA26034", contractor: null, path: "PHC DATA/2026/FA26034/Quotation/BOQ.xlsx", revision: "RV.01",
  sheet: "BOQ", row: 10, item_code: "1", description: "Wall mounted room identification sign",
  dimensions_text: "200mmW x 300mmH x 3mm", width_m: null, height_m: null, depth_m: null, material: null,
  uom: "nr", qty: 4, rate_sar: 350, rate_usd: 15, is_lump_sum: false, ...over,
});

describe("parseDims", () => {
  it("reads mm sizes, face from the two largest sides", () => {
    expect(parseDims("200mmW x 300mmH x 3mm")).toEqual({ a: 0.3, b: 0.2, c: 0.003 });
    expect(parseDims("3320 x 1150 x 210")).toEqual({ a: 3.32, b: 1.15, c: 0.21 });
    expect(parseDims("725 x 700 x 10 mm")).toEqual({ a: 0.725, b: 0.7, c: 0.01 });
  });
  it("is robust to W×D×H ordering (FA26036)", () => {
    expect(parseDims("3000 x 300 x 4500mm")).toEqual({ a: 4.5, b: 3, c: 0.3 });
  });
  it("treats small unitless numbers as metres", () => {
    expect(parseDims("1.2 x 0.6")).toEqual({ a: 1.2, b: 0.6, c: null });
  });
  it("refuses a single number — '200' is not a size", () => {
    expect(parseDims("200")).toBeNull();
    expect(parseDims("H- 3m")).toBeNull();
    expect(parseDims(null)).toBeNull();
  });
  it("refuses implausible sizes", () => {
    expect(parseDims("50000 x 300")).toBeNull();
  });
});

describe("classification", () => {
  it("assigns families, most specific first", () => {
    expect(classifyFamily("Main entrance pylon sign, illuminated")).toBe("pylon_totem");
    expect(classifyFamily("Fire exit directional sign")).toBe("directional");
    expect(classifyFamily("Fire extinguisher sign")).toBe("regulatory_safety");
    expect(classifyFamily("Room ID sign BOH")).toBe("identification");
    expect(classifyFamily("Miscellaneous")).toBe("other");
  });
  it("reads sign-type codes and Arabic when the English names nothing", () => {
    expect(classifyFamily("ID02 ; 80mmW x 160mmH x 3mm thick")).toBe("identification");
    expect(classifyFamily("A6- Apartment ID")).toBe("identification");
    expect(classifyFamily("Type DY403")).toBe("directional");
    expect(classifyFamily("type REG-EXT07 External pool")).toBe("regulatory_safety");
    expect(classifyFamily("اللوحات الإرشادية الداخلية")).toBe("directional");
  });
  it("assigns mounting", () => {
    expect(classifyMount("Ceiling suspended directional")).toBe("suspended");
    expect(classifyMount("Wall mounted plaque")).toBe("wall");
    expect(classifyMount("Free standing totem")).toBe("freestanding");
  });
  it("normalises UoM spellings", () => {
    for (const u of ["nr", "No.", "Nos", "EA", "pcs"]) expect(uomClass(u)).toBe("each");
    expect(uomClass("m2")).toBe("m2");
    expect(uomClass("LS")).toBe("other");
  });
  it("takes the year from the code", () => {
    expect(codeYear("OM24189")).toBe(2024);
    expect(codeYear("FA26034-B")).toBe(2026);
  });
});

describe("buildBook", () => {
  it("drops excluded projects, lump sums, rows with no USD cost, and hidden sheets", () => {
    const { lines, dropped } = buildBook([
      row({ code: "AH26085" }), row({ is_lump_sum: true }), row({ rate_usd: null }),
      row({ sheet: "Specialty Equipment Scheduleift [hidden]" }), row({ code: null }), row(),
    ]);
    expect(lines).toHaveLength(1);
    expect(dropped).toMatchObject({ excluded: 1, lump_sum: 1, no_usd_rate: 1, hidden_sheet: 1, no_code: 1 });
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
});
