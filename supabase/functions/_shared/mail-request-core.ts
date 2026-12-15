// Copying one email's file attachments into the document registry — shared by
// the pasted-link read (sales-os-api) and the Outlook-category pass (outlook-sync).
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { getMyAttachmentBytes, listMyAttachments, type MyMessage } from "./graph-client.ts";

export const MAX_FILE_BYTES = 25 * 1024 * 1024; // the attachments bucket's own limit
const MAX_FILES = 10;
export const PRIVATE_SENSITIVITY = new Set(["1", "2"]); // PR_SENSITIVITY: personal, private

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The storage folder of one email's files; also how a retry finds them again. */
export const mailFolder = (mailId: string) => `inbox_item/mail-${mailId}/`;

/** Copies each file into storage and the registry, uploaded by `ownerId`. Returns what was kept and what was not. */
export async function copyAttachments(svc: SupabaseClient, access: string, m: MyMessage, mailId: string, ownerId: string) {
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
  return { kept, skipped, names: [...listed.files.map((f) => f.name), ...listed.skipped] };
}
