// =============================================================================
// PHC Sales OS — Sprint 10: Safe AI Orchestrator
//
// The single public entry point for every AI agent in the system. Frontend
// and other clients call only this function — there is one Edge Function per
// SPRINT, not one per agent. Which agent runs, what context it may see, what
// role/ownership it requires, and what shape it must return are all resolved
// server-side from AGENT_REGISTRY (ai-agent-registry.ts); the request body
// only ever names an agent key, an entity, and a small bounded input object.
//
// Flow (see docs/ai-orchestrator.md for the full description):
//   traceId -> authenticate -> validate request -> resolve agent -> role +
//   record access -> atomic request claim (if clientRequestId supplied) ->
//   insert "started" trace event (abort if this write fails) -> load minimal
//   context -> enforce context size (record count AND character length) ->
//   build prompt -> resolve provider config -> call provider -> validate
//   structured output -> guardrail scan -> insert ai_agent_outputs -> mark
//   claim succeeded + insert "succeeded" trace event (both checked — a
//   failure here returns AI_TRACE_PERSIST_FAILED, never a silent ok:true) ->
//   return safe envelope.
//
// On any failure: insert a failed/rejected/skipped trace event (and release
// the request claim so a legitimate retry isn't blocked), never a partial
// output row, and return only a stable error code + traceId — never a raw
// provider error, stack trace, SQL error, or secret.
//
// ai_agent_trace_events is an append-only event log (see the migration): each
// call inserts one row per state change under the same trace_id rather than
// mutating one row in place, so a crash mid-flow still leaves a truthful
// "started" record instead of an ambiguous gap.
//
// Concurrency: ai_agent_requests + claim_ai_agent_request() (both in the
// migration) are what actually prevent two simultaneous requests with the
// same idempotency key from both calling the provider — this file never
// relies on the ai_agent_outputs unique index alone for that (see
// docs/ai-orchestrator.md's "Concurrent request claiming" section).
// =============================================================================
import { corsHeaders, corsHeadersFor } from "../_shared/cors.ts";
import { json, err } from "../_shared/respond.ts";
import { resolveCaller, serviceClient, type AppRole } from "../_shared/supabase.ts";
import { isSystemAdmin } from "../_shared/roles.ts";
import { OrchestratorRequestSchema, type AiErrorCode, type AgentKey, type EntityType } from "../_shared/ai-schemas.ts";
import { AGENT_REGISTRY, stripUncitedSources } from "../_shared/ai-agent-registry.ts";
import {
  isAllowedAgent,
  isEntityAllowedForAgent,
  isInputWithinLimit,
  isContextRecordCountWithinLimit,
  isContextTextWithinCharLimit,
  isOutputWithinSizeLimit,
  scanForGuardrailViolations,
  resolveMaxInputChars,
} from "../_shared/ai-guardrails.ts";
import { resolveProviderConfig, generateStructured } from "../_shared/ai-providers.ts";
import { z } from "zod";
import { PROMPT_VERSION } from "../_shared/ai-prompts.ts";
import { MAX_PREFERENCES, withPreferences } from "../_shared/ai-preferences.ts";
import { interpretClaimRpcResult, type ClaimRpcRow } from "../_shared/ai-idempotency.ts";
import { computeRequestFingerprint, resolveEffectiveProviderOverride } from "../_shared/ai-fingerprint.ts";

type Caller = { userId: string; roles: AppRole[]; service?: true };
type ServiceClient = ReturnType<typeof serviceClient>;

function errorEnvelope(code: AiErrorCode, message: string, traceId: string | null, status: number, outputId?: string): Response {
  return json({ ok: false, code, message, traceId, ...(outputId ? { outputId } : {}) }, status);
}

