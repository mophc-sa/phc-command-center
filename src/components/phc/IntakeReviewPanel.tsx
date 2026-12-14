import { isAssignableTeamMember } from "@/lib/team-members";
// PHC Sales OS — Opportunity Review queue (Phase 2).
//
// PRD 2026-08-12 §15-19. Every new request lands here before it can go to
// pricing. A Sales Manager OR a BD Manager decides — either alone is enough,
// they do not both have to sign.
//
// The four decisions map onto what actually happens next:
//   Approve for Pricing → routes onto the JIH or Tender track (the same
//                         conversion the form used to run on save)
//   Need Information    → hands it back with what is missing and who owes it
//   Monitor             → real, but not actionable yet; stays visible
//   Reject              → closed, with a reason that is mandatory in the DB
//
// Authority is enforced by the protect_intake_review trigger. This component
// hides what a user cannot do; the database is what prevents it.
import { Fragment, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, HelpCircle, Eye, XCircle, RotateCcw, ChevronRight, Check, Minus, Pencil, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel } from "@/components/phc/Panel";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { EmptyState } from "@/components/phc/EmptyState";
import { StatusPill } from "@/components/phc/StatusPill";
import { ActionDialog } from "@/components/phc/ActionDialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { updateInboxItem } from "@/lib/inbox-actions";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { CopyText } from "@/components/phc/pricing/CopyText";
import { clarificationEmail } from "@/lib/intake-clarification";
import { formatCurrency, useI18n } from "@/lib/i18n";
import { invalidateSalesData } from "@/lib/invalidate-sales";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canReviewIntake } from "@/lib/roles";
import { listTeamMembers } from "@/lib/opportunity-actions";
import {
  approveIntakeForPricing,
  INTAKE_PACK_CAUSES,
  requestIntakeInformation,
  monitorIntake,
  rejectIntake,
  resubmitIntake,
  type IntakeReviewState,
} from "@/lib/inbox-actions";

/**
 * What a reviewer needs in order to decide, laid out in the four groups the
 * decision actually turns on.
 *
 * Exported because the Lead & Tender Inbox cards below the review queue show
 * the SAME entity and ask for the same kind of judgement (classify, convert,
 * mark duplicate). Two detail renderers over one table would drift; this is
 * the one.
 *
 * Empty fields are shown as "not recorded" rather than hidden. A blank Scope
 * is itself a reason to send a request back for information, and a layout that
 * silently omits it makes the gap invisible at exactly the moment somebody is
 * deciding whether the request is complete enough to price.
 */
