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
