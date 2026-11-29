import type { HandlerModule, SalesOsContext } from "../contracts.ts";
import {
  json,
  err,
  canApproveCommercialAction,
  canAssignOwner,
  canAssignUnownedOpportunity,
  canChangeCommercialStage,
  canManageSalesPipeline,
  evaluateConversion,
  reviewFromRecord,
  persistConversionReview,
  SALES_GATED,
  STAGE_APPROVAL,
  TENDER_TRANSITIONS,
  logTransition,
  missing,
  validateSalesStage,
  applySalesStage,
} from "../shared.ts";

async function close_quotation(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  const quotationId = String(payload.quotationId ?? "");
  const status = String(payload.status ?? "");
  const reason = (payload.reason as string) ?? "";
  if (!quotationId) return err("quotationId is required");
  if (status !== "won" && status !== "lost") return err("status must be won or lost");
  if (!reason.trim()) return err("A win/loss reason is required to close a quotation");

  const svc = ctx.svc;
  const { data: quote, error: qErr } = await svc
    .from("quotations")
    .select("id, owner_id, related_opportunity_id, status")
    .eq("id", quotationId)
    .single();
  if (qErr || !quote) return err("Quotation not found", 404);

  const isOwner = quote.owner_id === caller.userId;
  if (!isOwner && !canApproveCommercialAction(caller.roles)) {
    return err("Only the owner or a commercial manager can close this quotation", 403);
  }

  const { data, error } = await svc
    .from("quotations")
    .update({ status, win_loss_reason: reason })
    .eq("id", quotationId)
    .select()
    .single();
  if (error) return err(error.message, 400);
  await auditLog(
    svc,
    caller.userId,
    "quotation.status_changed",
    "quotation",
    quotationId,
    {
      status,
      reason,
    },
    caller.roles,
  );

  if (quote.related_opportunity_id) {
    await svc
      .from("opportunities")
      .update({ stage: status })
      .eq("id", quote.related_opportunity_id);
    await auditLog(
      svc,
      caller.userId,
      "opportunity.stage_changed",
      "opportunity",
      quote.related_opportunity_id,
      { stage: status, notes: `Auto-synced from quotation ${status}` },
      caller.roles,
    );
  }
  return json({ ok: true, quotation: data });
}

// Human-gated lead conversion (only from scored / human_review).

async function convert_lead(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller } = ctx;
  if (!canManageSalesPipeline(caller.roles)) return err("Sales pipeline role required", 403);
  const leadId = String(payload.leadId ?? "");
  if (!leadId) return err("leadId is required");
  const { data: opportunity, error } = await ctx.asCaller.rpc("convert_lead_atomic", { _lead_id: leadId });
  if (error) return err(error.message, error.code === "42501" ? 403 : 409);
  return json({ ok: true, opportunity });
}

// Reassign an account owner — managers only.

async function change_account_owner(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  if (!canAssignOwner(caller.roles)) return err("Owner assignment authority required", 403);
  const companyId = String(payload.companyId ?? "");
  if (!companyId) return err("companyId is required");
  const newOwnerId = (payload.newOwnerId as string) || null;
  const svc = ctx.svc;
  const { data, error } = await svc
    .from("companies")
    .update({ account_owner_id: newOwnerId })
    .eq("id", companyId)
    .select()
    .single();
  if (error) return err(error.message, 400);
  await auditLog(
    svc,
    caller.userId,
    "company.owner_changed",
    "company",
    companyId,
    {
      account_owner_id: newOwnerId,
    },
    caller.roles,
  );
  return json({ ok: true, company: data });
}

// Assign an opportunity owner directly — commercial managers only.

