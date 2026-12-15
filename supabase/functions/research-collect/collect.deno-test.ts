import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Deps, runClassify, runFetch } from "./collect.ts";
import { TargetResearchOutputSchema } from "../_shared/ai-schemas.ts";

type Call = { fn: string; args: Record<string, unknown> };

function fake(opts: {
  due?: unknown[]; claims?: unknown[][]; reserve?: (args: Record<string, unknown>) => unknown;
  fetch: (url: string, init?: RequestInit) => Response | Promise<Response>; env?: Record<string, string>;
  gate?: string | null; ingest?: string;
}) {
  const calls: Call[] = [];
  const claims = [...(opts.claims ?? [])];
  let t = 0;
  const d: Deps = {
    rpc: (fn, args = {}) => {
      calls.push({ fn, args });
      const data = (() => {
        switch (fn) {
          case "research_due_queries": return opts.due ?? [];
          case "research_limits": return { apify_run_max_usd: 0.5, ai_call_estimate_usd: 0.01 };
          case "research_reserve": return opts.reserve ? opts.reserve(args) : "run-1";
          case "research_store_items": return (args._items as unknown[]).length;
          case "research_claim": return claims.shift() ?? [];
          case "research_gate": return opts.gate ?? null;
          case "research_ingest": return opts.ingest ?? "lead";
          default: return null;
        }
      })();
      return Promise.resolve({ data, error: null });
    },
    fetch: (u, i) => Promise.resolve(opts.fetch(u, i)),
    now: () => (t += 10),
    env: (k) => opts.env?.[k],
    syncKey: "k".repeat(64),
    budgetMs: 120_000,
  };
  return { d, calls, named: (fn: string) => calls.filter((c) => c.fn === fn) };
}

const RSS = `<rss><channel><item><title>rt Tower contract awarded - Zawya</title><link>https://news.example/a</link>
<pubDate>Mon, 14 Dec 2026 08:00:00 GMT</pubDate><source url="https://www.zawya.com">Zawya</source></item></channel></rss>`;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

Deno.test("fetch: news is stored even when Apify is not configured", async () => {
  const f = fake({
    due: [{ id: "q1", kind: "news_rss", query: "x", lang: "en" }, { id: "q2", kind: "google_search", query: "y", lang: "en" }],
    fetch: () => new Response(RSS),
  });
  const r = await runFetch(f.d);
  assertEquals(r.stored, 1);
  assert(r.errors.includes("apify_not_configured"));
  const item = (f.named("research_store_items")[0].args._items as { title: string; publisher_host: string }[])[0];
  assertEquals(item.title, "rt Tower contract awarded", "the publisher suffix is dropped so syndicated copies cluster");
  assertEquals(item.publisher_host, "zawya.com");
  assertEquals(f.named("research_reserve").length, 0, "nothing reserved without a token");
});

Deno.test("fetch: an Apify 4xx releases the reservation (nothing was charged)", async () => {
  const f = fake({
    due: [{ id: "q2", kind: "google_search", query: "y", lang: "en" }], env: { APIFY_TOKEN: "t" },
    fetch: () => new Response("bad", { status: 402 }),
  });
  const r = await runFetch(f.d);
  assertEquals(r.errors, ["apify_http_402"]);
  assertEquals(f.named("research_release").length, 1);
  assertEquals(f.named("research_settle").length, 0);
});

Deno.test("fetch: a finished Apify run is settled at its cost, asks for no people, and maps results to queries", async () => {
  let body: Record<string, unknown> = {};
  const f = fake({
    due: [{ id: "q2", kind: "google_search", query: "fit-out contract Saudi", lang: "en" }], env: { APIFY_TOKEN: "t" },
    fetch: (u, i) => {
      if (u.includes("/acts/")) { body = JSON.parse(String(i?.body)); return json({ data: { id: "r1", status: "SUCCEEDED", defaultDatasetId: "ds", usageTotalUsd: 0.02 } }); }
      return json([{ searchQuery: { term: "fit-out contract Saudi" }, organicResults: [
        { title: "rt Mall fit-out awarded", url: "https://www.arabnews.com/x", date: "2026-12-13" }, { title: "no url" }] }]);
    },
  });
  const r = await runFetch(f.d);
  assertEquals(r.stored, 1);
  assertEquals(body.maximumLeadsEnrichmentRecords, 0, "business-leads enrichment returns people: always off");
  const settle = f.named("research_settle")[0].args;
  assertEquals([settle._cost, settle._ok, settle._items], [0.02, true, 1]);
});

