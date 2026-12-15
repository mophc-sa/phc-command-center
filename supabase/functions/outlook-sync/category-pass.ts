// =============================================================================
// The Outlook category pass (Marie's stage 2, part 2 — 2026-12-16).
//
// A person marks an email in their own Outlook with the category "PHC Pricing".
// Each run, for each connected mailbox: list the tagged mail of the last 30
// days, and for each one not yet taken (at most MAX_PER_RUN a run): store it as
// an info_mail row (via = 'category', mailbox_owner = that person), copy its
// files into the document registry under them, have mail_request_read read it
// (service caller — no person in this call), then mail_category_apply creates
// the request in the review queue as theirs with the files linked. A reviewer
// still approves it; nothing reaches pricing by itself.
//
// Read-only on the mailbox (Mail.Read): the category stays on the email; the
// row's key is what stops a second request. Logs carry outcome codes only.
// =============================================================================

import type { serviceClient } from "../_shared/supabase.ts";
import { listMyCategorized, type MyMessage, PRICING_CATEGORY } from "../_shared/graph-client.ts";
import { copyAttachments, gatherThread, mailFolder, PRIVATE_SENSITIVITY, threadText } from "../_shared/mail-request-core.ts";

type Svc = ReturnType<typeof serviceClient>;
const LOOKBACK_DAYS = 30;
const MAX_PER_RUN = 2;
const AI_TIMEOUT_MS = 20_000;
const log = (o: Record<string, unknown>) => console.log(JSON.stringify({ fn: "outlook-sync", pass: "category", ...o }));

/** One request per person per email: the internet message id survives folder moves, the Graph id does not. */
export const categoryKey = (ownerId: string, m: Pick<MyMessage, "id" | "internetMessageId">) =>
  `cat:${ownerId}:${m.internetMessageId ?? m.id}`;

type Verdict = { category?: string; confidence?: number; summary_en?: string; request?: Record<string, unknown> | null };

async function readWithAi(mailId: string, syncKey: string): Promise<Verdict | null> {
  const base = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const res = await fetch(`${base}/functions/v1/ai-orchestrator`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}`, apikey: anon, "x-phc-service-key": syncKey },
      body: JSON.stringify({ agent: "mail_request_read", entityType: "info_mail", entityId: mailId, input: {}, clientRequestId: `mail_cat:${mailId}` }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const j = await res.json().catch(() => null) as { ok?: boolean; result?: Verdict } | null;
    return j?.ok === true && j.result ? j.result : null;
  } catch {
    return null;
  }
}

export async function syncPricingCategory(
  svc: Svc, access: string, userId: string, opts: { syncKey: string; started: number; budgetMs: number },
): Promise<number> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const tagged = await listMyCategorized(access, PRICING_CATEGORY, since);
  if (!tagged) { log({ outcome: "graph_unreachable" }); return 0; }
  if (tagged.length === 0) return 0;

  const keys = tagged.map((m) => categoryKey(userId, m));
  const { data: rows } = await svc.from("info_mail").select("id, graph_message_id, category").in("graph_message_id", keys);
  const known = new Map((rows ?? []).map((r) => [r.graph_message_id as string, r as { id: string; category: string }]));

  let created = 0;
  for (const m of tagged) {
    if (created >= MAX_PER_RUN) break;
    // The AI call needs its full timeout inside this run's budget.
    if (Date.now() - opts.started > opts.budgetMs - AI_TIMEOUT_MS) break;
    const key = categoryKey(userId, m);
    const row = known.get(key);
    if (row && row.category !== "unclassified") continue; // already a request
    if (m.sensitivity && PRIVATE_SENSITIVITY.has(m.sensitivity)) continue; // personal / private: never stored

    let mailId = row?.id ?? null;
    if (!mailId) {
      // The tagged email may be a reply: the request and its files are earlier in the thread.
      const thread = await gatherThread(access, m);
      const first = thread[0];
      const webLink = m.webLink && /^https:\/\/outlook\.office(365)?\.com\//.test(m.webLink) ? m.webLink : null;
      const { data: ins, error } = await svc.from("info_mail").insert({
        graph_message_id: key,
        internet_message_id: m.internetMessageId,
        conversation_id: m.conversationId,
        from_email: first.fromEmail,
        from_name: first.fromName?.slice(0, 200) ?? null,
        subject: first.subject?.slice(0, 500) ?? null,
        received_at: first.receivedAt ?? new Date().toISOString(),
        body_text: threadText(thread),
        web_link: webLink,
        via: "category",
        mailbox_owner: userId,
      }).select("id").single();
      if (error || !ins) {
        if ((error as { code?: string } | null)?.code !== "23505") log({ outcome: "insert_failed" });
        continue;
      }
      mailId = ins.id as string;
      const files = await copyAttachments(svc, access, thread, mailId, userId);
      if (files.names.length) await svc.from("info_mail").update({ attachment_names: files.names.slice(0, 20) }).eq("id", mailId);
    }

    // A retry (the run died after the insert) finds the copied files by their folder.
    const { data: docs } = await svc.from("documents").select("id").like("storage_path", `${mailFolder(mailId)}%`);
    const ai = await readWithAi(mailId, opts.syncKey);
    const { data: item, error: applyErr } = await svc.rpc("mail_category_apply", {
      _mail_id: mailId,
      _category: ai?.category ?? null,
      _confidence: typeof ai?.confidence === "number" ? ai.confidence : null,
      _summary: ai?.summary_en ?? null,
      _fields: ai?.request ?? {},
      _documents: (docs ?? []).map((d) => d.id as string),
    });
    if (applyErr || !item) { log({ outcome: "apply_failed" }); continue; }
    created++;
    log({ outcome: ai ? "request_created" : "request_created_without_ai", files: (docs ?? []).length });
  }
  return created;
}
