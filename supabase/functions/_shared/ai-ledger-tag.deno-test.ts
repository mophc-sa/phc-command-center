// ledger_tag_suggester: finance_manager only; context = untagged lines + centres in use; output cannot carry an amount.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AGENT_REGISTRY } from "./ai-agent-registry.ts";
import { LedgerTagSuggesterOutputSchema } from "./ai-schemas.ts";

function fakeDb(rows: Record<string, unknown[]>) {
  return {
    from: (t: string) => {
      const c: Record<string, unknown> = {};
      for (const m of ["select", "is", "not", "order", "limit", "eq"]) c[m] = () => c;
      c.throwOnError = () => Promise.resolve({ data: rows[t] ?? [] });
      return c;
    },
  } as never;
}

Deno.test("only finance_manager may run it", () => {
  const a = AGENT_REGISTRY.ledger_tag_suggester;
  assertEquals(a.allowedEntityTypes, ["ledger_lines"]);
  assert(a.hasRole(["finance_manager"]));
  assert(!a.hasRole(["general_manager"]));
  assert(!a.hasRole(["salesperson"]));
});

Deno.test("context holds lines, centres in use and rules; empty list is refused", async () => {
  const a = AGENT_REGISTRY.ledger_tag_suggester;
  const db = fakeDb({
    ledger_allocatable: [{ line_key: "k1", account_code: "4000", account_name: "Sales", mgmt_class: "revenue", debit: 0, credit: 500, memo: "بوابة المدينة", cost_center: "CC-MED", entry_date: "2025-01-02" }],
    ledger_alloc_rules: [{ match_text: "payroll", cost_center: "CC-HRM" }],
  });
  const r = await a.loadContext(db, "ledger_lines", "00000000-0000-0000-0000-000000000000", {});
  assert(r.ok);
  if (r.ok) {
    const j = JSON.parse(r.contextText);
    assertEquals(j.lines[0].amount, 500);
    assertEquals(j.centres[0].code, "CC-MED");
    assertEquals(j.rules[0].centre, "CC-HRM");
  }
  const none = await a.loadContext(fakeDb({}), "ledger_lines", "00000000-0000-0000-0000-000000000000", {});
  assertEquals(none.ok, false);
});

Deno.test("output schema: a code only, no amount; bad code and extra keys rejected", () => {
  const ok = { suggestions: [{ line_key: "k1", cost_center: "CC-MED", confidence: 0.9, reason: "memo names the gate" }], note: "" };
  assert(LedgerTagSuggesterOutputSchema.safeParse(ok).success);
  assert(LedgerTagSuggesterOutputSchema.safeParse({ ...ok, suggestions: [{ ...ok.suggestions[0], cost_center: "bad code!" }] }).success === false);
  assert(LedgerTagSuggesterOutputSchema.safeParse({ ...ok, suggestions: [{ ...ok.suggestions[0], amount: 5 }] }).success === false);
});
