// =============================================================================
// The inbox scan (Marie's stage 2, part 3 — 2026-12-16).
//
// For each connected mailbox whose owner has suggestions on: list the inbox of
// the last three days, keep mail whose subject looks like a pricing request,
// and — at most MAX_PER_RUN a run — read the whole conversation with the agent
// mail_inbox_scan (service caller). mail_scan_store keeps a confident request
// as a SUGGESTION the person sees on My Day; anything else is closed and keeps
// no text. Nothing is created in the pipeline here: the person presses
// Create request (New Intake, filled, files copied) or Dismiss.
//
// Read-only on the mailbox. Logs carry counts and outcome codes only.
// =============================================================================

import type { serviceClient } from "../_shared/supabase.ts";
import { listMyAttachments, listMyInbox, type MyMessage } from "../_shared/graph-client.ts";
import { gatherThread, PRIVATE_SENSITIVITY, threadText } from "../_shared/mail-request-core.ts";

type Svc = ReturnType<typeof serviceClient>;
const LOOKBACK_DAYS = 3;
const MAX_PER_RUN = 2;
const AI_TIMEOUT_MS = 20_000;
const log = (o: Record<string, unknown>) => console.log(JSON.stringify({ fn: "outlook-sync", pass: "scan", ...o }));

// A subject worth the AI's time. Deliberately wide in both languages: the AI decides, this only spares it
// the newsletters and the lunch invitations. A forward ("proceed with pricing") has its keyword in the subject too.
const WORDS = [
  "rfq", "rfp", "rfi", "tender", "quotation", "quote", "boq", "bill of quantit", "pricing", "price", "proceed",
  "enquiry", "inquiry", "bid", "signage", "wayfinding", "تسعير", "عرض سعر", "عروض أسعار", "مناقصة", "كميات", "استفسار", "لوحات", "إرشادية",
];
export const looksLikeRequest = (subject: string | null) => {
  const s = (subject ?? "").toLowerCase();
  return s.length > 0 && WORDS.some((w) => s.includes(w));
};

/** One suggestion per person per conversation. */
export const scanKey = (ownerId: string, m: Pick<MyMessage, "id" | "conversationId" | "internetMessageId">) =>
  `scan:${ownerId}:${m.conversationId ?? m.internetMessageId ?? m.id}`;

type Verdict = { category?: string; confidence?: number; summary_en?: string; request?: Record<string, unknown> | null };

async function read(mailId: string, attempt: number, syncKey: string): Promise<Verdict | null> {
  const base = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const res = await fetch(`${base}/functions/v1/ai-orchestrator`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}`, apikey: anon, "x-phc-service-key": syncKey },
      body: JSON.stringify({ agent: "mail_inbox_scan", entityType: "info_mail", entityId: mailId, input: {}, clientRequestId: `mail_scan:${mailId}:${attempt}` }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const j = await res.json().catch(() => null) as { ok?: boolean; result?: Verdict } | null;
    return j?.ok === true && j.result ? j.result : null;
  } catch {
    return null;
  }
}

export async function scanInbox(
  svc: Svc, access: string, userId: string, opts: { syncKey: string; started: number; budgetMs: number },
): Promise<number> {
  const { data: conn } = await svc.from("mail_connections").select("inbox_suggestions").eq("user_id", userId).maybeSingle();
  if (conn?.inbox_suggestions === false) return 0;

  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const inbox = await listMyInbox(access, since);
  if (!inbox) { log({ outcome: "graph_unreachable" }); return 0; }
  const candidates = inbox.filter((m) => looksLikeRequest(m.subject) && !(m.sensitivity && PRIVATE_SENSITIVITY.has(m.sensitivity)));
  if (candidates.length === 0) return 0;

  // Already suggested, already read, already pasted or tagged: the conversation is taken.
  const keys = candidates.map((m) => scanKey(userId, m));
  const convs = [...new Set(candidates.map((m) => m.conversationId).filter((c): c is string => !!c))];
  const [{ data: byKey }, { data: byConv }] = await Promise.all([
    svc.from("info_mail").select("id, graph_message_id, category").in("graph_message_id", keys),
    convs.length ? svc.from("info_mail").select("conversation_id").eq("mailbox_owner", userId).neq("via", "scan").in("conversation_id", convs) : Promise.resolve({ data: [] }),
  ]);
  const known = new Map((byKey ?? []).map((r) => [r.graph_message_id as string, r as { id: string; category: string }]));
  const taken = new Set((byConv ?? []).map((r) => r.conversation_id as string));

  let suggested = 0, reads = 0;
  for (const m of candidates) {
    if (reads >= MAX_PER_RUN) break;
    if (Date.now() - opts.started > opts.budgetMs - AI_TIMEOUT_MS) break;
    if (m.conversationId && taken.has(m.conversationId)) continue;
    const key = scanKey(userId, m);
    const row = known.get(key);
    if (row && row.category !== "unclassified") continue; // settled: a suggestion, or closed
    reads++;

    let mailId = row?.id ?? null;
    if (!mailId) {
      const thread = await gatherThread(access, m);
      const first = thread[0];
      const { data: ins, error } = await svc.from("info_mail").insert({
        graph_message_id: key,
        internet_message_id: first.internetMessageId,
        conversation_id: first.conversationId ?? m.conversationId,
        from_email: first.fromEmail,
        from_name: first.fromName?.slice(0, 200) ?? null,
        subject: first.subject?.slice(0, 500) ?? m.subject?.slice(0, 500) ?? null,
        received_at: first.receivedAt ?? m.receivedAt ?? new Date().toISOString(),
        body_text: threadText(thread),
        attachment_names: [],
        web_link: m.webLink && /^https:\/\/outlook\.office(365)?\.com\//.test(m.webLink) ? m.webLink : null,
        via: "scan",
        mailbox_owner: userId,
      }).select("id").single();
      if (error || !ins) {
        if ((error as { code?: string } | null)?.code !== "23505") log({ outcome: "insert_failed" });
        continue;
      }
      mailId = ins.id as string;
      // The names help the AI tick BOQ / drawings; the files themselves are copied only if the person opens it.
      const names = thread.some((x) => x.hasAttachments) ? await attachmentNames(access, thread) : [];
      if (names.length) await svc.from("info_mail").update({ attachment_names: names }).eq("id", mailId);
    }

    const { data: attempts } = await svc.from("info_mail").select("triage_attempts").eq("id", mailId).maybeSingle();
    const ai = await read(mailId, Number(attempts?.triage_attempts ?? 0), opts.syncKey);
    const { data: outcome, error: storeErr } = await svc.rpc("mail_scan_store", {
      _mail_id: mailId,
      _category: ai?.category ?? null,
      _confidence: typeof ai?.confidence === "number" ? ai.confidence : null,
      _summary: ai?.summary_en ?? null,
      _fields: ai?.request ?? null,
    });
    if (storeErr) { log({ outcome: "store_failed" }); continue; }
    if (outcome === "suggested") suggested++;
    log({ outcome: String(outcome ?? "settled") });
  }
  return suggested;
}

async function attachmentNames(access: string, thread: MyMessage[]): Promise<string[]> {
  const names: string[] = [];
  for (const m of thread) {
    if (!m.hasAttachments) continue;
    const l = await listMyAttachments(access, m.id, 25 * 1024 * 1024, 10);
    for (const n of [...(l?.files.map((f) => f.name) ?? []), ...(l?.skipped ?? [])]) if (!names.includes(n)) names.push(n);
  }
  return names.slice(0, 20);
}
