// =============================================================================
// New Intake reads one email (Marie's stage 2, part 1 — 2026-12-16).
//
// outlook_read_request takes what the person pasted: an Outlook on the web
// link, read from THEIR OWN connected mailbox, or the email's text. It stores
// the message as an info_mail row (via = 'link', mailbox_owner = caller),
// copies its file attachments into the document registry (uploaded by the
// caller, linked to the request when it is saved), asks the mail_request_read
// agent — as the caller, through the orchestrator — to read the request out,
// and returns the fields for the form. Nothing is created in the pipeline here:
// the person checks the form and saves it.
//
// Links inside the email are returned, never fetched. Logs carry outcome codes
// only — never an address, subject or body.
// =============================================================================

import type { HandlerModule, SalesOsContext } from "../contracts.ts";
import { json, err } from "../shared.ts";
import { readGraphConfig } from "../../_shared/graph.ts";
import { findMyMessage, type MyMessage, refreshAccess } from "../../_shared/graph-client.ts";
import { copyAttachments, gatherThread, PRIVATE_SENSITIVITY, threadText } from "../../_shared/mail-request-core.ts";
import { capBody } from "../../_shared/info-mail.ts";
import { fileLinks, parsePastedEmail } from "../../_shared/mail-link.ts";

const env = (k: string) => Deno.env.get(k);
const log = (o: Record<string, unknown>) => console.log(JSON.stringify({ fn: "sales-os-api", action: "outlook_read_request", ...o }));

type Fields = Record<string, unknown> | null;

async function callerAccess(ctx: SalesOsContext): Promise<{ ok: true; access: string } | { ok: false; status: number; message: string }> {
  const cfg = readGraphConfig(env);
  if (!cfg.configured) return { ok: false, status: 503, message: "Outlook connection is not set up yet" };
  const { data: refresh } = await ctx.svc.rpc("mail_refresh_token", { _user: ctx.caller.userId });
  if (typeof refresh !== "string" || !refresh) {
    return { ok: false, status: 409, message: "Connect your Outlook first (Settings → Outlook) | اربط بريد Outlook أولاً من الإعدادات" };
  }
  const tok = await refreshAccess(cfg, refresh);
  if (!tok.ok) {
    if (tok.reason === "invalid_grant") {
      await ctx.svc.rpc("mark_mail_connection", { _user: ctx.caller.userId, _status: "needs_reconnect", _error: "refresh token rejected" });
      return { ok: false, status: 409, message: "Reconnect your Outlook (Settings → Outlook) | أعد ربط Outlook من الإعدادات" };
    }
    return { ok: false, status: 502, message: "Outlook could not be reached" };
  }
  if (tok.refresh) await ctx.svc.rpc("rotate_mail_refresh_token", { _user: ctx.caller.userId, _refresh_token: tok.refresh });
  return { ok: true, access: tok.access };
}

