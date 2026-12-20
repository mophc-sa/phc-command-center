// The supplier link's calls (no account): one Edge Function, `supplier-link`. The session it returns
// after the code is right is kept in sessionStorage for this tab only, keyed by the link's token.
import { supabase } from "@/integrations/supabase/client";
import type { Lang } from "@/lib/i18n";
import type { PortalInvitation, SubmissionLine, SubmissionTerms } from "@/lib/supplier-portal";

const FN = "supplier-link";
const GENERIC = "Could not complete the request. | تعذّر إتمام الطلب.";

async function messageOf(error: unknown): Promise<string> {
  try {
    const ctx = (error as { context?: Response }).context;
    const parsed = ctx ? await ctx.json() : null;
    if (parsed?.error) return String(parsed.error);
  } catch { /* keep the generic message */ }
  return GENERIC;
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(FN, { body });
  if (error) throw new Error(await messageOf(error));
  return data as T;
}

const key = (token: string) => `supplier-link:${token}`;
export const getLinkSession = (token: string) => sessionStorage.getItem(key(token));
export const clearLinkSession = (token: string) => sessionStorage.removeItem(key(token));

export async function verifyLink(token: string, code: string): Promise<{ ok: true } | { ok: false; reason: "invalid" | "locked" }> {
  const r = await call<{ ok: boolean; session?: string; reason?: "invalid" | "locked" }>({ action: "verify", token, code });
  if (r.ok && r.session) {
    sessionStorage.setItem(key(token), r.session);
    return { ok: true };
  }
  return { ok: false, reason: r.reason === "locked" ? "locked" : "invalid" };
}

export const readLink = (session: string) => call<PortalInvitation>({ action: "read", session });
export const submitLink = (session: string, lines: SubmissionLine[], terms: SubmissionTerms, lang: Lang) =>
  call<{ lines: number }>({ action: "submit", session, lines, terms, lang });

export async function downloadLinkFile(session: string, fileId: string): Promise<Blob> {
  const { data, error } = await supabase.functions.invoke(FN, { body: { action: "file", session, fileId } });
  if (error) throw new Error(await messageOf(error));
  if (!(data instanceof Blob)) throw new Error("Could not download the file. | تعذّر تنزيل الملف.");
  return data;
}

// ---- Staff side (a pricer, signed in): issue and revoke the link of an open request ----------------
export type IssuedLink = { token: string; code: string; expires_at: string };
export async function issueSupplierLink(invitationId: string): Promise<IssuedLink> {
  const { data, error } = await supabase.rpc("supplier_link_issue" as never, { _invitation_id: invitationId } as never);
  if (error) throw error;
  return data as unknown as IssuedLink;
}
export async function revokeSupplierLink(invitationId: string): Promise<void> {
  const { error } = await supabase.rpc("supplier_link_revoke" as never, { _invitation_id: invitationId } as never);
  if (error) throw error;
}
