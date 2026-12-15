// =============================================================================
// research-collect core (design docs/superpowers/specs/2026-12-15-target-research-design.md).
//
// fetch:    due queries → Google News RSS (free) and one Apify google-search run
//           (reserve → run → settle) → research_store_items. No AI.
// classify: research_claim → ai-orchestrator target_research (service caller)
//           → research_ingest. Each call reserves its estimate first, so the
//           $150 cap covers the AI too.
//
// Every database touch is an RPC, so this module runs against a fake in tests.
// Logs carry counts and codes only — never a headline, URL or token.
// =============================================================================

import { googleNewsUrl, hostOf, parseFeed, stripSource } from "../_shared/research-rss.ts";

export type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export interface Deps {
  rpc: Rpc;
  fetch: FetchLike;
  now: () => number;
  env: (k: string) => string | undefined;
  syncKey: string;
  budgetMs: number;
}
interface Query { id: string; kind: "news_rss" | "google_search"; query: string; lang: "ar" | "en" }
interface StoreItem { url: string; title: string; publisher_host: string | null; published_at: string | null }

export const APIFY = { actor: "apify~google-search-scraper", waitSecs: 60 } as const;
const RSS_TIMEOUT_MS = 10_000;
const RSS_PARALLEL = 5;
const CALL_MAX_MS = 25_000;
const MIN_CALL_MS = 8_000;
const CLAIM_BATCH = 10;

const log = (o: Record<string, unknown>) => console.log(JSON.stringify({ fn: "research-collect", ...o }));

// ---- fetch ------------------------------------------------------------------

export async function runFetch(d: Deps): Promise<{ stored: number; queries: number; errors: string[] }> {
  const started = d.now();
  const { data } = await d.rpc("research_due_queries");
  const due = (data ?? []) as Query[];
  const errors: string[] = [];
  let stored = 0;

  // A failed source never blocks the others: RSS first (free, fast), then Apify.
  const rss = due.filter((q) => q.kind === "news_rss");
  for (let i = 0; i < rss.length; i += RSS_PARALLEL) {
    if (d.now() - started > d.budgetMs * 0.4) { errors.push("rss_out_of_time"); break; }
    const counts = await Promise.all(rss.slice(i, i + RSS_PARALLEL).map(async (q) => {
      try {
        const res = await d.fetch(googleNewsUrl(q.query, q.lang), { signal: AbortSignal.timeout(RSS_TIMEOUT_MS) });
        if (!res.ok) { errors.push(`rss_http_${res.status}`); return 0; }
        const items: StoreItem[] = parseFeed(await res.text(), 50).map((f) => ({
          url: f.link, title: stripSource(f.title, f.source),
          publisher_host: f.sourceHost, published_at: f.published?.toISOString() ?? null,
        }));
        return await store(d, q.id, items);
      } catch {
        errors.push("rss_network");
        return 0;
      }
    }));
    stored += counts.reduce((a, b) => a + b, 0);
  }

  const google = due.filter((q) => q.kind === "google_search");
  if (google.length) {
    const r = await runApify(d, google, started);
    stored += r.stored;
    if (r.error) errors.push(r.error);
  }
  log({ mode: "fetch", queries: due.length, stored, errors });
  return { stored, queries: due.length, errors };
}

async function store(d: Deps, queryId: string, items: StoreItem[]): Promise<number> {
  const { data, error } = await d.rpc("research_store_items", { _query: queryId, _items: items });
  return error ? 0 : Number(data ?? 0);
}

interface ApifyRun { id?: string; status?: string; defaultDatasetId?: string; usageTotalUsd?: number }
interface SerpPage { searchQuery?: { term?: string }; organicResults?: { title?: string; url?: string; date?: string }[] }

