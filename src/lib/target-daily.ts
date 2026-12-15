// =============================================================================
// Daily 10 (20261215100000_target_daily_10.sql): each Daily 10 rep gets their
// ten best target accounts every working morning; one tap closes a pick with an
// outcome and the next date. The score and its parts come from target_priority();
// this file only reads and explains them.
// =============================================================================

import { supabase } from "@/integrations/supabase/client";
import { addDays } from "@/lib/riyadh-day";

export type PickOutcome = "spoke" | "no_answer" | "meeting_booked" | "sent_info" | "wrong_contact" | "not_relevant";

export type PickReason = {
  timing?: number; relationship?: number; value?: number; buyer?: number; tier?: number;
  won_before?: boolean; quoted_before?: boolean; confidence?: "high" | "medium" | "low";
};

export type DailyPick = {
  pick_id: string; pick_date: string; rank: number; score: number; reason: PickReason | null;
  outcome: PickOutcome | null; closed_at: string | null; rolled_over: boolean;
  lead_id: string; project_name: string; location: string | null; main_contractor_guess: string | null;
  lead_extra: Record<string, any> | null; research_notes: string | null; source_url: string | null;
  company_id: string | null; company_name: string | null; company_phone: string | null; company_website: string | null;
  contact_name: string | null; contact_title: string | null; contact_phone: string | null; contact_linkedin: string | null;
  built_today: boolean;
};

export type DailyRun = {
  owner_id: string; owner_name: string | null; run_date: string; list_size: number;
  rolled: number; closed_that_day: number; meetings: number;
};

export const OUTCOMES: { value: PickOutcome; en: string; ar: string; nextInDays: number | null }[] = [
  { value: "spoke", en: "Spoke", ar: "تم التواصل", nextInDays: 7 },
  { value: "no_answer", en: "No answer", ar: "لم يرد", nextInDays: 2 },
  { value: "meeting_booked", en: "Meeting booked", ar: "حُجز اجتماع", nextInDays: 3 },
  { value: "sent_info", en: "Sent profile", ar: "أُرسل الملف", nextInDays: 5 },
  { value: "wrong_contact", en: "Wrong contact", ar: "جهة خاطئة", nextInDays: 3 },
  // The server sets 180 days when no date is given.
  { value: "not_relevant", en: "Not relevant", ar: "غير مناسب", nextInDays: null },
];

export function defaultNextDate(outcome: PickOutcome, today: string): string {
  const d = OUTCOMES.find((o) => o.value === outcome)?.nextInDays;
  return d == null ? "" : addDays(today, d);
}

/** Why this account is on today's list, largest part first; zero parts are left out. */
export function reasonChips(r: PickReason | null, ar: boolean): string[] {
  if (!r) return [];
  const parts: [number, string][] = [
    [r.timing ?? 0, ar ? `التوقيت ${r.timing}` : `Timing ${r.timing}`],
    [r.relationship ?? 0, r.won_before ? (ar ? "عميل سابق" : "Past client") : r.quoted_before ? (ar ? "سبق التسعير له" : "Quoted before") : (ar ? "علاقة" : "Relationship")],
    [r.value ?? 0, ar ? `الحجم ${r.value}` : `Size ${r.value}`],
    [r.buyer ?? 0, ar ? "المشتري معروف" : "Buyer known"],
    [r.tier ?? 0, ar ? `أهمية الاسم ${r.tier}` : `Name weight ${r.tier}`],
  ];
  return parts.filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, s]) => s);
}

/** LinkedIn is a search link only: nothing is fetched; the rep pastes the profile they find (D3). */
export function linkedinSearchUrl(company: string | null, project: string): string {
  const q = `${company ?? project} procurement`;
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(q)}`;
}

/** Only http(s) links reach an href. */
export function safeUrl(u: unknown): string | null {
  return typeof u === "string" && /^https?:\/\//i.test(u.trim()) ? u.trim() : null;
}

/** The 2-week gate (spec): ≥60% of each list closed on ≥7 of 10 days, and ≥3 meetings per rep. */
export function gate(runs: DailyRun[]): { owner_name: string; days: number; goodDays: number; closed: number; listed: number; meetings: number; pass: boolean }[] {
  const by = new Map<string, DailyRun[]>();
  for (const r of runs) by.set(r.owner_id, [...(by.get(r.owner_id) ?? []), r]);
  return [...by.values()].map((rs) => {
    const goodDays = rs.filter((r) => r.list_size > 0 && r.closed_that_day / r.list_size >= 0.6).length;
    const meetings = rs.reduce((s, r) => s + r.meetings, 0);
    return {
      owner_name: rs[0].owner_name ?? "—",
      days: rs.length,
      goodDays,
      closed: rs.reduce((s, r) => s + r.closed_that_day, 0),
      listed: rs.reduce((s, r) => s + r.list_size, 0),
      meetings,
      pass: goodDays >= 7 && meetings >= 3,
    };
  });
}

export async function isDailyOwner(uid: string): Promise<boolean> {
  const { data, error } = await supabase.from("target_daily_owners" as never).select("owner_id").eq("owner_id", uid).eq("active", true);
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function dailyList(): Promise<DailyPick[]> {
  const { data, error } = await supabase.rpc("target_daily_list" as never);
  if (error) throw error;
  return (data ?? []) as DailyPick[];
}

export async function closePick(pickId: string, outcome: PickOutcome, note: string, next: string): Promise<void> {
  const { error } = await supabase.rpc("target_pick_close" as never, {
    _pick_id: pickId, _outcome: outcome, _note: note.trim() || null, _next_touch_on: next || null,
  } as never);
  if (error) throw error;
}

export async function buildToday(): Promise<number> {
  const { data, error } = await supabase.rpc("target_daily_build" as never);
  if (error) throw error;
  return Number(data ?? 0);
}

export type LeadPriority = {
  lead_id: string; score: number; parts: PickReason | null; confidence: PickReason["confidence"];
  eligible: boolean; hold_reason: "completed" | "too_early" | "do_not_target" | null;
};

/** Discovery's one score: the Daily 10 priority for a page of leads. */
export async function leadPriorities(ids: string[]): Promise<Map<string, LeadPriority>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc("lead_priorities" as never, { _ids: ids.slice(0, 500) } as never);
  if (error) throw error;
  return new Map(((data ?? []) as LeadPriority[]).map((p) => [p.lead_id, p]));
}

export function holdLabel(h: LeadPriority["hold_reason"], ar: boolean): string | null {
  if (h === "completed") return ar ? "مكتمل — خارج العشرة" : "Completed — not picked";
  if (h === "too_early") return ar ? "مبكر — خارج العشرة" : "Too early — not picked";
  if (h === "do_not_target") return ar ? "لا تستهدف" : "Do not target";
  return null;
}

/** Highest priority first; leads without a score last, then newest. */
export function byPriority<T extends { id: string; created_at?: string | null }>(rows: T[], p: Map<string, LeadPriority>): T[] {
  return [...rows].sort((a, b) =>
    (p.get(b.id)?.score ?? -1) - (p.get(a.id)?.score ?? -1) ||
    String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
}

export async function dailySummary(from: string, to: string): Promise<DailyRun[]> {
  const { data, error } = await supabase.rpc("target_daily_summary" as never, { _from: from, _to: to } as never);
  if (error) throw error;
  return (data ?? []) as DailyRun[];
}