async function assign_owner(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  const opportunityId = String(payload.opportunityId ?? "");
  if (!opportunityId) return err("opportunityId is required");
  const newOwnerId = (payload.ownerId as string) || (payload.newOwnerId as string) || null;
  const svc = ctx.svc;

  // Who currently holds it decides who may move it. Taking a deal from a named
  // salesperson is a commercial decision; picking up one that belongs to nobody
  // is housekeeping, and a BD manager may do it.
  const { data: current, error: readErr } = await svc
    .from("opportunities")
    .select("owner_id")
    .eq("id", opportunityId)
    .single();
  if (readErr || !current) return err("Opportunity not found", 404);

  const allowed = current.owner_id
    ? canAssignOwner(caller.roles)
    : canAssignOwner(caller.roles) || canAssignUnownedOpportunity(caller.roles);
  if (!allowed) {
    return err(
      current.owner_id
        ? "Reassigning an owned opportunity requires commercial authority"
        : "Owner assignment authority required",
      403,
    );
  }

  const { error } = await svc
    .from("opportunities")
    .update({ owner_id: newOwnerId })
    .eq("id", opportunityId);
  if (error) return err(error.message, 400);
  await auditLog(
    svc,
    caller.userId,
    "opportunity.assigned",
    "opportunity",
    opportunityId,
    {
      owner_id: newOwnerId,
      notes: (payload.notes as string) ?? null,
    },
    caller.roles,
  );
  return json({ ok: true, owner_id: newOwnerId });
}


async function update_opportunity_stage(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  const opportunityId = String(payload.opportunityId ?? "");
  const stage = String(payload.stage ?? "");
  if (!opportunityId || !stage) return err("opportunityId and stage are required");
  const COMMERCIAL_STAGES = new Set(["won", "lost", "archived"]);
  const svc = ctx.svc;
  const { data: opp, error: oErr } = await svc
    .from("opportunities")
    .select("stage, owner_id")
    .eq("id", opportunityId)
    .single();
  if (oErr || !opp) return err("Opportunity not found", 404);

  if (COMMERCIAL_STAGES.has(stage)) {
    if (!canChangeCommercialStage(caller.roles)) {
      return err("Commercial stage changes require a manager or an approval", 403);
    }
  } else {
    const isOwner = opp.owner_id === caller.userId;
    if (!isOwner && !canManageSalesPipeline(caller.roles)) {
      return err("Only the owner or a sales manager can change the stage", 403);
    }
  }
  const { error } = await svc.from("opportunities").update({ stage }).eq("id", opportunityId);
  if (error) return err(error.message, 400);
  await logTransition(
    svc,
    "opportunity",
    opportunityId,
    opp.stage ?? null,
    stage,
    caller.userId,
    (payload.notes as string) ?? null,
  );
  await auditLog(
    svc,
    caller.userId,
    "opportunity.stage_changed",
    "opportunity",
    opportunityId,
    { stage },
    caller.roles,
  );
  return json({ ok: true, stage });
}

// A pipeline operator REQUESTS a commercial stage change (approval-gated).