Deno.test("fetch: an Apify run that never finishes books its whole reservation", async () => {
  const f = fake({
    due: [{ id: "q2", kind: "google_search", query: "y", lang: "en" }], env: { APIFY_TOKEN: "t" },
    fetch: (u) => u.includes("/abort") ? json({}) : json({ data: { id: "r1", status: "FAILED" } }),
  });
  await runFetch(f.d);
  const settle = f.named("research_settle")[0].args;
  assertEquals([settle._cost, settle._ok], [null, false]);
});

const ok = (result: unknown) => json({ ok: true, result });
const err = (code: string, status = 502) => json({ ok: false, code }, status);
const ENV = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_ANON_KEY: "anon" };

Deno.test("classify: an answer is ingested and booked at the estimate", async () => {
  const f = fake({ claims: [[{ id: "i1", attempts: 0 }]], env: ENV, gate: "empty",
    fetch: () => ok({ relevant: true }) });
  const r = await runClassify(f.d);
  assertEquals(r.classified, 1);
  assertEquals(f.named("research_ingest")[0].args._item, "i1");
  assertEquals(f.named("research_settle")[0].args._cost, 0.01);
  const sent = f.calls.find((c) => c.fn === "research_reserve")!.args;
  assertEquals([sent._provider, sent._usd], ["ai", 0.01]);
});

Deno.test("classify: an outage spends no attempt and puts the rest back", async () => {
  const f = fake({ claims: [[{ id: "i1", attempts: 0 }, { id: "i2", attempts: 0 }]], env: ENV,
    fetch: () => err("AI_PROVIDER_ERROR") });
  const r = await runClassify(f.d);
  assertEquals(r.stop, "outage_AI_PROVIDER_ERROR");
  const failed = f.named("research_item_failed").map((c) => [c.args._item, c.args._outage]);
  assertEquals(failed, [["i1", true], ["i2", true]]);
  assertEquals(f.named("research_release").length, 1, "a refused call costs nothing");
});

Deno.test("classify: a bad answer about one headline spends its attempt and the run goes on", async () => {
  let n = 0;
  const f = fake({ claims: [[{ id: "i1", attempts: 0 }, { id: "i2", attempts: 0 }]], env: ENV,
    fetch: () => (++n === 1 ? err("AI_OUTPUT_VALIDATION_FAILED", 422) : ok({ relevant: false })) });
  await runClassify(f.d);
  assertEquals(f.named("research_item_failed").map((c) => [c.args._item, c.args._outage]), [["i1", false]]);
  assertEquals(f.named("research_ingest").length, 1);
});

Deno.test("classify: at the money cap nothing is sent and claimed items go back", async () => {
  const f = fake({ claims: [[{ id: "i1", attempts: 0 }]], env: ENV, reserve: () => null,
    fetch: () => { throw new Error("must not call the AI"); } });
  const r = await runClassify(f.d);
  assertEquals(r.stop, "cap");
  assertEquals(f.named("research_item_failed")[0].args, { _item: "i1", _outage: true });
});

Deno.test("classify: when today's lead cap is reached mid-run, the rest wait", async () => {
  const f = fake({ claims: [[{ id: "i1", attempts: 0 }, { id: "i2", attempts: 0 }]], env: ENV, ingest: "held",
    fetch: () => ok({ relevant: true }) });
  const r = await runClassify(f.d);
  assertEquals(r.stop, "daily_leads");
  assertEquals(f.named("research_item_failed").map((c) => c.args._item), ["i2"]);
});

Deno.test("agent schema: no field can carry a person", () => {
  const base = { relevant: true, reason_code: "ok", project_name: "p", owner_company: null, contractor_company: null,
    city: null, stage: null, confidence: "low" };
  assert(TargetResearchOutputSchema.safeParse(base).success);
  assert(!TargetResearchOutputSchema.safeParse({ ...base, contact_name: "Someone" }).success);
  assert(!TargetResearchOutputSchema.safeParse({ ...base, reason_code: "maybe" }).success);
});