// Returns whether the write actually succeeded — Required Fix 3: every trace
// write must be checked, never fired-and-forgotten. Logs (never throws) on
// failure so the caller can decide how to react (abort vs. best-effort log).
async function insertTraceEvent(
  svc: ServiceClient,
  params: {
    traceId: string;
    requestedBy: string;
    agentKey: AgentKey;
    provider?: string | null;
    model?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    status: "started" | "succeeded" | "failed" | "rejected" | "skipped";
    errorCode?: string | null;
    errorMessage?: string | null;
    durationMs?: number | null;
    inputCharacterCount?: number | null;
    outputCharacterCount?: number | null;
    inputTokenCount?: number | null;
    outputTokenCount?: number | null;
    contextManifest?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  },
): Promise<{ ok: true } | { ok: false }> {
  const { error } = await svc.from("ai_agent_trace_events").insert({
    trace_id: params.traceId,
    requested_by: params.requestedBy,
    agent_key: params.agentKey,
    provider: params.provider ?? null,
    model: params.model ?? null,
    entity_type: params.entityType ?? null,
    entity_id: params.entityId ?? null,
    status: params.status,
    error_code: params.errorCode ?? null,
    error_message: params.errorMessage ?? null,
    duration_ms: params.durationMs ?? null,
    input_character_count: params.inputCharacterCount ?? null,
    output_character_count: params.outputCharacterCount ?? null,
    input_token_count: params.inputTokenCount ?? null,
    output_token_count: params.outputTokenCount ?? null,
    context_manifest: params.contextManifest ?? {},
    metadata: params.metadata ?? {},
  });
  if (error) {
    console.error(`[ai-orchestrator] trace event insert failed (status=${params.status}, trace_id=${params.traceId}):`, error.message);
    return { ok: false };
  }
  return { ok: true };
}

// ---- Request claim (Required Fix 2) ----------------------------------------
// Thin wrapper around the claim_ai_agent_request() RPC (see the migration
// for the atomic INSERT/UPDATE logic) — only calls the RPC and hands its raw
// result to interpretClaimRpcResult() (ai-idempotency.ts), which carries the
// actual decision logic and is unit-tested independently (this file itself
// cannot be, being Deno-only). Only ever called when the caller supplied a
// clientRequestId — a request with no idempotency key is never
// claimed/deduplicated, matching the original opt-in design.
async function claimRequest(
  svc: ServiceClient,
  params: {
    requestedBy: string;
    agentKey: AgentKey;
    entityType: EntityType;
    entityId: string;
    clientRequestId: string;
    traceId: string;
    inputFingerprint: string;
  },
) {
  const { data, error } = await svc.rpc("claim_ai_agent_request", {
    _requested_by: params.requestedBy,
    _agent_key: params.agentKey,
    _entity_type: params.entityType,
    _entity_id: params.entityId,
    _client_request_id: params.clientRequestId,
    _trace_id: params.traceId,
    _input_fingerprint: params.inputFingerprint,
  });
  if (error) console.error("[ai-orchestrator] claim_ai_agent_request RPC failed:", error.message);
  const row = Array.isArray(data) ? (data[0] as ClaimRpcRow | undefined) : undefined;
  return interpretClaimRpcResult(row, Boolean(error));
}

async function markClaim(
  svc: ServiceClient,
  claimId: string,
  status: "succeeded" | "failed",
  extra?: { outputId?: string; errorCode?: string },
): Promise<{ ok: boolean }> {
  const { error } = await svc
    .from("ai_agent_requests")
    .update({ status, output_id: extra?.outputId ?? null, error_code: extra?.errorCode ?? null })
    .eq("id", claimId);
  if (error) {
    console.error(`[ai-orchestrator] claim ${claimId} status update to ${status} failed:`, error.message);
    return { ok: false };
  }
  return { ok: true };
}

// ---- Service caller (info@ mailbox, 2026-10-20) -----------------------------
// outlook-sync's info@ pass classifies mail with no person present. It proves
// itself with the same Vault key pg_cron sends it (outlook_sync_key_matches),
// runs as the info@ profile (so usage and requested_by stay a real, active
// user), and may run ONLY agents marked serviceCallable in the registry.
// Throws on any failure, like resolveCaller, so both share one generic 401.
async function resolveServiceCaller(key: string): Promise<Caller> {
  const svc = serviceClient();
  const { data: ok } = await svc.rpc("outlook_sync_key_matches", { _key: key });
  if (ok !== true) throw new Error("service key");
  const mailbox = (Deno.env.get("INFO_MAILBOX") ?? "").trim().toLowerCase();
  if (!mailbox) throw new Error("service mailbox");
  // ilike for case; the address's own % and _ are matched literally.
  const { data: profile } = await svc
    .from("profiles").select("id, status").ilike("email", mailbox.replace(/[\\%_]/g, "\\$&")).maybeSingle();
  if (!profile || profile.status !== "active") throw new Error("service profile");
  return { userId: profile.id as string, roles: [], service: true };
}

