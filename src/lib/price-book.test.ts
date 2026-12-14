import { describe, expect, it } from "bun:test";
import { bandFlag, chunkStarts, pricerFigure, pricerLines, type BookComparable, type PricerLine, type RevisionBand } from "./price-book";

const L = "00000000-0000-4000-8000-000000000001";
const comp = (n: number, cost: number): BookComparable => ({
  line_id: `c${n}`, description: "Room ID", quote_year: 2026, area_ratio: 1, cost_sar: cost, selling_sar: null,
});
const line = (over: Partial<PricerLine> = {}): PricerLine => ({
  boq_line_id: L, verdict: "use_band", position: "mid", source_ids: [`${L}:c1`, `${L}:c2`, `${L}:c3`],
  needs_supplier_quote: false, reason: "r", ...over,
});

describe("bandFlag", () => {
  it("places a figure against the range", () => {
    expect(bandFlag(40, 45, 110)).toBe("below");
    expect(bandFlag(60, 45, 110)).toBe("inside");
    expect(bandFlag(120, 45, 110)).toBe("above");
  });
  it("says nothing without a range or a figure", () => {
    expect(bandFlag(null, 45, 110)).toBeNull();
    expect(bandFlag(60, null, null)).toBeNull();
  });
});

describe("chunkStarts", () => {
  it("takes every fifth line in the agent's order, not the array's", () => {
    const bands = Array.from({ length: 12 }, (_, i) => ({ boq_line_id: `l${i + 1}`, line_position: i + 1 }) as RevisionBand).reverse();
    expect(chunkStarts(bands)).toEqual(["l1", "l6", "l11"]);
  });
});

describe("pricerLines", () => {
  it("drops a citation shown for another line", () => {
    const m = pricerLines({ lines: [line({ source_ids: [`${L}:c1`, "other-line:c2"] })] });
    expect(m.get(L)?.source_ids).toEqual([`${L}:c1`]);
  });
  it("tolerates an empty or malformed output", () => {
    expect(pricerLines(null).size).toBe(0);
    expect(pricerLines({ lines: [null] }).size).toBe(0);
  });
});

describe("pricerFigure", () => {
  const comps = [comp(1, 40), comp(2, 60), comp(3, 90), comp(4, 500)];
  it("is computed from the cited rows only", () => {
    expect(pricerFigure(line(), comps)).toBe(60);
    expect(pricerFigure(line({ position: "low" }), comps)).toBe(40);
    expect(pricerFigure(line({ position: "high" }), comps)).toBe(90);
  });
  it("takes the mean of the middle two for an even count", () => {
    expect(pricerFigure(line({ source_ids: [`${L}:c1`, `${L}:c2`] }), comps)).toBe(50);
  });
  it("gives no figure without evidence", () => {
    expect(pricerFigure(line({ verdict: "no_evidence", position: null }), comps)).toBeNull();
    expect(pricerFigure(line({ source_ids: [] }), comps)).toBeNull();
  });
});
