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

// 2026-12-16: a link to a reply ("any update?") was read alone — the request and its files are earlier in the thread.
import { gatherThread, threadText } from "./mail-request-core.ts";
import { INTAKE_LOCATIONS, INTAKE_REQUEST_TYPES, INTAKE_RFQ_FROM, INTAKE_SCOPES, INTAKE_SITE_STAGES, MailRequestReadOutputSchema } from "./ai-schemas.ts";
import type { MyMessage } from "./graph-client.ts";

const raw = (id: string, at: string, body: string, unique: string, sensitivity?: string) => ({
  id, conversationId: "c1", subject: "RFQ", receivedDateTime: at, hasAttachments: id === "first",
  from: { emailAddress: { address: `${id}@client.example`, name: id } },
  body: { content: body }, uniqueBody: { content: unique },
  singleValueExtendedProperties: sensitivity ? [{ id: "Integer 0x36", value: sensitivity }] : [],
});

Deno.test("gatherThread reads the whole conversation oldest first, new text only after the first, no private mail", async () => {
  const graph = (() => Promise.resolve(new Response(JSON.stringify({ value: [
    raw("reminder", "2026-12-14T00:00:00Z", "Any update?\n> quoted RFQ", "Any update?"),
    raw("first", "2026-12-01T00:00:00Z", "Please price 120 signs.\n> fwd from client", "Please price 120 signs."),
    raw("secret", "2026-12-05T00:00:00Z", "personal", "personal", "2"),
  ] })))) as unknown as typeof fetch;
  const link = { id: "reminder", conversationId: "c1" } as MyMessage;
  const t = await gatherThread("tok", link, graph);
  assertEquals(t.map((m) => m.id), ["first", "reminder"]);
  assertEquals(t[0].body, "Please price 120 signs.\n> fwd from client"); // the first keeps its quoted forward
  assertEquals(t[1].body, "Any update?");
  const text = threadText(t) ?? "";
  assert(text.indexOf("Please price") < text.indexOf("Any update?"));
  assert(text.includes("--- first · 2026-12-01T00:00:00Z ---"));
});

Deno.test("gatherThread falls back to the linked message when Graph cannot list the thread", async () => {
  const down = (() => Promise.resolve(new Response("", { status: 503 }))) as unknown as typeof fetch;
  const m = { id: "only", conversationId: "c1", body: "Price this" } as MyMessage;
  assertEquals((await gatherThread("tok", m, down)).map((x) => x.id), ["only"]);
  assertEquals(threadText([m]), "Price this");
});

Deno.test("mail_request_read lists are the form's own lists", async () => {
  const actions = await Deno.readTextFile(new URL("../../../src/lib/inbox-actions.ts", import.meta.url));
  const stages = await Deno.readTextFile(new URL("../../../src/lib/project-tracking.ts", import.meta.url));
  for (const v of [...INTAKE_REQUEST_TYPES, ...INTAKE_RFQ_FROM, ...INTAKE_SCOPES, ...INTAKE_LOCATIONS]) assert(actions.includes(`"${v}"`), v);
  for (const v of INTAKE_SITE_STAGES) assert(stages.includes(`"${v}"`), v);
  const ok = MailRequestReadOutputSchema.safeParse({ category: "general", confidence: 0.5, summary_en: "x", summary_ar: "x",
    request: { company: null, contact_name: null, contact_title: null, phone: null, email: null, project_name: "P", location: null,
      location_city: "riyadh", client_rfq_ref: null, request_type: "jih", rfq_from: null, client_owner: null, main_contractor: null,
      consultant: null, scope_type: null, project_stage: null, estimated_value: null, currency: null, scope: "120 signs",
      requirements: null, deadline: "2026-12-30", has_boq: true, has_drawings: null, has_specs: null } });
  assert(ok.success);
});
