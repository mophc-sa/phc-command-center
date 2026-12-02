import { riyadhDay, addDays } from "@/lib/riyadh-day";
import { isAssignableTeamMember } from "@/lib/team-members";
import { opportunityClassification } from "@/lib/opportunity-classification";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { contactFieldError } from "@/lib/contact-validation";
import { supabase } from "@/integrations/supabase/client";
import { updateRfqDetails } from "@/lib/rfq-actions";
import { invalidateSalesData } from "@/lib/invalidate-sales";
import { useI18n, formatCurrency, formatNumber, type Lang, localeFor } from "@/lib/i18n";
import { approvalTypeLabel } from "@/lib/approval-labels";
import { LegacyOpportunityContext } from "@/components/phc/LegacyOpportunityContext";
import { Panel } from "@/components/phc/Panel";
import { MasterListRecord } from "@/components/phc/MasterListRecord";
import { DealCorrespondencePanel } from "@/components/phc/DealCorrespondencePanel";
import { SourceEmailPanel } from "@/components/phc/SourceEmailPanel";
import { StageChecklistPanel } from "@/components/phc/StageChecklistPanel";
import { DataField } from "@/components/phc/DataField";
import { StatusPill } from "@/components/phc/StatusPill";
import { EmptyState } from "@/components/phc/EmptyState";
import { OpportunityTimeline } from "@/components/phc/OpportunityTimeline";
import { DocumentsPanel } from "@/components/phc/DocumentsPanel";
import { SubmittalsPanel } from "@/components/phc/SubmittalsPanel";
import { isRecurrence, recurrenceLabel, recurrenceOptions } from "@/lib/follow-up-recurrence";
import { CommitmentsPanel } from "@/components/phc/CommitmentsPanel";
import { SkeletonForm } from "@/components/phc/Skeleton";
import { ActionDialog, type DialogField } from "@/components/phc/ActionDialog";
import { RelationshipPanel, roleOptions } from "@/components/phc/RelationshipPanel";
import {
  requestReview,
  scheduleFollowUp,
  rescheduleFollowUp,
  assignOwner,
  escalateOpportunity,
  completeFollowUp,
  listTeamMembers,
  decideApproval,
  updateOpportunityStage,
  recomputeOpportunityScore,
  overrideOpportunityScore,
  setOpportunityMilestone,
  // Faisal, 2026-08-06: the submission deadline and its owner had to become editable.
  OPPORTUNITY_MILESTONES,
  type OpportunityMilestone,
} from "@/lib/opportunity-actions";
import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink, FileText, PauseCircle, Pencil, RefreshCw, X as XIcon } from "lucide-react";
import { CommunicationActions } from "@/components/phc/CommunicationActions";
import { RecordLifecycleMenu } from "@/components/phc/RecordLifecycleMenu";
import { BafoPanel } from "@/components/phc/BafoPanel";
import { DealPricingCard } from "@/components/phc/pricing/DealPricingCard";
import { ContractTermsCard } from "@/components/phc/contracts/ContractTermsCard";
import { getLatestAgentOutput, reviewAgentOutput, type AiAgentOutputRow } from "@/lib/ai-review-actions";
import { runAiAgent } from "@/lib/ai-orchestrator-actions";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { setHumanWinProbability, advanceSalesStage, nextSalesStages, overrideSalesStage, archiveDuplicateOpportunity, SALES_STAGES, type SalesStage } from "@/lib/workflow-actions";
import { fieldsForStage } from "@/components/phc/pipeline/RfqJihPanel";
import { LOST_REASONS, ON_HOLD_REASONS, label as presetLabel } from "@/lib/entry-presets";
import { Banner, DetailsBlock, HandoverReadiness, PackagePanel, StageChevrons, SummaryCards } from "@/components/phc/deal/DealParts";
import { DealNotesPanel } from "@/components/phc/deal/DealNotesPanel";
import { DealRiskPanel } from "@/components/phc/deal/DealRiskPanel";
import { PricingHistory } from "@/components/phc/deal/PricingHistory";
import { DealStageDialogs } from "@/components/phc/deal/DealStageDialogs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { canApproveCommercialAction, canAssignOwner, canAssignUnownedOpportunity, canCreateSalesRecords, canEditOpportunityInputs, canEditTotalValue, canManageSalesPipeline, canReviewAiOutput, canUseDiscussion, canReadTechnicalNotes, canReadCommercialNotes, canChangeCommercialStage, canEditRfqNumber } from "@/lib/roles";
import { personLabel } from "@/lib/person-label";
import type { OpportunityScoreTier } from "@/lib/opportunity-scoring";
import {
  listDiscussion,
  postDiscussionUpdate,
  updateDiscussionPost,
  deleteDiscussionPost,
  updatePeopleInCharge,
  uploadEvidenceFile,
  listContracts,
  createContract,
  updateContract,
  upsertClientDetails,
  type ContractRecord,
  type ContractStage,
  type MentionPurpose,
  addStakeholder,
  parseMoneyInput,
  updateOpportunityFigures,
} from "@/lib/opportunity-collab-actions";
import { Upload, Paperclip } from "lucide-react";
import { AttachmentLink } from "@/components/phc/AttachmentLink";
import { awardedValue, siteStageLabel } from "@/lib/project-tracking";
import { resolveCanonicalStage, canonicalStageLabelKey } from "@/lib/stage-canonical";
import { ProjectUpdatesPanel } from "@/components/phc/ProjectUpdatesPanel";
import { CopyDealLink } from "@/components/phc/CopyDealLink";
import { opportunityValue } from "@/lib/opportunity-value";
import { DraftRestoredNote } from "@/components/phc/DraftRestoredNote";
import { useFormDraft } from "@/hooks/useFormDraft";
import { draftPayload } from "@/lib/form-draft";
import { confirmAction } from "@/components/phc/ConfirmHost";

