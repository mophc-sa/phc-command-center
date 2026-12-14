// =============================================================================
// rfq_pricer: what the model is shown for one chunk of a BOQ, that it is never
// told whose project a comparable came from, that a citation can only be one
// shown for the same line, and that the output can carry no figure.
// =============================================================================

import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AGENT_REGISTRY, loadRfqPricerContext, RFQ_PRICER_CHUNK, stripUncitedSources } from "./ai-agent-registry.ts";
import { MAX_CONTEXT_CHARS } from "./ai-guardrails.ts";
import { RfqPricerOutputSchema } from "./ai-schemas.ts";
import { buildRfqPricerPrompt } from "./ai-prompts.ts";

type Row = Record<string, unknown>;
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function fakeDb(lines: Row[], comparablesFor: (family: string) => Row[], redact: (texts: (string | null)[]) => unknown = (t) => t) {
  const calls: string[] = [];
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit"]) c[m] = () => c;
    c.maybeSingle = () => ({ throwOnError: () => Promise.resolve({ data: result }) });
    c.throwOnError = () => Promise.resolve({ data: result });
    return c;
  };
  const db = {
    from: (_t: string) => {
      const c = chain(lines) as Record<string, unknown>;
      c.eq = (col: string, v: unknown) => (col === "id" ? chain(lines.find((l) => l.id === v) ?? null) : c);
      return c;
    },
    rpc: (fn: string, args: Row) => {
      calls.push(fn);
      if (fn === "price_book_redact") {
        const out = redact(args._texts as (string | null)[]);
        return { throwOnError: () => (out instanceof Error ? Promise.reject(out) : Promise.resolve({ data: out })) };
      }
      const result = fn === "price_book_boq_line_attributes"
        ? [{ family: String(lines.find((l) => l.id === args._boq_line_id)?.sign_type), mount: "wall", illuminated: false, face_area_m2: 0.06, uom_class: "each" }]
        : comparablesFor(String(args._family));
      return { throwOnError: () => Promise.resolve({ data: result }) };
    },
  };
  return { db, calls };
}

const line = (n: number, family = "identification"): Row => ({
  id: uuid(n), revision_id: "rev", line_number: n, sign_type: family, description: "Room sign 300 x 200 mm, aluminium",
  dimensions: "300 x 200", material: "Aluminium", mounting: "Wall", illumination: null, quantity: 10, unit: "No.",
});
const comps = (k: number): Row[] => Array.from({ length: k }, (_, i) => ({
  line_id: uuid(1000 + i), tender_code: "FA26034", description: "Room ID sign, aluminium 3mm, vinyl text. ".repeat(6),
  quote_year: 2026, area_ratio: 1, scaled_rate_usd: 12 + i,
}));

Deno.test("registered on BOQ lines, behind the price-book access check", () => {
  const a = AGENT_REGISTRY.rfq_pricer;
  assertEquals(a.allowedEntityTypes, ["boq_lines"]);
  assertEquals(a.outputType, "recommendation");
  assert(a.maxContextRecords >= RFQ_PRICER_CHUNK * 6);
});

Deno.test("a chunk starts at the entity line and takes the next lines in order", async () => {
  const lines = Array.from({ length: 12 }, (_, i) => line(i + 1));
  const { db } = fakeDb(lines, () => comps(2));
  const r = await loadRfqPricerContext(db as never, "boq_lines", uuid(6));
  assert(r.ok);
  if (!r.ok) return;
  const ctx = JSON.parse(r.contextText);
  assertEquals(ctx.lines.map((l: Row) => l.line_number), [6, 7, 8, 9, 10]);
  assertEquals(ctx.chunk, { first_line: 6, lines: 5, of: 12 });
});

Deno.test("comparables are cited per line and never name the tender", async () => {
  const { db } = fakeDb([line(1)], () => comps(3));
  const r = await loadRfqPricerContext(db as never, "boq_lines", uuid(1));
  assert(r.ok);
  if (!r.ok) return;
  assertEquals(r.sourceIds, [0, 1, 2].map((i) => `${uuid(1)}:${uuid(1000 + i)}`));
  assert(!r.contextText.includes("FA26034"), "tender codes stay out of the prompt");
});

