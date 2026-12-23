import { supabase } from "@/integrations/supabase/client";

// Not in the generated types yet (migration 20261223150000); same untyped wrapper as the other new finance modules.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export type Preference = { id: string; note: string };
export type FeedbackRow = { agent_key: string; total: number; accepted: number; rejected: number };

export async function listPreferences(): Promise<Preference[]> {
  const { data, error } = await db.from("ai_user_preferences").select("id, note").order("created_at");
  if (error) throw error;
  return data as Preference[];
}
export async function addPreference(note: string) {
  const { error } = await db.rpc("ai_pref_add", { _note: note });
  if (error) throw error;
}
export async function deletePreference(id: string) {
  const { error } = await db.rpc("ai_pref_delete", { _id: id });
  if (error) throw error;
}
export async function feedbackStats(): Promise<FeedbackRow[]> {
  const { data, error } = await db.rpc("ai_feedback_stats");
  if (error) throw error;
  return (data as FeedbackRow[]).map((r) => ({ ...r, total: Number(r.total), accepted: Number(r.accepted), rejected: Number(r.rejected) }));
}

export type Hint = { agent: string; kind: "often_rejected" | "well_accepted"; rate: number; total: number };
/** Only with enough history: at least 5 decided outputs of one agent. Rejected 60%+ suggests a preference; accepted 80%+ suggests using it more. */
export function feedbackHints(rows: FeedbackRow[]): Hint[] {
  const out: Hint[] = [];
  for (const r of rows) {
    const decided = r.accepted + r.rejected;
    if (decided < 5) continue;
    if (r.rejected / decided >= 0.6) out.push({ agent: r.agent_key, kind: "often_rejected", rate: r.rejected / decided, total: decided });
    else if (r.accepted / decided >= 0.8) out.push({ agent: r.agent_key, kind: "well_accepted", rate: r.accepted / decided, total: decided });
  }
  return out;
}

/** The person who asked decides their own tag-suggester output (apply = accepted, dismiss = rejected). */
export async function decideOwnOutput(id: string, decision: "accepted" | "rejected") {
  const { error } = await db.rpc("ai_output_decide_own", { _id: id, _decision: decision });
  if (error) throw error;
}
