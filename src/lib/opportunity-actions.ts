import { supabase } from "@/integrations/supabase/client";
import { callBackend } from "@/lib/backend";
import { scoreOpportunity, type OpportunityScoreResult, type OpportunityScoreTier } from "@/lib/opportunity-scoring";
import { createFlag, resolveFlag, ACTIVE_FLAG_STATUSES, type RiskFlag } from "@/lib/workflow-actions";
import type { Recurrence } from "@/lib/follow-up-recurrence";
import { getLocalUser } from "@/lib/auth-user";

type Uuid = string;

async function currentUserId(): Promise<Uuid | null> {
  const { data } = await getLocalUser();
  return data.user?.id ?? null;
}

async function audit(
  action: string,
  entityType: string,
  entityId: Uuid,
  before?: unknown,
  after?: unknown,
) {
  const actor = await currentUserId();
  await supabase.from("audit_log").insert({
    actor_id: actor,
    actor_type: "user",
    action,
    entity_type: entityType,
    entity_id: entityId,
    before_value: (before ?? null) as never,
    after_value: (after ?? null) as never,
  });
}

/* ---------------- Approvals ---------------- */

export async function requestReview(input: {
  opportunityId: Uuid;
  approvalType: string; // e.g. "quotation", "management_review", "exception"
  recommendation?: "proceed" | "management_review" | "do_not_quote" | null;
  notes?: string;
  /** Review 81/82: who the request goes To, and who is copied (notified by the DB trigger). */
  assignedApprover?: Uuid | null;
  cc?: Uuid[];
}) {
  const requested_by = await currentUserId();
  const { data, error } = await supabase
    .from("approvals")
    .insert({
      related_opportunity_id: input.opportunityId,
      approval_type: input.approvalType,
      status: "pending",
      recommendation: input.recommendation ?? null,
      decision_notes: input.notes ?? null,
      requested_by,
      assigned_approver: input.assignedApprover ?? null,
      ...(input.cc?.length ? { requested_payload: { cc: input.cc } } : {}),
    })
    .select()
    .single();
  if (error) throw error;
  await audit("approval.requested", "opportunity", input.opportunityId, null, data);
  return data;
}

// Routed through the backend layer — approval decisions are a sensitive
// commercial action enforced server-side (manager-only + audit).
export async function decideApproval(input: {
  approvalId: Uuid;
  opportunityId: Uuid;
  decision: "approved" | "returned" | "escalated";
  notes?: string;
}) {
  const res = await callBackend<{ approval: unknown }>("decide_approval", {
    approvalId: input.approvalId,
    decision: input.decision,
    notes: input.notes ?? null,
  });
  return res.approval;
}

/* ---------------- Follow-ups ---------------- */

export async function scheduleFollowUp(input: {
  /** A follow-up is about a deal, or (group 5) about a client company. */
  opportunityId?: Uuid | null;
  companyId?: Uuid | null;
  dueDate: string; // YYYY-MM-DD
  channel?: string;
  cadenceTier?: "A" | "B" | "C";
  notes?: string;
  ownerId?: Uuid | null; // null = unassigned, undefined = self-assign
  /** Completing a repeating follow-up schedules the next one (in the database). */
  recurrence?: Recurrence;
}) {
  let owner_id: Uuid | null;
  if (input.ownerId === undefined) owner_id = await currentUserId();
  else owner_id = input.ownerId;
  const { data, error } = await supabase
    .from("follow_ups")
    .insert({
      opportunity_id: input.opportunityId ?? null,
      company_id: input.companyId ?? null,
      due_date: input.dueDate,
      channel: input.channel ?? null,
      cadence_tier: input.cadenceTier ?? "B",
      status: "scheduled",
      notes: input.notes ?? null,
      owner_id,
      recurrence: input.recurrence ?? "none",
    })
    .select()
    .single();
  if (error) throw error;
  await audit("follow_up.scheduled", ...followUpSubject(data), null, data);
  return data;
}