Deno.test("an unclassified line gets no comparables and no price-book query", async () => {
  const { db, calls } = fakeDb([line(1, "other")], () => comps(3));
  const r = await loadRfqPricerContext(db as never, "boq_lines", uuid(1));
  assert(r.ok);
  if (!r.ok) return;
  assertEquals(JSON.parse(r.contextText).lines[0].comparables, []);
  assertEquals(calls, ["price_book_boq_line_attributes", "price_book_redact"]);
});

Deno.test("five lines with five long comparables each still fit the budget", async () => {
  const { db } = fakeDb(Array.from({ length: 5 }, (_, i) => line(i + 1)), () => comps(5));
  const r = await loadRfqPricerContext(db as never, "boq_lines", uuid(1));
  assert(r.ok);
  if (!r.ok) return;
  assert(r.contextText.length <= MAX_CONTEXT_CHARS, `context is ${r.contextText.length} chars`);
  assert(r.recordCount <= AGENT_REGISTRY.rfq_pricer.maxContextRecords);
});

Deno.test("a citation shown for another line is dropped", () => {
  const out = { lines: [{ boq_line_id: uuid(1), source_ids: [`${uuid(1)}:${uuid(1000)}`, `${uuid(2)}:${uuid(1000)}`] }] };
  const dropped = stripUncitedSources(out, new Set([`${uuid(1)}:${uuid(1000)}`, `${uuid(2)}:${uuid(1001)}`]));
  assertEquals(out.lines[0].source_ids, [`${uuid(1)}:${uuid(1000)}`]);
  assertEquals(dropped, [`${uuid(2)}:${uuid(1000)}`]);
});

Deno.test("the output cannot carry a figure, and always needs a human", () => {
  const ok = {
    lines: [{ boq_line_id: uuid(1), verdict: "use_band", position: "mid", source_ids: [`${uuid(1)}:${uuid(1000)}`],
      needs_supplier_quote: false, reason: "Three aluminium room signs of the same size." }],
    summary: "One line with good evidence.", requires_human_review: true,
  };
  assert(RfqPricerOutputSchema.safeParse(ok).success);
  assert(!RfqPricerOutputSchema.safeParse({ ...ok, lines: [{ ...ok.lines[0], proposed_cost_sar: 45 }] }).success);
  assert(!RfqPricerOutputSchema.safeParse({ ...ok, requires_human_review: false }).success);
  assert(!RfqPricerOutputSchema.safeParse({ ...ok, lines: [{ ...ok.lines[0], source_ids: ["FA26034"] }] }).success);
  assert(buildRfqPricerPrompt("{}").systemPrompt.includes("Do NOT state any price"));
});

Deno.test("only the database's redacted text reaches the model", async () => {
  const named = { ...line(1), description: "Room sign for Kingdom Tower lobby" };
  const nameComps = (): Row[] => [{ line_id: uuid(2000), description: "Room ID sign, Riyadh Season Boulevard", quote_year: 2026, area_ratio: 1, scaled_rate_usd: 12 }];
  const { db, calls } = fakeDb([named], nameComps, (t) => t.map((x) => (x == null ? null : x.replace(/Kingdom Tower|Riyadh Season Boulevard/g, "…"))));
  const res = await loadRfqPricerContext(db as never, "boq_lines", uuid(1));
  assert(res.ok);
  if (!res.ok) return;
  assertEquals(calls.filter((c) => c === "price_book_redact").length, 1, "one redaction call per chunk");
  assert(!res.contextText.includes("Kingdom Tower") && !res.contextText.includes("Riyadh Season"));
  assert(res.contextText.includes("Room sign for … lobby"));
});

Deno.test("a failed redaction sends nothing", async () => {
  const { db } = fakeDb([line(1)], () => comps(1), () => new Error("db down"));
  let threw = false;
  try { await loadRfqPricerContext(db as never, "boq_lines", uuid(1)); } catch { threw = true; }
  assert(threw);
  const { db: short } = fakeDb([line(1)], () => comps(1), () => ["only one"]);
  const res = await loadRfqPricerContext(short as never, "boq_lines", uuid(1));
  assertEquals(res.ok, false);
});
