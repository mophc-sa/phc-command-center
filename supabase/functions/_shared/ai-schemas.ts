// =============================================================================
// PHC Sales OS — Sprint 10: Safe AI Orchestrator — schemas (pure, no I/O).
//
// Every shape that crosses a trust boundary (frontend request, provider
// response) is validated here at RUNTIME with zod, not just typed at compile
// time. This file has zero Deno-specific APIs so it is importable/testable
// from both the Edge Function (Deno, via the bare "zod" specifier resolved
// through supabase/functions/import_map.json -> npm:zod@4) and
// `bun test ./src` (bare "zod" resolves through node_modules, since zod is
// already a package.json dependency) — see src/lib/ai-schemas.test.ts.
// Matches this repo's existing _shared/conversion.ts convention of keeping
// pure logic modules portable across both runtimes.
// =============================================================================
import { z } from "zod";

// ---------------------------------------------------------------------------
// Agents, providers, entities — closed vocabularies. Anything not in these
// lists is rejected before it reaches the registry, a provider, or the DB.
// ---------------------------------------------------------------------------

export const AGENT_KEYS = [
  "opportunity_evaluation",
  "old_data_classifier",
  "smart_followup_draft",
  "data_cleanup",
  "contact_mapping",
  "project_radar",
  "risk_finance",
  // Import Intelligence v2 — classification pipeline
  "workbook_classifier",
  "sheet_classifier",
  "semantic_field_mapper",
  "entity_extractor",
  "relationship_resolver",
  "change_interpreter",
  "import_routing_reviewer",
  // 2026-08-04 AI coverage expansion — RFQ/Tender risk, Production job notes,
  // Budget variance.
  "commercial_risk_assessment",
  "project_job_notes",
  "project_budget_variance",
  "sales_report_insights",
  // 2026-09-29 Outlook phase 3 — what a deal's email says, for its people.
  "deal_correspondence_summary",
  "daily_email_brief",
  // 2026-10-20 info@ mailbox — sorts one message; service calls only.
  "info_mail_triage",
  // 2026-11-19 image 27 — rough meeting notes into notes, decisions, actions.
  "meeting_notes_draft",
  // 2026-12-14 RFQ pricer step 3 — judges historical comparables per BOQ line; never invents a figure.
  "rfq_pricer",
  // 2026-12-15 target research — sorts one news headline into a project find; service calls only.
  "target_research",
  // 2026-12-16 Marie stage 2 — one email a person pasted into New Intake, read into the form.
  "mail_request_read",
  "mail_inbox_scan",
  // 2026-12-18 tender-file reader — proposes BOQ lines and per-line facts from one chunk of a tender file; each line quotes the file.
  "tender_reader",
  // 2026-12-23 finance ledger mirror — proposes a cost-centre tag for untagged revenue/cost lines; a person confirms every one.
  "ledger_tag_suggester",
] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];

export const PROVIDER_NAMES = ["openai", "anthropic"] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