export function IntakeDetail({ r }: { r: any }) {
  const { t, lang } = useI18n();
  const dash = t("rev_details_none");
  // Columns the AI read out of the source email (info_mail_create_intake).
  const aiFields: string[] = Array.isArray(r.ai_extracted_fields) ? r.ai_extracted_fields : [];

  const Field = ({ label, value, name }: { label: string; value: unknown; name?: string }) => {
    const empty = value === null || value === undefined || String(value).trim() === "";
    return (
      <div className="min-w-0">
        <div className="text-2xs tracking-[0.02em] text-muted-foreground">
          {label}
          {!empty && name && aiFields.includes(name) ? (
            <span className="ms-1.5 rounded border border-amber/35 bg-amber/[0.08] px-1 text-amber-light">
              {lang === "ar" ? "اقتراح AI — تحقّق" : "AI suggestion — verify"}
            </span>
          ) : null}
        </div>
        <div className={`text-sm ${empty ? "text-muted-foreground italic" : "text-foreground"}`}>
          {empty ? dash : String(value)}
        </div>
      </div>
    );
  };

  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <div className="mb-1.5 text-xs font-medium text-foreground">{title}</div>
      <div className="grid gap-2.5 sm:grid-cols-2">{children}</div>
    </div>
  );

  // Three columns, three states — not two. NULL means nobody has looked yet,
  // which is work outstanding; false means the client did not send it, which is
  // a fact to act on. Collapsing them (as this did while the columns were NOT
  // NULL) made an un-triaged request look like a statement about the client's
  // package. "No BOQ" is still the single most common reason a request is not
  // ready for pricing.
  const docs: Array<[string, boolean | null]> = [
    [t("ibx_has_boq"), r.has_boq ?? null],
    [t("ibx_has_drawings"), r.has_drawings ?? null],
    [t("ibx_has_specs"), r.has_specs ?? null],
  ];

  const money = (v: unknown) =>
    v === null || v === undefined || v === ""
      ? null
      : formatCurrency(Number(v), lang, "SAR");

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Group title={t("rev_details_scope")}>
        <Field label={t("ibx_scope")} value={r.scope} name="scope" />
        <Field
          label={t("ibx_scope_type")}
          value={r.scope_type ? t(`ibx_scope_${r.scope_type}` as never) : null}
        />
        <Field label={t("ibx_estimated_value")} value={money(r.estimated_value)} name="estimated_value" />
        <Field label={t("ibx_project_number")} value={r.project_number} />
        <Field label={t("ibx_client_rfq_ref")} value={r.client_rfq_reference} name="client_rfq_reference" />
      </Group>

      <Group title={t("rev_details_docs")}>
        <div className="col-span-full flex flex-wrap gap-1.5">
          {docs.every(([, got]) => got === false) ? (
            <span className="text-sm italic text-muted-foreground">{t("rev_details_no_docs")}</span>
          ) : (
            docs.map(([label, got]) => (
              <span
                key={label}
                title={got === null ? t("rev_doc_unverified") : undefined}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs ${
                  got === true
                    ? "border-success/40 text-success"
                    : got === false
                      ? "border-border text-muted-foreground"
                      : "border-dashed border-border text-muted-foreground"
                }`}
              >
                {got === true ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : got === false ? (
                  <Minus className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <HelpCircle className="h-3 w-3" aria-hidden="true" />
                )}
                {label}
                {got === null ? <span className="sr-only"> — {t("rev_doc_unverified")}</span> : null}
              </span>
            ))
          )}
        </div>
        {r.source_type === "info_mailbox" && /^https?:\/\//i.test(String(r.evidence_url ?? "")) ? (
          <div className="min-w-0">
            <div className="text-2xs tracking-[0.02em] text-muted-foreground">{lang === "ar" ? "البريد الأصلي" : "Source email"}</div>
            <a href={r.evidence_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-foreground underline">
              {lang === "ar" ? "افتح في Outlook" : "Open in Outlook"} <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <Field label={t("ibx_evidence_url")} value={r.evidence_url} />
        )}
        <Field label={t("ibx_deadline")} value={r.deadline} name="deadline" />
      </Group>

      <Group title={t("rev_details_parties")}>
        <Field
          label={t("ibx_client_type")}
          value={r.client_type ? t(`ibx_client_type_${r.client_type}` as never) : null}
        />
        <Field label={t("ibx_main_contractor")} value={r.main_contractor} />
        <Field label={t("ibx_consultant")} value={r.consultant} />
        <Field label={t("ibx_contact_name")} value={r.contact_name} name="contact_name" />
        <Field label={t("ibx_contact_title")} value={r.contact_title} />
        <Field label={t("ibx_email")} value={r.email} name="email" />
        <Field label={t("ibx_phone")} value={r.phone} name="phone" />
        <Field label={t("ibx_location_city")} value={r.location_city || r.location} name="location" />
      </Group>

      <Group title={t("rev_details_origin")}>
        <Field
          label={t("ibx_project_type")}
          value={r.project_type ? t(`ibx_project_type_${r.project_type}` as never) : null}
        />
        <Field label={t("ibx_source_name")} value={r.source_name} />
        <Field label={t("ibx_date_received")} value={r.date_received} />
        <Field label={t("ibx_internal_rfq_ref")} value={r.internal_rfq_reference} />
        <Field label={t("ibx_notes")} value={r.notes} />
      </Group>
    </div>
  );
}

const REVIEW_TONE: Record<IntakeReviewState, "attention" | "positive" | "danger" | "muted" | "neutral"> = {
  pending_review: "attention",
  approved_for_pricing: "positive",
  need_information: "attention",
  monitored: "neutral",
  rejected: "danger",
};

export function IntakeReviewPanel({ selectedId, items, loading, failed, retry, renderRecordActions }: {
  selectedId?: string;
  items?: any[];
  loading?: boolean;
  failed?: boolean;
  retry?: () => unknown;
  renderRecordActions?: (row: any) => React.ReactNode;
} = {}) {
  const { t, lang } = useI18n();
  const { roles } = useAuth();
  const qc = useQueryClient();
  const canReview = canReviewIntake(roles);

  const [expanded, setExpanded] = useState<string | null>(selectedId ?? null);
  const [infoFor, setInfoFor] = useState<any>(null);
  const [rejectFor, setRejectFor] = useState<any>(null);
  const [approveFor, setApproveFor] = useState<any>(null);
  const [editFor, setEditFor] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const { data: teamMembers = [] } = useQuery({ queryKey: ["team-members-min"], queryFn: listTeamMembers });

  const { data: fetchedRows = [], isLoading: fetching, isError: fetchFailed, refetch } = useQuery({
    queryKey: ["intake-review-queue", selectedId],
    enabled: items === undefined,
    staleTime: 15_000,
    queryFn: async () => {
      let query = supabase
          .from("inbox_items")
          // Widened for the expandable detail. Approving for pricing creates an
          // opportunity and hands the file to Commercial, and this queue used
          // to show four fields out of the fifty-five the record carries —
          // has_boq / has_drawings / has_specs were already being fetched and
          // then never rendered, which is the whole point of the decision.
          .select(
            "id, project_name, company_name, request_type, review_state, deadline, " +
            "has_boq, has_drawings, has_specs, info_required_items, info_comment, " +
            "info_due_date, resubmit_count, created_at, " +
            "scope, scope_type, estimated_value, contact_name, contact_title, email, phone, " +
            "main_contractor, consultant, client_type, location, location_city, " +
            "notes, evidence_url, client_rfq_reference, internal_rfq_reference, " +
            "project_number, date_received, source_name, project_type, source_type, ai_extracted_fields",
          )
          .in("review_state", ["pending_review", "need_information"])
          .order("created_at", { ascending: true })
          .limit(100);
      if (selectedId) query = query.eq("id", selectedId);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = items ?? fetchedRows;
  const isLoading = loading ?? fetching;
  const isError = failed ?? fetchFailed;

  const refresh = () => {
    // Approving intake for pricing creates an opportunity and moves handoff
    // state, which is read under keys this list does not name (opps, ws-*,
    // unified-actions, today-panel).
    invalidateSalesData(qc);
  };

  async function run(id: string, fn: () => Promise<unknown>, okMessage: string) {
    setBusy(id);
    try {
      await fn();
      toast.success(okMessage);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("error_generic"));
    } finally {
      setBusy(null);
    }
  }

  // No BOQ: the database refuses the approval unless the pricing assumption is
  // on the record, so ask for it rather than letting the reviewer meet a raw
  // constraint error. With a BOQ in hand, approval stays one click.
  function approveOrAsk(row: any) {
    if (row.has_boq !== true) setApproveFor(row);
    else void approve(row);
  }

  async function approve(row: any, pricingAssumption?: string) {
    setBusy(row.id);
    try {
      const res = await approveIntakeForPricing(row.id, pricingAssumption);
      toast.success(
        res.routed === "rfq"
          ? t("rev_approved_routed_jih")
          : res.routed === "tender"
            ? t("rev_approved_routed_tender")
            : t("rev_approved_no_route"),
      );
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("error_generic"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title={t("rev_queue_title")} className="mb-6">
      <p className="mb-3 text-xs text-muted-foreground">{t("rev_queue_intro")}</p>
      {!canReview && (
        <p className="mb-3 rounded-md border border-border bg-surface/60 px-3 py-2 text-xs text-muted-foreground">
          {t("rev_no_authority")}
        </p>
      )}

      {isLoading ? (
        <SkeletonTable />
      ) : isError ? (
        <QueryFailure retry={retry ?? refetch} />
      ) : rows.length === 0 ? (
        <EmptyState message={t("rev_empty")} />
      ) : (
        <Table>
          <TableCaption>{t("rev_queue_title")}</TableCaption>
          <TableHeader>
            <TableRow>
              {/* Client feedback 2026-08-25: these five, in this order. Project
                  Code is new — the number was already fetched and only shown
                  once the row was expanded, so a reviewer scanning the queue
                  could not tell two similarly-named projects apart. The last
                  header said "Pending review", which is a STATE, not a column
                  name — and it sat above a cell that could say something else
                  entirely. */}
              <TableHead>{t("label_project_name" as never)}</TableHead>
              <TableHead>{t("label_project_code" as never)}</TableHead>
              <TableHead>{t("ibx_request_type")}</TableHead>
              <TableHead>{t("ibx_deadline")}</TableHead>
              <TableHead>{t("label_status")}</TableHead>
              <TableHead className="text-end">—</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.filter((r: any) => !selectedId || r.id === selectedId).map((r: any) => {
              const state = r.review_state as IntakeReviewState;
              const disabled = busy === r.id;
              return (
                <Fragment key={r.id}>
                <TableRow>
                  <TableCell>
                    {/* The row IS the disclosure. A review queue is worked
                        top to bottom; sending someone to a detail page and
                        back for each of ten requests loses their place every
                        time. */}
                    <button
                      type="button"
                      onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                      aria-expanded={expanded === r.id}
                      aria-controls={`intake-detail-${r.id}`}
                      className="flex items-start gap-1.5 text-start hover:underline"
                    >
                      <ChevronRight
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform rtl:-scale-x-100 ${expanded === r.id ? "rotate-90" : ""}`}
                        aria-hidden="true"
                      />
                      <span>
                        <span className="block font-medium text-foreground">
                          {r.project_name || "—"}
                          {r.source_type === "info_mailbox" ? (
                            <span className="ms-2 rounded-full border border-border px-1.5 py-0.5 align-middle text-2xs font-normal text-muted-foreground">{t("src_info_mailbox")}</span>
                          ) : null}
                        </span>
                        <span className="block text-xs text-muted-foreground">{r.company_name || "—"}</span>
                        {r.client_rfq_reference ? (
                          <span className="block text-xs text-muted-foreground">{r.client_rfq_reference}</span>
                        ) : null}
                      </span>
                    </button>
                    <span className="sr-only">
                      {expanded === r.id ? t("rev_hide_details") : t("rev_show_details")}
                    </span>
                    {state === "need_information" && (
                      <div className="mt-1 text-xs text-amber-light">
                        {(r.info_required_items ?? []).join(" · ") || r.info_comment}
                        {r.info_due_date && ` · ${t("ibx_info_due")}: ${r.info_due_date}`}
                        {r.resubmit_count > 0 && ` · ${t("rev_resubmit_count")}: ${r.resubmit_count}`}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="num" data-tabular="true">
                    {r.project_number || "—"}
                  </TableCell>
                  <TableCell>
                    {r.request_type ? t(`ibx_rtype_short_${r.request_type}` as never) : "—"}
                  </TableCell>
                  <TableCell className="num" data-tabular="true">{r.deadline ?? "—"}</TableCell>
                  <TableCell>
                    <StatusPill tone={REVIEW_TONE[state] ?? "muted"}>{state ? t(`rev_state_${state}` as never) : t(`ibxst_${r.status}` as never)}</StatusPill>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {state === "need_information" && (
                        <button
                          disabled={disabled}
                          onClick={() => run(r.id, () => resubmitIntake(r.id), t("rev_resubmitted"))}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60"
                        >
                          <RotateCcw className="h-3 w-3" /> {t("rev_resubmit")}
                        </button>
                      )}
                      {canReview && state === "pending_review" && (
                        <>
                          <button
                            disabled={disabled}
                            onClick={() => approveOrAsk(r)}
                            className="inline-flex items-center gap-1 rounded border border-won/40 bg-won/10 px-2 py-1 text-xs text-won hover:bg-won/20 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3 w-3" /> {t("rev_approve")}
                          </button>
                          <button
                            disabled={disabled}
                            onClick={() => setInfoFor(r)}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60"
                          >
                            <HelpCircle className="h-3 w-3" /> {t("rev_need_info")}
                          </button>
                          <button
                            disabled={disabled}
                            onClick={() => run(r.id, () => monitorIntake(r.id), t("rev_monitored_done"))}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60"
                          >
                            <Eye className="h-3 w-3" /> {t("rev_monitor")}
                          </button>
                          <button
                            disabled={disabled}
                            onClick={() => setRejectFor(r)}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-danger hover:bg-muted disabled:opacity-60"
                          >
                            <XCircle className="h-3 w-3" /> {t("rev_reject")}
                          </button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
                {expanded === r.id && (
                  <TableRow id={`intake-detail-${r.id}`} className="bg-surface-2/40">
                    {/* 6, not 5 — Project Code was added above. A short colSpan
                        leaves the detail panel one column narrow and pushes an
                        empty cell onto the end of the row. */}
                    <TableCell colSpan={6}>
                      <div className="mb-2 flex justify-end">
                        {/* Client feedback 2026-08-25: "ADD EDIT PROJECT DETAILS".
                            A reviewer who spots a wrong deadline or a missing
                            scope could read it here and had no way to correct
                            it — the only actions were approve, reject, ask for
                            information, or monitor. */}
                        <button
                          type="button"
                          onClick={() => setEditFor(r)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          {t("rev_edit_project_details" as never)}
                        </button>
                      </div>
                      <IntakeDetail r={r} />
                      {state === "need_information" ? (
                        <div className="mt-3">
                          <CopyText
                            label={lang === "ar" ? "مسودة الاستيضاح للعميل — راجعها ثم أرسلها من بريدك" : "Clarification email for the client: read it, then send it from your email"}
                            text={clarificationEmail(r, lang)}
                          />
                        </div>
                      ) : null}
                      {renderRecordActions?.(r)}
                    </TableCell>
                  </TableRow>
                )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}

      <ActionDialog
        recordId={infoFor?.id}
        open={!!infoFor}
        onOpenChange={(v) => !v && setInfoFor(null)}
        title={t("rev_need_info")}
        submitLabel={t("rev_need_info")}
        fields={[
          // The countable causes, pre-ticked from what the record already says
          // is missing. The textarea below stays for the detail a key cannot
          // carry ("the structural drawings only") — but the count comes from
          // these, because "how often was the gate overridden" cannot be
          // answered from prose, and that is stage 1's kill criterion.
          { key: "cause_boq", type: "checkbox", label: t("ibx_has_boq"), defaultValue: infoFor?.has_boq !== true ? "true" : "" },
          { key: "cause_drawings", type: "checkbox", label: t("ibx_has_drawings"), defaultValue: infoFor?.has_drawings !== true ? "true" : "" },
          { key: "cause_specs", type: "checkbox", label: t("ibx_has_specs"), defaultValue: infoFor?.has_specs !== true ? "true" : "" },
          { key: "requiredItems", type: "textarea", label: t("rev_required_items"), placeholder: t("rev_required_items_hint") },
          { key: "comment", type: "textarea", label: t("rev_comment") },
          {
            key: "responsibleId",
            type: "select",
            label: t("rev_responsible"),
            options: [{ value: "", label: "—" }, ...teamMembers.filter(isAssignableTeamMember).map((m: any) => ({ value: m.id, label: m.full_name ?? m.email }))],
          },
          { key: "dueDate", type: "date", label: t("rev_due_date") },
        ]}
        onSubmit={async (v) => {
          const id = infoFor.id;
          await requestIntakeInformation(id, {
            requiredItems: (v.requiredItems ?? "").split("\n"),
            causes: INTAKE_PACK_CAUSES.filter((c) => v[`cause_${c}`] === "true"),
            comment: v.comment, responsibleId: v.responsibleId || null, dueDate: v.dueDate || null,
          });
          toast.success(t("rev_info_requested"));
          refresh();
          setInfoFor(null);

        }}
      />

      {/* The gate's third outcome: price past the gap, on a stated assumption.
          Reached only when no BOQ arrived, which is the case PHC already has a
          recorded workaround for (OM25082: "priced per unit of each type"), so
          that wording is the placeholder rather than an empty box. */}
      <ActionDialog
        recordId={approveFor?.id}
        open={!!approveFor}
        onOpenChange={(v) => !v && setApproveFor(null)}
        title={t("rev_approve_no_boq")}
        submitLabel={t("rev_approve")}
        fields={[
          {
            key: "pricingAssumption",
            type: "textarea",
            label: t("rev_pricing_assumption"),
            placeholder: t("rev_pricing_assumption_hint"),
            required: true,
          },
        ]}
        onSubmit={async (v) => {
          const row = approveFor;
          setApproveFor(null);
          await approve(row, v.pricingAssumption ?? "");
        }}
      />

      <ActionDialog
        recordId={rejectFor?.id}
        open={!!rejectFor}
        onOpenChange={(v) => !v && setRejectFor(null)}
        title={t("rev_reject")}
        submitLabel={t("rev_reject")}
        fields={[{ key: "reason", type: "textarea", label: t("rev_reject_reason"), required: true }]}
        onSubmit={async (v) => {
          const id = rejectFor.id;
          await rejectIntake(id, v.reason ?? "");
          toast.success(t("rev_rejected_done"));
          refresh();
          setRejectFor(null);
        }}
      />

      {/* Client feedback 2026-08-25: a reviewer could see a wrong deadline or a
          missing scope in the detail panel and had no way to fix it. These are
          the fields the review decision actually turns on — the ones the panel
          above prints as "Not recorded" — not the whole record. */}
      <ActionDialog
        recordId={editFor?.id}
        open={!!editFor}
        onOpenChange={(v) => !v && setEditFor(null)}
        title={t("rev_edit_project_details" as never)}
        description={t("rev_edit_project_details_desc" as never)}
        submitLabel={t("action_save")}
        fields={[
          { key: "project_name", type: "text", label: t("label_project_name" as never), defaultValue: editFor?.project_name ?? "" },
          { key: "scope", type: "textarea", label: t("ibx_scope"), defaultValue: editFor?.scope ?? "" },
          { key: "estimated_value", type: "text", label: t("ibx_estimated_value"), defaultValue: editFor?.estimated_value != null ? String(editFor.estimated_value) : "" },
          { key: "deadline", type: "date", label: t("ibx_deadline"), defaultValue: editFor?.deadline ?? "" },
          { key: "main_contractor", type: "text", label: t("ibx_main_contractor"), defaultValue: editFor?.main_contractor ?? "" },
          { key: "consultant", type: "text", label: t("ibx_consultant"), defaultValue: editFor?.consultant ?? "" },
          { key: "notes", type: "textarea", label: t("ibx_notes"), defaultValue: editFor?.notes ?? "" },
        ]}
        onSubmit={async (v) => {
          const id = editFor.id;
          const num = String(v.estimated_value ?? "").trim();
          // An empty value clears the field; a non-numeric one is refused rather
          // than silently written as null, which would read as "no value known".
          let estimated: number | null = null;
          if (num !== "") {
            const parsed = Number(num.replace(/,/g, ""));
            if (!Number.isFinite(parsed)) throw new Error(t("rev_edit_value_invalid" as never));
            estimated = parsed;
          }
          await updateInboxItem(id, {
            project_name: String(v.project_name ?? "").trim() || null,
            scope: String(v.scope ?? "").trim() || null,
            estimated_value: estimated,
            deadline: String(v.deadline ?? "").trim() || null,
            main_contractor: String(v.main_contractor ?? "").trim() || null,
            consultant: String(v.consultant ?? "").trim() || null,
            notes: String(v.notes ?? "").trim() || null,
          });
          toast.success(t("rev_edit_saved" as never));
          setEditFor(null);
          qc.invalidateQueries({ queryKey: ["intake-review-queue"] });
        }}
      />

    </Panel>
  );
}
