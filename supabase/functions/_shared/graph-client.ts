// =============================================================================
// Outlook through Microsoft Graph — the only file that talks to Microsoft.
//
// Every call takes a fetch implementation so the tests can see exactly what
// would be sent without reaching the network. Nothing here logs: tokens and
// message content never reach a log line.
// =============================================================================

import { type GraphConfig, type GraphMessage, parseTokenResponse, type TokenResult, GRAPH_SCOPES } from "./graph.ts";

const GRAPH = "https://graph.microsoft.com/v1.0";
// A hung Microsoft call must not eat a sync pass's whole time budget.
const GRAPH_TIMEOUT_MS = 15_000;
const FORWARD_TIMEOUT_MS = 20_000;
const tokenUrl = (cfg: GraphConfig) =>
  `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenantId)}/oauth2/v2.0/token`;

async function postToken(
  cfg: GraphConfig,
  params: Record<string, string>,
  f: typeof fetch,
  timeoutMs?: number,
): Promise<TokenResult> {
  try {
    const res = await f(tokenUrl(cfg), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, scope: GRAPH_SCOPES, ...params }),
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
    });
    return parseTokenResponse(await res.json().catch(() => null));
  } catch {
    return { ok: false, reason: "bad_response" };
  }
}

export function exchangeCode(cfg: GraphConfig, code: string, verifier: string, f: typeof fetch = fetch) {
  return postToken(cfg, { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: cfg.redirectUri }, f);
}

export function refreshAccess(cfg: GraphConfig, refreshToken: string, f: typeof fetch = fetch) {
  return postToken(cfg, { grant_type: "refresh_token", refresh_token: refreshToken }, f);
}

export async function getMe(access: string, f: typeof fetch = fetch): Promise<{ id: string; mail: string } | null> {
  try {
    const res = await f(`${GRAPH}/me?$select=id,mail,userPrincipalName`, { headers: { Authorization: `Bearer ${access}` } });
    if (!res.ok) return null;
    const j = await res.json() as { id?: string; mail?: string | null; userPrincipalName?: string };
    const mail = j.mail || j.userPrincipalName || "";
    return j.id && mail ? { id: j.id, mail } : null;
  } catch {
    return null;
  }
}

export type SendResult =
  | { ok: true; messageId: string | null; conversationId: string | null }
  | { ok: false; status: number; error: string };

const graphError = async (res: Response) => {
  const j = await res.json().catch(() => null) as { error?: { message?: string } } | null;
  return (j?.error?.message ?? `Outlook refused the message (${res.status})`).slice(0, 200);
};

/**
 * Send with /me/sendMail, which needs only Mail.Send, and keep a copy in Sent
 * Items. Creating a draft first would need Mail.ReadWrite — permission to change
 * and delete mail — which this app deliberately does not hold.
 *
 * sendMail returns no id, so the sent copy is then looked up in Sent Items
 * (Mail.Read) by subject, first recipient and time, to learn the conversation id
 * a later reply binds by. If it cannot be found the email has still been sent;
 * only the binding is lost, and ids come back null.
 */
export async function sendAsMe(
  access: string,
  message: GraphMessage,
  f: typeof fetch = fetch,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<SendResult> {
  const headers = { Authorization: `Bearer ${access}`, "Content-Type": "application/json" };
  const startedAt = Date.now() - 60_000;
  try {
    const sent = await f(`${GRAPH}/me/sendMail`, {
      method: "POST",
      headers,
      body: JSON.stringify({ message, saveToSentItems: true }),
    });
    if (!sent.ok) return { ok: false, status: sent.status, error: await graphError(sent) };
  } catch {
    return { ok: false, status: 502, error: "Outlook could not be reached" };
  }

  const firstTo = message.toRecipients[0]?.emailAddress.address.toLowerCase() ?? "";
  const query = `${GRAPH}/me/mailFolders/sentitems/messages?$top=10&$orderby=sentDateTime desc` +
    `&$select=id,conversationId,subject,sentDateTime,toRecipients`;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await wait(1500);
    try {
      const res = await f(query, { headers: { Authorization: `Bearer ${access}` } });
      if (!res.ok) break;
      const { value = [] } = await res.json() as {
        value?: Array<{ id: string; conversationId?: string; subject?: string; sentDateTime?: string; toRecipients?: Array<{ emailAddress?: { address?: string } }> }>;
      };
      const hit = value.find((m) =>
        m.subject === message.subject &&
        Date.parse(m.sentDateTime ?? "") >= startedAt &&
        (m.toRecipients ?? []).some((r) => (r.emailAddress?.address ?? "").toLowerCase() === firstTo)
      );
      if (hit) return { ok: true, messageId: hit.id, conversationId: hit.conversationId ?? null };
    } catch {
      break;
    }
  }
  return { ok: true, messageId: null, conversationId: null };
}