// Every entity type any agent is allowed to reference. Per-agent allowlists
// (a stricter subset) live in ai-guardrails.ts / the agent registry.
export const ENTITY_TYPES = [
  "opportunities",
  "rfqs",
  "tenders",
  "quotations",
  "companies",
  "contacts",
  "import_batches",
  "import_rows",
  "pipeline",
  "projects",
  "project_jobs",
  // Sentinel, like "pipeline" — sales_report_insights has no single record,
  // it summarizes the Reports dashboard's aggregate view.
  "reports",
  // A person's own email of the day — daily_email_brief. The entity id is the
  // caller's own user id; the registry refuses any other.
  "my_email",
  // One message in the info@ mailbox — info_mail_triage, service calls only.
  "info_mail",
  // The first BOQ line of an rfq_pricer chunk: one output per chunk, so chunks never supersede each other.
  "boq_lines",
  // One fetched headline — target_research, service calls only.
  "research_items",
  // One staged chunk of a tender file — tender_reader: one output per chunk, so chunks never supersede each other.
  "tender_read_chunks",
  // Sentinel (nil uuid), like "reports" — ledger_tag_suggester looks at the company-wide list of untagged ledger lines.
  "ledger_lines",
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const TRACE_STATUSES = ["started", "succeeded", "failed", "rejected", "skipped"] as const;
export type TraceStatus = (typeof TRACE_STATUSES)[number];

export const OUTPUT_TYPES = ["recommendation", "draft", "staged_classification"] as const;
export type OutputType = (typeof OUTPUT_TYPES)[number];

export const OUTPUT_STATUSES = ["pending_review", "accepted", "rejected", "superseded"] as const;
export type OutputStatus = (typeof OUTPUT_STATUSES)[number];

// Stable error codes returned to the caller and written to trace rows. Never
// expose raw provider errors, stack traces, or SQL error text — map
// everything to one of these.
export const AI_ERROR_CODES = [
  "AI_UNAUTHENTICATED",
  "AI_NOT_CONFIGURED",
  "AI_AGENT_NOT_ALLOWED",
  "AI_ENTITY_NOT_ALLOWED",
  "AI_RECORD_ACCESS_DENIED",
  "AI_INPUT_INVALID",
  "AI_CONTEXT_TOO_LARGE",
  "AI_CONTEXT_READ_FAILED",
  "AI_USAGE_LIMIT",
  "AI_PROVIDER_TIMEOUT",
  "AI_PROVIDER_ERROR",
  "AI_RESPONSE_PARSE_FAILED",
  "AI_OUTPUT_VALIDATION_FAILED",
  "AI_GUARDRAIL_REJECTED",
  "AI_OUTPUT_PERSIST_FAILED",
  // A concurrent request with the same idempotency key is already being
  // processed (a fresh, non-stale ai_agent_requests claim) — the caller
  // should not retry immediately; the in-flight request will produce the
  // real result. See ai-agent-registry.ts's claim flow (Required Fix 2).
  "AI_REQUEST_IN_PROGRESS",
  // The same idempotency key (requested_by + agent_key + entity_type +
  // entity_id + client_request_id) was reused with a genuinely different
  // request payload (a different request.input and/or effective provider
  // override) than the one that originally claimed it — regardless of
  // whether that prior claim is processing, stale-processing, failed, or
  // succeeded. Returned before any provider call and before any
  // ai_agent_outputs row is created. See ai-fingerprint.ts and
  // docs/ai-orchestrator.md's "Idempotency" section.
  "AI_IDEMPOTENCY_CONFLICT",
  // The output was validated and persisted, but the DB write that records
  // the request as successfully completed (the "succeeded" trace event
  // and/or the request-claim row) failed. The output row itself still
  // exists and is preserved for reconciliation — see docs/ai-orchestrator.md
  // "Reconciliation" — this is deliberately never silently reported as
  // ok:true (Required Fix 3).
  "AI_TRACE_PERSIST_FAILED",
  "AI_UNKNOWN_ERROR",
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

// ---------------------------------------------------------------------------
// Request contract (frontend -> ai-orchestrator). `.strict()` rejects any
// field not listed here, closing off attempts to smuggle in a system prompt,
// model override, SQL, or extra context via an unrecognized key.
// ---------------------------------------------------------------------------

export const OrchestratorRequestSchema = z
  .object({
    agent: z.enum(AGENT_KEYS),
    entityType: z.enum(ENTITY_TYPES).nullable().optional(),
    entityId: z.string().uuid().nullable().optional(),
    // Agent-specific free-form input (e.g. requested channel for a draft).
    // Bounded in size by ai-guardrails.ts before it is ever used, and never
    // interpreted as instructions — only as data substituted into a fixed
    // template (see ai-prompts.ts).
    input: z.record(z.string(), z.unknown()).default({}),
    // Provider override — only honored for callers ai-guardrails.ts confirms
    // hold an administrative role; ignored (not merely rejected) otherwise.
    provider: z.enum(PROVIDER_NAMES).nullable().optional(),
    // Idempotency key, scoped per-caller-per-agent in the DB unique index.
    clientRequestId: z.string().min(1).max(128).optional(),
  })
  .strict();
export type OrchestratorRequest = z.infer<typeof OrchestratorRequestSchema>;

// ---------------------------------------------------------------------------
// Provider result envelope — the neutral shape every provider adapter must
// return, regardless of OpenAI vs. Anthropic wire format. Consumed by the
// orchestrator; agents/orchestrator never see a provider-specific shape.
// ---------------------------------------------------------------------------

export const ProviderUsageSchema = z
  .object({
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
  })
  .strict();
export type ProviderUsage = z.infer<typeof ProviderUsageSchema>;

// ---------------------------------------------------------------------------
// Agent 1 — opportunity_evaluation structured output
// ---------------------------------------------------------------------------

const QUALIFICATION_LEVELS = ["low", "medium", "high"] as const;
const PRIORITY_LEVELS = ["low", "medium", "high", "critical"] as const;

export const OpportunityEvaluationOutputSchema = z
  .object({
    overall_score: z.number().min(0).max(100),
    qualification: z.enum(QUALIFICATION_LEVELS),
    recommended_priority: z.enum(PRIORITY_LEVELS),
    // null when the CONTEXT holds no commercial signal — a number there would be invented.
    win_likelihood: z.number().min(0).max(100).nullable(),
    rationale: z.string().min(1).max(2000),
    strengths: z.array(z.string().min(1).max(300)).max(10),
    risks: z.array(z.string().min(1).max(300)).max(10),
    missing_information: z.array(z.string().min(1).max(300)).max(10),
    recommended_next_actions: z.array(z.string().min(1).max(300)).max(6),
    suggested_follow_up_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "suggested_follow_up_date must be YYYY-MM-DD")
      .nullable(),
    confidence: z.number().min(0).max(1),
    disclaimer: z.string().min(1).max(500),
  })
  .strict();
export type OpportunityEvaluationOutput = z.infer<typeof OpportunityEvaluationOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 2 — old_data_classifier structured output
// ---------------------------------------------------------------------------

// Matches import_batches_target_entity_check in
// 20260708092659_..._data_import_center.sql — the only destinations the
// import system itself recognizes.
const IMPORT_TARGET_ENTITIES = ["companies", "contacts", "leads", "opportunities", "projects", "boq", "rfqs", "tenders", "follow_ups", "quotations"] as const;
const CLASSIFIER_RECOMMENDED_ACTIONS = ["stage", "needs_review", "reject"] as const;

export const DuplicateCandidateSchema = z
  .object({
    entity_type: z.string().min(1).max(64),
    entity_id: z.string().uuid(),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export const OldDataClassifierOutputSchema = z
  .object({
    proposed_entity_type: z.enum(IMPORT_TARGET_ENTITIES),
    confidence: z.number().min(0).max(1),
    proposed_field_mapping: z.record(z.string(), z.string().max(200)),
    normalized_values: z.record(z.string(), z.unknown()),
    missing_required_fields: z.array(z.string().min(1).max(200)).max(20),
    warnings: z.array(z.string().min(1).max(300)).max(20),
    duplicate_likelihood: z.number().min(0).max(1),
    duplicate_candidates: z.array(DuplicateCandidateSchema).max(10),
    recommended_action: z.enum(CLASSIFIER_RECOMMENDED_ACTIONS),
    rationale: z.string().min(1).max(2000),
  })
  .strict();
export type OldDataClassifierOutput = z.infer<typeof OldDataClassifierOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 3 — smart_followup_draft structured output
// ---------------------------------------------------------------------------

export const FOLLOWUP_CHANNELS = ["email", "whatsapp", "internal_note"] as const;
export type FollowupChannel = (typeof FOLLOWUP_CHANNELS)[number];
const DRAFT_LANGUAGES = ["en", "ar"] as const;

export const SmartFollowupDraftOutputSchema = z
  .object({
    channel: z.enum(FOLLOWUP_CHANNELS),
    language: z.enum(DRAFT_LANGUAGES),
    subject: z.string().min(1).max(200).nullable(),
    message: z.string().min(1).max(4000),
    purpose: z.string().min(1).max(300),
    call_to_action: z.string().min(1).max(300),
    suggested_send_time: z.string().min(1).max(100).nullable(),
    assumptions: z.array(z.string().min(1).max(300)).max(10),
    missing_information: z.array(z.string().min(1).max(300)).max(10),
    confidence: z.number().min(0).max(1),
    // Fixed guarantee, not a provider-controlled toggle: validation fails
    // (AI_OUTPUT_VALIDATION_FAILED) if the provider ever returns anything
    // other than `true` here — a draft claiming it doesn't need review is
    // exactly the kind of output this schema must not let through.
    requires_human_review: z.literal(true),
  })
  .strict();
export type SmartFollowupDraftOutput = z.infer<typeof SmartFollowupDraftOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 4 — data_cleanup structured output
// ---------------------------------------------------------------------------

export const DataCleanupOutputSchema = z
  .object({
    corrections: z
      .array(
        z
          .object({
            row_id: z.string().min(1),
            field: z.string().min(1).max(200),
            original: z.unknown(),
            corrected: z.unknown(),
            reason: z.string().min(1).max(500),
          })
          .strict(),
      )
      .max(200),
    duplicates: z
      .array(
        z
          .object({
            row_ids: z.array(z.string().min(1)).min(2),
            reason: z.string().min(1).max(500),
            duplicate_type: z.enum(["within_batch", "existing_record"]),
            existing_id: z.string().optional(),
          })
          .strict(),
      )
      .max(100),
    quality_score: z.number().min(0).max(100),
    quality_summary: z.string().min(1).max(300),
  })
  .strict();
export type DataCleanupOutput = z.infer<typeof DataCleanupOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 5 — contact_mapping structured output
// ---------------------------------------------------------------------------

export const ContactMappingOutputSchema = z
  .object({
    classifications: z
      .array(
        z
          .object({
            row_id: z.string().min(1),
            entity_type: z.enum(["companies", "contacts", "leads", "ambiguous"]),
            confidence: z.number().min(0).max(1),
            reason: z.string().min(1).max(500),
          })
          .strict(),
      )
      .max(100),
    contact_company_links: z
      .array(
        z
          .object({
            contact_row_id: z.string().min(1),
            company_row_id: z.string().optional(),
            existing_company_id: z.string().optional(),
            company_name: z.string().min(1).max(300),
            confidence: z.number().min(0).max(1),
            match_basis: z.string().min(1).max(300),
          })
          .strict(),
      )
      .max(100),
    suggested_splits: z
      .array(
        z
          .object({
            row_id: z.string().min(1),
            reason: z.string().min(1).max(500),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();
export type ContactMappingOutput = z.infer<typeof ContactMappingOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 6 — project_radar structured output
// ---------------------------------------------------------------------------

const RADAR_ALERT_TYPES = [
  "stale_opportunity",
  "missing_boq",
  "inactive_account",
  "stage_bottleneck",
  "approaching_deadline",
  "pattern",
] as const;

const RADAR_ENTITY_TYPES = ["opportunities", "companies", "leads"] as const;

const SEVERITY_LEVELS = ["low", "medium", "high"] as const;

export const ProjectRadarOutputSchema = z
  .object({
    radar_alerts: z
      .array(
        z
          .object({
            alert_type: z.enum(RADAR_ALERT_TYPES),
            entity_type: z.enum(RADAR_ENTITY_TYPES),
            entity_id: z.string().min(1),
            entity_name: z.string().min(1).max(300),
            severity: z.enum(SEVERITY_LEVELS),
            description: z.string().min(1).max(500),
            recommended_action: z.string().min(1).max(500),
          })
          .strict(),
      )
      .max(100),
    pipeline_health_score: z.number().min(0).max(100),
    summary: z.string().min(1).max(500),
  })
  .strict();
export type ProjectRadarOutput = z.infer<typeof ProjectRadarOutputSchema>;

// ---------------------------------------------------------------------------
// Agent 7 — risk_finance structured output
// ---------------------------------------------------------------------------

const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;
const IMPACT_LEVELS = ["low", "medium", "high"] as const;

export const RiskFinanceOutputSchema = z
  .object({
    risk_score: z.number().min(0).max(100),
    risk_level: z.enum(RISK_LEVELS),
    risk_factors: z
      .array(
        z
          .object({
            factor: z.string().min(1).max(300),
            impact: z.enum(IMPACT_LEVELS),
            description: z.string().min(1).max(500),
            // Review 81/82: each risk carries its own fix and next step.
            solution: z.string().min(1).max(300).optional(),
            action: z.string().min(1).max(300).optional(),
          })
          .strict(),
      )
      .max(20),
    mitigations: z
      .array(
        z
          .object({
            action: z.string().min(1).max(300),
            priority: z.enum(IMPACT_LEVELS),
          })
          .strict(),
      )
      .max(20),
    confidence: z.number().min(0).max(1),
    disclaimer: z.string().min(1).max(500),
  })
  .strict();
export type RiskFinanceOutput = z.infer<typeof RiskFinanceOutputSchema>;

// commercial_risk_assessment (2026-08-04, widened to quotations/companies
// same day) intentionally reuses this exact shape — same risk_score/
// risk_level/risk_factors/mitigations model applied to a single RFQ,
// tender, quotation, or company/account instead of an opportunity. Kept as
// one schema (not four near-identical types) so the same AiRiskAssessment
// UI component can render any of them unchanged.
export const CommercialRiskOutputSchema = RiskFinanceOutputSchema;
export type CommercialRiskOutput = RiskFinanceOutput;

// ---------------------------------------------------------------------------
// project_job_notes (2026-08-04) — single Job Pipeline card (project_jobs
// row) analysis. suggested_notes is deliberately plain text, not committed
// anywhere by the orchestrator itself — the frontend's "Apply as note"
// action (a human-triggered write, not autonomous) is what may eventually
// copy it into project_jobs.ai_notes, matching this codebase's "AI never
// auto-applies" rule.
// ---------------------------------------------------------------------------

export const ProjectJobNotesOutputSchema = z
  .object({
    summary: z.string().min(1).max(500),
    suggested_notes: z.string().min(1).max(2000),
    risk_flags: z.array(z.string().min(1).max(300)).max(20),
    suggested_next_steps: z.array(z.string().min(1).max(300)).max(20),
    confidence: z.number().min(0).max(1),
    disclaimer: z.string().min(1).max(500),
  })
  .strict();
export type ProjectJobNotesOutput = z.infer<typeof ProjectJobNotesOutputSchema>;

// ---------------------------------------------------------------------------
// project_budget_variance (2026-08-04) — planned vs. actual analysis across
// a project's project_budget_items rows.
// ---------------------------------------------------------------------------

const BUDGET_VARIANCE_RISK_LEVELS = ["low", "medium", "high"] as const;

export const BudgetVarianceOutputSchema = z
  .object({
    overall_variance_pct: z.number().min(-1000).max(1000),
    risk_level: z.enum(BUDGET_VARIANCE_RISK_LEVELS),
    narrative: z.string().min(1).max(1000),
    over_budget_categories: z
      .array(
        z
          .object({
            category: z.string().min(1).max(200),
            variance_pct: z.number().min(-1000).max(1000),
            note: z.string().min(1).max(300),
          })
          .strict(),
      )
      .max(20),
    under_budget_categories: z
      .array(
        z
          .object({
            category: z.string().min(1).max(200),
            variance_pct: z.number().min(-1000).max(1000),
            note: z.string().min(1).max(300),
          })
          .strict(),
      )
      .max(20),
    recommended_actions: z.array(z.string().min(1).max(300)).max(20),
    confidence: z.number().min(0).max(1),
    disclaimer: z.string().min(1).max(500),
  })
  .strict();
export type BudgetVarianceOutput = z.infer<typeof BudgetVarianceOutputSchema>;

// ---------------------------------------------------------------------------
// sales_report_insights (2026-08-04) — narrative summary of the Reports
// dashboard's aggregate view (win rate, pipeline by stage, quotation funnel,
// lost reasons). Sentinel entityType "reports", like project_radar's
// "pipeline" — no single record to reference.
// ---------------------------------------------------------------------------

export const SalesReportInsightsOutputSchema = z
  .object({
    headline: z.string().min(1).max(300),
    key_insights: z.array(z.string().min(1).max(400)).max(20),
    risks: z.array(z.string().min(1).max(400)).max(20),
    recommended_actions: z.array(z.string().min(1).max(300)).max(20),
    confidence: z.number().min(0).max(1),
    disclaimer: z.string().min(1).max(500),
  })
  .strict();
export type SalesReportInsightsOutput = z.infer<typeof SalesReportInsightsOutputSchema>;

// ledger_tag_suggester — for a batch of untagged revenue/cost lines, a cost
// centre per line taken from the centres already in use (or null), with a
// confidence and a short reason. Entity "ledger_lines" is a sentinel.
export const LedgerTagSuggesterOutputSchema = z
  .object({
    suggestions: z
      .array(
        z.object({
          line_key: z.string().min(1).max(80),
          cost_center: z.string().regex(/^[A-Za-z0-9-]{1,20}$/).nullable(),
          confidence: z.number().min(0).max(1),
          reason: z.string().min(1).max(200),
        }).strict(),
      )
      .max(40),
    note: z.string().max(300),
  })
  .strict();
export type LedgerTagSuggesterOutput = z.infer<typeof LedgerTagSuggesterOutputSchema>;

// ---------------------------------------------------------------------------
// Import Intelligence v2 — 7 classification pipeline agents
// ---------------------------------------------------------------------------

const SOURCE_KINDS = [
  "client_relations", "project_reference", "sales_overview",
  "protenders_leads", "quotation_masterlist", "weekly_sales_update", "unknown",
] as const;

const SHEET_RECOMMENDED_ACTIONS = ["import", "skip", "review"] as const;
const CHANGE_RECOMMENDED_ACTIONS = ["proceed", "review", "hold"] as const;
const ROUTING_RECOMMENDATIONS = ["approve", "review", "hold"] as const;
const FINDING_SEVERITIES = ["info", "warning", "critical"] as const;
const CHANGE_SEVERITIES = ["info", "warning", "critical"] as const;

// Agent 8 — workbook_classifier
// Top-level uses strip (default) not strict: json_object mode lets the AI add
// explanatory fields; stripping them is safer than failing validation.
export const WorkbookClassifierOutputSchema = z
  .object({
    detected_source_kind: z.enum(SOURCE_KINDS),
    detected_entity_type: z.enum(IMPORT_TARGET_ENTITIES),
    destination_entities: z.array(z.enum(IMPORT_TARGET_ENTITIES)).max(10).optional(),
    confidence: z.number().min(0).max(1),
    rationale: z.string().min(1).max(500),
    sheet_summary: z
      .array(
        z.object({
          sheet_name: z.string().min(1).max(200),
          row_count: z.number().int().nonnegative(),
          notes: z.string().max(300),
        }),
      )
      .max(20),
    warnings: z.array(z.string().min(1).max(300)).max(10),
  });
export type WorkbookClassifierOutput = z.infer<typeof WorkbookClassifierOutputSchema>;

// Agent 9 — sheet_classifier
export const SheetClassifierOutputSchema = z
  .object({
    sheets: z
      .array(
        z.object({
          sheet_name: z.string().min(1).max(200),
          detected_entity_type: z.enum(IMPORT_TARGET_ENTITIES),
          confidence: z.number().min(0).max(1),
          recommended_action: z.enum(SHEET_RECOMMENDED_ACTIONS),
          rationale: z.string().min(1).max(300),
        }),
      )
      .max(20),
    recommended_primary_sheet: z.string().min(1).max(200),
    warnings: z.array(z.string().min(1).max(300)).max(10),
  });
export type SheetClassifierOutput = z.infer<typeof SheetClassifierOutputSchema>;

// Agent 10 — semantic_field_mapper
export const SemanticFieldMapperOutputSchema = z
  .object({
    proposals: z
      .array(
        z.object({
          source_column: z.string().min(1).max(200),
          suggested_target: z.string().min(1).max(200),
          confidence: z.number().min(0).max(1),
          rationale: z.string().min(1).max(300),
        }),
      )
      .max(100),
    unmapped_columns: z.array(z.string().min(1).max(200)).max(100),
    warnings: z.array(z.string().min(1).max(300)).max(10),
  });
export type SemanticFieldMapperOutput = z.infer<typeof SemanticFieldMapperOutputSchema>;

// Agent 11 — entity_extractor
export const EntityExtractorOutputSchema = z
  .object({
    split_proposals: z
      .array(
        z.object({
          source_row_id: z.string().uuid(),
          entities: z
            .array(
              z.object({
                entity_type: z.enum(IMPORT_TARGET_ENTITIES),
                proposed_payload: z.record(z.string(), z.unknown()),
                role: z.string().min(1).max(100),
              }),
            )
            .min(2)
            .max(10),
        }),
      )
      .max(50),
    multi_entity_count: z.number().int().nonnegative(),
    rationale: z.string().min(1).max(500),
  });
export type EntityExtractorOutput = z.infer<typeof EntityExtractorOutputSchema>;

// Agent 12 — relationship_resolver
export const RelationshipResolverOutputSchema = z
  .object({
    links: z
      .array(
        z.object({
          from_entity_ref: z.string().min(1).max(200),
          to_entity_ref: z.string().min(1).max(200),
          relationship_type: z.string().min(1).max(100),
          confidence: z.number().min(0).max(1),
          rationale: z.string().min(1).max(300),
        }),
      )
      .max(100),
    unresolved: z
      .array(
        z.object({
          entity_ref: z.string().min(1).max(200),
          reason: z.string().min(1).max(300),
        }),
      )
      .max(50),
  });
export type RelationshipResolverOutput = z.infer<typeof RelationshipResolverOutputSchema>;

// Agent 13 — change_interpreter
export const ChangeInterpreterOutputSchema = z
  .object({
    change_summary: z.string().min(1).max(500),
    new_records_count: z.number().int().nonnegative(),
    updated_records_count: z.number().int().nonnegative(),
    removed_records_count: z.number().int().nonnegative(),
    notable_changes: z
      .array(
        z.object({
          description: z.string().min(1).max(300),
          severity: z.enum(CHANGE_SEVERITIES),
        }),
      )
      .max(20),
    confidence: z.number().min(0).max(1),
    recommended_action: z.enum(CHANGE_RECOMMENDED_ACTIONS),
  });
export type ChangeInterpreterOutput = z.infer<typeof ChangeInterpreterOutputSchema>;

// Agent 14 — import_routing_reviewer
export const ImportRoutingReviewerOutputSchema = z
  .object({
    overall_recommendation: z.enum(ROUTING_RECOMMENDATIONS),
    confidence: z.number().min(0).max(1),
    findings: z
      .array(
        z.object({
          severity: z.enum(FINDING_SEVERITIES),
          title: z.string().min(1).max(100),
          description: z.string().min(1).max(300),
        }),
      )
      .max(20),
    requires_human_review: z.literal(true),
  });
export type ImportRoutingReviewerOutput = z.infer<typeof ImportRoutingReviewerOutputSchema>;

// deal_correspondence_summary — every point cites the email activity it came
// from, so a reader can open the source instead of trusting the summary.
const CitedPoint = z
  .object({
    text: z.string().min(1).max(400),
    source_ids: z.array(z.string().uuid()).min(1).max(5),
  })
  .strict();
export const DealCorrespondenceSummaryOutputSchema = z
  .object({
    current_status: z.string().min(1).max(800),
    client_asked: z.array(CitedPoint).max(8),
    we_owe: z.array(CitedPoint).max(8),
    next_step: CitedPoint.nullable(),
    missing_information: z.array(z.string().min(1).max(300)).max(10),
    confidence: z.number().min(0).max(1),
  })
  .strict();
export type DealCorrespondenceSummaryOutput = z.infer<typeof DealCorrespondenceSummaryOutputSchema>;

// rfq_pricer (2026-12-14) — per BOQ line, which of the comparables shown are
// truly comparable (cited as "<boq_line_id>:<price_book_line_id>", so a
// citation can only be one shown for that same line), and where in their band
// the line sits. No figure: the price is computed from the cited rows by SQL.
export const RfqPricerOutputSchema = z
  .object({
    lines: z
      .array(
        z
          .object({
            boq_line_id: z.string().uuid(),
            verdict: z.enum(["use_band", "weak_evidence", "no_evidence"]),
            position: z.enum(["low", "mid", "high"]).nullable(),
            source_ids: z.array(z.string().regex(/^[0-9a-f-]{36}:[0-9a-f-]{36}$/)).max(5),
            needs_supplier_quote: z.boolean(),
            reason: z.string().min(1).max(400),
          })
          .strict(),
      )
      .max(5),
    summary: z.string().min(1).max(600),
    requires_human_review: z.literal(true),
  })
  .strict();
export type RfqPricerOutput = z.infer<typeof RfqPricerOutputSchema>;


// tender_reader (2026-12-18) — one chunk of a tender file (a sheet's rows or a few PDF pages) read into
// proposed BOQ lines. Every line carries a verbatim quote and every fact its own quote; the server then
// checks the quotes against the staged text (tender-read.ts refineReaderOutput) and drops what it cannot
// find. No money field exists here: a price in a tender is not a proposal.
const TenderQuote = z.string().min(6).max(300);
const TenderFact = <T extends z.ZodType>(value: T) => z.object({ value, quote: TenderQuote }).strict().nullable();
export const TenderReaderOutputSchema = z
  .object({
    lines: z
      .array(
        z
          .object({
            sign_type: z.string().min(1).max(120),
            description: z.string().max(500).nullable(),
            quantity: z.number().gt(0).lt(1_000_000).nullable(),
            unit: z.string().max(20).nullable(),
            dimensions: z.string().max(120).nullable(),
            material: z.string().max(120).nullable(),
            location: z.string().max(120).nullable(),
            finish: TenderFact(z.string().min(1).max(120)),
            has_screen: TenderFact(z.boolean()),
            drawing_ref: TenderFact(z.string().min(1).max(80)),
            comply: z
              .object({ value: z.boolean().nullable(), note: z.string().max(300).nullable(), quote: TenderQuote })
              .strict()
              .nullable(),
            quote: TenderQuote,
            source: z.string().max(40),
            confidence: z.number().min(0).max(1),
          })
          .strict(),
      )
      .max(40),
    drawings: z
      .array(z.object({ ref: z.string().min(1).max(80), title: z.string().max(120).nullable(), quote: TenderQuote }).strict())
      .max(60),
    notes: z.array(z.string().min(1).max(200)).max(5),
  })
  .strict();
export type TenderReaderOutput = z.infer<typeof TenderReaderOutputSchema>;

// meeting_notes_draft (2026-11-19, Omar's image 27) — the salesperson's rough
// notes from a meeting, organised for the meeting record. A draft the person
// edits and saves; nothing is written by the orchestrator.
export const MeetingNotesDraftOutputSchema = z
  .object({
    notes: z.string().min(1).max(3000),
    decisions: z.array(z.string().min(1).max(300)).max(10),
    actions: z.array(z.string().min(1).max(300)).max(10),
    confidence: z.number().min(0).max(1),
  })
  .strict();
export type MeetingNotesDraftOutput = z.infer<typeof MeetingNotesDraftOutputSchema>;

// daily_email_brief — up to 10 of the person's client emails, most important
// first, each in two short lines and pointing at its email activity.
export const BRIEF_PRIORITIES = ["action", "important", "info"] as const;
export const DailyEmailBriefOutputSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            activity_id: z.string().uuid(),
            priority: z.enum(BRIEF_PRIORITIES),
            line1: z.string().min(1).max(180),
            line2: z.string().min(1).max(180),
          })
          .strict(),
      )
      .max(10),
    missing_information: z.array(z.string().min(1).max(300)).max(5),
  })
  .strict();
export type DailyEmailBriefOutput = z.infer<typeof DailyEmailBriefOutputSchema>;

// info_mail_triage — one info@ message: its category, a line in each language,
// and, for a request to price work, only what the email itself states.
export const INFO_MAIL_CATEGORIES = ["rfq", "quotation_request", "supplier", "finance", "hr", "general", "spam"] as const;
const nullableText = (max: number) => z.string().trim().min(1).max(max).nullable();
export const InfoMailTriageOutputSchema = z
  .object({
    category: z.enum(INFO_MAIL_CATEGORIES),
    confidence: z.number().min(0).max(1),
    summary_en: z.string().min(1).max(200),
    summary_ar: z.string().min(1).max(200),
    request: z
      .object({
        company: nullableText(200),
        contact_name: nullableText(200),
        phone: nullableText(40),
        email: nullableText(200),
        project_name: nullableText(300),
        location: nullableText(200),
        client_rfq_ref: nullableText(100),
        estimated_value: z.number().nonnegative().max(1e13).nullable(),
        currency: nullableText(10),
        scope: nullableText(1000),
        deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      })
      .strict()
      .nullable(),
  })
  .strict();
export type InfoMailTriageOutput = z.infer<typeof InfoMailTriageOutputSchema>;

// mail_request_read (2026-12-16): the same reading as info@ triage, widened to
// every field of New Intake the email can answer. The lists are the form's own
// (src/lib/inbox-actions.ts, src/lib/project-tracking.ts) and the database enums
// behind them; mail-category.deno-test.ts pins them against the frontend source.
export const INTAKE_REQUEST_TYPES = ["jih", "tender_contractor", "tender_government"] as const;
export const INTAKE_RFQ_FROM = ["owner_developer", "main_contractor", "consultant", "other"] as const;
export const INTAKE_SCOPES = ["supply_and_installation", "supply_only_signage", "supply_installation_others",
  "supply_only_others", "mockup_sample_request", "installation_only", "other"] as const;
export const INTAKE_LOCATIONS = ["riyadh", "jeddah", "makkah", "madinah", "dammam", "al_khobar", "dhahran",
  "jubail", "taif", "tabuk", "abha", "yanbu", "jazan", "buraydah", "hail", "other"] as const;
export const INTAKE_SITE_STAGES = ["early_planning", "design_development", "tender", "awarded", "under_construction",
  "excavation", "structure", "mep_finishing", "near_handover", "completed"] as const;
export const MailRequestReadOutputSchema = z
  .object({
    category: z.enum(INFO_MAIL_CATEGORIES),
    confidence: z.number().min(0).max(1),
    summary_en: z.string().min(1).max(200),
    summary_ar: z.string().min(1).max(200),
    request: z
      .object({
        company: nullableText(200),
        contact_name: nullableText(200),
        contact_title: nullableText(120),
        phone: nullableText(40),
        email: nullableText(200),
        project_name: nullableText(300),
        location: nullableText(200),
        location_city: z.enum(INTAKE_LOCATIONS).nullable(),
        client_rfq_ref: nullableText(100),
        request_type: z.enum(INTAKE_REQUEST_TYPES).nullable(),
        rfq_from: z.enum(INTAKE_RFQ_FROM).nullable(),
        client_owner: nullableText(200),
        main_contractor: nullableText(200),
        consultant: nullableText(200),
        scope_type: z.enum(INTAKE_SCOPES).nullable(),
        project_stage: z.enum(INTAKE_SITE_STAGES).nullable(),
        estimated_value: z.number().nonnegative().max(1e13).nullable(),
        currency: nullableText(10),
        scope: nullableText(1500),
        requirements: nullableText(1500),
        deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
        has_boq: z.boolean().nullable(),
        has_drawings: z.boolean().nullable(),
        has_specs: z.boolean().nullable(),
      })
      .strict()
      .nullable(),
  })
  .strict();
export type MailRequestReadOutput = z.infer<typeof MailRequestReadOutputSchema>;

// target_research: companies and projects only. No field can hold a person (D3, R2).
export const RESEARCH_REASON_CODES = ["ok", "not_ksa", "not_a_project", "no_fitout_scope", "completed", "too_early", "duplicate_story"] as const;
export const RESEARCH_PROJECT_STAGES = ["early_planning", "design_development", "tender", "awarded", "under_construction",
  "excavation", "structure", "mep_finishing", "near_handover", "completed", "unknown"] as const;
export const TargetResearchOutputSchema = z
  .object({
    relevant: z.boolean(),
    reason_code: z.enum(RESEARCH_REASON_CODES),
    project_name: nullableText(160),
    owner_company: nullableText(160),
    contractor_company: nullableText(160),
    city: nullableText(160),
    stage: z.enum(RESEARCH_PROJECT_STAGES).nullable(),
    confidence: z.enum(["high", "medium", "low"]),
  })
  .strict();
export type TargetResearchOutput = z.infer<typeof TargetResearchOutputSchema>;

// Lookup used by the orchestrator to validate whichever agent ran, without a
// switch statement scattered through the request-handling code.
export const AGENT_OUTPUT_SCHEMAS = {
  opportunity_evaluation: OpportunityEvaluationOutputSchema,
  old_data_classifier: OldDataClassifierOutputSchema,
  smart_followup_draft: SmartFollowupDraftOutputSchema,
  data_cleanup: DataCleanupOutputSchema,
  contact_mapping: ContactMappingOutputSchema,
  project_radar: ProjectRadarOutputSchema,
  risk_finance: RiskFinanceOutputSchema,
  workbook_classifier: WorkbookClassifierOutputSchema,
  sheet_classifier: SheetClassifierOutputSchema,
  semantic_field_mapper: SemanticFieldMapperOutputSchema,
  entity_extractor: EntityExtractorOutputSchema,
  relationship_resolver: RelationshipResolverOutputSchema,
  change_interpreter: ChangeInterpreterOutputSchema,
  import_routing_reviewer: ImportRoutingReviewerOutputSchema,
  commercial_risk_assessment: CommercialRiskOutputSchema,
  project_job_notes: ProjectJobNotesOutputSchema,
  project_budget_variance: BudgetVarianceOutputSchema,
  sales_report_insights: SalesReportInsightsOutputSchema,
  ledger_tag_suggester: LedgerTagSuggesterOutputSchema,
  deal_correspondence_summary: DealCorrespondenceSummaryOutputSchema,
  daily_email_brief: DailyEmailBriefOutputSchema,
  info_mail_triage: InfoMailTriageOutputSchema,
  mail_request_read: MailRequestReadOutputSchema,
  mail_inbox_scan: MailRequestReadOutputSchema,
  meeting_notes_draft: MeetingNotesDraftOutputSchema,
  rfq_pricer: RfqPricerOutputSchema,
  target_research: TargetResearchOutputSchema,
  tender_reader: TenderReaderOutputSchema,
} as const satisfies Record<AgentKey, z.ZodType>;

export const AGENT_OUTPUT_TYPES = {
  opportunity_evaluation: "recommendation",
  old_data_classifier: "staged_classification",
  smart_followup_draft: "draft",
  data_cleanup: "staged_classification",
  contact_mapping: "staged_classification",
  project_radar: "recommendation",
  risk_finance: "recommendation",
  workbook_classifier: "staged_classification",
  sheet_classifier: "staged_classification",
  semantic_field_mapper: "staged_classification",
  entity_extractor: "staged_classification",
  relationship_resolver: "staged_classification",
  change_interpreter: "recommendation",
  import_routing_reviewer: "recommendation",
  commercial_risk_assessment: "recommendation",
  project_job_notes: "recommendation",
  project_budget_variance: "recommendation",
  sales_report_insights: "recommendation",
  ledger_tag_suggester: "recommendation",
  deal_correspondence_summary: "recommendation",
  daily_email_brief: "recommendation",
  info_mail_triage: "staged_classification",
  meeting_notes_draft: "draft",
  rfq_pricer: "recommendation",
  target_research: "staged_classification",
  mail_request_read: "draft",
  mail_inbox_scan: "draft",
  tender_reader: "staged_classification",
} as const satisfies Record<AgentKey, OutputType>;

// ---------------------------------------------------------------------------
// Safe response envelope returned to the caller.
// ---------------------------------------------------------------------------

export const SuccessEnvelopeSchema = z
  .object({
    ok: z.literal(true),
    traceId: z.string().uuid(),
    outputId: z.string().uuid(),
    agent: z.enum(AGENT_KEYS),
    status: z.literal("pending_review"),
    result: z.unknown(),
  })
  .strict();

export const ErrorEnvelopeSchema = z
  .object({
    ok: z.literal(false),
    code: z.enum(AI_ERROR_CODES),
    message: z.string(),
    traceId: z.string().uuid().nullable(),
    // Only ever populated for AI_TRACE_PERSIST_FAILED: the output was
    // successfully created but the terminal trace event couldn't be
    // recorded. Carrying the id here is the "record enough metadata to
    // identify it" requirement — a human/ops can look the row up directly
    // even though the response itself is ok:false.
    outputId: z.string().uuid().optional(),
  })
  .strict();