async function outlook_read_request(payload: Record<string, unknown>, ctx: SalesOsContext) {
  const { data: contributor, error: roleErr } = await ctx.asCaller.rpc("is_sales_contributor", { _user_id: ctx.caller.userId });
  if (roleErr) return err("Could not verify your permissions", 500);
  if (contributor !== true) return err("Your role cannot enter requests", 403);

  const pasted = parsePastedEmail(typeof payload.input === "string" ? payload.input : "");
  if (pasted.kind === "invalid") {
    // The host and path shape (ids masked) say which link format to support next; never the id or text.
    try {
      const u = new URL(String(payload.input ?? "").trim().replace(/^[<"']+|[>"']+$/g, ""));
      log({ outcome: "link_refused", host: u.hostname, path: u.pathname.split("/").filter(Boolean).slice(0, 4).map((x) => x.length > 20 ? "…" : x).join("/") });
    } catch { log({ outcome: "input_refused" }); }
    return err("Paste the email's Outlook link, or copy the email's text | الصق رابط الإيميل من Outlook أو انسخ نص الإيميل", 400);
  }

  let message: MyMessage | null = null;
  let thread: MyMessage[] = [];
  let access: string | null = null;
  if (pasted.kind !== "text") {
    const a = await callerAccess(ctx);
    if (!a.ok) return err(a.message, a.status);
    access = a.access;
    const found = await findMyMessage(access, pasted);
    if (!found.ok) {
      log({ outcome: found.reason });
      return found.reason === "not_found"
        ? err("That email is not in your mailbox. Open it in Outlook on the web and copy its link, or paste its text | الإيميل غير موجود في بريدك", 404)
        : err("Outlook could not be reached", 502);
    }
    message = found.message;
    if (message.sensitivity && PRIVATE_SENSITIVITY.has(message.sensitivity)) return err("That email is marked private | هذا الإيميل خاص", 400);
    // The link may land on a reply ("any update?"): the request and its files are earlier in the thread.
    thread = await gatherThread(access, message);
  }
  // The request's own headers are the first message's: who asked, and when.
  const first = thread[0] ?? message;

  const body = message ? threadText(thread) : capBody(pasted.kind === "text" ? pasted.text : null);
  const webLink = message?.webLink && /^https:\/\/outlook\.office(365)?\.com\//.test(message.webLink) ? message.webLink : null;
  const { data: row, error: insErr } = await ctx.svc.from("info_mail").insert({
    graph_message_id: `link:${crypto.randomUUID()}`,
    internet_message_id: message?.internetMessageId ?? null,
    conversation_id: message?.conversationId ?? null,
    from_email: first?.fromEmail ?? null,
    from_name: first?.fromName?.slice(0, 200) ?? null,
    subject: first?.subject?.slice(0, 500) ?? null,
    received_at: first?.receivedAt ?? new Date().toISOString(),
    body_text: body,
    web_link: webLink,
    via: "link",
    mailbox_owner: ctx.caller.userId,
  }).select("id").single();
  if (insErr || !row) { log({ outcome: "insert_failed" }); return err("Could not read the email", 500); }
  const mailId = row.id as string;

  const files = message && access ? await copyAttachments(ctx.svc, access, thread, mailId, ctx.caller.userId) : { kept: [], skipped: [], names: [] };
  if (files.names.length) await ctx.svc.from("info_mail").update({ attachment_names: files.names.slice(0, 20) }).eq("id", mailId);

  // The agent runs as the caller: their usage, their access check (owner of this row).
  const { data: ai, error: aiErr } = await ctx.asCaller.functions.invoke("ai-orchestrator", {
    body: { agent: "mail_request_read", entityType: "info_mail", entityId: mailId, input: {}, clientRequestId: `mail_read:${mailId}` },
  });
  const verdict = (ai as { ok?: boolean; result?: { category?: string; confidence?: number; summary_en?: string; request?: Fields } } | null);
  const result = !aiErr && verdict?.ok === true ? verdict.result ?? null : null;
  const category = result?.category && /^[a-z_]{1,40}$/.test(result.category) ? result.category : "general";
  const isRequest = category === "rfq" || category === "quotation_request";

  // Settle the row: no longer waiting, and a non-request keeps no text.
  await ctx.svc.from("info_mail").update({
    category: ["rfq", "quotation_request", "supplier", "finance", "hr", "general", "spam"].includes(category) ? category : "general",
    confidence: typeof result?.confidence === "number" ? Math.max(0, Math.min(1, result.confidence)) : null,
    summary: result?.summary_en?.slice(0, 400) ?? null,
    ...(isRequest ? {} : { body_text: null }),
    triage_attempts: 1,
  }).eq("id", mailId);
  log({ outcome: result ? "read" : "ai_unavailable", messages: thread.length, files: files.kept.length, skipped: files.skipped.length });

  return json({
    ok: true,
    mailId,
    aiRead: result !== null,
    category,
    fields: result?.request ?? null,
    subject: first?.subject ?? null,
    fromName: first?.fromName ?? null,
    fromEmail: first?.fromEmail ?? null,
    receivedAt: first?.receivedAt ?? null,
    messages: thread.length,
    webLink,
    documents: files.kept,
    skipped: files.skipped,
    links: fileLinks(body),
  });
}

export const mailRequestModule: HandlerModule = {
  name: "mail-request",
  handlers: { outlook_read_request },
};