async function handleRequest(req: Request): Promise<Response> {
  const traceId = crypto.randomUUID();
  const startedAt = Date.now();

  // ---- 2. Authenticate ----------------------------------------------------
  // A service call (x-phc-service-key) never falls back to the user path.
  let caller: Caller;
  const serviceKey = req.headers.get("x-phc-service-key");
  try {
    caller = serviceKey
      ? await resolveServiceCaller(serviceKey)
      : await resolveCaller(req.headers.get("Authorization"));
  } catch {
    // Deliberately generic — never confirm/deny *why* auth failed.
    return errorEnvelope("AI_UNAUTHENTICATED", "Authentication is required.", null, 401);
  }

  const svc = serviceClient();

  // ---- 3. Parse and validate request ---------------------------------------
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return errorEnvelope("AI_INPUT_INVALID", "Request body must be valid JSON.", traceId, 400);
  }
  const parsed = OrchestratorRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorEnvelope("AI_INPUT_INVALID", "Request did not match the required shape.", traceId, 400);
  }
  const request = parsed.data;

  // ---- 4. Resolve agent from registry --------------------------------------
  if (!isAllowedAgent(request.agent)) {
    return errorEnvelope("AI_AGENT_NOT_ALLOWED", "Unknown agent.", traceId, 400);
  }
  const agentDef = AGENT_REGISTRY[request.agent];

  const maxInputChars = resolveMaxInputChars((key) => Deno.env.get(key));
  if (!isInputWithinLimit(request.input, maxInputChars)) {
    return errorEnvelope("AI_INPUT_INVALID", "Request input exceeds the maximum allowed size.", traceId, 400);
  }

  // entityType/entityId are required for every agent in this sprint.
  if (!request.entityType || !request.entityId) {
    return errorEnvelope("AI_INPUT_INVALID", "entityType and entityId are required.", traceId, 400);
  }
  if (!isEntityAllowedForAgent(request.agent, request.entityType)) {
    return errorEnvelope("AI_ENTITY_NOT_ALLOWED", "This agent does not accept that entity type.", traceId, 400);
  }
  const entityType = request.entityType as EntityType;
  const entityId = request.entityId;

  // ---- 5. Role + record access ----------------------------------------------
  // A service caller runs only serviceCallable agents; a person, only by role.
  const allowed = caller.service ? agentDef.serviceCallable === true : agentDef.hasRole(caller.roles);
  if (!allowed) {
    return errorEnvelope("AI_AGENT_NOT_ALLOWED", "Your role cannot run this agent.", traceId, 403);
  }
  const access = await agentDef.checkAccess(svc, entityType, entityId, caller.userId, caller.roles, caller.service === true);
  if (!access.ok) {
    return errorEnvelope("AI_RECORD_ACCESS_DENIED", access.message, traceId, 403);
  }

  // Resolved once, here, and reused both for fingerprinting (below) and for
  // the real provider resolution (step 10) — a requested provider override
  // from a non-admin caller must never be honored OR fingerprinted; it is
  // fully ignored, identically to "no override supplied at all."
  const adminOverrideAllowed = isSystemAdmin(caller.roles);
  const effectiveProviderOverride = resolveEffectiveProviderOverride(request.provider ?? null, adminOverrideAllowed);

  // Read before automatic deduplication: a changed source must invalidate the
  // cached result even inside the five-minute window. Caller access was checked above.
  let preloadedContext;
  try {
    preloadedContext = await agentDef.loadContext(svc, entityType, entityId, request.input as Record<string, unknown>);
  } catch {
    await insertTraceEvent(svc, { traceId, requestedBy: caller.userId, agentKey: request.agent,
      entityType, entityId, status: "failed", errorCode: "AI_CONTEXT_READ_FAILED",
      errorMessage: "Required system data could not be read." });
    return errorEnvelope("AI_CONTEXT_READ_FAILED", "Required system data could not be read. No analysis was generated.", traceId, 503);
  }
  if (!preloadedContext.ok) return errorEnvelope(preloadedContext.code, preloadedContext.message, traceId, 400);
  if (!request.clientRequestId) {
    const stableContext = JSON.parse(preloadedContext.contextText);
    delete stableContext.generated_at;
    if (stableContext.pipeline_snapshot) delete stableContext.pipeline_snapshot.as_of;
    const digest = await computeRequestFingerprint({ input: { input: request.input, context: stableContext,
      promptVersion: PROMPT_VERSION, model: Deno.env.get((effectiveProviderOverride ?? Deno.env.get("AI_PROVIDER")) === "anthropic" ? "ANTHROPIC_MODEL" : "OPENAI_MODEL") },
      providerOverride: effectiveProviderOverride });
    request.clientRequestId = `auto:${digest}:${Math.floor(Date.now() / 300000)}`;
  }

  // ---- Atomic claim (Required Fix 1 + 2 + idempotency payload-conflict fix) --
  // Only attempted once the caller is known to be authorized — an
  // unauthorized request never creates a claim row at all. A matching prior
  // SUCCEEDED request (same requested_by + agent_key + entity_type +
  // entity_id + clientRequestId — entity-scoped, so reusing a
  // clientRequestId against a different entity can never match) returns the
  // existing output immediately; a matching IN-FLIGHT request returns a
  // controlled AI_REQUEST_IN_PROGRESS instead of allowing a second provider
  // call to start. A matching key whose stored fingerprint differs from
  // this request's — i.e. the same nominal request reused with genuinely
  // different content — returns AI_IDEMPOTENCY_CONFLICT instead of ever
  // reclaiming/reusing that row, regardless of its current status.
  let claimId: string | null = null;
  if (request.clientRequestId) {
    const inputFingerprint = await computeRequestFingerprint({
      input: request.input,
      providerOverride: effectiveProviderOverride,
    });
    const claim = await claimRequest(svc, {
      requestedBy: caller.userId,
      agentKey: request.agent,
      entityType,
      entityId,
      clientRequestId: request.clientRequestId,
      traceId,
      inputFingerprint,
    });
    if (claim.kind === "conflict") {
      // Safe audit trail for the rejected call — reuses THIS call's own
      // fresh traceId (never the prior claimant's), never touches the
      // existing request row's status, never includes the fingerprint,
      // canonical JSON, or raw input. "rejected" is an existing trace
      // status (see the migration's status CHECK) — no schema change
      // needed for this trace event.
      await insertTraceEvent(svc, {
        traceId,
        requestedBy: caller.userId,
        agentKey: request.agent,
        entityType,
        entityId,
        status: "rejected",
        errorCode: "AI_IDEMPOTENCY_CONFLICT",
        errorMessage: "The idempotency key was already used with a different request payload.",
        durationMs: Date.now() - startedAt,
        metadata: { promptVersion: PROMPT_VERSION, reason: "idempotency_payload_conflict" },
      });
      return errorEnvelope(
        "AI_IDEMPOTENCY_CONFLICT",
        "The idempotency key was already used with a different request payload.",
        traceId,
        409,
      );
    }
    if (claim.kind === "duplicate_succeeded") {
      if (claim.outputId) {
        const { data: existing } = await svc
          .from("ai_agent_outputs")
          .select("id, trace_id, status, structured_output")
          .eq("id", claim.outputId)
          .maybeSingle();
        if (existing) {
          return json({
            ok: true,
            traceId: existing.trace_id,
            outputId: existing.id,
            agent: request.agent,
            status: existing.status,
            result: existing.structured_output,
          });
        }
      }
      // Claim says succeeded but the output row couldn't be found — treat as
      // a persistence inconsistency rather than fabricating a response.
      return errorEnvelope("AI_TRACE_PERSIST_FAILED", "The previous result for this request could not be located.", traceId, 500);
    }
    if (claim.kind === "duplicate_processing") {
      return errorEnvelope("AI_REQUEST_IN_PROGRESS", "An identical request is already being processed.", traceId, 409);
    }
    if (claim.kind === "claim_error") {
      return errorEnvelope("AI_UNKNOWN_ERROR", "Could not process this request. Please try again.", traceId, 500);
    }
    claimId = claim.claimId;
  }

  const markClaimFailed = async (errorCode: string) => {
    if (claimId) await markClaim(svc, claimId, "failed", { errorCode });
  };

  // ---- 6. Insert started trace event -----------------------------------------
  // Required Fix 3: if this write fails, abort before context/provider —
  // there must never be a successful output with zero corresponding trace
  // rows at all.
  const startedTrace = await insertTraceEvent(svc, {
    traceId,
    requestedBy: caller.userId,
    agentKey: request.agent,
    entityType,
    entityId,
    status: "started",
    inputCharacterCount: JSON.stringify(request.input ?? {}).length,
    metadata: { promptVersion: PROMPT_VERSION },
  });
  if (!startedTrace.ok) {
    await markClaimFailed("AI_TRACE_PERSIST_FAILED");
    return errorEnvelope("AI_TRACE_PERSIST_FAILED", "Could not start request tracing.", traceId, 500);
  }

  const fail = async (code: AiErrorCode, message: string, status: number, extra?: Record<string, unknown>) => {
    await markClaimFailed(code);
    await insertTraceEvent(svc, {
      traceId,
      requestedBy: caller.userId,
      agentKey: request.agent,
      entityType,
      entityId,
      status: "failed",
      errorCode: code,
      errorMessage: message,
      durationMs: Date.now() - startedAt,
      metadata: { promptVersion: PROMPT_VERSION, ...extra },
    });
    return errorEnvelope(code, message, traceId, status);
  };

  const skip = async (code: AiErrorCode, message: string, status: number) => {
    await markClaimFailed(code);
    await insertTraceEvent(svc, {
      traceId,
      requestedBy: caller.userId,
      agentKey: request.agent,
      entityType,
      entityId,
      status: "skipped",
      errorCode: code,
      errorMessage: message,
      durationMs: Date.now() - startedAt,
      metadata: { promptVersion: PROMPT_VERSION },
    });
    return errorEnvelope(code, message, traceId, status);
  };

  const reject = async (code: AiErrorCode, message: string, status: number, extra?: Record<string, unknown>) => {
    await markClaimFailed(code);
    await insertTraceEvent(svc, {
      traceId,
      requestedBy: caller.userId,
      agentKey: request.agent,
      entityType,
      entityId,
      status: "rejected",
      errorCode: code,
      errorMessage: message,
      durationMs: Date.now() - startedAt,
      metadata: { promptVersion: PROMPT_VERSION, ...extra },
    });
    return errorEnvelope(code, message, traceId, status);
  };

  // ---- 7. Load minimal context ------------------------------------------------
  const contextResult = preloadedContext;

  // ---- 8. Enforce context size — record count AND character length ------------
  // (Required Fix 4: record count alone previously let an oversized single
  // field slip through uncapped.)
  if (!isContextRecordCountWithinLimit(contextResult.recordCount, agentDef.maxContextRecords)) {
    return await fail("AI_CONTEXT_TOO_LARGE", "Too much context was loaded for this request.", 400, {
      recordCount: contextResult.recordCount,
    });
  }
  if (!isContextTextWithinCharLimit(contextResult.contextText)) {
    return await fail("AI_CONTEXT_TOO_LARGE", "The loaded context exceeded the maximum allowed size.", 400, {
      contextChars: contextResult.contextText.length,
    });
  }

  // ---- 9. Build prompt -------------------------------------------------------------
  let prompt = agentDef.buildPrompt(contextResult.contextText);
  // The person's own standing preferences (best effort: a read failure never blocks the request).
  if (!caller.service) {
    const { data: prefs } = await svc.from("ai_user_preferences").select("note").eq("user_id", caller.userId).order("created_at").limit(MAX_PREFERENCES);
    prompt = withPreferences(prompt, (prefs ?? []).map((r: { note: string }) => r.note));
  }

  // ---- 10. Resolve configured provider -----------------------------------------------
  // Provider override is only honored for system_admin — every other
  // caller's `provider` field is ignored (server-side config decides), not
  // merely rejected. adminOverrideAllowed was already resolved above (step
  // 5), before the claim, so the fingerprint and the real provider
  // resolution are always computed from the exact same admin-gate decision.
  const providerResolution = resolveProviderConfig((key) => Deno.env.get(key), request.provider ?? null, adminOverrideAllowed);
  if (!providerResolution.ok) {
    // Both failure reasons (unsupported provider, missing key/model) map to
    // the same caller-facing "not configured" outcome — the specific reason
    // is never named to the caller, only recorded in the trace event.
    return await skip("AI_NOT_CONFIGURED", "AI service is not configured.", 200);
  }
  const { config } = providerResolution;
  // Research has its own daily bucket, so it can never starve info@ triage.
  const usageKind = caller.service
    ? (request.agent === "target_research" ? "research" : request.agent === "mail_inbox_scan" ? "inbox_scan" : "mailbox")
    : request.agent === "tender_reader" ? "tender_read" // its own daily bucket: a big tender must not starve the interactive agents
    : entityType === "import_batches" || entityType === "import_rows" ? "import" : "interactive";
  const { data: reserved, error: usageError } = await svc.rpc("reserve_ai_usage", { _user: caller.userId, _kind: usageKind });
  if (usageError || !reserved) return await fail("AI_USAGE_LIMIT", "AI usage could not be reserved or the daily limit was reached.", 429);

  // ---- 11 & 12. Call provider with timeout, parse response ----------------------------
  const providerResult = await generateStructured(config, {
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    schemaName: prompt.schemaName,
    jsonSchema: request.agent === "sales_report_insights" ? z.toJSONSchema(agentDef.outputSchema) : undefined,
    traceId,
  });
  if (!providerResult.ok) {
    return await fail(providerResult.code, "The AI provider could not complete this request.", 502, {
      provider: config.provider,
      model: config.model,
    });
  }

  // ---- 13. Validate structured output ---------------------------------------------------
  const validation = agentDef.outputSchema.safeParse(providerResult.data);
  if (!validation.success) {
    return await fail("AI_OUTPUT_VALIDATION_FAILED", "The AI provider's response did not match the required format.", 200, {
      provider: config.provider,
      model: config.model,
      // Redacted summary only — never the raw provider text or full zod issues.
      issueCount: validation.error.issues.length,
    });
  }
  let structuredOutput = validation.data as Record<string, unknown>;
  if (agentDef.refineOutput) {
    try {
      structuredOutput = await agentDef.refineOutput(svc, entityType, entityId, structuredOutput);
    } catch {
      return await fail("AI_CONTEXT_READ_FAILED", "The output could not be checked against its source.", 503, {
        provider: config.provider,
        model: config.model,
      });
    }
  }

  if (request.agent === "sales_report_insights") {
    const facts = JSON.parse(contextResult.contextText);
    structuredOutput.system_facts = facts;
    structuredOutput.headline = facts.language === "ar"
      ? `${facts.open.count} فرصة مفتوحة؛ ${facts.won_count} فرصة فائزة؛ ${facts.open.unvalued} فرصة مفتوحة بلا قيمة مسجلة.`
      : `${facts.open.count} open opportunities; ${facts.won_count} won; ${facts.open.unvalued} open opportunities with no recorded value.`;
  }

  // ---- 14. Apply output guardrails -------------------------------------------------------
  if (!isOutputWithinSizeLimit(structuredOutput)) {
    return await reject("AI_GUARDRAIL_REJECTED", "The AI provider's response exceeded the maximum allowed size.", 502);
  }
  const findings = scanForGuardrailViolations(structuredOutput);
  if (findings.length > 0) {
    return await reject("AI_GUARDRAIL_REJECTED", "The AI provider's response was rejected by a safety guardrail.", 502, {
      provider: config.provider,
      model: config.model,
      findingKinds: findings.map((f) => f.kind),
    });
  }

  // ---- 14b. Post-validate citations --------------------------------------------------------
  // A source_ids entry must be a record the agent was shown; anything else is
  // removed here and recorded in source_refs, never just hidden by the screen.
  const droppedSourceIds = contextResult.sourceIds
    ? stripUncitedSources(structuredOutput, new Set(contextResult.sourceIds))
    : [];

  // ---- 15. Insert ai_agent_outputs (pending_review) ----------------------------------------
  // store_ai_agent_output() (20261116150100) supersedes this key's previous
  // pending row in the same transaction: one live suggestion per
  // (agent, entity, requester), with the model and sources that produced it.
  const outputCharacterCount = JSON.stringify(structuredOutput).length;
  const rationale = typeof structuredOutput.rationale === "string" ? structuredOutput.rationale : null;
  const { data: outputId, error: outputError } = await svc.rpc("store_ai_agent_output", {
    _row: {
      trace_id: traceId,
      agent_key: request.agent,
      output_type: agentDef.outputType,
      entity_type: entityType,
      entity_id: entityId,
      requested_by: caller.userId,
      structured_output: structuredOutput,
      summary: rationale ? rationale.slice(0, 300) : null,
      client_request_id: request.clientRequestId ?? null,
      model: config.model,
      provider: config.provider,
      prompt_version: PROMPT_VERSION,
      source_refs: {
        record_counts: contextResult.manifest.record_counts,
        source_entity_types: contextResult.manifest.source_entity_types,
        ...(contextResult.sourceIds ? { source_ids: contextResult.sourceIds } : {}),
        ...(droppedSourceIds.length ? { dropped_source_ids: droppedSourceIds } : {}),
      },
    },
  });

  if (outputError || typeof outputId !== "string") {
    return await fail("AI_OUTPUT_PERSIST_FAILED", "The recommendation could not be saved.", 500, {
      provider: config.provider,
      model: config.model,
    });
  }

  // ---- 16. Mark claim succeeded + mark trace succeeded ---------------------------------------
  // Required Fix 3: the output already exists at this point and is NEVER
  // rolled back/deleted below, regardless of what happens next — it is
  // preserved for reconciliation (see docs/ai-orchestrator.md). Both writes
  // below are checked; if either fails, the caller is told explicitly
  // (AI_TRACE_PERSIST_FAILED, carrying outputId) rather than receiving a
  // silent ok:true that would hide an incomplete trace/claim record.
  const claimUpdate = claimId ? await markClaim(svc, claimId, "succeeded", { outputId }) : { ok: true };
  const succeededTrace = await insertTraceEvent(svc, {
    traceId,
    requestedBy: caller.userId,
    agentKey: request.agent,
    provider: config.provider,
    model: config.model,
    entityType,
    entityId,
    status: "succeeded",
    durationMs: Date.now() - startedAt,
    inputCharacterCount: prompt.userPrompt.length,
    outputCharacterCount,
    inputTokenCount: providerResult.usage?.inputTokens ?? null,
    outputTokenCount: providerResult.usage?.outputTokens ?? null,
    contextManifest: contextResult.manifest,
    metadata: { promptVersion: PROMPT_VERSION, droppedSourceIds: droppedSourceIds.length },
  });

  if (!succeededTrace.ok || !claimUpdate.ok) {
    console.error(
      `[ai-orchestrator] AI_TRACE_PERSIST_FAILED: output ${outputId} was persisted but the terminal trace/claim write failed (trace_id=${traceId}, agent=${request.agent}).`,
    );
    return errorEnvelope(
      "AI_TRACE_PERSIST_FAILED",
      "The recommendation was saved, but request tracking could not be finalized. Reference the traceId/outputId below for reconciliation.",
      traceId,
      500,
      outputId,
    );
  }

  // ---- 17. Return safe output envelope -------------------------------------------------------
  return json({
    ok: true,
    traceId,
    outputId,
    agent: request.agent,
    status: "pending_review",
    result: structuredOutput,
  });
}

Deno.serve(async (req: Request) => {
  // The preflight is where the browser decides, so it echoes the caller's own
  // origin when that origin is allowed. Body responses keep the static header,
  // which is correct in any environment serving a single origin.
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeadersFor(req) });
  if (req.method !== "POST") return err("Method not allowed", 405);
  try {
    return await handleRequest(req);
  } catch {
    // Last-resort catch: never leak a raw error/stack to the caller.
    return errorEnvelope("AI_UNKNOWN_ERROR", "An unexpected error occurred.", null, 500);
  }
});