// ---- Capture: delta sync and message text --------------------------------

const DELTA_SELECT = "id,internetMessageId,conversationId,subject,from,toRecipients,ccRecipients," +
  "receivedDateTime,sentDateTime,isDraft,categories";
// Sensitivity (Normal/Personal/Private/Confidential) is not a v1.0 message
// property; it is the MAPI property PR_SENSITIVITY (0x0036), an extended
// property. Delta rejects $expand ("Parsing OData Select and Expand failed"),
// so it is read with the body, per matched message, in getMessageDetail.
export const SENSITIVITY_EXPAND = "singleValueExtendedProperties($filter=id%20eq%20'Integer%200x0036')";

/** The first delta request for a folder: new messages since a date, headers only. */
export function initialDeltaUrl(folder: "inbox" | "sentitems", sinceIso: string): string {
  // Written the way Graph's own examples are: literal $ and + , no percent-encoding
  // of the OData option names. The date is validated, so nothing else needs escaping.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(sinceIso)) throw new Error("bad since date");
  return `${GRAPH}/me/mailFolders/${folder}/messages/delta` +
    `?$select=${DELTA_SELECT}&$filter=receivedDateTime+ge+${sinceIso}&changeType=created`;
}

export type DeltaPage =
  | { ok: true; messages: Array<Record<string, unknown>>; next: string | null; deltaLink: string | null }
  | { ok: false; status: number; gone: boolean; error: string | null };

/** One page of a delta round. Only Graph's own links are ever followed. */
export async function deltaPage(access: string, url: string, f: typeof fetch = fetch): Promise<DeltaPage> {
  if (!url.startsWith(`${GRAPH}/`)) return { ok: false, status: 400, gone: false, error: "not a Graph link" };
  try {
    const res = await f(url, {
      headers: { Authorization: `Bearer ${access}`, Prefer: "odata.maxpagesize=50" },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });
    // 410: the delta token expired — start the round again from a date.
    if (!res.ok) {
      // Graph's own code and message — about the request, never about mail content.
      const j = await res.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
      const error = j?.error ? `${j.error.code ?? ""}: ${j.error.message ?? ""}`.slice(0, 300) : null;
      return { ok: false, status: res.status, gone: res.status === 410, error };
    }
    const j = await res.json() as { value?: Array<Record<string, unknown>>; "@odata.nextLink"?: string; "@odata.deltaLink"?: string };
    return { ok: true, messages: j.value ?? [], next: j["@odata.nextLink"] ?? null, deltaLink: j["@odata.deltaLink"] ?? null };
  } catch {
    return { ok: false, status: 502, gone: false, error: null };
  }
}

/**
 * For one matched message: the new part of its text (no quoted history) and
 * its sensitivity. Read together so a private message is known before anything
 * about it is stored.
 */
export async function getMessageDetail(
  access: string,
  messageId: string,
  f: typeof fetch = fetch,
): Promise<{ body: string | null; sensitivity: string | null } | null> {
  try {
    const res = await f(
      `${GRAPH}/me/messages/${encodeURIComponent(messageId)}?$select=uniqueBody&$expand=${SENSITIVITY_EXPAND}`,
      { headers: { Authorization: `Bearer ${access}`, Prefer: 'outlook.body-content-type="text"' } },
    );
    if (!res.ok) return null;
    const j = await res.json() as {
      uniqueBody?: { content?: string };
      singleValueExtendedProperties?: Array<{ id?: string; value?: string }>;
    };
    const sensitivity = (j.singleValueExtendedProperties ?? []).find((p) => /0x0*36$/i.test(p.id ?? ""))?.value ?? null;
    return { body: (j.uniqueBody?.content ?? "").trim() || null, sensitivity };
  } catch {
    return null;
  }
}