async function convert_rfq_to_jih(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  if (!canManageSalesPipeline(caller.roles)) return err("Sales pipeline role required", 403);
  const rfqId = String(payload.rfqId ?? "");
  if (!rfqId) return err("rfqId is required");
  const svc = ctx.svc;
  const { data: rfq, error: rErr } = await svc.from("rfqs").select("*").eq("id", rfqId).single();
  if (rErr || !rfq) return err("RFQ not found", 404);
  // Requirements for RFQ_RECEIVED -> JIH.
  const miss = missing(rfq as Record<string, unknown>, [
    "project_id",
    "company_id",
    "sales_owner_id",
  ]);
  const fields = (payload.fields as Record<string, unknown>) ?? {};
  const signage = fields.signage_relevant ?? rfq.estimated_value;
  if (miss.length) return err(`Missing before JIH: ${miss.join(", ")}`, 409);
  if (!signage && !fields.value_pending)
    return err("Estimated value or 'pending verification' is required", 409);
  if (!fields.next_action || !fields.follow_up_date)
    return err("Next action and follow-up date are required", 409);

  // PHC conversion rules (shared engine with tenders).
  const review = reviewFromRecord(
    rfq as Record<string, unknown>,
    (payload.review as Record<string, unknown>) ?? {},
    !!rfq.company_id,
  );
  await persistConversionReview(svc, "rfqs", rfqId, review);
  const decision = evaluateConversion(review);
  if (decision.blocked.length) {
    await auditLog(
      svc,
      caller.userId,
      "rfq.conversion_blocked",
      "rfq",
      rfqId,
      { reasons: decision.blocked },
      caller.roles,
    );
    return err(`Conversion blocked: ${decision.blocked.join(", ")}`, 409, {
      reasons: decision.blocked,
    });
  }
  if (decision.requiresException) {
    const exId = (rfq.below_300k_exception_approval_id as string | null) ?? null;
    let exApproved = false;
    if (exId) {
      const { data: ex } = await svc.from("approvals").select("status").eq("id", exId).single();
      exApproved = ex?.status === "approved";
    }
    if (!exApproved) {
      const { data: exAppr } = await svc
        .from("approvals")
        .insert({
          approval_type: "below_300k_exception",
          requested_by: caller.userId,
          status: "pending",
          recommendation: "management_review",
          decision_notes: review.conversion_reason,
          linked_record_type: "rfq",
          linked_record_id: rfqId,
        })
        .select()
        .single();
      await svc
        .from("rfqs")
        .update({ below_300k_exception_approval_id: exAppr?.id })
        .eq("id", rfqId);
      await auditLog(
        svc,
        caller.userId,
        "rfq.exception_requested",
        "rfq",
        rfqId,
        { approval: exAppr?.id },
        caller.roles,
      );
      return json({ ok: true, pending_exception: true, approval: exAppr });
    }
  }

  const { data: opp, error } = await svc
    .from("opportunities")
    .insert({
      project_name: String(fields.project_name ?? rfq.rfq_number ?? "RFQ Opportunity"),
      company_id: rfq.company_id,
      project_id: rfq.project_id,
      estimated_value_max: rfq.estimated_value,
      flow_type: "direct_rfq",
      sales_stage: "jih",
      stage: "qualification",
      pipeline_step: "qualified_lead",
      owner_id: rfq.sales_owner_id ?? caller.userId,
      next_action: String(fields.next_action ?? ""),
      next_action_due: (fields.follow_up_date as string) ?? null,
      created_by: caller.userId,
    })
    .select()
    .single();
  if (error) return err(error.message, 400);
  await svc.from("rfqs").update({ status: "converted", opportunity_id: opp.id }).eq("id", rfqId);
  await logTransition(svc, "opportunity", opp.id, "rfq_received", "jih", caller.userId);
  await auditLog(
    svc,
    caller.userId,
    "rfq.converted_to_jih",
    "rfq",
    rfqId,
    { opportunity_id: opp.id },
    caller.roles,
  );
  return json({ ok: true, opportunity: opp });
}

// Advance an opportunity along the sales_stage pipeline with requirement +
// approval enforcement. Gated stages requested by a salesperson create an
// approval instead of changing the stage.

async function advance_sales_stage(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  const opportunityId = String(payload.opportunityId ?? "");
  const toStage = String(payload.toStage ?? "");
  if (!opportunityId || !toStage) return err("opportunityId and toStage are required");
  const fields = (payload.fields as Record<string, unknown>) ?? {};
  const notes = (payload.notes as string) ?? null;
  const evidence = (payload.evidence as string) ?? null;

  const svc = ctx.svc;
  const { data: opp, error: oErr } = await svc
    .from("opportunities")
    .select("id, sales_stage, owner_id")
    .eq("id", opportunityId)
    .single();
  if (oErr || !opp) return err("Opportunity not found", 404);
  const from = opp.sales_stage ?? "jih";

  // Requirements are enforced identically for both the direct path and the
  // approval-execution path (validateSalesStage is shared).
  const vErr = validateSalesStage(from, toStage, fields, notes, evidence);
  if (vErr) return err(vErr, 409);

  // Manager gate: a salesperson only REQUESTS a gated stage. The full request
  // payload is persisted so the Approval Execution Engine can apply it later.
  const isManager = canChangeCommercialStage(caller.roles);
  // Moving a deal off won changes signed sales: only a commercial manager applies it.
  if ((SALES_GATED.has(toStage) || from === "won") && !isManager) {
    const { data: appr } = await svc
      .from("approvals")
      .insert({
        related_opportunity_id: opportunityId,
        approval_type: from === "won" ? "WON_CORRECTION" : STAGE_APPROVAL[toStage],
        requested_by: caller.userId,
        status: "pending",
        recommendation: "management_review",
        decision_notes: notes,
        linked_record_type: "opportunity",
        linked_record_id: opportunityId,
        requested_action: "advance_sales_stage",
        requested_payload: { opportunityId, toStage, fields, notes, evidence },
      })
      .select()
      .single();
    await svc.from("opportunities").update({ action_required: true }).eq("id", opportunityId);
    await auditLog(
      svc,
      caller.userId,
      "sales_stage.requested",
      "opportunity",
      opportunityId,
      {
        to: toStage,
        approval: appr?.id,
      },
      caller.roles,
    );
    return json({ ok: true, pending_approval: true, approval: appr });
  }

  // Direct apply (manager or non-gated stage).
  const res = await applySalesStage(
    svc,
    opp,
    from,
    toStage,
    fields,
    notes,
    evidence,
    caller.userId,
  );
  return json({ ok: true, ...res });
}

