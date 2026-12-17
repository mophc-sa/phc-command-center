// Tender reader evaluation on the synthetic cases in tests/fixtures/tender-reader. Run: bun scripts/eval-tender-reader.ts
// What it measures: our deterministic stages (classification, sheet reading, keyword evidence, drawing cross-check) and our
// defences against RECORDED model answers, some of them deliberately bad. It does NOT measure a real model's accuracy:
// no provider is called. Measure that in shadow mode on a real file (docs/superpowers/specs/2026-12-18-tender-file-reader-design.md).
import { buildReading } from "../src/lib/tender-read-extract";
import { TenderReaderOutputSchema } from "../supabase/functions/_shared/ai-schemas";
import { drawingStatus, normKey, refineReaderOutput, type ReaderLine } from "../supabase/functions/_shared/tender-read";
import { CASES, type Case, type ExpectedLine } from "../tests/fixtures/tender-reader/cases";

type Tally = { tp: number; fp: number; fn: number };
const FIELDS = ["line", "quantity", "unit", "has_screen", "finish"] as const;
export type Field = (typeof FIELDS)[number];

export type CaseResult = {
  id: string; fields: Record<Field, Tally>; kindsOk: number; kindsTotal: number; drawingsOk: number; drawingsTotal: number;
  modelRejected: number; droppedUnverified: number; nulledFacts: number; modelChunks: number; detChunks: number; failures: string[];
};

const key = (sign: string) => normKey(sign);
const blank = (): Record<Field, Tally> => ({ line: { tp: 0, fp: 0, fn: 0 }, quantity: { tp: 0, fp: 0, fn: 0 }, unit: { tp: 0, fp: 0, fn: 0 }, has_screen: { tp: 0, fp: 0, fn: 0 }, finish: { tp: 0, fp: 0, fn: 0 } });

export function evaluateCase(c: Case): CaseResult {
  const r = buildReading(c.sources);
  const res: CaseResult = { id: c.id, fields: blank(), kindsOk: 0, kindsTotal: 0, drawingsOk: 0, drawingsTotal: 0, modelRejected: 0, droppedUnverified: 0, nulledFacts: 0, modelChunks: 0, detChunks: 0, failures: [] };
  const got: ReaderLine[] = [];
  const refs: string[] = [];
  const seen = new Map<string, number>();
  for (const ch of r.chunks) {
    if (ch.det_lines) { res.detChunks++; got.push(...ch.det_lines); continue; }
    res.modelChunks++;
    const name = r.files.find((f) => f.document_id === ch.document_id)?.name ?? "";
    const outs = c.model?.[name] ?? [];
    const i = seen.get(name) ?? 0;
    seen.set(name, i + 1);
    const recorded = outs[Math.min(i, outs.length - 1)];
    if (!recorded) continue; // no recorded answer: the chunk would be a live call
    const parsed = TenderReaderOutputSchema.safeParse(recorded);
    if (!parsed.success) { res.modelRejected++; continue; }
    const ref = refineReaderOutput(parsed.data as never, ch.text);
    res.droppedUnverified += ref.stats.dropped_unverified;
    res.nulledFacts += ref.stats.nulled_facts;
    got.push(...ref.lines);
    refs.push(...ref.drawings.map((d) => d.ref));
  }

  // Lines are matched on sign type; the quantity is its own field, so a number the reader refused to guess shows as a miss, never as a wrong number.
  const want = new Map<string, ExpectedLine>(c.expected.lines.map((l) => [key(l.sign_type), l]));
  const have = new Map<string, ReaderLine>(got.map((l) => [key(l.sign_type), l]));
  for (const [k, w] of want) {
    const g = have.get(k);
    if (!g) { res.fields.line.fn++; res.failures.push(`missed line ${w.sign_type} x${w.quantity}`); continue; }
    res.fields.line.tp++;
    if (g.quantity === w.quantity) res.fields.quantity.tp++;
    else { res.fields.quantity.fn++; if (g.quantity != null) res.fields.quantity.fp++; res.failures.push(`quantity of ${w.sign_type}: ${g.quantity}`); }
    if (w.unit) {
      if (normKey(g.unit ?? "") === normKey(w.unit)) res.fields.unit.tp++;
      else { res.fields.unit.fn++; res.failures.push(`unit of ${w.sign_type}`); }
    }
    const gotScreen = g.has_screen?.value === true;
    if (w.has_screen) res.fields.has_screen[gotScreen ? "tp" : "fn"]++;
    else if (gotScreen) res.fields.has_screen.fp++;
    const gotFinish = g.finish != null;
    if (w.finish) res.fields.finish[g.finish && normKey(g.finish.quote).includes(normKey(w.finish)) ? "tp" : "fn"]++;
    else if (gotFinish) res.fields.finish.fp++;
  }
  for (const [k, g] of have) if (!want.has(k)) { res.fields.line.fp++; res.failures.push(`unexpected line ${g.sign_type} x${g.quantity}`); }

  for (const [name, kind] of Object.entries(c.expected.kinds)) {
    res.kindsTotal++;
    const f = r.files.find((x) => x.name === name);
    const statusOk = !c.expected.statuses?.[name] || f?.status === c.expected.statuses[name];
    if (f?.kind === kind && statusOk) res.kindsOk++;
    else res.failures.push(`file ${name}: ${f?.kind}/${f?.status}`);
  }
  if (c.expected.drawings) {
    const keys = r.files.filter((f) => f.kind === "drawing").flatMap((f) => [normKey(f.name), normKey(f.title_text ?? "")]);
    for (const [ref, st] of Object.entries(c.expected.drawings)) {
      res.drawingsTotal++;
      if (refs.includes(ref) && drawingStatus(ref, keys) === st) res.drawingsOk++;
      else res.failures.push(`drawing ${ref}: ${drawingStatus(ref, keys)}`);
    }
  }
  return res;
}

const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${Math.round((n / d) * 100)}%`);

export function evaluate() {
  const results = CASES.map(evaluateCase);
  const total = blank();
  for (const r of results) for (const f of FIELDS) { total[f].tp += r.fields[f].tp; total[f].fp += r.fields[f].fp; total[f].fn += r.fields[f].fn; }
  return { results, total };
}

if (import.meta.main) {
  const { results, total } = evaluate();
  for (const r of results) {
    console.log(`${r.id.padEnd(34)} det=${r.detChunks} model=${r.modelChunks} files ${r.kindsOk}/${r.kindsTotal} drawings ${r.drawingsOk}/${r.drawingsTotal} dropped=${r.droppedUnverified} nulled=${r.nulledFacts} schema-rejected=${r.modelRejected}${r.failures.length ? "  FAIL: " + r.failures.join("; ") : ""}`);
  }
  console.log("\nfield        precision  recall   (tp/fp/fn)");
  for (const f of FIELDS) {
    const t = total[f];
    console.log(`${f.padEnd(12)} ${pct(t.tp, t.tp + t.fp).padStart(9)} ${pct(t.tp, t.tp + t.fn).padStart(7)}   ${t.tp}/${t.fp}/${t.fn}`);
  }
  console.log("\nSynthetic cases and RECORDED model answers only; this is not a measure of a real model.");
}