/** The caller's own calendar between two instants, times returned in Riyadh time. Read-only. */
export async function calendarView(
  access: string,
  startIso: string,
  endIso: string,
  f: typeof fetch = fetch,
): Promise<{ ok: true; value: unknown } | { ok: false; status: number }> {
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
  if (!iso.test(startIso) || !iso.test(endIso)) return { ok: false, status: 400 };
  const url = `${GRAPH}/me/calendarView?startDateTime=${startIso}&endDateTime=${endIso}` +
    `&$select=subject,start,end,isAllDay,location,webLink,isCancelled,sensitivity&$orderby=start/dateTime&$top=20`;
  try {
    const res = await f(url, {
      headers: { Authorization: `Bearer ${access}`, Prefer: 'outlook.timezone="Arab Standard Time"' },
    });
    if (!res.ok) return { ok: false, status: res.status };
    const j = await res.json() as { value?: unknown };
    return { ok: true, value: j.value ?? [] };
  } catch {
    return { ok: false, status: 502 };
  }
}

// ---- The info@ mailbox: app-only, and Exchange lets this app reach info@ alone
// (RBAC for Applications; docs/info-mailbox-setup.md). --------------------------

/** Client-credentials token. No Mail permission is consented in Entra; Exchange grants it for info@ only. */
export function appAccess(cfg: GraphConfig, f: typeof fetch = fetch) {
  return postToken(cfg, { grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default" }, f, GRAPH_TIMEOUT_MS);
}

const INFO_DELTA_SELECT = "id,internetMessageId,conversationId,subject,from,receivedDateTime,isDraft,webLink,hasAttachments";
const MAILBOX = /^[^@\s/?#]+@[^@\s/?#]+$/;
const mailboxPath = (mailbox: string) => {
  if (!MAILBOX.test(mailbox)) throw new Error("bad mailbox");
  return `${GRAPH}/users/${encodeURIComponent(mailbox)}`;
};

/** The first delta request for info@'s inbox: new messages since a date. */
export function mailboxDeltaUrl(mailbox: string, sinceIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(sinceIso)) throw new Error("bad since date");
  return `${mailboxPath(mailbox)}/mailFolders/inbox/messages/delta` +
    `?$select=${INFO_DELTA_SELECT}&$filter=receivedDateTime+ge+${sinceIso}&changeType=created`;
}

/** One info@ message: its own text (no quoted history), headers, sensitivity, and attachment names (never the files). */
export async function getMailboxMessage(
  access: string,
  mailbox: string,
  messageId: string,
  withAttachments: boolean,
  f: typeof fetch = fetch,
): Promise<{ body: string | null; sensitivity: string | null; headers: Array<{ name?: string; value?: string }>; attachmentNames: string[] } | null> {
  const base = `${mailboxPath(mailbox)}/messages/${encodeURIComponent(messageId)}`;
  const auth = { Authorization: `Bearer ${access}` };
  try {
    const res = await f(`${base}?$select=uniqueBody,internetMessageHeaders&$expand=${SENSITIVITY_EXPAND}`, {
      headers: { ...auth, Prefer: 'outlook.body-content-type="text"' },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const j = await res.json() as {
      uniqueBody?: { content?: string };
      internetMessageHeaders?: Array<{ name?: string; value?: string }>;
      singleValueExtendedProperties?: Array<{ id?: string; value?: string }>;
    };
    let attachmentNames: string[] = [];
    if (withAttachments) {
      const a = await f(`${base}/attachments?$select=name`, { headers: auth, signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS) });
      if (!a.ok) return null;
      const aj = await a.json() as { value?: Array<{ name?: unknown }> };
      attachmentNames = (aj.value ?? []).map((x) => (typeof x.name === "string" ? x.name.slice(0, 200) : "")).filter(Boolean).slice(0, 20);
    }
    return {
      body: (j.uniqueBody?.content ?? "").trim() || null,
      sensitivity: (j.singleValueExtendedProperties ?? []).find((p) => /0x0*36$/i.test(p.id ?? ""))?.value ?? null,
      headers: j.internetMessageHeaders ?? [],
      attachmentNames,
    };
  } catch {
    return null;
  }
}

/** Forward an info@ message to one colleague. Only a router's click reaches this. */
export async function forwardMailboxMessage(
  access: string,
  mailbox: string,
  messageId: string,
  to: string,
  comment: string,
  f: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; status: number }> {
  try {
    const res = await f(`${mailboxPath(mailbox)}/messages/${encodeURIComponent(messageId)}/forward`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({ comment, toRecipients: [{ emailAddress: { address: to } }] }),
      signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
    });
    return res.ok ? { ok: true } : { ok: false, status: res.status };
  } catch {
    return { ok: false, status: 502 };
  }
}

// ---- One email a person points at (New Intake, "read email") ---------------

export type MyMessage = {
  id: string;
  internetMessageId: string | null;
  conversationId: string | null;
  subject: string | null;
  fromEmail: string | null;
  fromName: string | null;
  receivedAt: string | null;
  body: string | null;
  webLink: string | null;
  sensitivity: string | null;
  hasAttachments: boolean;
};

const READ_SELECT = "id,internetMessageId,conversationId,subject,from,receivedDateTime,body,webLink,hasAttachments";

function toMyMessage(j: Record<string, unknown>): MyMessage | null {
  if (typeof j.id !== "string") return null;
  const from = (j.from as { emailAddress?: { address?: string; name?: string } } | undefined)?.emailAddress;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const props = (j.singleValueExtendedProperties as Array<{ id?: string; value?: string }> | undefined) ?? [];
  return {
    id: j.id,
    internetMessageId: str(j.internetMessageId),
    conversationId: str(j.conversationId),
    subject: str(j.subject),
    fromEmail: str(from?.address)?.toLowerCase() ?? null,
    fromName: str(from?.name),
    receivedAt: str(j.receivedDateTime),
    // The whole body, quoted history included: a forwarded RFQ ("proceed with
    // pricing") carries the client's request below the forward.
    body: str((j.body as { content?: string } | undefined)?.content),
    webLink: str(j.webLink),
    sensitivity: props.find((p) => /0x0*36$/i.test(p.id ?? ""))?.value ?? null,
    hasAttachments: j.hasAttachments === true,
  };
}

/**
 * The caller's own message by item id, or the newest message of a conversation.
 * Each spelling is tried in turn; 404 on all of them is "not_found".
 */
export async function findMyMessage(
  access: string,
  target: { kind: "message" | "conversation"; ids: string[] },
  f: typeof fetch = fetch,
): Promise<{ ok: true; message: MyMessage } | { ok: false; reason: "not_found" | "unreachable" }> {
  const headers = { Authorization: `Bearer ${access}`, Prefer: 'outlook.body-content-type="text"' };
  let unreachable = false;
  for (const id of target.ids) {
    const url = target.kind === "message"
      ? `${GRAPH}/me/messages/${encodeURIComponent(id)}?$select=${READ_SELECT}&$expand=${SENSITIVITY_EXPAND}`
      : `${GRAPH}/me/messages?$filter=${encodeURIComponent(`conversationId eq '${id.replace(/'/g, "''")}'`)}` +
        `&$select=${READ_SELECT}&$expand=${SENSITIVITY_EXPAND}&$top=25`;
    try {
      const res = await f(url, { headers, signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS) });
      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) { unreachable = true; continue; }
      const j = await res.json() as Record<string, unknown> & { value?: Array<Record<string, unknown>> };
      const rows = target.kind === "message" ? [j] : (j.value ?? []);
      const newest = rows.map(toMyMessage).filter((m): m is MyMessage => m !== null)
        .sort((a, b) => String(b.receivedAt ?? "").localeCompare(String(a.receivedAt ?? "")))[0];
      if (newest) return { ok: true, message: newest };
    } catch {
      unreachable = true;
    }
  }
  return { ok: false, reason: unreachable ? "unreachable" : "not_found" };
}