// Mo, 2026-11-29: a commercial manager (Omar, Marie) sets a deal's stage
// directly — any stage, including won, lost or back from them — to correct the
// record. Not the step-by-step path: no transition map, but a reason is
// required and the move is logged like any other (stage history + audit).
const ALL_SALES_STAGES = new Set([
  "qualified", "rfq_received", "pricing", "jih", "jih_bafo", "under_negotiation", "verbally_awarded",
  "contract_received", "contract_signed", "won", "lost", "on_hold",
]);

async function override_sales_stage(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  if (!canChangeCommercialStage(caller.roles)) return err("Only a commercial manager can set a stage directly", 403);
  const opportunityId = String(payload.opportunityId ?? "");
  const toStage = String(payload.toStage ?? "");
  const reason = String(payload.reason ?? "").trim();
  if (!opportunityId || !ALL_SALES_STAGES.has(toStage)) return err("opportunityId and a valid stage are required");
  if (!reason) return err("A reason is required", 400);
  const svc = ctx.svc;
  const { data: opp, error: oErr } = await svc.from("opportunities").select("id, sales_stage, owner_id").eq("id", opportunityId).single();
  if (oErr || !opp) return err("Opportunity not found", 404);
  const from = opp.sales_stage ?? "jih";
  if (from === toStage) return err("The deal is already at that stage", 409);
  const review = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  const res = await applySalesStage(svc, opp, from, toStage, {
    loss_reason: "Stage correction",
    loss_notes: reason,
    hold_reason: "internal_decision",
    hold_review_date: review,
  }, `Stage correction: ${reason}`, null, caller.userId);
  // Leaving won or lost for an open stage puts the legacy stage back in step
  // (applySalesStage already does this from won/lost; an open-to-open move keeps it).
  await auditLog(svc, caller.userId, "sales_stage.overridden", "opportunity", opportunityId, { from, to: toStage, reason }, caller.roles);
  return json({ ok: true, ...res });
}

// Mo, 2026-11-29: a duplicate deal is archived against the deal it repeats —
// picked by name, not typed as an id. Reversible (stage archived, history kept).
async function archive_duplicate_opportunity(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  if (!canChangeCommercialStage(caller.roles)) return err("Only a commercial manager can remove a duplicate deal", 403);
  const opportunityId = String(payload.opportunityId ?? "");
  const originalId = String(payload.originalId ?? "");
  if (!opportunityId || !originalId || opportunityId === originalId) return err("Pick the original deal this one repeats");
  const svc = ctx.svc;
  const { data: rows } = await svc.from("opportunities").select("id, stage, extra_data").in("id", [opportunityId, originalId]);
  const dup = (rows ?? []).find((r) => r.id === opportunityId);
  const orig = (rows ?? []).find((r) => r.id === originalId);
  if (!dup || !orig) return err("Opportunity not found", 404);
  if (orig.stage === "archived") return err("The original deal is archived; pick a live one", 409);
  const { error } = await svc.from("opportunities").update({
    stage: "archived",
    exclusion_reason: "duplicate_opportunity",
    extra_data: { ...((dup.extra_data ?? {}) as Record<string, unknown>), duplicate_of: originalId, archived_reason: String(payload.reason ?? "Duplicate") },
  }).eq("id", opportunityId);
  if (error) return err(error.message, 400);
  // Reminders stop on the copy; its history stays on record.
  await svc.from("follow_ups").update({ status: "cancelled" }).eq("opportunity_id", opportunityId).in("status", ["scheduled", "due", "overdue"]);
  await auditLog(svc, caller.userId, "opportunity.archived_duplicate", "opportunity", opportunityId, { duplicate_of: originalId, reason: payload.reason ?? null }, caller.roles);
  return json({ ok: true });
}

// Set win confidence. SURE_WIN requires evidence + manager approval.

