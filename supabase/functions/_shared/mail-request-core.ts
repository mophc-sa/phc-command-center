// One email request, read whole — shared by the pasted-link read (sales-os-api)
// and the Outlook-category pass (outlook-sync): the thread it belongs to, its
// text for the AI, and its files copied into the document registry.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { getMyAttachmentBytes, listMyAttachments, type MyMessage, readMyThread } from "./graph-client.ts";
import { MAX_INFO_BODY } from "./info-mail.ts";

export const MAX_FILE_BYTES = 25 * 1024 * 1024; // the attachments bucket's own limit
const MAX_FILES = 10;
const PER_MESSAGE_CHARS = 4000;
export const PRIVATE_SENSITIVITY = new Set(["1", "2"]); // PR_SENSITIVITY: personal, private
const isPrivate = (m: MyMessage) => !!m.sensitivity && PRIVATE_SENSITIVITY.has(m.sensitivity);

/**
 * The whole conversation of `m`, oldest first, private messages left out.
 * A link often lands on the newest reply ("any update?") while the request and
 * its files are in the first message: the thread is what holds the request.
 * Falls back to `m` alone when Graph cannot list the thread.
 */
export async function gatherThread(access: string, m: MyMessage, f: typeof fetch = fetch): Promise<MyMessage[]> {
  const thread = m.conversationId ? await readMyThread(access, m.conversationId, f) : null;
  const kept = (thread && thread.length ? thread : [m]).filter((x) => !isPrivate(x));
  return kept.length ? kept : [m];
}

/** The thread as one text for the AI, oldest first, each message under its sender and date. Pure. */
export function threadText(msgs: MyMessage[]): string | null {
  if (msgs.length === 1) return (msgs[0].body ?? "").trim().slice(0, MAX_INFO_BODY) || null;
  const parts = msgs
    .filter((m) => (m.body ?? "").trim())
    .map((m) => `--- ${m.fromName ?? m.fromEmail ?? "?"} · ${m.receivedAt ?? ""} ---\n${(m.body ?? "").trim().slice(0, PER_MESSAGE_CHARS)}`);
  return parts.join("\n\n").slice(0, MAX_INFO_BODY) || null;
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The storage folder of one email's files; also how a retry finds them again. */
export const mailFolder = (mailId: string) => `inbox_item/mail-${mailId}/`;

/**
 * Copies the file attachments of every message into storage and the registry,
 * uploaded by `ownerId` — oldest message first, the same file (name + size) once,
 * at most MAX_FILES. Returns what was kept and what was not.
 */
export async function copyAttachments(svc: SupabaseClient, access: string, msgs: MyMessage[], mailId: string, ownerId: string) {
  const kept: Array<{ id: string; name: string }> = [];
  const skipped: string[] = [];
  const names: string[] = [];
  const seen = new Set<string>();
  for (const m of msgs) {
    if (!m.hasAttachments || kept.length >= MAX_FILES) continue;
    const listed = await listMyAttachments(access, m.id, MAX_FILE_BYTES, MAX_FILES);
    if (!listed) continue;
    for (const n of listed.skipped) if (!names.includes(n)) { names.push(n); skipped.push(n); }
    for (const a of listed.files) {
      const key = `${a.name.toLowerCase()}|${a.size}`;
      if (seen.has(key)) continue; // the same file re-sent in a reply
      seen.add(key);
      names.push(a.name);
      if (kept.length >= MAX_FILES) { skipped.push(a.name); continue; }
      const bytes = await getMyAttachmentBytes(access, m.id, a.id);
      if (!bytes) { skipped.push(a.name); continue; }
      const safe = a.name.replace(/[^\w.-]+/g, "_").slice(0, 150);
      const path = `${mailFolder(mailId)}${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safe}`;
      const up = await svc.storage.from("attachments").upload(path, bytes, { contentType: a.contentType ?? undefined, upsert: false });
      if (up.error) { skipped.push(a.name); continue; } // e.g. a type the bucket refuses
      const { data: doc, error } = await svc.from("documents").insert({
        storage_bucket: "attachments",
        storage_path: path,
        original_filename: a.name,
        mime_type: a.contentType,
        size_bytes: bytes.byteLength,
        checksum: await sha256Hex(bytes),
        notes: "From email",
        uploaded_by: ownerId,
      }).select("id").single();
      if (error || !doc) { skipped.push(a.name); continue; }
      kept.push({ id: doc.id as string, name: a.name });
    }
  }
  return { kept, skipped, names };
}
