import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleSupplierLink, linkUrl } from "./supplier-link.ts";

const TOKEN = "a".repeat(64);
const post = (body: unknown) => new Request("https://x.invalid/", { method: "POST", body: JSON.stringify(body) });
function svc(results: Record<string, { data?: unknown; error?: { message?: string; code?: string } | null }>, log: string[] = []) {
  return {
    rpc: (fn: string) => { log.push(fn); const r = results[fn] ?? { data: null, error: { code: "XX000", message: "relation secret_table" } }; return Promise.resolve({ data: r.data ?? null, error: r.error ?? null }); },
    storage: { from: () => ({ download: () => Promise.resolve({ data: null, error: "no" }) }) },
  } as never;
}

Deno.test("verify: a malformed token or code never reaches the database", async () => {
  const log: string[] = [];
  const r = await handleSupplierLink(post({ action: "verify", token: "short", code: "123456" }), svc({}, log), {});
  assertEquals(await r.json(), { ok: false, reason: "invalid" });
  const r2 = await handleSupplierLink(post({ action: "verify", token: TOKEN, code: "12" }), svc({}, log), {});
  assertEquals((await r2.json()).ok, false);
  assertEquals(log, []);
});

Deno.test("verify: success returns the session only, never the invitation id", async () => {
  const r = await handleSupplierLink(post({ action: "verify", token: TOKEN, code: "123456" }),
    svc({ supplier_link_verify: { data: { ok: true, session: "s1", invitation_id: "secret" } } }), {});
  assertEquals(await r.json(), { ok: true, session: "s1" });
});

Deno.test("verify: a locked link says so", async () => {
  const r = await handleSupplierLink(post({ action: "verify", token: TOKEN, code: "123456" }),
    svc({ supplier_link_verify: { data: { ok: false, reason: "locked" } } }), {});
  assertEquals(await r.json(), { ok: false, reason: "locked" });
});

Deno.test("a rule error keeps its bilingual text; any other database error is masked", async () => {
  const rule = await handleSupplierLink(post({ action: "read", session: "s" }),
    svc({ supplier_link_read: { error: { code: "42501", message: "This link is not valid. | هذا الرابط غير صالح." } } }), {});
  assertEquals(rule.status, 403);
  assertEquals((await rule.json()).error, "This link is not valid. | هذا الرابط غير صالح.");
  const other = await handleSupplierLink(post({ action: "read", session: "s" }), svc({}), {});
  assertEquals((await other.json()).error.includes("secret_table"), false);
});

Deno.test("a native Postgres message with a rule code is masked too", async () => {
  const r = await handleSupplierLink(post({ action: "read", session: "s" }),
    svc({ supplier_link_read: { error: { code: "42501", message: 'permission denied for table supplier_links' } } }), {});
  assertEquals((await r.json()).error.includes("supplier_links"), false);
});

Deno.test("only POST, only known actions, and the body is capped", async () => {
  assertEquals((await handleSupplierLink(new Request("https://x.invalid/"), svc({}), {})).status, 405);
  assertEquals((await handleSupplierLink(post({ action: "drop" }), svc({}), {})).status, 400);
  assertEquals((await handleSupplierLink(post({ action: "read", pad: "x".repeat(2_100_000) }), svc({}), {})).status, 413);
  const big = new Request("https://x.invalid/", { method: "POST", headers: { "content-length": "5000000" }, body: "{}" });
  assertEquals((await handleSupplierLink(big, svc({}), {})).status, 413);
});

Deno.test("the link points at the app's /quote page", () => {
  assertEquals(linkUrl(TOKEN, () => undefined), `https://agent.phc-sa.com/quote/${TOKEN}`);
});