/** Where a follow-up's audit rows are filed: its deal, else its client. */
function followUpSubject(row: { opportunity_id: Uuid | null; company_id: Uuid | null }): [string, Uuid] {
  return row.opportunity_id ? ["opportunity", row.opportunity_id] : ["company", row.company_id as Uuid];
}

export async function rescheduleFollowUp(input: {
  followUpId: Uuid;
  opportunityId: Uuid | null;
  dueDate: string;
  notes?: string;
}) {
  const { data: before } = await supabase
    .from("follow_ups")
    .select("*")
    .eq("id", input.followUpId)
    .maybeSingle();
  const { data, error } = await supabase
    .from("follow_ups")
    .update({
      due_date: input.dueDate,
      status: "scheduled",
      notes: input.notes ?? undefined,
    })
    .eq("id", input.followUpId)
    .select()
    .single();
  if (error) throw error;
  await audit(
    "follow_up.rescheduled",
    ...followUpSubject(data),
    before ? { due_date: before.due_date, notes: before.notes } : null,
    { due_date: data.due_date, notes: data.notes },
  );
  return data;
}

export async function completeFollowUp(input: {
  followUpId: Uuid;
  opportunityId: Uuid | null;
  outcome: string;
}) {
  const { data, error } = await supabase
    .from("follow_ups")
    .update({
      status: "completed",
      last_contact_at: new Date().toISOString(),
      notes: input.outcome,
    })
    .eq("id", input.followUpId)
    .select()
    .single();
  if (error) throw error;
  await audit(
    "follow_up.outcome_logged",
    ...followUpSubject(data),
    null,
    { outcome: input.outcome, completed_at: data.last_contact_at },
  );
  return data;
}

/**
 * Close a follow-up the way the sales team reports it (Omar's CRM review,
 * 2026-11-18): what happened, the result, and the next step with its date. The
 * next step becomes the next follow-up and the deal's next action, so opening
 * the deal shows the last contact's result, not just "followed up".
 */
export const FOLLOW_UP_RESULTS = [
  { value: "reached", en: "Spoke / replied", ar: "تم التواصل / رد" },
  { value: "no_answer", en: "No answer", ar: "لم يرد" },
  { value: "sent", en: "Sent quotation / email", ar: "أُرسل العرض أو البريد" },
  { value: "meeting", en: "Meeting / visit held", ar: "تم اجتماع أو زيارة" },
  { value: "awaiting", en: "Awaiting client decision", ar: "بانتظار قرار العميل" },
] as const;

export async function closeOutFollowUp(input: {
  followUpId: Uuid;
  opportunityId: Uuid | null;
  result: string;
  resultLabel: string;
  outcome?: string;
  nextAction: string;
  nextDate: string;
}) {
  const done = await completeFollowUp({
    followUpId: input.followUpId,
    opportunityId: input.opportunityId,
    outcome: input.outcome?.trim() ? `${input.resultLabel} — ${input.outcome.trim()}` : input.resultLabel,
  });
  await scheduleFollowUp({
    opportunityId: input.opportunityId,
    companyId: input.opportunityId ? null : done.company_id,
    dueDate: input.nextDate,
    channel: done.channel ?? undefined,
    notes: input.nextAction,
  });
  if (input.opportunityId) {
    const { error } = await supabase
      .from("opportunities")
      .update({ next_action: input.nextAction, next_action_due: input.nextDate, last_activity_at: new Date().toISOString() })
      .eq("id", input.opportunityId);
    if (error) throw error;
  }
  return done;
}

/* ---------------- Opportunity ownership / stage ---------------- */

// Owner assignment is a sensitive commercial action — enforced server-side
// (manager-only + audit). The DB also blocks a direct client owner change.
export async function assignOwner(input: {
  opportunityId: Uuid;
  ownerId: Uuid | null;
  notes?: string;
}) {
  return await callBackend("assign_owner", {
    opportunityId: input.opportunityId,
    ownerId: input.ownerId,
    notes: input.notes ?? null,
  });
}

