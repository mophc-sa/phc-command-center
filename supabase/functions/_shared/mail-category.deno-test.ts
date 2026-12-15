// Outlook category "PHC Pricing" (2026-12-16): the Graph list call, the row key,
// and who may run mail_request_read on which row.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { listMyCategorized, PRICING_CATEGORY } from "./graph-client.ts";
import { categoryKey } from "../outlook-sync/category-pass.ts";
import { AGENT_REGISTRY } from "./ai-agent-registry.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const msg = (id: string, at: string) => ({ id, internetMessageId: null, subject: "s", receivedDateTime: at, hasAttachments: false });

Deno.test("listMyCategorized filters by category and date, newest first; null when Graph fails", async () => {
  let seen = "";
  const ok = ((url: string) => {
    seen = decodeURIComponent(url);
    return Promise.resolve(new Response(JSON.stringify({ value: [msg("a", "2026-12-01T00:00:00Z"), msg("b", "2026-12-10T00:00:00Z")] })));
  }) as unknown as typeof fetch;
  const rows = await listMyCategorized("tok", PRICING_CATEGORY, "2026-11-16T00:00:00Z", 10, ok);
  assertEquals(rows?.map((r) => r.id), ["b", "a"]);
  assert(seen.includes("categories/any(c:c eq 'PHC Pricing') and receivedDateTime ge 2026-11-16T00:00:00Z"));
  // A mailbox that refuses the combined filter: retried on the category alone, the date checked locally.
  const urls: string[] = [];
  const picky = ((url: string) => {
    urls.push(decodeURIComponent(url));
    return Promise.resolve(urls.length === 1 ? new Response("", { status: 400 })
      : new Response(JSON.stringify({ value: [msg("old", "2026-10-01T00:00:00Z"), msg("new", "2026-12-10T00:00:00Z")] })));
  }) as unknown as typeof fetch;
  assertEquals((await listMyCategorized("tok", PRICING_CATEGORY, "2026-11-16T00:00:00Z", 10, picky))?.map((r) => r.id), ["new"]);
  assert(!urls[1].includes("receivedDateTime ge"));
  const down = (() => Promise.resolve(new Response("", { status: 503 }))) as unknown as typeof fetch;
  assertEquals(await listMyCategorized("tok", PRICING_CATEGORY, "2026-11-16T00:00:00Z", 10, down), null);
});

Deno.test("categoryKey is per person and prefers the internet message id", () => {
  assertEquals(categoryKey("u1", { id: "g1", internetMessageId: "<m@x>" }), "cat:u1:<m@x>");
  assertEquals(categoryKey("u1", { id: "g1", internetMessageId: null }), "cat:u1:g1");
  assert(categoryKey("u1", { id: "g1", internetMessageId: "<m@x>" }) !== categoryKey("u2", { id: "g1", internetMessageId: "<m@x>" }));
});

Deno.test("mail_request_read: the service reads category rows only; a person reads only their own pasted row", async () => {
  const svcWith = (row: Record<string, unknown> | null) => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: row }) }) }) }),
  }) as unknown as SupabaseClient;
  const check = AGENT_REGISTRY.mail_request_read.checkAccess;
  const cat = svcWith({ via: "category", mailbox_owner: "u1" });
  const link = svcWith({ via: "link", mailbox_owner: "u1" });
  assertEquals((await check(cat, "info_mail", "m", "svc", [], true)).ok, true);
  assertEquals((await check(link, "info_mail", "m", "svc", [], true)).ok, false);
  assertEquals((await check(cat, "info_mail", "m", "u1", [], false)).ok, false);
  assertEquals((await check(link, "info_mail", "m", "u1", [], false)).ok, true);
  assertEquals((await check(link, "info_mail", "m", "u2", [], false)).ok, false);
  assertEquals((await check(svcWith(null), "info_mail", "m", "svc", [], true)).ok, false);
});