export const Route = createFileRoute("/_authenticated/opportunities/$id")({
  head: () => ({
    meta: [
      { title: "Opportunity — PHC" },
      { name: "description", content: "Opportunity detail with evidence and decisions." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OpportunityDetail,
});

function humanize(s: string | null | undefined) {
  if (!s) return "—";
  return s.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtDate(d: string | null | undefined, lang: Lang) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(localeFor(lang), {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function recToTone(r: string | null | undefined): "attention" | "positive" | "danger" | "muted" {
  switch (r) {
    case "approve":
    case "advance":
    case "quote":
      return "positive";
    case "hold":
    case "review":
    case "escalate":
      return "attention";
    case "exclude":
    case "reject":
      return "danger";
    default:
      return "muted";
  }
}

type ActionKind = "review" | "approve" | "schedule" | "assign" | "escalate" | null;
type TimelineFilter = "all" | "alert" | "evidence" | "decision" | "assignment" | "follow_up" | "outcome";

// Shared review-status bar for an AI agent's persisted output — used by both
// the Risk Assessment and Opportunity Evaluation panels. Reviewing (accept/
// reject) goes through the same governed sales-os-api action used by
// agent-activity.tsx's global "AI Outputs" tab (src/lib/ai-review-actions.ts)
// — this only adds an in-context view/action next to the run that produced it.
// Activity on the deal after `since` that an AI output could not have seen:
// client email, sent email, calls and meetings (the DealCorrespondencePanel
// pattern, widened to calls and meetings).
function useActivitySince(opportunityId: string, since: string | undefined) {
  return useQuery({
    queryKey: ["deal-activity-since", opportunityId, since],
    enabled: !!since,
    queryFn: async () => {
      const [acts, meets] = await Promise.all([
        supabase.from("activities").select("id", { count: "exact", head: true })
          .eq("related_opportunity_id", opportunityId).gt("created_at", since!)
          .or("activity_type.in.(email_received,call,meeting),and(activity_type.eq.email_draft,status.eq.sent)"),
        supabase.from("meetings").select("id", { count: "exact", head: true })
          .eq("related_opportunity_id", opportunityId).gt("created_at", since!),
      ]);
      return (acts.count ?? 0) + (meets.count ?? 0);
    },
  });
}

function AiOutputReviewBar({
  output,
  opportunityId,
  canReview,
  busy,
  onDecide,
}: {
  output: AiAgentOutputRow | null | undefined;
  opportunityId: string;
  canReview: boolean;
  busy: boolean;
  onDecide: (output: AiAgentOutputRow, decision: "accepted" | "rejected") => void;
}) {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const newer = useActivitySince(opportunityId, output?.created_at).data ?? 0;
  if (!output) return null;
  const tone = output.status === "accepted" ? "positive" : output.status === "rejected" ? "danger" : "attention";
  const counts = Object.entries(output.source_refs?.record_counts ?? {}).filter(([, n]) => n > 0);
  const dropped = output.source_refs?.dropped_source_ids?.length ?? 0;
  return (
    <div className="space-y-2 border-t border-border/60 pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
        <span>
          {ar ? "أُنشئ" : "Made"} {new Date(output.created_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" })}
          {output.model ? <> · <span dir="ltr">{output.model}</span></> : null}
        </span>
        {counts.length > 0 ? (
          <span>
            · {ar ? "المصادر" : "Sources"}: {counts.map(([k, n]) => `${n} ${humanize(k)}`).join(", ")}
          </span>
        ) : null}
        {dropped > 0 ? (
          <span>· {ar ? `أُزيل ${dropped} استشهاد غير موجود في البيانات` : `${dropped} citation(s) not in the data removed`}</span>
        ) : null}
        {newer > 0 ? (
          <StatusPill tone="attention">{ar ? "توجد مستجدات بعد هذه التوصية" : "New activity since this recommendation"}</StatusPill>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
      <StatusPill tone={tone}>{humanize(output.status)}</StatusPill>
      {output.status === "pending_review" && canReview ? (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide(output, "accepted")}
            className="rounded-md border border-won/40 bg-won/10 px-2.5 py-1 text-xs font-medium text-won transition-colors hover:bg-won/[0.16] disabled:opacity-60"
          >
            Accept
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide(output, "rejected")}
            className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/[0.16] disabled:opacity-60"
          >
            Reject
          </button>
        </>
      ) : output.reviewed_at ? (
        <span className="text-muted-foreground">
          Reviewed {new Date(output.reviewed_at).toLocaleDateString("en-US")}
        </span>
      ) : null}
      </div>
    </div>
  );
}

function OpportunityDetail() {
  const { id } = Route.useParams();
  const { t, lang, dir } = useI18n();
  const qc = useQueryClient();
  const [action, setAction] = useState<ActionKind>(null);
  const [completeId, setCompleteId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [decideFor, setDecideFor] = useState<{ id: string; kind: "approved" | "returned" } | null>(
    null,
  );
  const [evidenceOpen, setEvidenceOpen] = useState<any | null>(null);
  // Four tabs (Omar's CRM review, 2026-11-18) instead of one long page. Each
  // tab shows the section groups it owns; the header above stays on every tab.
  const [tab, setTab] = useState<DealTab>("summary");
  const [moveTo, setMoveTo] = useState<SalesStage | null>(null);
  const [closeKind, setCloseKind] = useState<"hold" | "lost" | "reopen" | null>(null);
  const recentQ = useQuery({
    queryKey: ["opp-recent-activity", id],
    queryFn: async () => (await supabase.from("activities").select("summary, occurred_at").eq("related_opportunity_id", id).order("occurred_at", { ascending: false }).limit(1).maybeSingle()).data,
  });
  // Review 81/82 item 11: the date each stage was first reached, shown on hover.
  const stageDatesQ = useQuery({
    queryKey: ["opp-stage-dates", id],
    queryFn: async () => (await supabase.from("stage_transition_history").select("to_stage, created_at").eq("record_type", "opportunity").eq("record_id", id).order("created_at")).data ?? [],
  });
  const show = (k: TimelineFilter) => DEAL_TABS.find((d) => d.key === tab)!.sections.includes(k);
  const setFilter = (k: TimelineFilter) => setTab(DEAL_TABS.find((d) => d.sections.includes(k))?.key ?? "summary");
  const [scoring, setScoring] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [clientDetailsOpen, setClientDetailsOpen] = useState(false);
  const [roleFor, setRoleFor] = useState<Record<string, unknown> | null>(null);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [figuresOpen, setFiguresOpen] = useState(false);
  const [editStatusOpen, setEditStatusOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const navigate = useNavigate();
  const dupCandidatesQ = useQuery({
    queryKey: ["dup-candidates"],
    enabled: duplicateOpen,
    queryFn: async () => (await supabase.from("opportunities").select("id, project_name, client, project_code")
      .neq("stage", "archived").order("project_name").limit(1000)).data ?? [],
  });
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const { user, roles } = useAuth();
  const lastApproverQ = useQuery({
    queryKey: ["my-last-approver", user?.id],
    enabled: !!user?.id,
    queryFn: async () => (await supabase.from("approvals").select("assigned_approver").eq("requested_by", user!.id).not("assigned_approver", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle()).data?.assigned_approver ?? null,
  });
  const canScore = canManageSalesPipeline(roles);
  const canReview = canReviewAiOutput(roles);
  const canDiscuss = canUseDiscussion(roles);
  // Two authorities, not one. Total Value is the number the whole pipeline is
  // judged on; the next step is the rep's own note about what they are doing
  // next. Gating the second behind Finance is how it stays null on all 739
  // production rows -- which is why the weighted forecast cannot be computed.
  const canEditValues = canEditTotalValue(roles);


  const [evalResult, setEvalResult] = useState<any | null>(null);
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  // Latest persisted ai_agent_outputs row per agent, so a previous run's
  // review status (pending_review/accepted/rejected) survives navigation —
  // reviewing itself happens on this same page now, not only via the
  // separate global "AI Outputs" tab in agent-activity.tsx.
  const evalOutputQ = useQuery({
    queryKey: ["ai-output", id, "opportunity_evaluation"],
    queryFn: () => getLatestAgentOutput("opportunities", id, "opportunity_evaluation"),
  });


  async function handleOpportunityEvaluation() {
    setEvalRunning(true);
    setEvalError(null);
    try {
      const result = await runAiAgent({ agent: "opportunity_evaluation", entityType: "opportunities", entityId: id });
      if (!result.ok) throw new Error(result.message);
      setEvalResult(result.result);
      qc.invalidateQueries({ queryKey: ["ai-output", id, "opportunity_evaluation"] });
    } catch (e: any) {
      setEvalError(e.message);
    } finally {
      setEvalRunning(false);
    }
  }

  const [reviewingOutputId, setReviewingOutputId] = useState<string | null>(null);
  async function handleReviewOutput(output: AiAgentOutputRow, decision: "accepted" | "rejected") {
    setReviewingOutputId(output.id);
    try {
      await reviewAgentOutput({ outputId: output.id, decision });
      toast.success(decision === "accepted" ? t("toast_ai_output_accepted") : t("toast_ai_output_rejected"));
      qc.invalidateQueries({ queryKey: ["ai-output", id, output.agent_key] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    } finally {
      setReviewingOutputId(null);
    }
  }

  const teamQ = useQuery({ queryKey: ["team"], queryFn: listTeamMembers });

  const discussionQ = useQuery({
    queryKey: ["opp-discussion", id],
    queryFn: () => listDiscussion(id),
    enabled: canDiscuss,
  });

  const contractsQ = useQuery({
    queryKey: ["opp-contracts", id],
    queryFn: () => listContracts(id),
  });
  const scheduleQ = useQuery({
    queryKey: ["opp-payment-schedule", id, (contractsQ.data ?? []).map((c) => c.id).join(",")],
    enabled: (contractsQ.data ?? []).length > 0,
    queryFn: async () => ((await (supabase as any).from("contract_payment_schedule").select("contract_id, kind, label, pct").in("contract_id", (contractsQ.data ?? []).map((c) => c.id))).data ?? []) as any[],
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["opp", id] });
    qc.invalidateQueries({ queryKey: ["opp-stake", id] });
    qc.invalidateQueries({ queryKey: ["opp-fu", id] });
    qc.invalidateQueries({ queryKey: ["opp-app", id] });
    qc.invalidateQueries({ queryKey: ["opp-milestones", id] });
    qc.invalidateQueries({ queryKey: ["opp-ev", id] });
    qc.invalidateQueries({ queryKey: ["opp-discussion", id] });
    qc.invalidateQueries({ queryKey: ["opp-contracts", id] });
    qc.invalidateQueries({ queryKey: ["cc-metrics"] });
    // The keys above cover this record's own panels. A stage or approval change
    // here is also visible on Opportunities, Command Center and My Workspace,
    // which read the same rows under different keys.
    invalidateSalesData(qc);
    qc.invalidateQueries({ queryKey: ["all-followups"] });
    qc.invalidateQueries({ queryKey: ["approvals"] });
  };

  /* ---------------- Discussion ---------------- */
  const [discussionDraft, setDiscussionDraft] = useState("");
  const [discussionPicId, setDiscussionPicId] = useState<string>("");
  const [discussionPicNote, setDiscussionPicNote] = useState("");
  const [discussionMentionUserId, setDiscussionMentionUserId] = useState<string>("");
  const [discussionMentionPurpose, setDiscussionMentionPurpose] = useState<MentionPurpose | "">("");
  const [postingDiscussion, setPostingDiscussion] = useState(false);
  const [editingDiscussionId, setEditingDiscussionId] = useState<string | null>(null);
  const [editingDiscussionDraft, setEditingDiscussionDraft] = useState("");
  const [savingDiscussionEdit, setSavingDiscussionEdit] = useState(false);
  // A half-written post survives leaving the page (manager feedback
  // 2026-10-19). Kept in this browser only; posting is still the button.
  const discussionSaved = useFormDraft(`discussion:${id}`);
  const [discussionRestoredAt, setDiscussionRestoredAt] = useState<number | null>(null);
  // Nothing is written until the stored draft has been read back into the
  // box -- otherwise the empty first render would erase it.
  const [discussionReady, setDiscussionReady] = useState(false);
  useEffect(() => {
    const d = discussionSaved.read();
    setDiscussionDraft(d?.values.body ?? "");
    setDiscussionPicId(d?.values.picId ?? "");
    setDiscussionPicNote(d?.values.picNote ?? "");
    setDiscussionMentionUserId(d?.values.mentionUserId ?? "");
    setDiscussionMentionPurpose((d?.values.mentionPurpose ?? "") as MentionPurpose | "");
    setDiscussionRestoredAt(d?.savedAt ?? null);
    setDiscussionReady(true);
  }, [discussionSaved.read]);
  useEffect(() => {
    if (!discussionReady) return;
    discussionSaved.save(draftPayload({
      body: discussionDraft,
      picId: discussionPicId,
      picNote: discussionPicNote,
      mentionUserId: discussionMentionUserId,
      mentionPurpose: discussionMentionPurpose,
    }, {}));
  }, [discussionReady, discussionSaved.save, discussionDraft, discussionPicId, discussionPicNote, discussionMentionUserId, discussionMentionPurpose]);
  function discardDiscussionDraft() {
    discussionSaved.clear();
    setDiscussionRestoredAt(null);
    setDiscussionDraft("");
    setDiscussionPicId("");
    setDiscussionPicNote("");
    setDiscussionMentionUserId("");
    setDiscussionMentionPurpose("");
  }
  async function handlePostDiscussion() {
    if (!discussionDraft.trim()) return;
    setPostingDiscussion(true);
    try {
      await postDiscussionUpdate({
        opportunityId: id,
        body: discussionDraft.trim(),
        personInChargeId: discussionPicId || null,
        personInChargeNote: discussionPicNote.trim() || null,
        mentionedUserId: discussionMentionUserId || null,
        mentionPurpose: discussionMentionPurpose || null,
      });
      setDiscussionDraft("");
      setDiscussionPicId("");
      setDiscussionPicNote("");
      setDiscussionMentionUserId("");
      setDiscussionMentionPurpose("");
      discussionSaved.clear();
      setDiscussionRestoredAt(null);
      toast.success(t("discussion_posted_toast"));
      qc.invalidateQueries({ queryKey: ["opp-discussion", id] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    } finally {
      setPostingDiscussion(false);
    }
  }

  async function handleUpdateDiscussion(postId: string) {
    if (!editingDiscussionDraft.trim()) return;
    setSavingDiscussionEdit(true);
    try {
      await updateDiscussionPost(postId, editingDiscussionDraft.trim());
      setEditingDiscussionId(null);
      qc.invalidateQueries({ queryKey: ["opp-discussion", id] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    } finally {
      setSavingDiscussionEdit(false);
    }
  }

  async function handleDeleteDiscussion(postId: string) {
    if (!(await confirmAction(lang === "ar" ? "حذف هذا المنشور؟" : "Delete this post?"))) return;
    try {
      await deleteDiscussionPost(postId);
      qc.invalidateQueries({ queryKey: ["opp-discussion", id] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    }
  }

  /* ---------------- Assignment: Person in Charge ---------------- */
  const [savingPic, setSavingPic] = useState(false);
  async function handleSetPeopleInCharge(ids: string[]) {
    setSavingPic(true);
    try {
      await updatePeopleInCharge(id, ids);
      toast.success(t("crm_saved"));
      qc.invalidateQueries({ queryKey: ["opp", id] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    } finally {
      setSavingPic(false);
    }
  }

  /* ---------------- Evidence file upload ---------------- */
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  async function handleEvidenceFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadingEvidence(true);
    try {
      for (const file of Array.from(files)) {
        try {
          await uploadEvidenceFile({ opportunityId: id, file });
        } catch (e) {
          const msg =
            e instanceof Error && e.message === "file_too_large"
              ? t("evidence_upload_error_size")
              : e instanceof Error && e.message === "file_type_not_allowed"
                ? t("evidence_upload_error_type")
                : t("toast_error") + (e instanceof Error ? `: ${e.message}` : "");
          toast.error(`${file.name}: ${msg}`);
          continue;
        }
      }
      toast.success(t("evidence_upload_success"));
      qc.invalidateQueries({ queryKey: ["opp-ev", id] });
    } finally {
      setUploadingEvidence(false);
    }
  }

  /* ---------------- Contract Stage ---------------- */
  const [contractDialogOpen, setContractDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<ContractRecord | null>(null);
  const canManageContract = canManageSalesPipeline(roles);
  async function handleSaveContract(v: Record<string, string>) {
    try {
      const payload = {
        contractName: v.contractName || null,
        contractReferenceNumber: v.contractReferenceNumber || null,
        stage: (v.stage || "draft") as ContractStage,
        client: v.client || null,
        contractValue: v.contractValue ? Number(v.contractValue) : null,
        currency: v.currency || "SAR",
        startDate: v.startDate || null,
        endDate: v.endDate || null,
        responsibleUserId: v.responsibleUserId && v.responsibleUserId !== "__none__" ? v.responsibleUserId : null,
        documentUrl: v.documentUrl || null,
        notes: v.notes || null,
      };
      if (editingContract) {
        await updateContract(editingContract.id, id, payload);
      } else {
        await createContract({ opportunityId: id, ...payload });
      }
      toast.success(t("contract_saved_toast"));
      setContractDialogOpen(false);
      setEditingContract(null);
      qc.invalidateQueries({ queryKey: ["opp-contracts", id] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    }
  }

  const [savingMilestone, setSavingMilestone] = useState<OpportunityMilestone | null>(null);
  async function toggleMilestone(milestone: OpportunityMilestone, completed: boolean) {
    // Marie 2026-12-02: ticking "Verbally awarded" moves an earlier deal to the verbal award stage.
    const stage = oppQ.data?.sales_stage as SalesStage | undefined;
    const moveStage = milestone === "verbally_awarded" && completed && !!stage
      && SALES_STAGES.indexOf(stage) < SALES_STAGES.indexOf("verbally_awarded");
    if (moveStage && !canChangeCommercialStage(roles)) {
      toast.error(lang === "ar" ? "نقل الصفقة إلى الترسية الشفهية لمدير تجاري (عمر أو ميري)." : "Only a commercial manager (Omar or Marie) can mark the verbal award.");
      return;
    }
    setSavingMilestone(milestone);
    try {
      if (moveStage) {
        await overrideSalesStage({ opportunityId: id, toStage: "verbally_awarded", reason: "Verbally awarded ticked in the milestone checklist" });
        invalidate();
      }
      await setOpportunityMilestone({ opportunityId: id, milestone, completed });
      qc.invalidateQueries({ queryKey: ["opp-milestones", id] });
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    } finally {
      setSavingMilestone(null);
    }
  }


  const runSafe = async (fn: () => Promise<unknown>, okKey: Parameters<typeof t>[0], onDone?: () => void) => {
    try {
      await fn();
      toast.success(t(okKey));
      invalidate();
      onDone?.();
    } catch (e) {
      toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
    }
  };


  const oppQ = useQuery({
    queryKey: ["opp", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("opportunities")
        .select(
          "*, company:companies!opportunities_company_id_fkey(id, name), contractor_company:companies!opportunities_main_contractor_id_fkey(id, name), project:projects!opportunities_project_id_fkey(id, name)",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data as any;
    },
  });

  const stakeholdersQ = useQuery({
    queryKey: ["opp-stake", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("stakeholders")
        .select("*")
        .eq("opportunity_id", id)
        .order("contact_order", { ascending: true, nullsFirst: false });
      return data ?? [];
    },
  });

  // Source of "JIH or Tender" + sales code for the Client details box — the
  // opportunity itself doesn't carry a classification, but the rfq it
  // originated from does.
  const rfqQ = useQuery({
    queryKey: ["opp-rfq", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("rfqs")
        .select("id, classification, rfq_number, received_date, response_due_date, notes, document_url, document_storage_path, assigned_to, contact:contacts(name)")
        .eq("opportunity_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ?? null;
    },
  });

  const evidenceQ = useQuery({
    queryKey: ["opp-ev", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("evidence_sources")
        .select("*")
        .eq("related_opportunity_id", id)
        .order("source_date", { ascending: false, nullsFirst: false });
      return data ?? [];
    },
  });

  const milestonesQ = useQuery({
    queryKey: ["opp-milestones", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("opportunity_milestones")
        .select("*")
        .eq("opportunity_id", id);
      return data ?? [];
    },
  });

  const followUpsQ = useQuery({
    queryKey: ["opp-fu", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("follow_ups")
        .select("*")
        .eq("opportunity_id", id)
        .order("due_date", { ascending: true, nullsFirst: false });
      return data ?? [];
    },
  });

  const approvalsQ = useQuery({
    queryKey: ["opp-app", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("approvals")
        .select("*")
        .eq("related_opportunity_id", id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  if (oppQ.isLoading) return <SkeletonForm />;
  const o = oppQ.data;
  if (!o) {
    return (
      <div className="mx-auto max-w-7xl">
        <EmptyState message={t("not_found")} />
      </div>
    );
  }

  // Manager feedback 2026-10-19: the deal's own people edit its inputs -- the
  // owner as well as the pipeline operators. Deals are private to their owner,
  // so this is everyone who can see the page. Money keeps canEditValues.
  const canEditClientDetails = canEditOpportunityInputs(roles, { isOwner: !!user?.id && o.owner_id === user.id });
  const canonicalStage = resolveCanonicalStage(o).stage;
  // Update stage offers forward moves; hold and lost have their own buttons (image 22).
  const stageChoices = nextSalesStages(o.sales_stage as SalesStage, (o as { hold_from_stage?: SalesStage | null }).hold_from_stage)
    .filter((s) => s !== "lost" && s !== "on_hold");
  const awarded = awardedValue(o);
  // The deal's code: its RFQ's number, or for a deal with no RFQ its own code
  // from the owner's sales code (20261026100000). Normally the two are equal.
  const dealCode = rfqQ.data?.rfq_number ?? o.project_code ?? null;
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;
  const recTone = recToTone(o.agent_recommendation);
  const canActOnScore = canScore || o.owner_id === user?.id;
  const scoreTierTone = (tier: string | null | undefined): "positive" | "attention" | "danger" | "muted" =>
    tier === "A" ? "positive" : tier === "B" ? "attention" : tier === "C" ? "muted" : tier === "not_qualified" ? "danger" : "muted";
  const scoreTierLabel = (tier: string | null | undefined) => (tier === "not_qualified" ? t("score_not_qualified") : tier ?? "—");

  return (
    <div className="mx-auto grid max-w-7xl gap-6">
      {/* Images 21–28 (Omar's CRM review): title, badges and the three actions;
          the seven-step path; hold / closed / signed banner; four tabs. */}
      <div>
        <Link to="/opportunities" search={{ q: "", stage: "all", tier: "all", view: "cards" }} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <BackIcon className="h-4 w-4" />
          {t("nav_opportunities")}
        </Link>
        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            {/* Review 81/82: the code first and a little wider, the name on its own line, one block. */}
            <div className="flex items-center gap-2">
              {dealCode ? <div className="text-lg font-bold tracking-wide text-muted-foreground tabular-nums">{dealCode}</div> : null}
              {/* Mo, 2026-12-01: managers correct the code (sales manager, system admin — as the database allows). */}
              {canEditRfqNumber(roles) ? (
                <button type="button" onClick={() => setCodeOpen(true)} aria-label={lang === "ar" ? "تعديل الكود" : "Edit code"}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground hover:text-foreground">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />{lang === "ar" ? "تعديل الكود" : "Edit code"}
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-foreground md:text-[32px]">
                {o.project ? <Link to="/projects/$id" params={{ id: o.project.id }} className="hover:underline">{o.project_name}</Link> : o.project_name}
              </h1>
              {o.sales_stage === "on_hold" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-sm font-semibold text-foreground">
                  <PauseCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                  {o.hold_reason === "contractor_hold" ? (lang === "ar" ? "معلّقة من المقاول" : "Contractor hold") : (lang === "ar" ? "معلّقة" : "On hold")}
                </span>
              ) : null}
              <CopyDealLink opportunityId={o.id} code={rfqQ.data?.rfq_number} />
            </div>
            <p className="mt-1.5 text-base text-muted-foreground">
              {[
                o.contractor_company?.name ?? o.main_contractor ?? o.company?.name ?? o.client,
                `${lang === "ar" ? "مندوب المبيعات" : "Sales rep"}: ${o.owner_id ? ((teamQ.data ?? []).find((m: any) => m.id === o.owner_id)?.full_name ?? "—") : "—"}`,
                `${lang === "ar" ? "آخر عرض" : "Latest quote"}: ${o.quotation_value != null ? formatCurrency(Number(o.quotation_value), lang, o.currency ?? "SAR") : "—"} ${lang === "ar" ? "بدون ضريبة" : "excl. VAT"}`,
              ].filter(Boolean).join("  |  ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {o.sales_stage === "lost" ? (
              <span className="inline-flex min-h-10 items-center rounded-md bg-destructive px-4 text-sm font-semibold text-white">{lang === "ar" ? "مغلقة — مفقودة" : "Closed — Lost"}</span>
            ) : (
              <>
                {o.sales_stage !== "on_hold" && !["won", "contract_signed"].includes(o.sales_stage ?? "") ? (
                  <button type="button" onClick={() => setCloseKind("hold")} className="inline-flex min-h-10 min-w-[11.5rem] justify-center items-center gap-1.5 rounded-md border border-primary/60 px-3 text-sm font-medium text-foreground hover:bg-primary/10">
                    <PauseCircle className="h-4 w-4 text-primary" aria-hidden="true" /> {lang === "ar" ? "تعليق من المقاول" : "Set contractor hold"}
                  </button>
                ) : null}
                {o.sales_stage !== "won" ? (
                  <button type="button" onClick={() => setCloseKind("lost")} className="inline-flex min-h-10 min-w-[11.5rem] justify-center items-center gap-1.5 rounded-md border border-primary/60 px-3 text-sm font-medium text-foreground hover:bg-primary/10">
                    <XIcon className="h-4 w-4" aria-hidden="true" /> {lang === "ar" ? "إغلاق كمفقودة / ملغاة" : "Close as lost / Cancelled"}
                  </button>
                ) : null}
                {stageChoices.length > 0 ? (
                  <button type="button" onClick={() => setMoveTo(stageChoices[0])} className="inline-flex min-h-10 min-w-[11.5rem] justify-center items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                    {/* A won deal is corrected, not progressed (Marie, 2026-11-23). */}
                    {o.sales_stage === "won" ? (lang === "ar" ? "تصحيح المرحلة" : "Correct stage") : (lang === "ar" ? "تحديث المرحلة" : "Update stage")} <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </>
            )}
            {/* Mo, 2026-11-29: Omar and Marie set any stage directly, and remove a duplicate. */}
            {canChangeCommercialStage(roles) ? (
              <>
                <button type="button" onClick={() => setEditStatusOpen(true)} className="inline-flex min-h-10 min-w-[11.5rem] justify-center items-center gap-1.5 rounded-md border border-primary/60 px-3 text-sm font-medium text-foreground hover:bg-primary/10">
                  {lang === "ar" ? "تعديل الوضع" : "Edit status"}
                </button>
                <button type="button" onClick={() => setDuplicateOpen(true)} className="inline-flex min-h-10 min-w-[11.5rem] justify-center items-center gap-1.5 rounded-md border border-destructive/50 px-3 text-sm font-medium text-destructive-on-tint hover:bg-destructive/10">
                  {lang === "ar" ? "حذف كمكرر" : "Delete as duplicate"}
                </button>
              </>
            ) : null}
            <RecordLifecycleMenu entityType="opportunities" entityId={o.id} roles={roles} onDone={invalidate} />
          </div>
        </div>
      </div>

      <StageChevrons dates={Object.fromEntries([
        // The deal's own record dates first; the recorded stage moves (below) win where they exist.
        ...(o.created_at ? [["qualified", o.created_at]] : []),
        ...(o.won_at ? [["won", o.won_at]] : []),
        ...(rfqQ.data?.received_date ? [["rfq_received", rfqQ.data.received_date]] : []),
        ...(o.verbal_award_date ? [["verbally_awarded", o.verbal_award_date]] : []),
        ...((o.contract_signed_date ?? o.contract_received_date) ? [["contract_signed", o.contract_signed_date ?? o.contract_received_date]] : []),
        ...[...(stageDatesQ.data ?? [])].reverse().map((h: { to_stage: string; created_at: string }) => [h.to_stage, h.created_at]),
      ].map(([k, d]) => [k, fmtDate(String(d), lang)]))} stage={o.sales_stage === "on_hold" ? ((o as { hold_from_stage?: string | null }).hold_from_stage ?? null) : o.sales_stage === "lost" ? (o.lost_at_stage ?? null) : o.sales_stage} lang={lang} />

      {o.sales_stage === "on_hold" ? (
        <Banner tone="hold" icon="hold" title={o.hold_reason === "contractor_hold" ? (lang === "ar" ? "معلّقة من المقاول" : "Contractor hold") : (lang === "ar" ? "معلّقة" : "On hold")}>
          <span><b>{lang === "ar" ? "السبب" : "Reason"}:</b> {(() => { const r = ON_HOLD_REASONS.find((x) => x.value === o.hold_reason); return r ? presetLabel(r, lang) : (o.hold_reason ?? "—"); })()}</span>
          <span><b>{lang === "ar" ? "المراجعة" : "Review"}:</b> {o.hold_review_date ?? "—"}</span>
          <span><b>{lang === "ar" ? "مندوب المبيعات" : "Sales rep"}:</b> {o.owner_id ? ((teamQ.data ?? []).find((m: any) => m.id === o.owner_id)?.full_name ?? "—") : "—"}</span>
        </Banner>
      ) : o.sales_stage === "lost" ? (
        <Banner tone="lost" icon="lost" title={lang === "ar" ? "مغلقة — مفقودة" : "Closed — Lost"}
          action={<button type="button" onClick={() => setCloseKind("reopen")} className="min-h-10 rounded-md border border-border bg-background px-3 text-sm font-semibold hover:bg-muted">{lang === "ar" ? "إعادة فتح (بسبب)" : "Reopen (requires reason)"}</button>}>
          <span><b>{lang === "ar" ? "النتيجة" : "Outcome"}:</b> {o.loss_reason === "client_cancelled" ? (lang === "ar" ? "ملغاة" : "Cancelled") : (lang === "ar" ? "مفقودة" : "Lost")}</span>
          <span><b>{lang === "ar" ? "السبب" : "Reason"}:</b> {(() => { const r = LOST_REASONS.find((x) => x.value === o.loss_reason); return r ? presetLabel(r, lang) : (o.loss_reason ?? "—"); })()}</span>
          <span><b>{lang === "ar" ? "التاريخ" : "Date"}:</b> {String(o.lost_at ?? "").slice(0, 10) || "—"}</span>
        </Banner>
      ) : ["contract_received", "contract_signed", "won"].includes(o.sales_stage ?? "") ? (
        <Banner tone="signed" icon="signed" title={lang === "ar" ? "موقّع" : "Signed"}>
          <span>
            {(o.contract_signed_date ?? o.contract_received_date)
              ? `${lang === "ar" ? "وُقّع العقد في" : "Contract signed on"} ${o.contract_signed_date ?? o.contract_received_date} ${lang === "ar" ? "بقيمة" : "for"} ${formatCurrency(opportunityValue(o) ?? 0, lang, o.currency ?? "SAR")}.`
              : (lang === "ar" ? "لم يُسجّل تاريخ العقد أو أمر الشراء بعد." : "No contract or PO date recorded yet.")}
          </span>
        </Banner>
      ) : null}

      <DealTabBar value={tab} onChange={setTab} lang={lang} />

      <ActionDialog
        recordId={codeOpen ? o.id : undefined}
        open={codeOpen}
        onOpenChange={setCodeOpen}
        title={lang === "ar" ? "تعديل كود المشروع" : "Edit the project code"}
        description={lang === "ar" ? "بلا مسافات أو شرطات، مثل OM260796. يتغير كود طلب التسعير والفرصة معًا." : "No spaces or dashes, e.g. OM260796. The RFQ and the deal take it together."}
        submitLabel={lang === "ar" ? "حفظ الكود" : "Save code"}
        fields={[{ key: "code", type: "text", label: lang === "ar" ? "الكود" : "Code", required: true, defaultValue: dealCode ?? "" }]}
        onSubmit={async (v) => {
          const code = v.code.toUpperCase().replace(/\s+/g, "");
          if (!/^[A-Z0-9][A-Z0-9./-]{2,39}$/.test(code)) { toast.error(lang === "ar" ? "الكود غير صالح" : "That code is not valid"); throw new Error("bad code"); }
          // The deal follows its RFQ's number (sync_deal_code_from_rfq); a deal without an RFQ holds its own.
          const { error } = rfqQ.data?.id
            ? await supabase.from("rfqs").update({ rfq_number: code }).eq("id", rfqQ.data.id)
            : await supabase.from("opportunities").update({ project_code: code }).eq("id", o.id);
          if (error) {
            toast.error(error.code === "23505" ? (lang === "ar" ? "هذا الكود مستخدم لفرصة أخرى" : "That code is already used by another deal") : error.message);
            throw error;
          }
          toast.success(t("crm_saved"));
          invalidate();
          qc.invalidateQueries({ queryKey: ["opp-rfq", id] });
        }}
      />
      <ActionDialog
        recordId={editStatusOpen ? o.id : undefined}
        open={editStatusOpen}
        onOpenChange={setEditStatusOpen}
        title={lang === "ar" ? "تعديل وضع الفرصة" : "Edit the deal's status"}
        description={lang === "ar" ? "اختر أي مرحلة مباشرة، بما فيها مكسوبة أو مفقودة. يُسجَّل التعديل مع السبب." : "Set any stage directly, won and lost included. The change is logged with its reason."}
        submitLabel={lang === "ar" ? "حفظ الوضع" : "Save status"}
        fields={[
          { key: "to", type: "select", label: lang === "ar" ? "الوضع الجديد" : "New status", required: true,
            options: (["qualified", "rfq_received", "pricing", "jih", "jih_bafo", "under_negotiation", "verbally_awarded", "contract_received", "contract_signed", "won", "lost", "on_hold"] as SalesStage[])
              .filter((x) => x !== o.sales_stage).map((x) => ({ value: x, label: t(`sstage_${x}` as never) })) },
          { key: "reason", type: "textarea", label: lang === "ar" ? "السبب" : "Reason", required: true },
        ]}
        onSubmit={async (v) => {
          try {
            await overrideSalesStage({ opportunityId: o.id, toStage: v.to as SalesStage, reason: v.reason });
            toast.success(t("crm_saved"));
            invalidate();
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
            throw e;
          }
        }}
      />
      <ActionDialog
        recordId={duplicateOpen ? o.id : undefined}
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        title={lang === "ar" ? "حذف الفرصة كمكررة" : "Delete this deal as a duplicate"}
        description={lang === "ar" ? "تُؤرشف هذه الفرصة وتُربط بالأصلية. تتوقف تذكيراتها ويبقى سجلها، ويمكن استرجاعها." : "This deal is archived and linked to the original. Its reminders stop, its history stays, and it can be restored."}
        submitLabel={lang === "ar" ? "حذف كمكرر" : "Delete as duplicate"}
        destructive
        fields={[
          { key: "original", type: "select", label: lang === "ar" ? "الفرصة الأصلية" : "The original deal", required: true,
            options: (dupCandidatesQ.data ?? []).filter((x: any) => x.id !== o.id)
              .map((x: any) => ({ value: x.id, label: [x.project_name, x.client, x.project_code].filter(Boolean).join(" — ") })) },
          { key: "reason", type: "textarea", label: lang === "ar" ? "ملاحظة (اختياري)" : "Note (optional)" },
        ]}
        onSubmit={async (v) => {
          try {
            await archiveDuplicateOpportunity({ opportunityId: o.id, originalId: v.original, reason: v.reason || undefined });
            toast.success(lang === "ar" ? "حُذفت الفرصة المكررة" : "Duplicate removed");
            navigate({ to: "/opportunities/$id", params: { id: v.original } });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
            throw e;
          }
        }}
      />

      <DealStageDialogs
        o={o} lang={lang} t={t}
        moveTo={moveTo} setMoveTo={setMoveTo} stageChoices={stageChoices}
        closeKind={closeKind} setCloseKind={setCloseKind}
        onDone={invalidate}
      />

      {show("alert") && (
        <>
          <SummaryCards
            lang={lang}
            fileLocation={(o as { file_location?: string | null }).file_location ?? null}
            nextAction={o.next_action ?? null}
            nextDue={o.next_action_due ?? null}
            recent={recentQ.data ? { text: recentQ.data.summary ?? "—", at: String(recentQ.data.occurred_at ?? "").slice(0, 10) } : null}
          />
          <DetailsBlock
            lang={lang}
            left={[
              [lang === "ar" ? "الاسم" : "Name", o.project_name],
              [lang === "ar" ? "العميل" : "Customer", o.company?.name ?? o.client ?? null],
            ]}
            right={[
              [lang === "ar" ? "آخر عرض" : "Latest quote", o.quotation_value != null ? `${formatCurrency(Number(o.quotation_value), lang, o.currency ?? "SAR")} ${lang === "ar" ? "بدون ضريبة" : "excl. VAT"}` : null],
              [lang === "ar" ? "الإغلاق المتوقع" : "Expected close", o.expected_contract_date ?? null],
            ]}
          />
        </>
      )}
      {/* Review 81/82 item 15: pricing history, Rev 0 to final, on the Quotations tab. */}
      {show("evidence") && <PricingHistory opportunityId={o.id} dealCode={dealCode} currency={o.currency ?? "SAR"} canAdd={canCreateSalesRecords(roles)} canSetDealValue={canEditValues} lang={lang} onChanged={invalidate} />}
      {show("evidence") && <PackagePanel dealId={o.id} countedOn={((o.extra_data ?? {}) as { value_counted_on?: string }).value_counted_on ?? null} lang={lang} />}
      {show("outcome") && (
        <HandoverReadiness
          lang={lang}
          items={[
            { label: lang === "ar" ? "العقد موقّع" : "Contract signed", done: !!(o.contract_signed_date ?? o.contract_received_date), hint: o.contract_signed_date ?? o.contract_received_date ?? undefined },
            { label: lang === "ar" ? "جدول الدفعات محدد" : "Payment schedule defined", done: (scheduleQ.data ?? []).length > 0, hint: (scheduleQ.data ?? []).length ? `${(scheduleQ.data ?? []).length} ${lang === "ar" ? "دفعات" : "milestones"}` : undefined },
            { label: lang === "ar" ? "شروط الضمان المحتجز" : "Retention terms defined", done: (scheduleQ.data ?? []).some((x: any) => /retention/i.test(`${x.kind} ${x.label}`)) },
            { label: lang === "ar" ? "مدير المشروع معيّن" : "Assigned PM", done: (contractsQ.data ?? []).some((c: any) => !!c.responsible_user_id), hint: (contractsQ.data ?? []).some((c: any) => !!c.responsible_user_id) ? undefined : (lang === "ar" ? "ناقص: عيّن مدير مشروع." : "Missing: assign a project manager.") },
          ]}
        />
      )}

      {/* 1. KEY FACTS + ACTIONS */}
      {show("alert") && (
      <Panel
        title={t("section_alert")}
        tone={recTone === "attention" || recTone === "danger" ? "attention" : "default"}
        // Reported 2026-09-02 (PDF p.1): "Still no edit option for the values".
        // Four read-only fields, so a rep who got a revised price had nowhere
        // to put it.
        action={
          canEditValues || canEditClientDetails ? (
            <button
              type="button"
              onClick={() => setFiguresOpen(true)}
              className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("crm_edit")}
            </button>
          ) : undefined
        }
      >
        <div className="grid gap-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {/* Three figures, kept apart (manager feedback 2026-10-19). This
                cell used to print opportunityValue() -- contract, else quotation,
                else the top of the estimate -- under the label "Quotation", so
                an estimate could pass for an awarded price. */}
            <DataField
              label={t("label_value_range")}
              value={
                o.estimated_value_min || o.estimated_value_max
                  ? `${formatCurrency(o.estimated_value_min, lang, o.currency)} – ${formatCurrency(o.estimated_value_max, lang, o.currency)}`
                  : "—"
              }
              mono
            />
            <DataField label={t("label_quotation")} value={o.quotation_value == null ? null : formatCurrency(o.quotation_value, lang, o.currency)} mono />
            <DataField label={lang === "ar" ? "القيمة المرساة" : "Awarded value"} value={awarded == null ? null : formatCurrency(awarded, lang, o.currency)} mono />
            {/* The board's weighted forecast and its whole 30/60/90 outlook are
                this number times a value. It was null on all 739 rows because
                `setHumanWinProbability` existed and nothing called it. */}
            <DataField
              label={t("label_win_probability")}
              value={o.human_win_probability == null ? null : `${o.human_win_probability}%`}
              mono
            />
            <DataField label={t("label_expected_close")} value={fmtDate(o.expected_contract_date, lang)} />
            {/* Review 81/82 item 7: what the client is aiming for, next to what we quoted. */}
            <DataField label={lang === "ar" ? "السعر المستهدف من العميل" : "Target price from client"} value={(o as { client_target_price?: number | null }).client_target_price == null ? null : formatCurrency(Number((o as { client_target_price?: number }).client_target_price), lang, o.currency)} mono />
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton primary onClick={() => setAction("review")}>{t("action_request_review")}</ActionButton>
            <ActionButton onClick={() => setAction("approve")}>{t("action_approve_to_quote")}</ActionButton>
            <ActionButton onClick={() => setAction("schedule")}>{t("action_schedule")}</ActionButton>
            {canAssignOwner(roles) || (!o.owner_id && canAssignUnownedOpportunity(roles)) ? (
              <ActionButton onClick={() => setAction("assign")}>{t("action_assign")}</ActionButton>
            ) : null}
            <ActionButton onClick={() => setAction("escalate")}>{t("action_escalate")}</ActionButton>
            <button
              type="button"
              disabled={evalRunning}
              onClick={handleOpportunityEvaluation}
              className="inline-flex min-h-9 min-w-[11.5rem] justify-center items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${evalRunning ? "animate-spin" : ""}`} />
              {evalRunning ? "Evaluating…" : "Opportunity Evaluation"}
            </button>
            {(() => {
              const primary = (stakeholdersQ.data ?? []).find((s: any) => !!s.email) ?? (stakeholdersQ.data ?? [])[0];
              return (
                <CommunicationActions
                  linked={{
                    type: "opportunity",
                    id: o.id,
                    label: o.project_name,
                    opportunityId: o.id,
                    companyId: o.company?.id ?? null,
                    // A stakeholder is not a row in contacts; passing its id as
                    // contactId broke the activity's foreign key.
                    contactId: null,
                  }}
                  recipientName={primary?.name ?? null}
                  recipientEmail={primary?.email ?? null}
                  recipientPhone={primary?.phone ?? null}
                  emailTemplate="opportunity_follow_up"
                  aiEmailDraft
                  emailContext={{
                    companyName: o.company?.name ?? o.client ?? null,
                    projectName: o.project_name,
                    opportunityName: o.project_name,
                    currentStage: humanize(o.stage),
                    nextAction: o.next_action,
                    aiRecommendation: o.agent_recommendation ? humanize(o.agent_recommendation) : null,
                  }}
                />
              );
            })()}
          </div>
        </div>
      </Panel>
      )}

      {/* Project updates + construction progress (manager feedback 2026-10-19). */}
      {show("alert") && (
        <ProjectUpdatesPanel
          opportunityId={o.id}
          completionPct={o.completion_pct ?? null}
          siteStage={o.project_stage ?? null}
          canPost={canEditClientDetails}
          canModerate={canManageSalesPipeline(roles)}
          currentUserId={user?.id ?? null}
          onChanged={invalidate}
        />
      )}

      <LegacyOpportunityContext extraData={o.extra_data} ar={lang === "ar"} />
      <MasterListRecord extraData={o.extra_data} ar={lang === "ar"} />

      {/* 1.5 CLIENT DETAILS — basic identifying info at a glance, requested
          so opening an Opportunity doesn't require hunting through other
          panels for who the client is and what kind of request this was.
          Editable (2026-08-03): writes back to stakeholders/companies/
          opportunities.location instead of just displaying derived data —
          see upsertClientDetails in opportunity-collab-actions.ts. */}
      {/* Submission — the deadline, the document, and who the work is sitting
          with. All of it was write-once before 2026-08-06: a rep who got a
          deadline extension had nowhere to record it, and no way to say the
          quotation was waiting on Estimation. Faisal: "sometime I'll put some
          date for this thing, so I got some extension ... there is no option
          for the edit for this thing." */}
      {show("evidence") && rfqQ.data ? (
        <Panel
          title={t("section_submission")}
          action={
            canEditClientDetails ? (
              <button
                type="button"
                onClick={() => setSubmissionOpen(true)}
                className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {t("crm_edit")}
              </button>
            ) : undefined
          }
        >
          {/* Image 23: the RFQ facts, how complete it is, and the step into pricing. */}
          {(() => {
            const r = rfqQ.data as any;
            const checks = [
              { k: lang === "ar" ? "تاريخ الاستلام" : "Received date", ok: !!r.received_date },
              { k: lang === "ar" ? "موعد التقديم" : "Submission deadline", ok: !!r.response_due_date },
              { k: lang === "ar" ? "جهة الاتصال" : "Contact", ok: !!r.contact?.name },
              { k: lang === "ar" ? "النطاق" : "Scope", ok: !!o.technical_notes },
              { k: lang === "ar" ? "الملفات" : "Files", ok: !!(r.document_storage_path || r.document_url) },
            ];
            const done = checks.filter((c) => c.ok).length;
            return (
              <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_18rem]">
                <dl className="grid gap-2 text-sm">
                  {[
                    [lang === "ar" ? "تاريخ الاستلام" : "Received date", r.received_date],
                    [lang === "ar" ? "موعد التقديم" : "Submission deadline", r.response_due_date ?? (lang === "ar" ? "غير معروف" : "Unknown")],
                    [lang === "ar" ? "جهة الاتصال" : "Contact", r.contact?.name ?? null],
                    [lang === "ar" ? "النطاق" : "Scope", o.technical_notes ?? null],
                  ].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[10rem_1fr] gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v ?? "—"}</dd></div>
                  ))}
                </dl>
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{lang === "ar" ? "اكتمال المتطلبات" : "Requirement completeness"}</span>
                    <span className="tabular-nums">{done}/{checks.length}</span>
                  </div>
                  <ul className="mt-2 grid gap-1 text-sm">
                    {checks.map((c) => <li key={c.k} className={c.ok ? "text-foreground" : "text-muted-foreground"}>{c.ok ? "✓" : "○"} {c.k}</li>)}
                  </ul>
                  {o.sales_stage === "rfq_received" ? (
                    <button type="button" onClick={() => setMoveTo("pricing")} className="mt-3 min-h-10 w-full rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                      {lang === "ar" ? "ابدأ التسعير" : "Start pricing"}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })()}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DataField
              label={t("label_pending_on")}
              value={rfqQ.data.assigned_to ? ((teamQ.data ?? []).find((m: any) => m.id === rfqQ.data!.assigned_to)?.full_name ?? "—") : null}
            />
            <DataField label={t("wf_notes")} value={rfqQ.data.notes} />
          </div>
          <AttachmentLink
            storagePath={rfqQ.data.document_storage_path}
            legacyUrl={rfqQ.data.document_url}
            className="mt-3 inline-block text-xs text-amber-light underline underline-offset-2"
          >
            {t("ibx_evidence_url")}
          </AttachmentLink>

          <ActionDialog
            open={submissionOpen}
            onOpenChange={setSubmissionOpen}
            title={t("section_submission")}
            submitLabel={t("action_save")}
            fields={[
              {
                key: "responseDueDate",
                type: "date",
                label: t("ibx_deadline"),
                defaultValue: rfqQ.data.response_due_date ?? "",
              },
              {
                key: "assignedTo",
                type: "select",
                label: t("label_pending_on"),
                defaultValue: rfqQ.data.assigned_to ?? "",
                options: [
                  { value: "", label: "—" },
                  ...(teamQ.data ?? []).filter(isAssignableTeamMember).map((m: any) => ({
                    value: m.id,
                    label: m.full_name || m.email,
                  })),
                ],
              },
              {
                key: "documentUrl",
                type: "file_or_url",
                label: t("ibx_evidence_url"),
                folder: "rfq",
              },
              {
                key: "notes",
                type: "textarea",
                label: t("wf_notes"),
                defaultValue: rfqQ.data.notes ?? "",
              },
            ]}
            onSubmit={async (v) => {
              try {
                await updateRfqDetails({
                  rfqId: rfqQ.data!.id,
                  responseDueDate: v.responseDueDate || null,
                  assignedTo: v.assignedTo || null,
                  documentUrl: v.documentUrl || undefined,
                  notes: v.notes || null,
                });
                toast.success(t("crm_saved"));
                rfqQ.refetch();
                qc.invalidateQueries({ queryKey: ["ws-urgent-rfqs"] });
              } catch (e) {
                toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
            }}
          />
        </Panel>
      ) : null}

      {show("alert") && (() => {
        const clientContact =
          (stakeholdersQ.data ?? []).find((s: any) => !!s.email) ?? (stakeholdersQ.data ?? [])[0] ?? null;
        const companyName = o.company?.name ?? o.client ?? clientContact?.organization ?? null;
        // "other" is one of the three values the column's CHECK constraint
        // allows and one of the three the edit dialog offers; leaving it out of
        // this map made a deliberate choice render as "—", indistinguishable
        // from never having been asked.
        const classificationValue = opportunityClassification(rfqQ.data?.classification, o.extra_data);
        const classification =
          classificationValue === "jih"
            ? t("class_jih")
            : classificationValue === "tender"
              ? t("class_tender")
              : classificationValue === "other"
                ? t("class_other")
                : null;
        return (
          <Panel
            title={t("section_client_details")}
            action={
              canEditClientDetails ? (
                <button
                  type="button"
                  onClick={() => setClientDetailsOpen(true)}
                  className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  {t("crm_edit")}
                </button>
              ) : undefined
            }
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DataField label={t("label_contact_person")} value={clientContact?.name ?? null} />
              <DataField label={t("ibx_contact_title")} value={clientContact?.title ?? null} />
              <DataField label={t("label_contact_number")} value={clientContact?.phone ?? null} />
              <DataField label={t("email")} value={clientContact?.email ?? null} />
              <DataField label={t("label_company_name")} value={companyName} />
              <DataField
                label={t("label_jih_or_tender")}
                // The classification, and nothing else. The code that rode
                // along here is in the page header now.
                value={classification}
              />
              <DataField label={t("label_location")} value={o.location} />
            </div>
            <ActionDialog
              open={clientDetailsOpen}
              onOpenChange={setClientDetailsOpen}
              title={t("section_client_details")}
              // Setting JIH-or-Tender on an opportunity that has no RFQ creates
              // one, and the database stamps it with the next sales code. That
              // is the right outcome — a JIH is an RFQ being priced, and the
              // list's Sales Code column is fed from the same row — but it is a
              // bigger consequence than "set one field" and should not be
              // discovered after the fact.
              description={!rfqQ.data ? t("client_details_creates_rfq" as never) : undefined}
              submitLabel={t("action_save")}
              fields={[
                { key: "contactName", type: "text", label: t("label_contact_person"), defaultValue: clientContact?.name ?? "" },
                { key: "contactTitle", type: "text", label: t("ibx_contact_title"), defaultValue: clientContact?.title ?? "" },
                { key: "contactPhone", type: "text", label: t("label_contact_number"), defaultValue: clientContact?.phone ?? "" },
                { key: "contactEmail", type: "text", label: t("email"), defaultValue: clientContact?.email ?? "" },
                { key: "companyName", type: "text", label: t("label_company_name"), defaultValue: companyName ?? "" },
                { key: "location", type: "text", label: t("label_location"), defaultValue: o.location ?? "" },
                // Client feedback 2026-08-25: "I edited client details, but there
                // was no option to edit JIH or Tender." The card showed the field
                // and the dialog did not offer it.
                {
                  key: "classification",
                  type: "select",
                  label: t("label_jih_or_tender"),
                  options: [
                    { value: "", label: "—" },
                    { value: "jih", label: t("class_jih") },
                    { value: "tender", label: t("class_tender") },
                    { value: "other", label: t("class_other") },
                  ],
                  defaultValue: rfqQ.data?.classification ?? "",
                },
              ]}
              onSubmit={async (v) => {
                const bad = contactFieldError(v.contactEmail, v.contactPhone, lang === "ar");
            if (bad) { toast.error(bad); throw new Error(bad); }
            try {
                  await upsertClientDetails({
                    opportunityId: id,
                    existingStakeholderId: clientContact?.id ?? null,
                    contactName: v.contactName,
                    contactTitle: v.contactTitle,
                    contactPhone: v.contactPhone,
                    contactEmail: v.contactEmail,
                    companyName: v.companyName,
                    location: v.location,
                    classification: v.classification,
                    existingRfqId: rfqQ.data?.id ?? null,
                  });
                  toast.success(t("crm_saved"));
                  setClientDetailsOpen(false);
                  invalidate();
                  // The classification lives on the RFQ, which `invalidate()`
                  // does not cover — without this the card still reads "—"
                  // after a save that succeeded.
                  qc.invalidateQueries({ queryKey: ["opp-rfq", id] });
                } catch (e) {
                  toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
              }}
            />
          </Panel>
        );
      })()}


      {/* §19 — who is on this deal and what each of them is to it. Reads the
          existing per-opportunity stakeholders; creates no contact. */}
      {show("alert") && (
      <Panel
        title={lang === "ar" ? "أصحاب المصلحة" : "Relationships"}
        // Requested 2026-09-02: the panel read stakeholders and created none,
        // so a deal with three people on the client side could hold one.
        action={
          canEditClientDetails ? (
            <button
              type="button"
              onClick={() => setAddContactOpen(true)}
              className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("stake_add_contact")}
            </button>
          ) : undefined
        }
      >
        <RelationshipPanel
          stakeholders={(stakeholdersQ.data ?? []) as never}
          contractorDecisionMaker={o.contractor_decision_maker}
          onEditRole={canEditClientDetails ? (s: Record<string, unknown>) => setRoleFor(s) : undefined}
        />
        <ActionDialog
          open={figuresOpen}
          onOpenChange={setFiguresOpen}
          title={t("section_alert")}
          description={
            canEditValues
              ? undefined
              : lang === "ar"
                ? "القيم التجارية تُضبط من قِبل الماليّة أو مدير التطوير."
                : "The commercial figures are set by Finance or the BD Manager."
          }
          submitLabel={t("action_save")}
          fields={[
            // Only what this person may actually send. A field shown and then
            // refused by the database is a worse answer than one not offered.
            ...(canEditValues
              ? ([
                  { key: "quotationValue", type: "text", label: t("label_quotation"),
                    defaultValue: o.quotation_value == null ? "" : String(o.quotation_value) },
                  { key: "estimatedValueMin", type: "text", label: t("label_value_min"),
                    defaultValue: o.estimated_value_min == null ? "" : String(o.estimated_value_min) },
                  { key: "estimatedValueMax", type: "text", label: t("label_value_max"),
                    defaultValue: o.estimated_value_max == null ? "" : String(o.estimated_value_max) },
                ] as const)
              : []),
            // A sales judgement, not a finance one, so it follows the pipeline
            // permission rather than canEditTotalValue. Gating it behind Finance
            // is precisely how next_action stayed null on 739 rows.
            { key: "winProbability", type: "text", label: t("label_win_probability"),
              placeholder: "0-100",
              defaultValue: o.human_win_probability == null ? "" : String(o.human_win_probability) },
            { key: "probabilityReason", type: "text", label: t("label_probability_reason") },
            // The forecast's other input. It was only ever asked at
            // `verbally_awarded` -- after the deal is effectively won -- so it
            // is null on all 459 OPEN deals, which are the ones a 30/60/90
            // outlook is about.
            { key: "expectedContractDate", type: "date", label: t("label_expected_close"),
              defaultValue: o.expected_contract_date ?? "" },
            { key: "nextAction", type: "text", label: t("label_next_action"), defaultValue: o.next_action ?? "" },
            { key: "nextActionDue", type: "date", label: t("label_due"), defaultValue: o.next_action_due ?? "" },
            { key: "clientTargetPrice", type: "text", label: lang === "ar" ? "السعر المستهدف من العميل" : "Target price from client",
              defaultValue: (o as { client_target_price?: number | null }).client_target_price == null ? "" : String((o as { client_target_price?: number }).client_target_price) },
            { key: "fileLocation", type: "text", label: lang === "ar" ? "مكان الملفات (مسار السيرفر)" : "File location (server path)",
              placeholder: "\\\\server\\Projects\\…", defaultValue: (o as { file_location?: string | null }).file_location ?? "" },
          ]}
          onSubmit={async (v) => {
            // `parseMoneyInput` returns undefined for text that is not a
            // number, which would silently skip the field. Say so instead.
            if (v.clientTargetPrice?.trim() && parseMoneyInput(v.clientTargetPrice) === undefined) {
              toast.error(t("figures_bad_number"));
              return;
            }
            for (const k of ["quotationValue", "estimatedValueMin", "estimatedValueMax"]) {
              if (canEditValues && v[k]?.trim() && parseMoneyInput(v[k]) === undefined) {
                toast.error(t("figures_bad_number"));
                return;
              }
            }
            // Through setHumanWinProbability, never around it: that function
            // also records the reason, who set it and when, and writes the
            // audit row. Writing the column directly would keep the number and
            // lose every question anyone would later ask about it.
            const rawProb = (v.winProbability ?? "").trim();
            if (rawProb !== "" && !/^\d{1,3}$/.test(rawProb)) {
              toast.error(t("probability_bad")); return;
            }
            if (rawProb !== "" && Number(rawProb) > 100) {
              toast.error(t("probability_bad")); return;
            }
            const prevProb = o.human_win_probability == null ? "" : String(o.human_win_probability);
            if (rawProb !== "" && rawProb !== prevProb) {
              await setHumanWinProbability(id, Number(rawProb), v.probabilityReason || undefined);
            }

            await updateOpportunityFigures({
              opportunityId: id,
              ...(canEditValues
                ? {
                    quotationValue: parseMoneyInput(v.quotationValue),
                    estimatedValueMin: parseMoneyInput(v.estimatedValueMin),
                    estimatedValueMax: parseMoneyInput(v.estimatedValueMax),
                  }
                : {}),
              expectedContractDate: (v.expectedContractDate ?? "").trim() || null,
              nextAction: (v.nextAction ?? "").trim() || null,
              nextActionDue: (v.nextActionDue ?? "").trim() || null,
              clientTargetPrice: parseMoneyInput(v.clientTargetPrice) ?? null,
              fileLocation: v.fileLocation ?? null,
            });
            toast.success(t("figures_saved"));
            invalidate();
          }}
        />
        <ActionDialog
          open={addContactOpen}
          onOpenChange={setAddContactOpen}
          title={t("stake_add_contact")}
          description={
            lang === "ar"
              ? "شخص آخر على هذه الفرصة — لا يستبدل جهة الاتصال الرئيسية."
              : "Another person on this deal — this does not replace the primary contact."
          }
          submitLabel={t("crm_add")}
          draftId={`add-contact:${id}`}
          fields={[
            { key: "name", type: "text", label: t("label_contact_person"), required: true },
            { key: "role", type: "text", label: t("label_role") },
            { key: "phone", type: "phone", label: t("label_contact_number") },
            { key: "email", type: "text", label: t("email") },
            { key: "organization", type: "text", label: t("label_company_name") },
          ]}
          onSubmit={async (v) => {
            const bad = contactFieldError(v.email, v.phone, lang === "ar");
            if (bad) { toast.error(bad); throw new Error(bad); }
            await addStakeholder({
              opportunityId: id,
              name: String(v.name ?? ""),
              role: v.role,
              phone: v.phone,
              email: v.email,
              organization: v.organization,
            });
            toast.success(t("stake_contact_added"));
            qc.invalidateQueries({ queryKey: ["opp-stake", id] });
          }}
        />
        <ActionDialog
          recordId={roleFor?.id as string | undefined}
          open={!!roleFor}
          onOpenChange={(v) => !v && setRoleFor(null)}
          title={lang === "ar" ? "دور صاحب المصلحة" : "Stakeholder role"}
          description={
            lang === "ar"
              ? "الدور على هذه الفرصة تحديدًا — نفس الشخص قد يكون له دور آخر في صفقة أخرى."
              : "The role on THIS opportunity — the same person may hold a different one elsewhere."
          }
          submitLabel={t("action_save")}
          fields={[
            {
              key: "role_code",
              type: "select",
              label: lang === "ar" ? "الدور" : "Role",
              options: [{ value: "", label: "—" }, ...roleOptions(lang)],
              defaultValue: (roleFor as { role_code?: string } | null)?.role_code ?? "",
            },
          ]}
          onSubmit={async (v) => {
            const target = roleFor as { id: string };
            // Writes role_code only. The historical `role` text is never
            // touched — it is the record of what was imported, and rewriting it
            // would destroy the only evidence of what the source actually said.
            const { error } = await supabase
              .from("stakeholders")
              .update({ role_code: String(v.role_code ?? "") || null } as never)
              .eq("id", target.id);
            if (error) {
              toast.error(error.message);
              return;
            }
            toast.success(t("crm_saved"));
            setRoleFor(null);
            qc.invalidateQueries({ queryKey: ["opp-stake", id] });
          }}
        />
      </Panel>
      )}

      {/* 2. QUALIFICATION — under Alert */}
      {show("alert") && (
      <Panel title={t("section_qualification")}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DataField label={t("label_project_stage")} value={siteStageLabel(o.project_stage, lang) || "—"} />
          <DataField label={t("pipeline_step_label")} value={humanize(o.pipeline_step)} />
          <DataField label={t("label_package_status")} value={humanize(o.signage_package_status)} />
          <DataField
            label={t("label_package_confidence")}
            value={humanize(o.signage_package_confidence)}
          />
          <DataField
            label={t("label_budget_confirmed")}
            value={o.package_budget_confirmed ? t("yes") : t("no")}
          />
          <DataField
            label={t("label_contractor_confirmed")}
            value={o.main_contractor_confirmed ? t("yes") : t("no")}
          />
          <DataField label={t("label_decision_maker")} value={o.contractor_decision_maker} />
          <DataField label={t("label_prequal")} value={o.prequalification_status} />
          <DataField label={t("label_strategic_value")} value={o.strategic_value} />
          <DataField label={t("label_sector")} value={o.sector} />
        </div>
      </Panel>
      )}

      {/* 3. ASSIGNMENT — a single card: who to contact, who owns it, and who's
          currently in charge (if different). One data source per fact —
          Client Contact reuses the same "primary stakeholder" derivation as
          the header's communication actions, Primary Person reuses the
          existing opportunity owner, and Person in Charge is the one new
          field (opportunities.person_in_charge_id), also reused by
          Discussion below instead of being duplicated per-post. */}
      {show("assignment") && (() => {
        const clientContact =
          (stakeholdersQ.data ?? []).find((s: any) => !!s.email) ?? (stakeholdersQ.data ?? [])[0] ?? null;
        const primaryPerson = (teamQ.data ?? []).find((m: any) => m.id === o.owner_id) ?? null;
        const pics: string[] = (o as { people_in_charge?: string[] }).people_in_charge ?? (o.person_in_charge_id ? [o.person_in_charge_id] : []);
        const memberOf = (uid: string) => (teamQ.data ?? []).find((m: any) => m.id === uid) ?? null;
        return (
          <Panel title={t("section_assignment")}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DataField
                label={t("assignment_client_contact")}
                value={
                  clientContact
                    ? [clientContact.name, clientContact.email || clientContact.phone].filter(Boolean).join(" · ")
                    : "—"
                }
              />
              <DataField
                label={t("assignment_primary_person")}
                value={personLabel(primaryPerson) || t("assignment_unassigned")}
              />
              {/* Review 81/82: several people in charge, each removable on its own; the sales rep never changes here. */}
              <div className="sm:col-span-2">
                <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("assignment_person_in_charge")}</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pics.length ? pics.map((uid) => (
                    <span key={uid} className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-foreground">
                      {personLabel(memberOf(uid)) || "—"}
                      {canManageContract ? (
                        <button type="button" aria-label={lang === "ar" ? "إزالة" : "Remove"} disabled={savingPic}
                          onClick={() => void handleSetPeopleInCharge(pics.filter((x) => x !== uid))}
                          className="rounded-full px-1 text-muted-foreground hover:text-destructive">×</button>
                      ) : null}
                    </span>
                  )) : <span className="text-sm text-muted-foreground">—</span>}
                </div>
              </div>
              {o.person_in_charge_note ? (
                <DataField label={t("assignment_pic_note")} value={o.person_in_charge_note} />
              ) : null}
            </div>
            {canManageContract ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                <select
                  aria-label={t("assignment_set_pic")}
                  value=""
                  disabled={savingPic}
                  onChange={(e) => { if (e.target.value) void handleSetPeopleInCharge([...pics, e.target.value]); }}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">{t("assignment_set_pic")}</option>
                  {(teamQ.data ?? []).filter(isAssignableTeamMember).filter((m: any) => !pics.includes(m.id) && m.id !== o.owner_id).map((m: any) => (
                    <option key={m.id} value={m.id}>{m.full_name ?? m.email}</option>
                  ))}
                </select>
              </div>
            ) : null}
          </Panel>
        );
      })()}

      {/* 3.1. TECHNICAL AND COMMERCIAL NOTES — review 81/82 item 2: two threads,
          each entry signed and timed; technical hidden from sales, commercial
          from the technical team (RLS: can_read_note_kind). */}
      {show("assignment") && canReadTechnicalNotes(roles) && <DealNotesPanel opportunityId={o.id} kind="technical" lang={lang} userId={user?.id ?? null} />}
      {show("assignment") && canReadCommercialNotes(roles) && <DealNotesPanel opportunityId={o.id} kind="commercial" lang={lang} userId={user?.id ?? null} />}

      {/* 3.5. MILESTONE CHECKLIST — Phase 4 (system-redesign request): a
          fixed 7-item evidence checklist, independent of sales_stage. Each
          item can be checked/unchecked regardless of the others or of the
          opportunity's current stage — see opportunity-actions.ts's
          setOpportunityMilestone() and the migration's header comment. */}
      {show("evidence") && (
      <Panel title={t("section_milestone_checklist")}>
        <div className="grid gap-2 sm:grid-cols-2">
          {OPPORTUNITY_MILESTONES.map((m) => {
            const row = milestonesQ.data?.find((r: any) => r.milestone === m);
            const checked = !!row?.completed_at;
            return (
              <label
                key={m}
                className="flex cursor-pointer items-center gap-2.5 rounded-md border border-border/60 px-3 py-2 text-sm hover:bg-muted/40"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={savingMilestone === m}
                  onChange={(e) => toggleMilestone(m, e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-won"
                />
                <span className="flex-1 text-foreground">{t(`milestone_${m}` as never)}</span>
                {checked && row?.completed_at ? (
                  <span className="text-xs text-muted-foreground">{fmtDate(row.completed_at, lang)}</span>
                ) : null}
              </label>
            );
          })}
        </div>
      </Panel>
      )}

      {/* 3.6. STAGE CHECKLIST — playbook phase 2 (2026-10-07): the current
          stage's "evidence of done". Auto items come from data, manual ones
          from the rep. It informs; the stage gates still decide moves. */}
      {show("evidence") && (
        <StageChecklistPanel opportunity={o as never} stakeholders={(stakeholdersQ.data ?? []) as never} />
      )}

      {/* 4b. FILES — the Phase 6 registry. Sits beside Evidence rather than
          replacing it: evidence_sources carries confidence and source_type that
          a document row does not, so folding one into the other would lose
          fields Phase 3 relies on. */}
      {show("evidence") && (
        <DocumentsPanel entity={{ type: "opportunity", id }} />
      )}

      {/* 4b'. SAMPLES AND DRAWINGS — manager feedback group 5 (2026-10-19).
          Beside Files because a drawing step can name the file that was sent. */}
      {show("evidence") && (
        <SubmittalsPanel
          opportunityId={id}
          canRecord={canCreateSalesRecords(roles)}
          canApprove={canApproveCommercialAction(roles)}
          currentUserId={user?.id ?? null}
        />
      )}

      {/* 4c. COMMITMENTS — Phase 9. Placed with the deal's working material
          rather than in the timeline: a promise is something still owed, and
          the timeline is a record of what already happened. */}
      {show("evidence") && (
        <CommitmentsPanel opportunityId={id} companyId={o.company_id} />
      )}

      {/* 4. EVIDENCE */}
      {show("evidence") && (
      <Panel
        title={t("section_evidence")}
        subtitle={`${formatNumber(evidenceQ.data?.length ?? 0, lang)} · ${humanize(o.source_confidence)}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-xs font-medium text-amber-light transition-colors hover:bg-amber/20 aria-disabled:cursor-not-allowed aria-disabled:opacity-60">
            <Upload className="h-3.5 w-3.5" />
            {uploadingEvidence ? t("evidence_uploading") : t("evidence_upload_button")}
            <input
              type="file"
              multiple
              disabled={uploadingEvidence}
              onChange={(e) => {
                handleEvidenceFilesSelected(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
        </div>
        {evidenceQ.data && evidenceQ.data.length > 0 ? (
          <ul className="divide-y divide-border/60">
            {evidenceQ.data.map((e: any) => (
              <li
                key={e.id}
                className="-mx-2 grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] gap-3 rounded px-2 py-3 transition-colors hover:bg-muted/40"
                onClick={() => setEvidenceOpen(e)}
              >
                {e.source_type === "file_upload" ? (
                  <Paperclip className="mt-0.5 h-4 w-4 text-muted-foreground" />
                ) : (
                  <FileText className="mt-0.5 h-4 w-4 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm text-foreground">{e.source_title || e.source_type}</div>
                  {e.extracted_summary ? (
                    <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {e.extracted_summary}
                    </div>
                  ) : null}
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{humanize(e.source_type)}</span>
                    <span>·</span>
                    <span>{fmtDate(e.source_date, lang)}</span>
                    {e.file_size ? (
                      <>
                        <span>·</span>
                        <span>{(e.file_size / (1024 * 1024)).toFixed(1)} MB</span>
                      </>
                    ) : e.confidence_level ? (
                      <>
                        <span>·</span>
                        <span>{humanize(e.confidence_level)}</span>
                      </>
                    ) : null}
                  </div>
                </div>
                <span onClick={(evt) => evt.stopPropagation()}>
                  <AttachmentLink
                    storagePath={e.vault_path}
                    legacyUrl={e.source_url}
                    className="inline-flex items-center gap-1 self-start text-xs text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-label={t("evidence_download")} />
                  </AttachmentLink>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message={t("empty_evidence")} />
        )}
      </Panel>
      )}

      {/* 5. FOLLOW-UPS */}
      {show("follow_up") && (
      <Panel title={t("section_follow_ups")}>
        {followUpsQ.data && followUpsQ.data.length > 0 ? (
          <ul className="divide-y divide-border/60">
            {followUpsQ.data.map((f: any) => {
              const overdue =
                f.due_date && f.status !== "completed" && new Date(f.due_date) < new Date();
              return (
                <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-foreground">
                      {humanize(f.channel)} · {lang === "ar" ? "الأولوية" : "Priority"} {f.cadence_tier}
                      {f.recurrence && f.recurrence !== "none" ? ` · ${recurrenceLabel(f.recurrence, lang)}` : ""}
                    </div>
                    {f.notes ? (
                      <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{f.notes}</div>
                    ) : null}
                  </div>
                  <div className="text-end">
                    <StatusPill
                      tone={
                        f.status === "completed"
                          ? "positive"
                          : overdue
                            ? "attention"
                            : "neutral"
                      }
                    >
                      {overdue ? "Overdue" : humanize(f.status)}
                    </StatusPill>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {t("label_due")}: {fmtDate(f.due_date, lang)}
                    </div>
                    {f.status !== "completed" ? (
                      <div className="mt-1.5 flex justify-end gap-3 text-xs">
                        <button
                          onClick={() => setCompleteId(f.id)}
                          className="text-amber-light hover:underline"
                        >
                          {t("action_complete")}
                        </button>
                        <button
                          onClick={() => setRescheduleId(f.id)}
                          className="text-muted-foreground hover:text-foreground hover:underline"
                        >
                          {t("action_reschedule")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <RecordLifecycleMenu entityType="follow_ups" entityId={f.id} roles={roles} onDone={invalidate} />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState message={t("empty_follow_ups")} />
        )}
      </Panel>
      )}

      {/* 6. APPROVALS & DECISIONS + logged outcomes */}
      {show("follow_up") && (
      <Panel title={t("section_approvals")}>
        {approvalsQ.data && approvalsQ.data.length > 0 ? (
          <ul className="divide-y divide-border/60">
            {approvalsQ.data.map((a: any) => (
              <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm text-foreground">{approvalTypeLabel(a.approval_type, lang)}</div>
                  {a.decision_notes ? (
                    <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {a.decision_notes}
                    </div>
                  ) : null}
                  <div className="mt-1 text-xs text-muted-foreground">
                    {fmtDate(a.decided_at ?? a.created_at, lang)}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {a.recommendation ? (
                    <StatusPill tone="muted">{humanize(a.recommendation)}</StatusPill>
                  ) : null}
                  <StatusPill
                    tone={
                      a.decision === "approved" || a.status === "approved"
                        ? "positive"
                        : a.status === "returned"
                          ? "danger"
                          : "attention"
                    }
                  >
                    {humanize(a.decision ?? a.status)}
                  </StatusPill>
                  {a.status === "pending" ? (
                    <div className="mt-1 flex gap-2 text-xs">
                      <button
                        onClick={() => setDecideFor({ id: a.id, kind: "approved" })}
                        className="text-amber-light hover:underline"
                      >
                        {t("action_approve")}
                      </button>
                      <button
                        onClick={() => setDecideFor({ id: a.id, kind: "returned" })}
                        className="text-muted-foreground hover:text-foreground hover:underline"
                      >
                        {t("action_return")}
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message={t("empty_approvals_record")} />
        )}
      </Panel>
      )}

      {/* 6.2. DISCUSSION — single free-text update box, newest-first cards.
          Restricted to General Manager, Sales Manager, Development Manager,
          and System Administrator both here (UI) and via RLS (server) — see
          can_use_discussion(uuid). Grouped with Decision (not Assignment)
          per feedback: discussion threads are about deciding what happens
          next, not who's assigned. Editable/deletable by the post's own
          author (or system_admin) and mentionable-for-review/approval/
          endorsement as of 2026-08-03 — see updateDiscussionPost/
          deleteDiscussionPost in opportunity-collab-actions.ts; a mention
          creates a pending approval so it shows on the mentioned person's
          own page (My Workspace / notifications). */}
      {show("decision") && (
      <Panel title={t("section_discussion")}>
        {canDiscuss ? (
          <div className="grid gap-4">
            <div className="grid gap-2">
              {discussionRestoredAt !== null ? (
                <DraftRestoredNote savedAt={discussionRestoredAt} onDiscard={discardDiscussionDraft} />
              ) : null}
              <textarea
                aria-label={t("discussion_placeholder")}
                value={discussionDraft}
                onChange={(e) => setDiscussionDraft(e.target.value)}
                rows={3}
                placeholder={t("discussion_placeholder")}
                className="w-full rounded-md border border-border bg-background p-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  aria-label={t("discussion_person_in_charge")}
                  value={discussionPicId}
                  onChange={(e) => setDiscussionPicId(e.target.value)}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">{t("discussion_person_in_charge")}</option>
                  {(teamQ.data ?? []).filter(isAssignableTeamMember).map((m: any) => (
                    <option key={m.id} value={m.id}>{m.full_name ?? m.email}</option>
                  ))}
                </select>
                <input
                  aria-label={t("discussion_pic_note")}
                  value={discussionPicNote}
                  onChange={(e) => setDiscussionPicNote(e.target.value)}
                  placeholder={t("discussion_pic_note")}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  aria-label={t("discussion_mention_person")}
                  value={discussionMentionUserId}
                  onChange={(e) => setDiscussionMentionUserId(e.target.value)}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">{t("discussion_mention_person")}</option>
                  {(teamQ.data ?? []).filter(isAssignableTeamMember).map((m: any) => (
                    <option key={m.id} value={m.id}>{m.full_name ?? m.email}</option>
                  ))}
                </select>
                <select
                  aria-label={t("discussion_mention_purpose")}
                  value={discussionMentionPurpose}
                  disabled={!discussionMentionUserId}
                  onChange={(e) => setDiscussionMentionPurpose(e.target.value as MentionPurpose | "")}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-60"
                >
                  <option value="">{t("discussion_mention_purpose")}</option>
                  <option value="review">{t("discussion_mention_review")}</option>
                  <option value="approval">{t("discussion_mention_approval")}</option>
                  <option value="endorsement">{t("discussion_mention_endorsement")}</option>
                </select>
              </div>
              <div>
                <button
                  type="button"
                  disabled={postingDiscussion || !discussionDraft.trim()}
                  onClick={handlePostDiscussion}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-xs font-medium text-amber-light transition-colors hover:bg-amber/20 disabled:opacity-60"
                >
                  {t("discussion_post")}
                </button>
              </div>
            </div>

            {discussionQ.data && discussionQ.data.length > 0 ? (
              <ul className="grid gap-2.5">
                {discussionQ.data.map((post) => {
                  const isOwnPost = post.created_by === user?.id;
                  const canModerate = isOwnPost || (roles ?? []).includes("system_admin" as never);
                  const isEditing = editingDiscussionId === post.id;
                  return (
                    <li key={post.id} className="rounded-md border border-border/60 bg-surface p-3">
                      {isEditing ? (
                        <div className="grid gap-2">
                          <textarea
                            value={editingDiscussionDraft}
                            onChange={(e) => setEditingDiscussionDraft(e.target.value)}
                            rows={3}
                            className="w-full rounded-md border border-border bg-background p-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={savingDiscussionEdit || !editingDiscussionDraft.trim()}
                              onClick={() => handleUpdateDiscussion(post.id)}
                              className="rounded-md border border-amber/40 bg-amber/10 px-2.5 py-1 text-xs font-medium text-amber-light hover:bg-amber/20 disabled:opacity-60"
                            >
                              {t("action_save")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDiscussionId(null)}
                              className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                            >
                              {t("cancel")}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="whitespace-pre-wrap text-sm text-foreground">{post.body}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {post.author?.full_name ?? post.author?.email ?? "—"}
                            </span>
                            <span>·</span>
                            <span>{fmtDate(post.created_at, lang)}</span>
                            {post.person_in_charge_note ? (
                              <>
                                <span>·</span>
                                <span>{t("discussion_pic_note")}: {post.person_in_charge_note}</span>
                              </>
                            ) : null}
                            {post.mentioned ? (
                              <>
                                <span>·</span>
                                <StatusPill tone="attention">
                                  {t(`discussion_mention_${post.mention_purpose}` as never)}: {post.mentioned.full_name ?? post.mentioned.email}
                                </StatusPill>
                              </>
                            ) : null}
                            {canModerate ? (
                              <span className="ms-auto flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => { setEditingDiscussionId(post.id); setEditingDiscussionDraft(post.body); }}
                                  className="hover:text-foreground hover:underline"
                                >
                                  {t("crm_edit")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDiscussion(post.id)}
                                  className="hover:text-destructive hover:underline"
                                >
                                  {t("discussion_delete")}
                                </button>
                              </span>
                            ) : null}
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState message={t("discussion_empty")} />
            )}
          </div>
        ) : (
          <EmptyState message={t("discussion_forbidden")} />
        )}
      </Panel>
      )}

      {/* 6.4. CONTRACT TERMS AND PAYMENTS (B1, 2026-11-12): recorded from the quotation, approved by finance.
          The panel below keeps the signature stage and the contract file. */}
      {show("outcome") && <ContractTermsCard opportunityId={o.id} ownerId={o.owner_id ?? null} />}

      {/* 6.5. CONTRACT STAGE — replaces the former "Log Outcome" concept:
          the deal's current stage plus its linked contract(s), rendered
          from the new `contracts` table. Handles zero/one/many contracts. */}
      {show("outcome") && (
      <Panel title={t("section_contract_stage")} subtitle={t("contract_stage_hint")}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <StatusPill tone="muted">
            {humanize(o.sales_stage ?? o.stage)}
            {o.sales_stage === "on_hold" && (o as { hold_from_stage?: string | null }).hold_from_stage
              ? ` · ${t("hold_kept_at")}: ${t(`sstage_${(o as { hold_from_stage?: string }).hold_from_stage}` as never)}`
              : ""}
          </StatusPill>
          {canManageContract ? (
            <button
              type="button"
              onClick={() => { setEditingContract(null); setContractDialogOpen(true); }}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              {t("contract_create")}
            </button>
          ) : null}
        </div>
        {contractsQ.data && contractsQ.data.length > 0 ? (
          <ul className="grid gap-2.5">
            {contractsQ.data.map((c) => {
              const responsible = (teamQ.data ?? []).find((m: any) => m.id === c.responsible_user_id);
              return (
                <li key={c.id} className="rounded-md border border-border/60 bg-surface p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {c.contract_name || c.contract_reference_number || t("section_contract_stage")}
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {c.client ?? o.client ?? "—"}
                      </div>
                    </div>
                    <StatusPill tone={c.stage === "active" || c.stage === "signed" ? "positive" : c.stage === "terminated" ? "danger" : "muted"}>
                      {t(`contract_stage_${c.stage}` as never)}
                    </StatusPill>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <DataField label={t("contract_reference")} value={c.contract_reference_number} />
                    <DataField label={t("contract_value")} value={formatCurrency(c.contract_value, lang, c.currency)} mono />
                    <DataField label={t("contract_start_date")} value={fmtDate(c.start_date, lang)} />
                    <DataField label={t("contract_end_date")} value={fmtDate(c.end_date, lang)} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {responsible ? <span>{t("contract_responsible")}: {responsible.full_name ?? responsible.email}</span> : null}
                    <AttachmentLink legacyUrl={c.document_url} className="inline-flex items-center gap-1 text-amber-light hover:underline">
                      <Paperclip className="h-3 w-3" /> {t("contract_document")}
                    </AttachmentLink>
                  </div>
                  {c.notes ? <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{c.notes}</p> : null}
                  {canManageContract ? (
                    <button
                      type="button"
                      onClick={() => { setEditingContract(c); setContractDialogOpen(true); }}
                      className="mt-2 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {t("contract_edit")}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState message={t("contract_none")} />
        )}
      </Panel>
      )}

      {/* 7. REASONING */}
      {show("decision") && (
      <Panel title={t("section_reasoning")}>
        <div className="grid gap-4">
          <DataField label={t("label_recommendation")} value={humanize(o.agent_recommendation)} />
          <div>
            <div className="text-xs tracking-[0.02em] text-muted-foreground">
              {t("label_reasoning")}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {o.agent_reasoning || "—"}
            </p>
          </div>
          {o.management_review_reason ? (
            <div>
              <div className="text-xs tracking-[0.02em] text-muted-foreground">
                Management review
              </div>
              <p className="mt-2 text-sm text-foreground">{o.management_review_reason}</p>
            </div>
          ) : null}
        </div>
      </Panel>
      )}

      {/* 7b. SCORING — Sprint 4 */}
      {show("decision") && (
      <Panel
        title={t("section_scoring")}
        action={
          canActOnScore ? (
            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  setScoring(true);
                  try {
                    await recomputeOpportunityScore(o.id);
                    toast.success(t("crm_saved"));
                    qc.invalidateQueries({ queryKey: ["opp", id] });
                  } catch (e) {
                    toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
                  } finally {
                    setScoring(false);
                  }
                }}
                disabled={scoring}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${scoring ? "animate-spin" : ""}`} />
                {t("score_recalculate")}
              </button>
              <button
                onClick={() => setOverrideOpen(true)}
                className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {t("score_override")}
              </button>
            </div>
          ) : undefined
        }
      >
        {o.scored_at == null ? (
          <EmptyState message={t("score_never_scored")} />
        ) : (
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              <DataField label={t("score_label")} value={<span className="num" data-tabular="true">{o.score}/100</span>} />
              <DataField
                label={t("score_tier_label")}
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <StatusPill tone={scoreTierTone(o.score_tier)}>{scoreTierLabel(o.score_tier)}</StatusPill>
                    {o.score_manual_override ? <StatusPill tone="attention">{t("score_overridden_badge")}</StatusPill> : null}
                  </span>
                }
              />
              <DataField label={t("score_confidence_label")} value={humanize(o.score_confidence)} />
              <DataField label={t("score_last_scored")} value={fmtDate(o.scored_at, lang)} />
            </div>

            {o.score_manual_override && o.score_override_reason ? (
              <DataField label={t("score_override_reason_label")} value={o.score_override_reason} />
            ) : null}

            <DataField label={t("score_recommended_action_label")} value={o.score_recommended_action} />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="text-xs tracking-[0.02em] text-muted-foreground">{t("score_missing_data_label")}</div>
                {o.score_missing_data && o.score_missing_data.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {o.score_missing_data.map((m: string) => <StatusPill key={m} tone="attention">{humanize(m)}</StatusPill>)}
                  </div>
                ) : (
                  <div className="mt-2 text-sm text-muted-foreground">{t("score_none")}</div>
                )}
              </div>
              <div>
                <div className="text-xs tracking-[0.02em] text-muted-foreground">{t("score_risk_flags_label")}</div>
                {o.score_risk_flags && o.score_risk_flags.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {o.score_risk_flags.map((r: string) => <StatusPill key={r} tone="danger">{humanize(r)}</StatusPill>)}
                  </div>
                ) : (
                  <div className="mt-2 text-sm text-muted-foreground">{t("score_none")}</div>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs tracking-[0.02em] text-muted-foreground">{t("score_reasons_label")}</div>
              {o.score_reasons && o.score_reasons.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {o.score_reasons.map((r: string) => <StatusPill key={r} tone="muted">{humanize(r)}</StatusPill>)}
                </div>
              ) : (
                <div className="mt-2 text-sm text-muted-foreground">{t("score_none")}</div>
              )}
            </div>
          </div>
        )}
      </Panel>
      )}

      {/* 7c'. PRICING FILE: state, missing items, the quotation (PR 4). No cost. */}
      {show("evidence") && <DealPricingCard opportunityId={o.id} />}

      {/* 7d. BAFO / COMMERCIAL DISCOUNT APPROVAL CHAIN */}
      {show("evidence") && <BafoPanel opportunityId={o.id} />}

      {/* 7c. RISK ASSESSMENT — review 81/82 item 8: item by item, decided one by one. */}
      {show("alert") && <DealRiskPanel opportunityId={o.id} extraData={(o.extra_data ?? null) as Record<string, unknown> | null} lang={lang} onChanged={invalidate} />}

      {/* 7e. OPPORTUNITY EVALUATION */}
      {(() => {
        const evalDisplay = evalResult ?? (evalOutputQ.data?.structured_output as any);
        return (evalError || evalDisplay) && (
        <Panel title="Opportunity Evaluation">
          {evalError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {evalError}
            </div>
          )}
          {evalDisplay && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {evalDisplay.overall_score != null && (
                  <span className="text-sm font-medium text-foreground">
                    Score: {evalDisplay.overall_score}/100
                  </span>
                )}
                {evalDisplay.qualification && (
                  <StatusPill
                    tone={
                      evalDisplay.qualification === "high"
                        ? "positive"
                        : evalDisplay.qualification === "medium"
                          ? "attention"
                          : "muted"
                    }
                  >
                    {humanize(evalDisplay.qualification)} qualification
                  </StatusPill>
                )}
                {evalDisplay.recommended_priority && (
                  <StatusPill tone={evalDisplay.recommended_priority === "critical" ? "danger" : "muted"}>
                    {humanize(evalDisplay.recommended_priority)} priority
                  </StatusPill>
                )}
                {/* null = the evaluation had no commercial signal to judge from; it is not 0%. */}
                <span className="text-xs text-muted-foreground">
                  Win likelihood:{" "}
                  {evalDisplay.win_likelihood != null
                    ? `${evalDisplay.win_likelihood}%`
                    : lang === "ar" ? "غير محدد" : "Not enough data"}
                </span>
              </div>

              {evalDisplay.rationale && (
                <p className="text-sm leading-relaxed text-foreground">{evalDisplay.rationale}</p>
              )}

              {evalDisplay.strengths && evalDisplay.strengths.length > 0 && (
                <div>
                  <div className="mb-2 text-xs tracking-[0.02em] text-muted-foreground">Strengths</div>
                  <ul className="space-y-1.5">
                    {evalDisplay.strengths.map((s: string, i: number) => (
                      <li key={i} className="rounded-md border border-won/20 bg-won/5 px-3 py-2 text-xs text-foreground">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {evalDisplay.risks && evalDisplay.risks.length > 0 && (
                <div>
                  <div className="mb-2 text-xs tracking-[0.02em] text-muted-foreground">Risks</div>
                  <ul className="space-y-1.5">
                    {evalDisplay.risks.map((r: string, i: number) => (
                      <li key={i} className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-foreground">
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {evalDisplay.missing_information && evalDisplay.missing_information.length > 0 && (
                <div>
                  <div className="mb-2 text-xs tracking-[0.02em] text-muted-foreground">Missing Information</div>
                  <div className="flex flex-wrap gap-1.5">
                    {evalDisplay.missing_information.map((m: string, i: number) => (
                      <StatusPill key={i} tone="attention">{m}</StatusPill>
                    ))}
                  </div>
                </div>
              )}

              {evalDisplay.recommended_next_actions && evalDisplay.recommended_next_actions.length > 0 && (
                <div>
                  <div className="mb-2 text-xs tracking-[0.02em] text-muted-foreground">Recommended Next Actions</div>
                  <ul className="space-y-1.5">
                    {evalDisplay.recommended_next_actions.map((a: string, i: number) => (
                      <li key={i} className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {evalDisplay.suggested_follow_up_date && (
                <DataField label="Suggested Follow-up" value={fmtDate(evalDisplay.suggested_follow_up_date, lang)} />
              )}

              <p className="text-xs text-muted-foreground leading-relaxed">
                {evalDisplay.disclaimer ?? "This evaluation is generated by AI and is intended as decision support only. Always validate with your own judgment before taking action."}
              </p>

              <AiOutputReviewBar
                opportunityId={o.id}
                output={evalOutputQ.data}
                canReview={canReview}
                busy={reviewingOutputId === evalOutputQ.data?.id}
                onDecide={handleReviewOutput}
              />
            </div>
          )}
        </Panel>
        );
      })()}

      {/* 7c1. SOURCE EMAIL — the info@ message this deal came from, when it did */}
      <SourceEmailPanel opportunityId={o.id} />

      {/* 7c2. CORRESPONDENCE — the deal's email and an on-demand AI summary (Outlook phase 3) */}
      <DealCorrespondencePanel opportunityId={o.id} />

      {/* 7d. Review 81/82 item 20: communication history is now part of the one
           connected timeline below (activities grouped under their stage). */}
      {/* 7e. FULL LIFECYCLE TIMELINE — Phase 5.
           It now carries the contact history too (activities). This is the
           whole story: intake, review, stage moves, approvals, tender lineage,
           award, contract and commercial handoff, projected from the tables
           that already record them rather than a duplicate history of its own. */}
      <OpportunityTimeline opportunityId={o.id} />

      {/* Evidence viewer */}
      <EvidenceViewer
        evidence={evidenceOpen}
        onClose={() => setEvidenceOpen(null)}
        t={t}
        lang={lang}
      />

      {/* --- Action dialogs --- */}
      {(() => {
        const channelOpts = [
          { value: "call", label: t("channel_call") },
          { value: "email", label: t("channel_email") },
          { value: "meeting", label: t("channel_meeting") },
          { value: "whatsapp", label: t("channel_whatsapp") },
          { value: "site_visit", label: t("channel_site_visit") },
          // Review 81/82 item 16: anything else (collecting a payment, ...), described in the notes.
          { value: "other", label: t("channel_other") },
        ];
        const cadenceOpts = (["A", "B", "C"] as const).map((x) => ({ value: x, label: `${lang === "ar" ? "الأولوية" : "Priority"} ${x}` }));
        // Review 81/82 items 3 and 17: who a request goes To, and who is copied.
        const approverOpts = (teamQ.data ?? []).filter(isAssignableTeamMember).filter((m: any) => m.id !== user?.id)
          .map((m: any) => ({ value: m.id, label: personLabel(m) || m.id.slice(0, 8) }));
        const lastTo = lastApproverQ.data ?? undefined;
        const ccFields: DialogField[] = approverOpts.map((m) => ({ key: `cc__${m.value}`, type: "checkbox", label: `CC: ${m.label}` }));
        const ccOf = (v: Record<string, string>) => Object.keys(v).filter((k) => k.startsWith("cc__") && v[k] === "true" && k.slice(4) !== v.to).map((k) => k.slice(4));
        const teamOpts = [
          { value: "__none__", label: t("field_unassigned") },
          // Name and sales code, so the person picking knows which Mohammed
          // they are handing the deal to.
          ...(teamQ.data ?? []).filter(isAssignableTeamMember).map((m) => ({
            value: m.id,
            label: personLabel(m) || m.id.slice(0, 8),
          })),
        ];
        const notesField: DialogField = {
          key: "notes",
          type: "textarea",
          label: t("field_notes"),
        };
        const tomorrow = addDays(riyadhDay(), 1);
        const currentOwner = o.owner_id ?? "__none__";

        return (
          <>
            <ActionDialog
              open={action === "review"}
              onOpenChange={(v) => !v && setAction(null)}
              title={t("dialog_review_title")}
              description={t("dialog_review_desc")}
              submitLabel={t("action_request_review")}
              fields={[
                { key: "to", type: "select", label: lang === "ar" ? "إلى" : "To", required: true, options: approverOpts, defaultValue: lastTo },
                ...ccFields,
                { ...notesField, required: true },
              ]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    requestReview({
                      opportunityId: id,
                      approvalType: "management_review",
                      recommendation: "management_review",
                      notes: v.notes,
                      assignedApprover: v.to || null,
                      cc: ccOf(v),
                    }),
                  "toast_review_ok",
                )
              }
            />
            <ActionDialog
              open={action === "approve"}
              onOpenChange={(v) => !v && setAction(null)}
              title={t("dialog_approve_title")}
              description={t("dialog_approve_desc")}
              submitLabel={t("action_approve_to_quote")}
              fields={[
                { key: "to", type: "select", label: lang === "ar" ? "يُعتمد لـ (للمتابعة)" : "Approved for (follows up)", required: true, options: approverOpts, defaultValue: lastTo },
                notesField,
              ]}
              onSubmit={(v) =>
                runSafe(
                  async () => {
                    await requestReview({
                      opportunityId: id,
                      approvalType: "quotation",
                      recommendation: "proceed",
                      notes: v.notes,
                      assignedApprover: v.to || null,
                    });
                    await updateOpportunityStage({
                      opportunityId: id,
                      stage: "quotation",
                      notes: v.notes,
                    });
                  },
                  "toast_approve_ok",
                )
              }
            />
            <ActionDialog
              open={action === "schedule"}
              onOpenChange={(v) => !v && setAction(null)}
              title={t("dialog_schedule_title")}
              description={t("dialog_schedule_desc")}
              submitLabel={t("action_schedule")}
              fields={[
                { key: "due", type: "date", label: t("field_due_date"), required: true, defaultValue: tomorrow },
                { key: "owner", type: "select", label: t("field_owner"), options: teamOpts, defaultValue: currentOwner },
                { key: "channel", type: "select", label: t("field_channel"), options: channelOpts, defaultValue: "call" },
                { key: "cadence", type: "select", label: t("field_cadence"), options: cadenceOpts, defaultValue: o.tier ?? "B" },
                // Group 5: a reminder can repeat; completing it schedules the next one.
                { key: "repeat", type: "select", label: lang === "ar" ? "التكرار" : "Repeat", options: recurrenceOptions(lang), defaultValue: "none" },
                notesField,
              ]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    scheduleFollowUp({
                      opportunityId: id,
                      dueDate: v.due,
                      channel: v.channel || undefined,
                      cadenceTier: (v.cadence as "A" | "B" | "C") || "B",
                      notes: v.notes,
                      ownerId: v.owner === "__none__" ? null : v.owner,
                      recurrence: isRecurrence(v.repeat) ? v.repeat : "none",
                    }),
                  "toast_schedule_ok",
                  // Jump straight to the Follow-up filter so the new entry is
                  // guaranteed visible — "Add Follow-up" lives in the Alert
                  // panel, but the display panel is gated by a different
                  // filter category (2026-08-03 feedback).
                  () => setFilter("follow_up"),
                )
              }
            />
            <ActionDialog
              open={action === "assign"}
              onOpenChange={(v) => !v && setAction(null)}
              title={t("dialog_assign_title")}
              description={t("dialog_assign_desc")}
              submitLabel={t("action_assign")}
              fields={[
                { key: "owner", type: "select", label: t("field_owner"), options: teamOpts, defaultValue: currentOwner, required: true },
                notesField,
              ]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    assignOwner({
                      opportunityId: id,
                      ownerId: v.owner === "__none__" ? null : v.owner,
                      notes: v.notes,
                    }),
                  "toast_assign_ok",
                )
              }
            />
            <ActionDialog
              open={action === "escalate"}
              onOpenChange={(v) => !v && setAction(null)}
              title={t("dialog_escalate_title")}
              description={t("dialog_escalate_desc")}
              submitLabel={t("action_escalate")}
              destructive
              fields={[{ key: "reason", type: "textarea", label: t("field_reason"), required: true }]}
              onSubmit={(v) =>
                runSafe(
                  () => escalateOpportunity({ opportunityId: id, reason: v.reason }),
                  "toast_escalate_ok",
                )
              }
            />
            <ActionDialog
              recordId={editingContract?.id}
              open={contractDialogOpen}
              onOpenChange={(v) => { setContractDialogOpen(v); if (!v) setEditingContract(null); }}
              title={editingContract ? t("contract_edit") : t("contract_create")}
              submitLabel={editingContract ? t("action_save") : t("contract_create")}
              fields={[
                { key: "contractName", type: "text", label: t("contract_name"), defaultValue: editingContract?.contract_name ?? "" },
                { key: "contractReferenceNumber", type: "text", label: t("contract_reference"), defaultValue: editingContract?.contract_reference_number ?? "" },
                {
                  key: "stage", type: "select", label: t("section_contract_stage"),
                  defaultValue: editingContract?.stage ?? "draft",
                  options: (["draft", "sent_for_signature", "signed", "active", "completed", "terminated"] as const).map((s) => ({
                    value: s, label: t(`contract_stage_${s}` as never),
                  })),
                },
                { key: "client", type: "text", label: t("contract_client"), defaultValue: editingContract?.client ?? o.client ?? "" },
                { key: "contractValue", type: "text", label: t("contract_value"), defaultValue: editingContract?.contract_value != null ? String(editingContract.contract_value) : "" },
                { key: "currency", type: "text", label: t("contract_currency"), defaultValue: editingContract?.currency ?? o.currency ?? "SAR" },
                { key: "startDate", type: "date", label: t("contract_start_date"), defaultValue: editingContract?.start_date ?? "" },
                { key: "endDate", type: "date", label: t("contract_end_date"), defaultValue: editingContract?.end_date ?? "" },
                { key: "responsibleUserId", type: "select", label: t("contract_responsible"), defaultValue: editingContract?.responsible_user_id ?? "", options: teamOpts },
                { key: "documentUrl", type: "file", label: t("contract_document"), folder: "contracts" },
                { key: "notes", type: "textarea", label: t("contract_notes"), defaultValue: editingContract?.notes ?? "" },
              ]}
              onSubmit={handleSaveContract}
            />
            <ActionDialog
              recordId={completeId}
              open={!!completeId}
              onOpenChange={(v) => !v && setCompleteId(null)}
              title={t("dialog_complete_title")}
              description={t("dialog_complete_desc")}
              submitLabel={t("action_complete")}
              fields={[{ key: "outcome", type: "textarea", label: t("field_outcome"), required: true }]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    completeFollowUp({
                      followUpId: completeId!,
                      opportunityId: id,
                      outcome: v.outcome,
                    }),
                  "toast_complete_ok",
                )
              }
            />
            <ActionDialog
              recordId={rescheduleId}
              open={!!rescheduleId}
              onOpenChange={(v) => !v && setRescheduleId(null)}
              title={t("dialog_reschedule_title")}
              description={t("dialog_reschedule_desc")}
              submitLabel={t("action_reschedule")}
              fields={[
                { key: "due", type: "date", label: t("field_due_date"), required: true, defaultValue: tomorrow },
                notesField,
              ]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    rescheduleFollowUp({
                      followUpId: rescheduleId!,
                      opportunityId: id,
                      dueDate: v.due,
                      notes: v.notes,
                    }),
                  "toast_reschedule_ok",
                )
              }
            />
            <ActionDialog
              recordId={decideFor?.id}
              open={!!decideFor}
              onOpenChange={(v) => !v && setDecideFor(null)}
              title={
                decideFor?.kind === "approved"
                  ? t("dialog_approve_title")
                  : t("dialog_return_title")
              }
              description={
                decideFor?.kind === "approved"
                  ? t("dialog_approve_desc")
                  : t("dialog_return_desc")
              }
              submitLabel={
                decideFor?.kind === "approved" ? t("action_approve") : t("action_return")
              }
              destructive={decideFor?.kind === "returned"}
              fields={[
                {
                  key: "notes",
                  type: "textarea",
                  label: t("field_notes"),
                  required: decideFor?.kind === "returned",
                },
              ]}
              onSubmit={(v) =>
                runSafe(
                  () =>
                    decideApproval({
                      approvalId: decideFor!.id,
                      opportunityId: id,
                      decision: decideFor!.kind,
                      notes: v.notes,
                    }),
                  decideFor?.kind === "approved" ? "toast_approve_ok" : "toast_return_ok",
                )
              }
            />
          </>
        );
      })()}

      <ActionDialog
        open={overrideOpen}
        onOpenChange={setOverrideOpen}
        title={t("score_override")}
        submitLabel={t("score_override")}
        fields={[
          {
            key: "tier",
            type: "select",
            label: t("score_tier_label"),
            required: true,
            defaultValue: o.score_tier ?? "",
            options: [
              { value: "A", label: "A" },
              { value: "B", label: "B" },
              { value: "C", label: "C" },
              { value: "not_qualified", label: t("score_not_qualified") },
            ],
          },
          { key: "reason", type: "textarea", label: t("score_override_reason_label"), required: true },
        ]}
        onSubmit={async (v) => {
          try {
            await overrideOpportunityScore({ opportunityId: o.id, tier: v.tier as OpportunityScoreTier, reason: v.reason });
            toast.success(t("crm_saved"));
            qc.invalidateQueries({ queryKey: ["opp", id] });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
        }}
      />
    </div>
  );
}

function ActionButton({
  children,
  primary,
  onClick,
}: {
  children: React.ReactNode;
  primary?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "inline-flex min-h-9 min-w-[11.5rem] justify-center items-center rounded-md border px-3 py-1.5 text-xs font-medium transition-colors " +
        (primary
          ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
          : "border-border bg-surface text-foreground hover:bg-muted")
      }
    >
      {children}
    </button>
  );
}

type DealTab = "summary" | "activity" | "quotes" | "contract";
const DEAL_TABS: { key: DealTab; en: string; ar: string; sections: TimelineFilter[] }[] = [
  { key: "summary", en: "Summary", ar: "الملخص", sections: ["alert", "assignment", "decision"] },
  { key: "activity", en: "Activity", ar: "النشاط", sections: ["follow_up"] },
  { key: "quotes", en: "Quotations", ar: "العروض", sections: ["evidence"] },
  { key: "contract", en: "Handover", ar: "التسليم", sections: ["outcome"] },
];

function DealTabBar({ value, onChange, lang }: { value: DealTab; onChange: (v: DealTab) => void; lang: Lang }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-border">
      {DEAL_TABS.map((d) => {
        const active = value === d.key;
        return (
          <button
            key={d.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(d.key)}
            className={
              "-mb-px min-h-10 border-b-2 px-4 text-sm font-medium transition-colors " +
              (active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")
            }
          >
            {lang === "ar" ? d.ar : d.en}
          </button>
        );
      })}
    </div>
  );
}

function EvidenceViewer({
  evidence,
  onClose,
  t,
  lang,
}: {
  evidence: any | null;
  onClose: () => void;
  t: (k: any) => string;
  lang: Lang;
}) {
  if (!evidence) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg rounded-xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-border/70 px-5 py-4">
          <div className="text-xs tracking-[0.02em] text-muted-foreground">
            {t("evidence_viewer_title")}
          </div>
          <div className="mt-1 text-sm font-medium text-foreground">
            {evidence.source_title || humanize(evidence.source_type)}
          </div>
        </div>
        <div className="grid gap-3 px-5 py-4 text-sm">
          <DataField label={t("label_source")} value={humanize(evidence.source_type)} />
          <DataField label={t("label_date")} value={fmtDate(evidence.source_date, lang)} />
          {evidence.confidence_level ? (
            <DataField
              label={t("label_confidence")}
              value={humanize(evidence.confidence_level)}
            />
          ) : null}
          {evidence.extracted_summary ? (
            <div>
              <div className="text-xs tracking-[0.02em] text-muted-foreground">
                {lang === "ar" ? "الملخص" : "Summary"}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {evidence.extracted_summary}
              </p>
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border/70 px-5 py-3">
          {evidence.vault_path || evidence.source_url ? (
            <AttachmentLink
              storagePath={evidence.vault_path}
              legacyUrl={evidence.source_url}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-xs text-amber-light hover:bg-amber/20"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("evidence_open_source")}
            </AttachmentLink>
          ) : (
            <span className="text-xs text-muted-foreground">{t("evidence_no_url")}</span>
          )}
          <button
            onClick={onClose}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-foreground hover:bg-muted"
          >
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