export async function escalateOpportunity(input: {
  opportunityId: Uuid;
  reason: string;
}) {
  const { data, error } = await supabase
    .from("opportunities")
    .update({ management_review_reason: input.reason })
    .eq("id", input.opportunityId)
    .select()
    .single();
  if (error) throw error;
  const requested_by = await currentUserId();
  await supabase.from("approvals").insert({
    related_opportunity_id: input.opportunityId,
    approval_type: "escalation",
    status: "escalated",
    recommendation: "management_review",
    decision_notes: input.reason,
    requested_by,
  });
  await audit("opportunity.escalated", "opportunity", input.opportunityId, null, {
    reason: input.reason,
  });
  return data;
}

// Stage changes go through the backend. Commercial stages (won/lost/archived)
// are manager-gated server-side; the DB blocks a direct client commercial write.
export async function updateOpportunityStage(input: {
  opportunityId: Uuid;
  stage:
    | "discovery"
    | "qualification"
    | "preparation"
    | "quotation"
    | "follow_up"
    | "won"
    | "lost"
    | "archived";
  notes?: string;
}) {
  return await callBackend("update_opportunity_stage", {
    opportunityId: input.opportunityId,
    stage: input.stage,
    notes: input.notes ?? null,
  });
}

/* ---------------- Scoring (Sprint 4) ---------------- */
// Direct RLS-gated writes (owner or manager, same as any other opportunity
// edit) rather than a backend call: scoring is advisory/informational, not a
// commercial-decision gate like stage or owner changes. Every write — auto
// or override — is still audited.

// Marks flags this feature created, so re-scoring can resolve/refresh them
// without touching flags a human raised by hand.
const SCORE_FLAG_MARKER = "[auto-score]";

async function syncScoreFlags(opportunityId: Uuid, result: OpportunityScoreResult) {
  const { data: existing } = await supabase
    .from("opportunity_flags")
    .select("id, flag_kind, reason")
    .eq("linked_record_type", "opportunity")
    .eq("linked_record_id", opportunityId)
    .in("status", ACTIVE_FLAG_STATUSES);

  const scorerActionFlag = (existing ?? []).find((f) => f.flag_kind === "action_required" && f.reason?.startsWith(SCORE_FLAG_MARKER));
  const scorerRiskFlag = (existing ?? []).find((f) => f.flag_kind === "risk" && f.reason?.startsWith(SCORE_FLAG_MARKER));

  // Missing data feeds the action queue (opportunity_flags), per the Sprint 4
  // rule — surfaced in the Sprint 5 Sales Action Queue as queue_action_type
  // 'missing_data', system-generated (ai_generated) with the engine's own
  // recommended next action carried through.
  if (result.missing_data.length > 0) {
    if (!scorerActionFlag) {
      await createFlag({
        linkedRecordType: "opportunity",
        linkedRecordId: opportunityId,
        kind: "action_required",
        actionType: "technical_review_required",
        queueActionType: "missing_data",
        recommendedAction: result.recommended_next_action,
        aiGenerated: true,
        reason: `${SCORE_FLAG_MARKER} Missing: ${result.missing_data.join(", ")}`,
      });
    }
  } else if (scorerActionFlag) {
    await resolveFlag(scorerActionFlag.id);
  }

  if (result.risk_flags.length > 0) {
    if (!scorerRiskFlag) {
      const topRisk = result.risk_flags[0] as RiskFlag;
      await createFlag({
        linkedRecordType: "opportunity",
        linkedRecordId: opportunityId,
        kind: "risk",
        riskFlag: topRisk,
        queueActionType: topRisk === "follow_up_overdue" ? "follow_up_overdue" : undefined,
        recommendedAction: result.recommended_next_action,
        aiGenerated: true,
        reason: `${SCORE_FLAG_MARKER} Risks: ${result.risk_flags.join(", ")}`,
      });
    }
  } else if (scorerRiskFlag) {
    await resolveFlag(scorerRiskFlag.id);
  }
}

