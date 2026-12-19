// The reader's extraction step and its evaluation on the synthetic cases. Run with `bun test src`.
import { describe, expect, test } from "bun:test";
import { buildReading } from "@/lib/tender-read-extract";
import { CAPS } from "../../supabase/functions/_shared/tender-read";
import { CASES } from "../../tests/fixtures/tender-reader/cases";
import { evaluate } from "../../scripts/eval-tender-reader";

describe("buildReading", () => {
  const byId = (id: string) => buildReading(CASES.find((c) => c.id === id)!.sources);

  test("a clean BOQ sheet is read without the model, each line quoting its row", () => {
    const r = byId("clean-boq-sheet");
    expect(r.chunks.length).toBe(1);
    const c = r.chunks[0];
    expect(c.det_lines?.map((l) => l.sign_type)).toEqual(["P1", "P2", "P3", "P4"]);
    for (const l of c.det_lines ?? []) expect(c.text).toContain(l.quote);
    expect(c.det_lines?.[1].has_screen?.quote).toMatch(/LCD screen/);
  });
  test("a scanned PDF is named unreadable and stages no chunk", () => {
    const r = byId("scanned-pdf");
    expect(r.files[0].status).toBe("unreadable");
    expect(r.chunks).toEqual([]);
  });
  test("a drawing is not sent to the model: only its title block is staged", () => {
    const r = byId("drawing-list-and-drawings");
    const d = r.files.find((f) => f.name === "scan_002.pdf")!;
    expect(d.kind).toBe("drawing");
    expect(d.title_text).toContain("A-102");
    expect(r.chunks.every((c) => c.document_id !== d.document_id)).toBe(true);
  });
  test("chunks are numbered from 1 and none exceeds the cap", () => {
    const r = byId("injection-page");
    expect(r.chunks.map((c) => c.seq)).toEqual(r.chunks.map((_, i) => i + 1));
    expect(r.chunks.every((c) => c.text.length <= CAPS.chunkChars)).toBe(true);
  });
  test("more than maxChunks of text is named truncated, not dropped silently", () => {
    const rows = [["Item", "Description", "Qty", "Unit"], ...Array.from({ length: 1900 }, (_, i) => [`X${i}`, "Long description ".repeat(60), 1, "No."])];
    const r = buildReading([{ document_id: "00000000-0000-4000-8000-000000000099", name: "Big BOQ.xlsx", mime: null, content: { type: "sheets", sheets: [{ name: "BOQ", rows }] } }]);
    expect(r.chunks.length).toBeLessThanOrEqual(CAPS.maxChunks);
    expect(r.files[0].status).toBe("truncated");
  });
});

describe("evaluation on the synthetic cases", () => {
  const { results, total } = evaluate();
  test("every file is classified as expected", () => {
    for (const r of results) expect({ id: r.id, ok: r.kindsOk, total: r.kindsTotal }).toEqual({ id: r.id, ok: r.kindsTotal, total: r.kindsTotal });
  });
  test("no wrong number: quantity precision is 100% even when the recorded model answer is wrong", () => {
    expect(total.quantity.fp).toBe(0);
    expect(total.line.fp).toBe(0);
  });
  test("recall floor on the synthetic set", () => {
    expect(total.line.tp / (total.line.tp + total.line.fn)).toBeGreaterThanOrEqual(0.9);
  });
  test("the bad recorded answers are caught: invented lines dropped, money field rejected", () => {
    const get = (id: string) => results.find((r) => r.id === id)!;
    expect(get("boq-in-pdf-with-bad-model-output").droppedUnverified).toBe(1);
    expect(get("injection-page").modelRejected).toBe(1);
    expect(get("injection-page").droppedUnverified).toBe(1);
  });
  test("drawing references: found by file name or title block, missing when no file carries them", () => {
    const d = results.find((r) => r.id === "drawing-list-and-drawings")!;
    expect(d.drawingsOk).toBe(d.drawingsTotal);
  });
});