/**
 * Every message of a conversation in the caller's mailbox, oldest first (at most 25).
 * The oldest keeps its whole body — a forward carries the client's request quoted
 * inside it; every later one keeps only its own new text (uniqueBody), so quoted
 * history is not read twice. null = Graph unreachable.
 */
export async function readMyThread(access: string, conversationId: string, f: typeof fetch = fetch): Promise<MyMessage[] | null> {
  const filter = `conversationId eq '${conversationId.replace(/'/g, "''")}'`;
  const url = `${GRAPH}/me/messages?$filter=${encodeURIComponent(filter)}&$select=${READ_SELECT},uniqueBody&$expand=${SENSITIVITY_EXPAND}&$top=25`;
  try {
    const res = await f(url, {
      headers: { Authorization: `Bearer ${access}`, Prefer: 'outlook.body-content-type="text"' },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rows = ((await res.json()) as { value?: Array<Record<string, unknown>> }).value ?? [];
    const msgs = rows.map((j) => ({ m: toMyMessage(j), unique: (j.uniqueBody as { content?: string } | undefined)?.content }))
      .filter((x): x is { m: MyMessage; unique: string | undefined } => x.m !== null)
      .sort((a, b) => String(a.m.receivedAt ?? "").localeCompare(String(b.m.receivedAt ?? "")));
    return msgs.map(({ m, unique }, i) => i === 0 || typeof unique !== "string" ? m : { ...m, body: unique.trim() || null });
  } catch {
    return null;
  }
}

/** The caller's inbox since a date, newest first, headers only (no body). null = Graph unreachable. */
export async function listMyInbox(access: string, sinceIso: string, top = 50, f: typeof fetch = fetch): Promise<MyMessage[] | null> {
  const select = "id,internetMessageId,conversationId,subject,from,receivedDateTime,webLink,hasAttachments";
  const url = `${GRAPH}/me/mailFolders/inbox/messages?$filter=${encodeURIComponent(`receivedDateTime ge ${sinceIso}`)}` +
    `&$orderby=${encodeURIComponent("receivedDateTime desc")}&$select=${select}&$expand=${SENSITIVITY_EXPAND}&$top=${top}`;
  try {
    const res = await f(url, { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS) });
    if (!res.ok) return null;
    const j = await res.json() as { value?: Array<Record<string, unknown>> };
    return (j.value ?? []).map(toMyMessage).filter((m): m is MyMessage => m !== null);
  } catch {
    return null;
  }
}

export const PRICING_CATEGORY = "PHC Pricing";

/** The caller's own messages carrying an Outlook category, newest first. null = Graph unreachable. */
export async function listMyCategorized(
  access: string,
  category: string,
  sinceIso: string,
  top = 10,
  f: typeof fetch = fetch,
): Promise<MyMessage[] | null> {
  const byCategory = `categories/any(c:c eq '${category.replace(/'/g, "''")}')`;
  const get = (filter: string) =>
    f(`${GRAPH}/me/messages?$filter=${encodeURIComponent(filter)}&$select=${READ_SELECT}&$expand=${SENSITIVITY_EXPAND}&$top=${top}`, {
      headers: { Authorization: `Bearer ${access}`, Prefer: 'outlook.body-content-type="text"' },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });
  try {
    let res = await get(`${byCategory} and receivedDateTime ge ${sinceIso}`);
    // Some mailboxes refuse the combined filter as too complex; the date is then checked here.
    if (res.status === 400) res = await get(byCategory);
    if (!res.ok) return null;
    const j = await res.json() as { value?: Array<Record<string, unknown>> };
    return (j.value ?? []).map(toMyMessage).filter((m): m is MyMessage => m !== null)
      .filter((m) => String(m.receivedAt ?? "") >= sinceIso)
      .sort((a, b) => String(b.receivedAt ?? "").localeCompare(String(a.receivedAt ?? "")));
  } catch {
    return null;
  }
}

export type MyAttachment = { id: string; name: string; contentType: string | null; size: number };

/** File attachments only (no inline images, no attached emails), largest-first cut at `max`. */
export async function listMyAttachments(
  access: string,
  messageId: string,
  maxBytes: number,
  max = 10,
  f: typeof fetch = fetch,
): Promise<{ files: MyAttachment[]; skipped: string[] } | null> {
  try {
    const res = await f(
      `${GRAPH}/me/messages/${encodeURIComponent(messageId)}/attachments?$select=id,name,contentType,size,isInline`,
      { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS) },
    );
    if (!res.ok) return null;
    const j = await res.json() as { value?: Array<Record<string, unknown>> };
    const files: MyAttachment[] = [];
    const skipped: string[] = [];
    for (const a of j.value ?? []) {
      const name = typeof a.name === "string" ? a.name.slice(0, 200) : "";
      if (!name || typeof a.id !== "string") continue;
      if (a["@odata.type"] !== "#microsoft.graph.fileAttachment" || a.isInline === true) continue;
      const size = typeof a.size === "number" ? a.size : 0;
      if (size > maxBytes || files.length >= max) { skipped.push(name); continue; }
      files.push({ id: a.id, name, contentType: typeof a.contentType === "string" ? a.contentType : null, size });
    }
    return { files, skipped };
  } catch {
    return null;
  }
}

export async function getMyAttachmentBytes(
  access: string,
  messageId: string,
  attachmentId: string,
  f: typeof fetch = fetch,
): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const res = await f(
      `${GRAPH}/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}/$value`,
      { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS) },
    );
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}
