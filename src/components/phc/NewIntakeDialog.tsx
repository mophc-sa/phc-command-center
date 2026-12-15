import { riyadhDay } from "@/lib/riyadh-day";
import { rankKey } from "@/lib/name-suggest";
import { isAssignableTeamMember } from "@/lib/team-members";
// PHC Sales OS — the single entry form.
//
// One form for everything that arrives: an RFQ, a tender, a market signal, a
// half-captured lead. It reads its own classification out of the fields the
// user filled in (§25.3, see D8) and carries the item straight onto the right
// track — RFQ to an opportunity in the pipeline (§25.2, §25.10), tender to the
// monitoring board (§3, §27).
//
// There was briefly a second "+ New RFQ" form beside this one, built to satisfy
// §6/§24. It was removed on the user's instruction (2026-08-05): two forms
// covering the same ground is worse than one that routes itself, and this form
// already carries every §24 field and more. §6's requirement — a creation entry
// point reachable from anywhere — is met by mounting this in the shell header
// instead. See D11.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ActionDialog, type DialogField } from "@/components/phc/ActionDialog";
import { useI18n } from "@/lib/i18n";
import { countReferences } from "@/lib/reference-hint";
import { listTeamMembers } from "@/lib/opportunity-actions";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canReviewIntake } from "@/lib/roles";
import {
  approveIntakeForPricing,
  createInboxItemAndRoute,
  trackForRequestType,
  INBOX_SOURCE_TYPES,
  INTAKE_REQUEST_TYPES,
  INBOX_RFQ_FROM,
  INBOX_SCOPES,
  INBOX_LOCATIONS,
} from "@/lib/inbox-actions";
import { siteStageOptions } from "@/lib/project-tracking";
import { attachEmailToIntake, readEmailRequest, type EmailRead } from "@/lib/mail-request-actions";
import { intakeSuggestionsFromEmail } from "@/lib/mail-request-fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useMemo, useState } from "react";

