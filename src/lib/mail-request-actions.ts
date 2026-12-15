// New Intake reads one email (Marie's stage 2, part 1 — 2026-12-16).
// The server reads the message from the caller's own Outlook (or the pasted
// text), copies its attachments and has the AI read the request out; this
// file turns that answer into form suggestions and, after the save, ties the
// email and its files to the request. See sales-os-api handlers/mail-request.ts.
import { supabase } from "@/integrations/supabase/client";
import { linkDocument } from "@/lib/document-actions";

export type { EmailRead } from "@/lib/mail-request-fields";
import type { EmailRead } from "@/lib/mail-request-fields";

export async function readEmailRequest(input: string): Promise<EmailRead> {
  const { data, error } = await supabase.functions.invoke("sales-os-api", {
    body: { action: "outlook_read_request", payload: { input } },
  });
  if (error) {
    let message = "Could not read the email | تعذّرت قراءة الإيميل";
    try {
      const ctx = (error as { context?: Response }).context;
      const parsed = ctx ? await ctx.json() : null;
      if (parsed?.error) message = parsed.error;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  return data as EmailRead;
}

/**
 * After the save: the email becomes the request's source, and its files hang
 * off the request (and the deal, when it was routed to one). Each step is
 * independent; a failure is reported, the saved request is not touched.
 */
export async function attachEmailToIntake(r: EmailRead, inboxItemId: string, opportunityId?: string | null): Promise<boolean> {
  let ok = true;
  const { error } = await supabase.rpc("mail_request_attach", { _mail_id: r.mailId, _inbox_item_id: inboxItemId });
  if (error) ok = false;
  for (const d of r.documents) {
    try { await linkDocument(d.id, { type: "inbox_item", id: inboxItemId }, "email_attachment"); } catch { ok = false; }
    if (opportunityId) {
      try { await linkDocument(d.id, { type: "opportunity", id: opportunityId }, "email_attachment"); } catch { ok = false; }
    }
  }
  return ok;
}

// ---- Part 3: the AI's suggestions from my own inbox (2026-12-16) -----------
// outlook-sync reads each connected inbox and parks the pricing requests it
// finds as `info_mail` rows (via='scan'); the person confirms them here. The
// columns and functions are newer than the generated types, hence the casts.
export type InboxSuggestion = {
  id: string;
  subject: string | null;
  from_name: string | null;
  from_email: string | null;
  summary: string | null;
  received_at: string;
  category: string;
};

const SUGGESTION_DAYS = 14;

export async function listInboxSuggestions(): Promise<InboxSuggestion[]> {
  const since = new Date(Date.now() - SUGGESTION_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("info_mail")
    .select("id, subject, from_name, from_email, summary, received_at, category")
    .eq("via", "scan")
    .eq("status", "new")
    .in("category", ["rfq", "quotation_request"])
    .gte("received_at", since)
    .order("received_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data ?? []) as InboxSuggestion[];
}

/** null = no connected Outlook (nothing to scan, the panel stays hidden). */
export async function getScanEnabled(): Promise<boolean | null> {
  const { data, error } = await (supabase as any).rpc("mail_scan_get");
  if (error) throw error;
  return (data ?? null) as boolean | null;
}

export async function setScanEnabled(on: boolean): Promise<void> {
  const { error } = await (supabase as any).rpc("mail_scan_set", { _on: on });
  if (error) throw error;
}

export async function dismissSuggestion(mailId: string): Promise<void> {
  const { error } = await (supabase as any).rpc("mail_suggestion_dismiss", { _mail_id: mailId });
  if (error) throw error;
}

/** Reads the thread and copies its files; the form then opens prefilled. */
export async function openSuggestion(mailId: string): Promise<EmailRead> {
  const { data, error } = await supabase.functions.invoke("sales-os-api", {
    body: { action: "outlook_open_suggestion", payload: { mailId } },
  });
  if (error) {
    let message = "Could not open the suggestion | تعذّر فتح الاقتراح";
    try {
      const ctx = (error as { context?: Response }).context;
      const parsed = ctx ? await ctx.json() : null;
      if (parsed?.error) message = parsed.error;
    } catch { /* keep the generic message */ }
    throw new Error(message);
  }
  return data as EmailRead;
}