async function set_win_confidence(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  const opportunityId = String(payload.opportunityId ?? "");
  const value = String(payload.value ?? "");
  if (!opportunityId || !value) return err("opportunityId and value are required");
  const svc = ctx.svc;
  if (value === "sure_win" && !canApproveCommercialAction(caller.roles)) {
    if (!payload.evidence) return err("Sure Win requires documented evidence", 409);
    const { data: appr } = await svc
      .from("approvals")
      .insert({
        related_opportunity_id: opportunityId,
        approval_type: "SURE_WIN_APPROVAL",
        requested_by: caller.userId,
        status: "pending",
        recommendation: "management_review",
        decision_notes: String(payload.evidence),
        linked_record_type: "opportunity",
        linked_record_id: opportunityId,
        requested_action: "set_win_confidence",
        requested_payload: { opportunityId, value },
      })
      .select()
      .single();
    await auditLog(
      svc,
      caller.userId,
      "win_confidence.requested",
      "opportunity",
      opportunityId,
      { value },
      caller.roles,
    );
    return json({ ok: true, pending_approval: true, approval: appr });
  }
  const { error } = await svc
    .from("opportunities")
    .update({ win_confidence: value })
    .eq("id", opportunityId);
  if (error) return err(error.message, 400);
  await auditLog(
    svc,
    caller.userId,
    "win_confidence.set",
    "opportunity",
    opportunityId,
    { value },
    caller.roles,
  );
  return json({ ok: true, win_confidence: value });
}

// Advance a tender along its monitoring flow.

async function advance_tender_stage(
  payload: Record<string, unknown>,
  ctx: SalesOsContext,
): Promise<Response> {
  const { caller, audit: auditLog } = ctx;
  if (!canManageSalesPipeline(caller.roles)) return err("Sales pipeline role required", 403);
  const tenderId = String(payload.tenderId ?? "");
  const toStage = String(payload.toStage ?? "");
  if (!tenderId || !toStage) return err("tenderId and toStage are required");
  const fields = (payload.fields as Record<string, unknown>) ?? {};
  const svc = ctx.svc;
  const { data: tender, error: tErr } = await svc
    .from("tenders")
    .select("*")
    .eq("id", tenderId)
    .single();
  if (tErr || !tender) return err("Tender not found", 404);
  const from = tender.tender_stage;
  if (!(TENDER_TRANSITIONS[from] ?? []).includes(toStage)) {
    return err(`Transition ${from} -> ${toStage} is not allowed`, 409);
  }
  if (toStage === "awarded_to_contractor") {
    if (!fields.main_contractor_id && !tender.main_contractor_id)
      return err("Winning contractor must be identified", 409);
    if (!fields.award_evidence && !tender.award_evidence)
      return err("Award evidence is required", 409);
  }
  if (toStage === "tender_lost_or_archived" && !fields.archive_reason) {
    return err("Archive or loss reason is mandatory", 409);
  }
  const patch: Record<string, unknown> = { tender_stage: toStage };
  if (fields.main_contractor_id) patch.main_contractor_id = fields.main_contractor_id;
  if (fields.award_evidence) patch.award_evidence = fields.award_evidence;
  if (fields.archive_reason) patch.archive_reason = fields.archive_reason;
  const { error } = await svc.from("tenders").update(patch).eq("id", tenderId);
  if (error) return err(error.message, 400);
  await logTransition(
    svc,
    "tender",
    tenderId,
    from,
    toStage,
    caller.userId,
    (fields.notes as string) ?? null,
  );
  await auditLog(
    svc,
    caller.userId,
    "tender_stage.changed",
    "tender",
    tenderId,
    { from, to: toStage },
    caller.roles,
  );
  return json({ ok: true, from, to: toStage });
}

// Request conversion of an AWARDED tender into a JIH opportunity. Creates a
// DRAFT review + approval — never a live opportunity automatically.

export const pipelineModule: HandlerModule = {
  name: "pipeline",
  handlers: {
    close_quotation,
    convert_lead,
    change_account_owner,
    assign_owner,
    update_opportunity_stage,
    convert_rfq_to_jih,
    advance_sales_stage,
    override_sales_stage,
    archive_duplicate_opportunity,
    set_win_confidence,
    advance_tender_stage,
  },
};