// WHAT IS MANDATORY, AND WHY THAT LIST
//
// Asked for on 2026-09-02: "the entry form should have required fields such as
// name, phone, email, and whatever else fits the context."
//
// Five, not more. Each one is something the next person cannot do their job
// without, and nothing is required merely because it would be nice to have:
//
//   sourceType    already enforced, and it decides the routing
//   companyName   an item with no company cannot be matched to an account
//   contactName   somebody has to be called back
//   phone         and there has to be a way to call them
//   projectName   the record's own name; without it the list is unreadable
//
// Email is deliberately NOT required. Plenty of contractor site contacts have a
// phone and no address, and a required email teaches people to type
// x@x.com -- which is worse than an empty column, because it looks like data.
//
// FAST TRACK (Marie, 2026-12-15): someone who may approve intake (BD / Sales
// Manager) saves and sends to pricing in one step. For them the list changes:
// the RFQ email rarely names a contact or a phone, and the next person is
// Zayed, who needs the type (it decides the track) and the deadline instead.
export function newIntakeFields(
  t: (k: string) => string,
  teamMembers: any[],
  known: { companies: string[]; projects: string[]; references: string[] } = { companies: [], projects: [], references: [] },
  lang: "en" | "ar" = "en",
  fastTrack = false,
): DialogField[] {
  return [
    { key: "sourceType", type: "select", label: t("ibx_source_type"), required: true, options: INBOX_SOURCE_TYPES.map((s) => ({ value: s, label: t(`src_${s}`) })) },
    { key: "dateReceived", type: "date", label: t("ibx_date_received"), defaultValue: riyadhDay() },
    // The only place a duplicate company can be PREVENTED. Once two rows exist
    // for one contractor, every report that groups by client is wrong and no
    // care downstream repairs it.
    { key: "companyName", type: "autocomplete", label: t("ibx_company_name"), required: true,
      suggestions: known.companies, knownHint: t("ibx_company_known"),
      // "the reference should be active — if the company is registered it
      // appears automatically". The reference that matters is PHC's own past
      // work for them: a rep pricing an RFQ from a contractor we have already
      // built for should know it before they quote, not after.
      hintFor: (v) => {
        const n = countReferences(known.references, v);
        return n === 0 ? null : t("ibx_company_references").replace("{n}", String(n));
      } },
    { key: "contactName", type: "text", label: t("ibx_contact_name"), required: !fastTrack },
    // Who the contact is, not just their name (manager feedback 2026-10-19):
    // a procurement manager and a site engineer are different calls.
    { key: "contactTitle", type: "text", label: t("ibx_contact_title") },
    { key: "phone", type: "phone", label: t("label_phone"), required: !fastTrack },
    { key: "email", type: "text", label: t("email") },
    // Every "other" carries somewhere to say what it was. Required, because an
    // unexplained "other" is the same dead end as the closed list it replaced.
    // The routing decision. With a project name alongside it, this is what
    // sends the item down the RFQ track or the tender track — no separate
    // classify step. Leave it blank and the item waits in the inbox instead.
    // Phase 2 (PRD §12): four request types, not two. Both tender subtypes
    // route to the tender board — the split is commercial, not structural: a
    // government/owner pre-award tender has no appointed contractor to quote
    // to yet, which is a different job from chasing a contractor who is bidding.
    { key: "requestType", type: "select", label: t("ibx_request_type"), required: fastTrack, options: [{ value: "", label: "—" }, ...INTAKE_REQUEST_TYPES.map((r) => ({ value: r, label: t(`ibx_request_type_${r}`) }))] },
    { key: "projectName", type: "autocomplete", label: t("label_project"), required: true,
      suggestions: known.projects, knownHint: t("ibx_project_known") },
    // Project Number intentionally omitted — auto-generated server-side
    // (<rep code>-{YY}-{seq}, generate_inbox_project_number() trigger),
    // not typed manually (2026-08-03).
    { key: "rfqFrom", type: "select", label: t("ibx_rfq_from"), options: [{ value: "", label: "—" }, ...INBOX_RFQ_FROM.map((r) => ({ value: r, label: t(`ibx_rfq_from_${r}`) }))] },
    { key: "rfqFromOther", type: "text", label: t("ibx_rfq_from_specify"), required: true, showWhen: { field: "rfqFrom", equals: "other" } },
    { key: "clientOwner", type: "text", label: t("ibx_client_owner") },
    { key: "mainContractor", type: "text", label: t("label_contractor") },
    { key: "consultant", type: "text", label: t("ibx_consultant") },
    { key: "clientRfqReference", type: "text", label: t("ibx_client_rfq_ref") },
    // Mo, 2026-12-01: the project code goes here (e.g. AB25089) and becomes the
    // project / RFQ / deal code; a partial value keeps the generated one.
    { key: "internalRfqReference", type: "text", label: t("ibx_internal_rfq_ref"), placeholder: "AB25089" },
    { key: "scopeType", type: "select", label: t("ibx_scope_type"), options: [{ value: "", label: "—" }, ...INBOX_SCOPES.map((s) => ({ value: s, label: t(`ibx_scope_${s}`) }))] },
    { key: "scopeTypeOther", type: "text", label: t("ibx_scope_specify"), required: true, showWhen: { field: "scopeType", equals: "other" } },
    { key: "locationCity", type: "select", label: t("ibx_location_city"), options: [{ value: "", label: "—" }, ...INBOX_LOCATIONS.map((l) => ({ value: l, label: t(`ibx_location_${l}`) }))] },
    { key: "locationOther", type: "text", label: t("ibx_location_specify"), required: true, showWhen: { field: "locationCity", equals: "other" } },
    // Estimated Value intentionally omitted here — per 2026-08-03 client
    // request, it's now a later-stage field set by Finance
    // (opportunities/rfqs.estimated_value, gated by can_edit_total_value —
    // see canEditTotalValue in src/lib/roles.ts), not captured at intake.
    { key: "deadline", type: "date", label: t("ibx_deadline"), required: fastTrack },
    // What arrived with the request. Booleans, not a document registry — the
    // document layer is a later phase; the review gate only needs to know
    // whether the package is complete enough to price.
    // Whether the client runs RFQs through the SAAB ARABIA portal changes how
    // the quotation has to be submitted, and there was nowhere to record it.
    { key: "saabPortal", type: "checkbox", label: t("ibx_saab_portal") },
    // Signage is late-stage work: a project at 30% and one at 85% are different
    // opportunities on the same day. Left blank means nobody said -- not zero.
    { key: "completionPct", type: "text", label: t("ibx_completion_pct"), placeholder: "0-100" },
    // And where the site is: design, excavation, structure, ... (manager
    // feedback 2026-10-19). Blank means nobody said.
    { key: "projectStage", type: "select", label: t("ibx_project_stage"), options: siteStageOptions(lang) },
    { key: "hasBoq", type: "checkbox", label: t("ibx_has_boq") },
    { key: "hasDrawings", type: "checkbox", label: t("ibx_has_drawings") },
    { key: "hasSpecs", type: "checkbox", label: t("ibx_has_specs") },
    // Approving with no BOQ needs the assumption the price rests on (trigger
    // protect_intake_review). Asked here so the one step does not fail after save.
    ...(fastTrack ? [{ key: "pricingAssumption", type: "textarea" as const, label: t("rev_pricing_assumption"), placeholder: t("rev_pricing_assumption_hint") }] : []),
    { key: "notes", type: "textarea", label: t("wf_notes") },
    { key: "evidenceUrl", type: "file_or_url", label: t("ibx_evidence_url"), folder: "inbox" },
    { key: "assignedOwnerId", type: "select", label: t("ibx_assigned_owner"), options: [{ value: "", label: "—" }, ...teamMembers.filter(isAssignableTeamMember).map((p: any) => ({ value: p.id, label: p.full_name || p.email }))] },
    { key: "nextAction", type: "text", label: t("label_next_action") },
    { key: "followUpDate", type: "date", label: t("ibx_follow_up_date") },
  ];
}

