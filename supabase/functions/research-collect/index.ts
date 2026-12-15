// =============================================================================
// research-collect — the target researcher's collector (no AI in it).
// Called by pg_cron through pg_net with {"mode":"fetch"} or {"mode":"classify"},
// never by a browser, so it is deployed with verify_jwt = false. It authenticates
// the call with the scheduler's Vault key (outlook_sync_key_matches), the same
// key it then passes to ai-orchestrator as the service caller. Logic: collect.ts.
// =============================================================================

import { serviceClient } from "../_shared/supabase.ts";
import { runClassify, runFetch, type Deps } from "./collect.ts";

const BUDGET_MS = 120_000;
const text = (status: number, body = "") => new Response(body, { status, headers: { "Content-Type": "text/plain" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return text(405, "method not allowed");
  const svc = serviceClient();
  const key = req.headers.get("x-phc-sync-key") ?? "";
  const { data: ok } = await svc.rpc("outlook_sync_key_matches", { _key: key });
  if (ok !== true) return text(403, "forbidden");
  const body = await req.json().catch(() => null) as { mode?: unknown } | null;
  const deps: Deps = {
    rpc: async (fn, args) => await svc.rpc(fn, args ?? {}),
    fetch: (u, i) => fetch(u, i),
    now: () => Date.now(),
    env: (k) => Deno.env.get(k),
    syncKey: key,
    budgetMs: BUDGET_MS,
  };
  if (body?.mode === "fetch") { const r = await runFetch(deps); return text(200, r.errors.length ? "partial" : "ok"); }
  if (body?.mode === "classify") { const r = await runClassify(deps); return text(200, r.stop ?? "ok"); }
  return text(400, "mode");
});