/** One Apify run for every due google query (one page each). Port of Mo HQ fleet/apify.ts. */
export async function runApify(d: Deps, qs: Query[], started: number): Promise<{ stored: number; error: string | null }> {
  const token = d.env("APIFY_TOKEN") ?? "";
  if (!token) return { stored: 0, error: "apify_not_configured" };
  const maxUsd = Number(((await d.rpc("research_limits")).data as { apify_run_max_usd?: number } | null)?.apify_run_max_usd ?? 0);
  const { data: runRow } = await d.rpc("research_reserve", { _provider: "apify", _usd: maxUsd });
  if (!runRow) return { stored: 0, error: "apify_cap" };
  const reservation = String(runRow);
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const left = () => d.budgetMs - (d.now() - started);
  const input = {
    queries: qs.map((q) => q.query.slice(0, 300)).join("\n"),
    maxPagesPerQuery: 1, countryCode: "sa", quickDateRange: "d7",
    // No paid add-ons; above all no business-leads enrichment (it returns people: D3, R2).
    maximumLeadsEnrichmentRecords: 0, saveHtml: false, saveHtmlToKeyValueStore: false, includeIcons: false,
  };
  let runId: string | null = null;
  try {
    const wait = Math.max(5, Math.min(APIFY.waitSecs, Math.floor(left() / 1000) - 20));
    const r = await d.fetch(
      `https://api.apify.com/v2/acts/${APIFY.actor}/runs?waitForFinish=${wait}&maxTotalChargeUsd=${maxUsd}`,
      { method: "POST", headers, body: JSON.stringify(input), signal: AbortSignal.timeout((wait + 15) * 1000) },
    );
    if (!r.ok) {
      // A 4xx is a refusal: nothing started, nothing charged. Anything else may have started a run.
      if (r.status >= 400 && r.status < 500) await d.rpc("research_release", { _run: reservation });
      else await d.rpc("research_settle", { _run: reservation, _cost: null, _ok: false });
      return { stored: 0, error: `apify_http_${r.status}` };
    }
    let run = ((await r.json()) as { data?: ApifyRun }).data;
    if (!run?.id) throw new Error("no run");
    runId = run.id;
    if ((run.status === "RUNNING" || run.status === "READY") && left() > 25_000) {
      const w2 = Math.floor((left() - 20_000) / 1000);
      const w = await d.fetch(`https://api.apify.com/v2/actor-runs/${run.id}?waitForFinish=${w2}`,
        { headers, signal: AbortSignal.timeout((w2 + 10) * 1000) });
      if (w.ok) run = ((await w.json()) as { data?: ApifyRun }).data ?? run;
    }
    if (run.status !== "SUCCEEDED") {
      if (run.status === "RUNNING" || run.status === "READY") {
        await d.fetch(`https://api.apify.com/v2/actor-runs/${runId}/abort`,
          { method: "POST", headers, signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
      }
      throw new Error(`run_${run.status ?? "unknown"}`);
    }
    const ds = await d.fetch(`https://api.apify.com/v2/datasets/${run.defaultDatasetId}/items?clean=true&limit=${qs.length + 5}`,
      { headers, signal: AbortSignal.timeout(20_000) });
    if (!ds.ok) throw new Error(`dataset_${ds.status}`);
    const pages = (await ds.json()) as SerpPage[];
    let stored = 0, results = 0;
    for (const q of qs) {
      const items: StoreItem[] = [];
      for (const p of pages) {
        if ((p.searchQuery?.term ?? "").trim() !== q.query.slice(0, 300).trim()) continue;
        for (const o of p.organicResults ?? []) {
          if (!o.url || !o.title) continue;
          items.push({ url: o.url, title: o.title.slice(0, 500), publisher_host: hostOf(o.url),
            published_at: o.date && !Number.isNaN(Date.parse(o.date)) ? new Date(o.date).toISOString() : null });
        }
      }
      results += items.length;
      stored += await store(d, q.id, items);
    }
    const cost = typeof run.usageTotalUsd === "number" ? run.usageTotalUsd : null;
    await d.rpc("research_settle", { _run: reservation, _cost: cost, _ok: true, _items: results, _external: runId });
    return { stored, error: null };
  } catch (e) {
    // Unknown outcome: book the whole reservation (an aborted run can still charge up to its limit).
    await d.rpc("research_settle", { _run: reservation, _cost: null, _ok: false, _external: runId });
    return { stored: 0, error: `apify_${(e as Error).message.slice(0, 40)}` };
  }
}

// ---- classify ---------------------------------------------------------------

// "item": the AI looked at this headline and failed on it (spends an attempt).
// "outage": anything else; nothing about the item is known. Codes: ../_shared/ai-schemas.ts.
const ITEM_FAULT = new Set(["AI_GUARDRAIL_REJECTED", "AI_RESPONSE_PARSE_FAILED", "AI_OUTPUT_VALIDATION_FAILED", "AI_CONTEXT_TOO_LARGE", "AI_INPUT_INVALID"]);
type Classified = { kind: "ok"; result: unknown } | { kind: "item"; code: string } | { kind: "outage"; code: string };

export async function runClassify(d: Deps): Promise<{ classified: number; outcomes: Record<string, number>; stop: string | null }> {
  const started = d.now();
  const outcomes: Record<string, number> = {};
  let classified = 0;
  let stop: string | null = null;
  const estimate = Number(((await d.rpc("research_limits")).data as { ai_call_estimate_usd?: number } | null)?.ai_call_estimate_usd ?? 0);

  outer: while (true) {
    const { data: claimed } = await d.rpc("research_claim", { _limit: CLAIM_BATCH });
    const items = (claimed ?? []) as { id: string; attempts: number }[];
    if (!items.length) { const { data: g } = await d.rpc("research_gate"); stop = (g as string | null) ?? "empty"; break; }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const left = d.budgetMs - (d.now() - started);
      if (left < MIN_CALL_MS) { stop = "time"; await release(d, items.slice(i)); break outer; }
      const { data: run } = await d.rpc("research_reserve", { _provider: "ai", _usd: estimate });
      if (!run) { stop = "cap"; await release(d, items.slice(i)); break outer; }
      const r = await classify(d, it.id, it.attempts, Math.min(CALL_MAX_MS, left - 2000));
      // An answered call (or one cut off mid-answer) is booked at the estimate; a refused one at nothing.
      if (r.kind === "outage" && r.code !== "TIMEOUT") await d.rpc("research_release", { _run: run });
      else await d.rpc("research_settle", { _run: run, _cost: estimate, _ok: true });
      if (r.kind === "outage") {
        // Provider down, quota, network, timeout: no attempt spent; this run stops, the next one retries.
        stop = `outage_${r.code}`;
        await release(d, items.slice(i));
        break outer;
      }
      if (r.kind === "item") { await d.rpc("research_item_failed", { _item: it.id, _outage: false }); continue; }
      const { data: outcome, error } = await d.rpc("research_ingest", { _item: it.id, _r: r.result });
      if (error) { await d.rpc("research_item_failed", { _item: it.id, _outage: false }); continue; }
      const o = String(outcome);
      outcomes[o] = (outcomes[o] ?? 0) + 1;
      classified++;
      if (o === "held") { stop = "daily_leads"; await release(d, items.slice(i + 1)); break outer; }
    }
  }
  log({ mode: "classify", classified, outcomes, stop });
  return { classified, outcomes, stop };
}

/** Claimed but not sent: back to the queue without spending an attempt. */
async function release(d: Deps, items: { id: string }[]) {
  for (const it of items) await d.rpc("research_item_failed", { _item: it.id, _outage: true });
}

async function classify(d: Deps, itemId: string, attempt: number, timeoutMs: number): Promise<Classified> {
  const base = (d.env("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  const anon = d.env("SUPABASE_ANON_KEY") ?? "";
  try {
    const res = await d.fetch(`${base}/functions/v1/ai-orchestrator`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // The gateway checks a JWT before the function runs; the anon key passes it.
        // The orchestrator itself trusts only the service key.
        Authorization: `Bearer ${anon}`, apikey: anon, "x-phc-service-key": d.syncKey,
      },
      body: JSON.stringify({
        agent: "target_research", entityType: "research_items", entityId: itemId, input: {},
        clientRequestId: `research_item:${itemId}:${attempt}`,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const j = await res.json().catch(() => null) as { ok?: boolean; result?: unknown; code?: unknown } | null;
    if (j?.ok === true && j.result) return { kind: "ok", result: j.result };
    const code = typeof j?.code === "string" && /^AI_[A-Z_]{1,40}$/.test(j.code) ? j.code : `HTTP_${res.status}`;
    return ITEM_FAULT.has(code) ? { kind: "item", code } : { kind: "outage", code };
  } catch (e) {
    return { kind: "outage", code: e instanceof DOMException && e.name === "TimeoutError" ? "TIMEOUT" : "NETWORK" };
  }
}
