// The supplier link's HTTP surface (design: docs/superpowers/specs/2026-12-20-supplier-emailed-link-design.md).
// No JWT: the credential is the link's token + code, checked by supplier_link_verify, then an 8-hour
// session scoped to ONE request. Every rule lives in SQL; this file only carries the calls and keeps the
// database's own text away from a caller except the bilingual rule messages our SQL raises on purpose.
import { appUrl, attachmentHeader } from "./supplier-portal.ts";

type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
             storage: { from: (b: string) => { download: (p: string) => Promise<{ data: Blob | null; error: unknown }> } } };

const RULE_CODES = new Set(["42501", "23514", "P0001"]);
const MAX_BODY = 2 * 1024 * 1024;
const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const UNKNOWN = "The request could not be completed; try again. | تعذّر إتمام الطلب؛ أعد المحاولة.";
const NOT_VALID = "This link is not valid. | هذا الرابط غير صالح.";
const FILE_CHANGED = "This file changed while it was being prepared; try again. | تغيّر هذا الملف أثناء تجهيزه؛ أعد المحاولة.";
const TOKEN = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function linkUrl(token: string, getEnv: (k: string) => string | undefined = (k) => Deno.env.get(k)): string {
  return `${appUrl(getEnv)}/quote/${token}`;
}

function reply(headers: Record<string, string>, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

function rpcError(headers: Record<string, string>, e: { message?: string; code?: string } | null): Response {
  if (e?.code === "22P02") return reply(headers, { error: "Invalid request. | طلب غير صالح." }, 400);
  const status = e?.code === "42501" ? 403 : e?.code === "23514" ? 400 : 409;
  // Only our own bilingual rule texts ("English | عربي"); Postgres' native text can name tables and constraints.
  const own = e?.code && RULE_CODES.has(e.code) && e.message && e.message.includes(" | ");
  return reply(headers, { error: own ? e.message : UNKNOWN }, status);
}

export async function handleSupplierLink(req: Request, svc: Rpc, headers: Record<string, string>): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(headers, { error: "Method not allowed" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(headers, { error: "Too large" }, 413);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(headers, { error: "Too large" }, 413);
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return reply(headers, { error: "Invalid request. | طلب غير صالح." }, 400); }
  const session = typeof b.session === "string" ? b.session : "";

  switch (b.action) {
    case "verify": {
      const token = String(b.token ?? ""), code = String(b.code ?? "");
      if (!TOKEN.test(token) || !/^[0-9]{6}$/.test(code)) return reply(headers, { ok: false, reason: "invalid" });
      const { data, error } = await svc.rpc("supplier_link_verify", { _token: token, _code: code });
      if (error || !data) return reply(headers, { error: UNKNOWN }, 502);
      const d = data as { ok: boolean; reason?: string; session?: string };
      // Only what the page needs: never the invitation id.
      return reply(headers, d.ok ? { ok: true, session: d.session } : { ok: false, reason: d.reason });
    }
    case "read": {
      const { data, error } = await svc.rpc("supplier_link_read", { _session: session });
      return error ? rpcError(headers, error) : reply(headers, data);
    }
    case "submit": {
      const lang = b.lang === "ar" ? "ar" : "en";
      const { data, error } = await svc.rpc("supplier_link_submit", { _session: session, _lines: b.lines, _terms: b.terms, _confirm_lang: lang });
      return error ? rpcError(headers, error) : reply(headers, data);
    }
    case "file": {
      const fileId = String(b.fileId ?? "");
      if (!UUID.test(fileId)) return reply(headers, { error: "Invalid request. | طلب غير صالح." }, 400);
      const { data: located, error } = await svc.rpc("supplier_link_file_location", { _session: session, _file_id: fileId });
      if (error || !located) return rpcError(headers, error ?? { code: "42501", message: NOT_VALID });
      const f = located as { bucket: string; path: string; name: string; size_bytes: number | null; object_version: string | null; object_updated_at: string | null };
      if (f.size_bytes == null || Number(f.size_bytes) > MAX_DOWNLOAD_BYTES) {
        return reply(headers, { error: "This file is too large to download here. | هذا الملف كبير جداً للتنزيل هنا." }, 413);
      }
      const { data: blob, error: dl } = await svc.storage.from(f.bucket).download(f.path);
      if (dl || !blob) return reply(headers, { error: "Could not prepare the download. | تعذّر تجهيز التنزيل." }, 502);
      const { data: st, error: stErr } = await svc.rpc("_supplier_portal_object_state", { _file_id: fileId });
      const now = st as { version?: string | null; updated_at?: string | null } | null;
      if (stErr || !now || (now.version ?? null) !== (f.object_version ?? null) || (now.updated_at ?? null) !== (f.object_updated_at ?? null)) {
        return reply(headers, { error: FILE_CHANGED }, 409);
      }
      return new Response(blob.stream(), { status: 200, headers: {
        ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(blob.size),
        "Content-Disposition": attachmentHeader(f.name), "Access-Control-Expose-Headers": "Content-Disposition",
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    default:
      return reply(headers, { error: "Unknown action" }, 400);
  }
}