export async function recomputeOpportunityScore(opportunityId: Uuid) {
  const { data: o, error } = await supabase.from("opportunities").select("*").eq("id", opportunityId).single();
  if (error) throw error;

  const result = scoreOpportunity(o);
  const uid = await currentUserId();
  const patch = {
    score: result.score,
    score_tier: result.tier,
    score_confidence: result.confidence,
    score_missing_data: result.missing_data,
    score_reasons: result.reasons,
    score_risk_flags: result.risk_flags,
    score_recommended_action: result.recommended_next_action,
    score_manual_override: false,
    score_override_reason: null,
    scored_at: new Date().toISOString(),
    scored_by: uid,
  };
  const { data, error: updErr } = await supabase.from("opportunities").update(patch).eq("id", opportunityId).select().single();
  if (updErr) throw updErr;
  await audit("opportunity.scored", "opportunity", opportunityId, null, patch);

  await syncScoreFlags(opportunityId, result);

  return { opportunity: data, result };
}

// Manual override — requires a reason and is always audited (enforced here
// as well as by the UI's required field, in case this is ever called from
// somewhere that skips the dialog).
export async function overrideOpportunityScore(input: {
  opportunityId: Uuid;
  tier: OpportunityScoreTier;
  reason: string;
}) {
  if (!input.reason || !input.reason.trim()) {
    throw new Error("An override reason is required.");
  }
  const { data: before } = await supabase
    .from("opportunities")
    .select("score_tier, score_manual_override, score_override_reason")
    .eq("id", input.opportunityId)
    .maybeSingle();
  const { data, error } = await supabase
    .from("opportunities")
    .update({
      score_tier: input.tier,
      score_manual_override: true,
      score_override_reason: input.reason,
    })
    .eq("id", input.opportunityId)
    .select()
    .single();
  if (error) throw error;
  await audit("opportunity.score_overridden", "opportunity", input.opportunityId, before, {
    score_tier: input.tier,
    reason: input.reason,
  });
  return data;
}

/* ---------------- Team lookup ---------------- */

export async function listTeamMembers() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, sales_code, status, is_display_account, vendor_id")
    .is("vendor_id", null) // supplier accounts are not team members
    .order("full_name", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return data ?? [];
}

/* ---------------- Milestone checklist (Phase 4) ---------------- */
// A fixed 7-item evidence checklist, independent of sales_stage — see
// 20260726130000_opportunity_milestone_checklist.sql's header comment for
// why this is not a stage replacement.

export type OpportunityMilestone =
  | "rfq_received" | "quotation_sent" | "meeting_with_management"
  | "bafo_request" | "discount_sent" | "final_negotiation" | "received_contract"
  | "verbally_awarded";

export const OPPORTUNITY_MILESTONES: OpportunityMilestone[] = [
  "rfq_received", "quotation_sent", "meeting_with_management",
  "bafo_request", "discount_sent", "final_negotiation", "received_contract",
  "verbally_awarded",
];

export async function setOpportunityMilestone(input: {
  opportunityId: Uuid;
  milestone: OpportunityMilestone;
  completed: boolean;
}) {
  const uid = await currentUserId();
  const { data, error } = await supabase
    .from("opportunity_milestones")
    .upsert(
      {
        opportunity_id: input.opportunityId,
        milestone: input.milestone,
        completed_at: input.completed ? new Date().toISOString() : null,
        completed_by: input.completed ? uid : null,
      },
      { onConflict: "opportunity_id,milestone" },
    )
    .select()
    .single();
  if (error) throw error;
  await audit("opportunity.milestone_set", "opportunity", input.opportunityId, null, {
    milestone: input.milestone,
    completed: input.completed,
  });
  return data;
}

export async function updateOpportunityTechnicalNotes(opportunityId: Uuid, notes: string) {
  const { data, error } = await supabase
    .from("opportunities")
    .update({ technical_notes: notes || null })
    .eq("id", opportunityId)
    .select()
    .single();
  if (error) throw error;
  await audit("opportunity.technical_notes_updated", "opportunity", opportunityId, null, { technical_notes: notes });
  return data;
}
