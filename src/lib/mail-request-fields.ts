// The form's suggestions from one email read by sales-os-api outlook_read_request.
// Pure, so it is tested without the network. See mail-request-actions.ts.
import { riyadhDay } from "@/lib/riyadh-day";
import { INBOX_LOCATIONS, INBOX_RFQ_FROM, INBOX_SCOPES, INTAKE_REQUEST_TYPES } from "@/lib/inbox-actions";
import { SITE_STAGES } from "@/lib/project-tracking";

export type EmailRead = {
  mailId: string;
  aiRead: boolean;
  category: string;
  fields: Record<string, unknown> | null;
  subject: string | null;
  fromName: string | null;
  fromEmail: string | null;
  receivedAt: string | null;
  webLink: string | null;
  /** Messages of the thread that were read (the link may land on a reply). */
  messages?: number;
  documents: Array<{ id: string; name: string }>;
  skipped: string[];
  links: string[];
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const oneOf = (list: readonly string[], v: unknown) => (list.includes(str(v)) ? str(v) : "");
const BOQ = /\bboq\b|bill[\s_-]*of[\s_-]*quantit|كميات|\.xlsx?$/i;
const DRAWINGS = /\bdwg\b|\.dwg$|drawing|layout|مخطط|رسومات/i;
const SPECS = /\bspec|specification|مواصفات/i;

/**
 * The form's suggestions from one read email. Keys are NewIntakeDialog's own;
 * a value the email does not state is left out, so the field stays empty.
 */
export function intakeSuggestionsFromEmail(r: EmailRead, linkWarning: string): Record<string, string> {
  const f = r.fields ?? {};
  const out: Record<string, string> = { sourceType: "email_placeholder" };
  const put = (key: string, v: unknown) => { const s = str(v); if (s) out[key] = s; };
  put("companyName", f.company);
  put("contactName", f.contact_name);
  put("contactTitle", f.contact_title);
  put("phone", f.phone);
  put("email", str(f.email) || (r.fromEmail && !/@phc-sa\.com$/i.test(r.fromEmail) ? r.fromEmail : ""));
  put("projectName", str(f.project_name) || r.subject);
  put("clientRfqReference", f.client_rfq_ref);
  put("requestType", oneOf(INTAKE_REQUEST_TYPES.filter((x) => x !== "unknown"), f.request_type));
  put("rfqFrom", oneOf(INBOX_RFQ_FROM, f.rfq_from));
  put("clientOwner", f.client_owner);
  put("mainContractor", f.main_contractor);
  put("consultant", f.consultant);
  put("scopeType", oneOf(INBOX_SCOPES, f.scope_type));
  put("projectStage", oneOf(SITE_STAGES, f.project_stage));
  const city = oneOf(INBOX_LOCATIONS, f.location_city);
  put("locationCity", city);
  if (city === "other") put("locationOther", f.location);
  const deadline = str(f.deadline);
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) out.deadline = deadline;
  if (r.receivedAt) {
    const d = new Date(r.receivedAt);
    if (!Number.isNaN(d.getTime())) out.dateReceived = riyadhDay(d);
  }
  if (r.webLink) out.evidenceUrl = r.webLink;
  const names = r.documents.map((d) => d.name);
  // Ticked when a file's name shows it, or the thread says it was sent.
  if (f.has_boq === true || names.some((n) => BOQ.test(n))) out.hasBoq = "true";
  if (f.has_drawings === true || names.some((n) => DRAWINGS.test(n))) out.hasDrawings = "true";
  if (f.has_specs === true || names.some((n) => SPECS.test(n))) out.hasSpecs = "true";
  const notes = [
    str(f.scope),
    str(f.requirements),
    city === "other" ? "" : str(f.location),
    r.links.length ? `${linkWarning}\n${r.links.join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
  if (notes) out.notes = notes;
  return out;
}
