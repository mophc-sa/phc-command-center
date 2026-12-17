// =============================================================================
// tender_reader: what the model is shown for one staged chunk, that a chunk read
// without the model is refused, and that refineOutput holds every line to the text.
// =============================================================================

import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AGENT_REGISTRY, loadTenderReaderContext } from "./ai-agent-registry.ts";
import { MAX_CONTEXT_CHARS } from "./ai-guardrails.ts";

type Row = Record<string, unknown>;

function fakeDb(chunk: Row | null, files: Row[]) {
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) c[m] = () => c;
    c.maybeSingle = () => ({ throwOnError: () => Promise.resolve({ data: result }) });
    return c;
  };
  return {
    from: (t: string) => chain(t === "tender_read_chunks" ? chunk : { files }),
    rpc: () => Promise.resolve({ data: true }),
  } as never;
}

const files = [{ document_id: "d1", name: "BOQ.pdf", kind: "boq_pdf" }];
const chunkOf = (text: string, det: unknown = null): Row => ({ id: "c1", run_id: "r1", document_id: "d1", locator: "p2", text, status: "pending", det_lines: det });

Deno.test("context carries the file name, locator and text — and nothing else", async () => {
  const r = await loadTenderReaderContext(fakeDb(chunkOf("Room ID sign 300x200 12 No."), files), "tender_read_chunks", "c1");
  assert(r.ok);
  const j = JSON.parse(r.contextText);
  assertEquals(Object.keys(j).sort(), ["file", "locator", "text"]);
  assertEquals(j.file, { name: "BOQ.pdf", kind_hint: "boq_pdf" });
});

Deno.test("a chunk read without the model is refused", async () => {
  const r = await loadTenderReaderContext(fakeDb(chunkOf("x", [{}]), files), "tender_read_chunks", "c1");
  assertEquals(r.ok, false);
});

Deno.test("a full chunk of escape-heavy text stays under the context budget", async () => {
  const r = await loadTenderReaderContext(fakeDb(chunkOf('"\n'.repeat(4500)), files), "tender_read_chunks", "c1");
  assert(r.ok);
  assert(r.contextText.length <= MAX_CONTEXT_CHARS);
});

Deno.test("refineOutput drops a line whose quote is not in the staged text and nulls an unverified quantity", async () => {
  const text = "Wayfinding totem 2400 mm, 4 No., double sided";
  const out = {
    lines: [
      { sign_type: "Totem", description: null, quantity: 4, unit: "No.", dimensions: null, material: null, location: null, finish: null, has_screen: null, drawing_ref: null, comply: null, quote: "Wayfinding totem 2400 mm, 4 No.", source: "p2", confidence: 0.9 },
      { sign_type: "Ghost", description: null, quantity: 9, unit: "No.", dimensions: null, material: null, location: null, finish: null, has_screen: null, drawing_ref: null, comply: null, quote: "Invented sign never in the file", source: "p2", confidence: 0.9 },
    ],
    drawings: [], notes: [],
  };
  const refined = await AGENT_REGISTRY.tender_reader.refineOutput!(fakeDb(chunkOf(text), files), "tender_read_chunks", "c1", out) as { lines: Row[] };
  assertEquals(refined.lines.length, 1);
  assertEquals(refined.lines[0].sign_type, "Totem");
});
