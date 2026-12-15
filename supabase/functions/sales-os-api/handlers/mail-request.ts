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
import { findMyMessage, getMyAttachmentBytes, listMyAttachments, type MyMessage, refreshAccess } from "../../_shared/graph-client.ts";
import { capBody } from "../../_shared/info-mail.ts";
import { fileLinks, parsePastedEmail } from "../../_shared/mail-link.ts";

const env = (k: string) => Deno.env.get(k);
const MAX_FILE_BYTES = 25 * 1024 * 1024; // the attachments bucket's own limit
const MAX_FILES = 10;
const PRIVATE = new Set(["1", "2"]); // PR_SENSITIVITY: personal, private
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

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Copies each file into storage and the registry. Returns what was kept and what was not. */
async function copyAttachments(ctx: SalesOsContext, access: string, m: MyMessage, mailId: string) {
  const kept: Array<{ id: string; name: string }> = [];
  const skipped: string[] = [];
  if (!m.hasAttachments) return { kept, skipped, names: [] as string[] };
  const listed = await listMyAttachments(access, m.id, MAX_FILE_BYTES, MAX_FILES);
  if (!listed) return { kept, skipped, names: [] as string[] };
  skipped.push(...listed.skipped);
  for (const a of listed.files) {
    const bytes = await getMyAttachmentBytes(access, m.id, a.id);
    if (!bytes) { skipped.push(a.name); continue; }
    const safe = a.name.replace(/[^\w.-]+/g, "_").slice(0, 150);
    const path = `inbox_item/mail-${mailId}/${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safe}`;
    const up = await ctx.svc.storage.from("attachments").upload(path, bytes, { contentType: a.contentType ?? undefined, upsert: false });
    if (up.error) { skipped.push(a.name); continue; } // e.g. a type the bucket refuses
    const { data: doc, error } = await ctx.svc.from("documents").insert({
      storage_bucket: "attachments",
      storage_path: path,
      original_filename: a.name,
      mime_type: a.contentType,
      size_bytes: bytes.byteLength,
      checksum: await sha256Hex(bytes),
      notes: "From email",
      uploaded_by: ctx.caller.userId,
    }).select("id").single();
    if (error || !doc) { skipped.push(a.name); continue; }
    kept.push({ id: doc.id as string, name: a.name });
  }
  return { kept, skipped, names: [...listed.files.map((f) => f.name), ...listed.skipped] };
}

async function outlook_read_request(payload: Record<string, unknown>, ctx: SalesOsContext) {
  const { data: contributor, error: roleErr } = await ctx.asCaller.rpc("is_sales_contributor", { _user_id: ctx.caller.userId });
  if (roleErr) return err("Could not verify your permissions", 500);
  if (contributor !== true) return err("Your role cannot enter requests", 403);

  const pasted = parsePastedEmail(typeof payload.input === "string" ? payload.input : "");
  if (pasted.kind === "invalid") {
    return err("Paste the email's Outlook link, or copy the email's text | الصق رابط الإيميل من Outlook أو انسخ نص الإيميل", 400);
  }

  let message: MyMessage | null = null;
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
    if (message.sensitivity && PRIVATE.has(message.sensitivity)) return err("That email is marked private | هذا الإيميل خاص", 400);
  }

  const body = capBody(message ? message.body : pasted.kind === "text" ? pasted.text : null);
  const webLink = message?.webLink && /^https:\/\/outlook\.office(365)?\.com\//.test(message.webLink) ? message.webLink : null;
  const { data: row, error: insErr } = await ctx.svc.from("info_mail").insert({
    graph_message_id: `link:${crypto.randomUUID()}`,
    internet_message_id: message?.internetMessageId ?? null,
    conversation_id: message?.conversationId ?? null,
    from_email: message?.fromEmail ?? null,
    from_name: message?.fromName?.slice(0, 200) ?? null,
    subject: message?.subject?.slice(0, 500) ?? null,
    received_at: message?.receivedAt ?? new Date().toISOString(),
    body_text: body,
    web_link: webLink,
    via: "link",
    mailbox_owner: ctx.caller.userId,
  }).select("id").single();
  if (insErr || !row) { log({ outcome: "insert_failed" }); return err("Could not read the email", 500); }
  const mailId = row.id as string;

  const files = message && access ? await copyAttachments(ctx, access, message, mailId) : { kept: [], skipped: [], names: [] };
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
  log({ outcome: result ? "read" : "ai_unavailable", files: files.kept.length, skipped: files.skipped.length });

  return json({
    ok: true,
    mailId,
    aiRead: result !== null,
    category,
    fields: result?.request ?? null,
    subject: message?.subject ?? null,
    fromName: message?.fromName ?? null,
    fromEmail: message?.fromEmail ?? null,
    receivedAt: message?.receivedAt ?? null,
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