export function NewIntakeDialog({
  open,
  onOpenChange,
  onSaved,
  initialEmail,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Optional: let the host refresh its own list instead of navigating away. */
  onSaved?: () => void;
  /** An email already read (an inbox suggestion the person opened): the form starts filled from it. */
  initialEmail?: EmailRead | null;
}) {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { roles } = useAuth();
  const fastTrack = canReviewIntake(roles);
  const { data: teamMembers = [] } = useQuery({ queryKey: ["team-members-min"], queryFn: listTeamMembers });

  // Marie's stage 2: paste an email's Outlook link (or its text) and the form
  // fills itself from it; its attachments are copied and tied to the request.
  const [emailInput, setEmailInput] = useState("");
  const [emailRead, setEmailRead] = useState<EmailRead | null>(null);
  const [reading, setReading] = useState(false);
  useEffect(() => { if (!open) { setEmailInput(""); setEmailRead(null); } else if (initialEmail) setEmailRead(initialEmail); }, [open, initialEmail]);
  const emailSuggest = useMemo(
    () => (emailRead ? intakeSuggestionsFromEmail(emailRead, t("intake_email_links_warning")) : null),
    [emailRead, t],
  );
  const readEmail = async () => {
    setReading(true);
    try {
      setEmailRead(await readEmailRequest(emailInput));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("error_generic"));
    } finally {
      setReading(false);
    }
  };
  // Best effort after the save: the request exists whatever happens here.
  const attachEmail = async (inboxItemId: string, opportunityId?: string | null) => {
    if (!emailRead) return;
    const ok = await attachEmailToIntake(emailRead, inboxItemId, opportunityId).catch(() => false);
    if (!ok) toast.warning(t("intake_email_attach_failed"));
  };

  // 249 companies and 741 projects: fetched once and matched in memory, so
  // there is no request per keystroke and no reason to make anyone guess.
  // `enabled: open` keeps the two reads off every page that mounts the header.
  const { data: known = { companies: [], projects: [], references: [], lastByCompany: new Map<string, Record<string, string>>() } } = useQuery({
    queryKey: ["intake-known-names"],
    enabled: open,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [c, o, r, last] = await Promise.all([
        supabase.from("companies").select("name").order("name"),
        supabase.from("opportunities").select("project_name").order("project_name"),
        supabase.from("reference_projects").select("client_or_contractor"),
        // What was entered the last time this company sent a request -- the
        // source of the blue autofill (manager feedback 2026-10-19). Only rows
        // the person can already read, so nothing new is exposed.
        supabase
          .from("inbox_items")
          .select("company_name, contact_name, contact_title, phone, email, client_type, main_contractor, consultant, created_at")
          .not("company_name", "is", null)
          .order("created_at", { ascending: false })
          .limit(2000),
      ]);
      // Newest first, so the first row seen per company is its latest.
      const lastByCompany = new Map<string, Record<string, string>>();
      for (const row of last.data ?? []) {
        const key = rankKey(row.company_name ?? "");
        if (!key || lastByCompany.has(key)) continue;
        lastByCompany.set(key, {
          contactName: row.contact_name ?? "",
          contactTitle: row.contact_title ?? "",
          phone: row.phone ?? "",
          email: row.email ?? "",
          mainContractor: row.main_contractor ?? "",
          consultant: row.consultant ?? "",
        });
      }
      const uniq = (xs: (string | null)[]) =>
        [...new Set(xs.filter((x): x is string => !!x && x.trim() !== ""))];
      return {
        companies: uniq((c.data ?? []).map((r: { name: string | null }) => r.name)),
        projects: uniq((o.data ?? []).map((x: { project_name: string | null }) => x.project_name)),
        // NOT de-duplicated: three past projects for one client is three, and
        // that count is the whole point of the line.
        references: (r.data ?? [])
          .map((x: { client_or_contractor: string | null }) => x.client_or_contractor)
          .filter((x): x is string => !!x && x.trim() !== ""),
        lastByCompany,
      };
    },
  });

  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("ibx_new_item")}
      // Twenty fields. Losing them to a closed tab is the reported defect.
      draftId="intake"
      description={t("intake_routes_itself")}
      submitLabel={fastTrack ? t("intake_save_send_pricing") : t("crm_add")}
      progressive
      sections={[
        { title: t("ibx_new_item"), keys: fastTrack
          ? ["sourceType", "requestType", "projectName", "companyName", "deadline", "evidenceUrl", "hasBoq", "pricingAssumption", "contactName", "phone", "assignedOwnerId"]
          : ["sourceType", "requestType", "projectName", "companyName", "contactName", "contactTitle", "phone", "assignedOwnerId"] },
        { title: t("intake_section_contact"), keys: [...(fastTrack ? ["contactTitle"] : []), "dateReceived", "email", "rfqFrom", "rfqFromOther", "clientRfqReference", "internalRfqReference"] },
        { title: t("intake_section_project"), keys: ["clientOwner", "mainContractor", "consultant", "scopeType", "scopeTypeOther", "locationCity", "locationOther", "projectStage", "completionPct", ...(fastTrack ? [] : ["deadline"])] },
        { title: t("intake_section_followup"), keys: ["followUpDate", "nextAction", "saabPortal", ...(fastTrack ? [] : ["hasBoq"]), "hasDrawings", "hasSpecs", "notes", ...(fastTrack ? [] : ["evidenceUrl"])] },
      ]}
      fields={newIntakeFields((k) => t(k as never), teamMembers, known, lang, fastTrack)}
      suggest={(v) => {
        // The email wins over the company's last request; both stay blue until confirmed.
        const last = known.lastByCompany.get(rankKey(v.companyName ?? "")) ?? null;
        return last || emailSuggest ? { ...(last ?? {}), ...(emailSuggest ?? {}) } : null;
      }}
      headerSlot={
        <div className="grid shrink-0 gap-2 rounded-lg border border-border bg-muted/20 p-3">
          <label htmlFor="intake-email-source" className="text-sm font-semibold">{t("intake_email_label")}</label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <Textarea
              id="intake-email-source"
              rows={2}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={t("intake_email_placeholder")}
              disabled={reading}
              className="min-h-11 flex-1"
            />
            <Button type="button" className="min-h-11" onClick={readEmail} disabled={reading || !emailInput.trim()}>
              {reading ? t("intake_email_reading") : t("intake_email_read")}
            </Button>
          </div>
          {emailRead ? (
            <div role="status" className="grid gap-1 text-xs">
              <p className="text-info">{t("intake_email_done").replace("{n}", String(emailRead.documents.length)).replace("{m}", String(emailRead.messages ?? 1))}</p>
              {!emailRead.aiRead ? <p className="text-warning">{t("intake_email_no_ai")}</p>
                : !["rfq", "quotation_request"].includes(emailRead.category) ? <p className="text-warning">{t("intake_email_not_request")}</p> : null}
              {emailRead.skipped.length ? <p className="text-muted-foreground">{t("intake_email_skipped").replace("{names}", emailRead.skipped.join(", "))}</p> : null}
            </div>
          ) : null}
        </div>
      }
      onSubmit={async (v) => {
        if (!v.sourceType) throw new Error(t("ibx_no_source"));
        // A percentage or nothing. The database rejects anything else anyway;
        // saying so here costs a round trip less and names the field.
        const pct = v.completionPct?.trim();
        if (pct && !/^\d{1,3}$/.test(pct)) throw new Error(t("ibx_completion_invalid"));
        if (pct && Number(pct) > 100) throw new Error(t("ibx_completion_invalid"));
        const sendToPricing = fastTrack && trackForRequestType(v.requestType as never) !== "none";
        // Checked before the save: failing after it would leave a saved request
        // behind and a retry would enter it twice.
        if (sendToPricing && v.hasBoq !== "true" && !v.pricingAssumption?.trim()) {
          throw new Error(t("intake_needs_assumption"));
        }
        try {
          const res = await createInboxItemAndRoute({
            sourceType: v.sourceType as never,
            sourceName: v.sourceName || undefined,
            dateReceived: v.dateReceived || undefined,
            companyName: v.companyName || undefined,
            contactName: v.contactName || undefined,
            contactTitle: v.contactTitle || undefined,
            phone: v.phone || undefined,
            email: v.email || undefined,
            rfqFromOther: v.rfqFromOther || undefined,
            scopeTypeOther: v.scopeTypeOther || undefined,
            locationOther: v.locationOther || undefined,
            saabPortal: v.saabPortal === "true",
            // Blank means nobody said, which is not zero. `Number("")` is 0, so
            // the emptiness has to be checked before the conversion.
            completionPct: v.completionPct?.trim() ? Number(v.completionPct) : undefined,
            projectStage: v.projectStage ? (v.projectStage as never) : undefined,
            requestType: v.requestType ? (v.requestType as never) : undefined,
            clientRfqReference: v.clientRfqReference || undefined,
            internalRfqReference: v.internalRfqReference || undefined,
            hasBoq: v.hasBoq === "true",
            hasDrawings: v.hasDrawings === "true",
            hasSpecs: v.hasSpecs === "true",
            projectName: v.projectName || undefined,
            rfqFrom: v.rfqFrom ? (v.rfqFrom as never) : undefined,
            clientOwner: v.clientOwner || undefined,
            mainContractor: v.mainContractor || undefined,
            consultant: v.consultant || undefined,
            scopeType: v.scopeType ? (v.scopeType as never) : undefined,
            locationCity: v.locationCity ? (v.locationCity as never) : undefined,
            deadline: v.deadline || null,
            notes: v.notes || undefined,
            evidenceUrl: v.evidenceUrl || undefined,
            assignedOwnerId: v.assignedOwnerId || undefined,
            nextAction: v.nextAction || undefined,
            followUpDate: v.followUpDate || null,
          });

          for (const key of [
            "inbox-items", "opportunities", "rfqs", "tenders",
            "ws-urgent-rfqs", "ws-rfqs", "ws-jih", "ws-stage-opps", "cc-core",
          ]) {
            qc.invalidateQueries({ queryKey: [key] });
          }
          onSaved?.();
          onOpenChange(false);

          if (sendToPricing) {
            try {
              const routed = await approveIntakeForPricing(res.inboxItemId, v.pricingAssumption);
              await attachEmail(res.inboxItemId, routed.routed === "rfq" ? routed.opportunityId : null);
              for (const key of ["pricing-files", "pricing-deal-file"]) qc.invalidateQueries({ queryKey: [key] });
              toast.success(t("intake_sent_to_pricing"));
              if (routed.routed === "rfq") void navigate({ to: "/opportunities/$id", params: { id: routed.opportunityId } });
              else if (routed.routed === "tender") void navigate({ to: "/tenders" });
              else void navigate({ to: "/lead-tender-inbox" });
              return;
            } catch (e) {
              // The request is saved; only the approval failed. Say so and leave
              // it in the review queue rather than re-opening the form.
              toast.error(t("intake_saved_not_sent") + (e instanceof Error ? `: ${e.message}` : ""));
              await attachEmail(res.inboxItemId);
              void navigate({ to: "/lead-tender-inbox" });
              return;
            }
          }

          // Phase 2: the save no longer converts anything, so there is no
          // record to land on. It goes to the review queue and the message
          // says so — silently returning would look like nothing happened.
          await attachEmail(res.inboxItemId);
          toast.success(t("intake_sent_for_review"));
          void navigate({ to: "/lead-tender-inbox" });
        } catch (e) {
          toast.error(e instanceof Error ? e.message : t("error_generic"));

          throw e;
        }
      }}
    />
  );
}
