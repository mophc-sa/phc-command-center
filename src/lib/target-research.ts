// Target research finds in Discovery (design docs/superpowers/specs/2026-12-15-target-research-design.md).
// A find is a lead with source "research:*" and its evidence in extra_data.research.
import { supabase } from "@/integrations/supabase/client";
import { safeUrl } from "@/lib/target-daily";

export interface Evidence { title: string; url: string; publisher: string | null; published_at: string | null }
export interface PossibleDuplicate { kind: "lead" | "opportunity"; id: string; name: string; similarity: number }
export interface ResearchFind {
  evidence: Evidence[];
  suggestedCompanyId: string | null;
  ownerCompany: string | null;
  duplicates: PossibleDuplicate[];
  tooEarly: boolean;
}

export const isResearchLead = (l: { source?: string | null }) => typeof l.source === "string" && l.source.startsWith("research:");

/** The research block of a lead, cleaned: only http(s) links, at most 5 of each. Null for any other lead. */
export function researchOf(l: { source?: string | null; extra_data?: unknown }): ResearchFind | null {
  if (!isResearchLead(l)) return null;
  const r = ((l.extra_data as Record<string, unknown> | null)?.research ?? {}) as Record<string, unknown>;
  const evidence = (Array.isArray(r.evidence) ? r.evidence : []).flatMap((e: any) => {
    const url = safeUrl(e?.url);
    return url ? [{ title: String(e.title ?? "").slice(0, 300), url, publisher: e.publisher ?? null, published_at: e.published_at ?? null }] : [];
  }).slice(0, 5);
  const duplicates = (Array.isArray(r.possible_duplicates) ? r.possible_duplicates : []).filter(
    (d: any) => (d?.kind === "lead" || d?.kind === "opportunity") && typeof d.id === "string",
  ).slice(0, 5) as PossibleDuplicate[];
  return {
    evidence,
    suggestedCompanyId: typeof r.suggested_company_id === "string" ? r.suggested_company_id : null,
    ownerCompany: typeof r.owner_company === "string" ? r.owner_company : null,
    duplicates,
    tooEarly: r.reason_code === "too_early",
  };
}

// Stages a reviewer may pick on Accept ("unknown" is not an answer).
export const ACCEPT_STAGES = ["awarded", "excavation", "structure", "under_construction", "mep_finishing", "near_handover",
  "tender", "design_development", "early_planning"] as const;

export const REJECT_CODES = [
  { value: "not_signage", en: "No signage scope", ar: "لا نطاق لافتات" },
  { value: "duplicate", en: "Duplicate", ar: "مكرر" },
  { value: "not_ksa", en: "Not in Saudi Arabia", ar: "خارج السعودية" },
  { value: "too_small", en: "Too small", ar: "صغير جدًا" },
  { value: "other", en: "Other", ar: "أخرى" },
] as const;

/** Rejection reason as stored: "code: note", so source quality can be counted by code. */
export const rejectReason = (code: string, note: string) => `${code}: ${note.trim()}`.slice(0, 1000);

export async function acceptFind(leadId: string, stage: string, contractor: string, companyId: string | null) {
  const { error } = await supabase.rpc("research_accept" as never, {
    _lead: leadId, _stage: stage, _contractor: contractor, _company: companyId,
  } as never);
  if (error) throw error;
}
