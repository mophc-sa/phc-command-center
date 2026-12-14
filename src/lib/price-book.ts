/**
 * The price book on the pricing-file screen (RFQ pricer step 4): historical
 * evidence per BOQ line, the "outside the range" flag, and the figure the AI's
 * position implies — computed here from the rows it cited, never taken from the model.
 */
import { supabase } from "@/integrations/supabase/client";

export type BookComparable = {
  line_id: string;
  description: string;
  quote_year: number;
  area_ratio: number;
  cost_sar: number;
  selling_sar: number | null;
};

export type RevisionBand = {
  boq_line_id: string;
  line_position: number;
  family: string;
  tenders: number;
  newest_year: number | null;
  cost_low_sar: number | null;
  cost_mid_sar: number | null;
  cost_high_sar: number | null;
  selling_tenders: number;
  selling_low_sar: number | null;
  selling_mid_sar: number | null;
  selling_high_sar: number | null;
  comparables: BookComparable[];
};

export async function listRevisionBands(revisionId: string): Promise<RevisionBand[]> {
  const { data, error } = await supabase.rpc("price_book_revision_bands" as never, { _revision_id: revisionId } as never);
  if (error) throw error;
  return (data ?? []) as RevisionBand[];
}

/** One month and sign family of the learning loop (RFQ pricer step 5). Percentages, null when nothing to count. */
export type ScoreboardRow = {
  month: string;
  family: string;
  lines: number;
  files: number;
  banded: number;
  cost_inside_pct: number | null;
  within_15_pct: number | null;
  median_bias_pct: number | null;
  selling_banded: number;
  selling_inside_pct: number | null;
  files_won: number;
  files_lost: number;
  median_hours_to_price: number | null;
};

export type PromotionRow = {
  family: string;
  lines: number;
  deals: number;
  within_15_pct: number;
  median_bias_pct: number;
  promoted: boolean;
};

export async function listScoreboard(): Promise<ScoreboardRow[]> {
  const { data, error } = await supabase.rpc("price_book_scoreboard" as never);
  if (error) throw error;
  return (data ?? []) as ScoreboardRow[];
}

export async function listPromotion(): Promise<PromotionRow[]> {
  const { data, error } = await supabase.rpc("price_book_promotion" as never);
  if (error) throw error;
  return (data ?? []) as PromotionRow[];
}

/** The agent works on chunks of this many lines; a chunk's entity is its first line. */
export const PRICER_CHUNK = 5;

/** First line of each agent chunk, in the agent's own order (line_position). */
export const chunkStarts = (bands: RevisionBand[]) =>
  [...bands].sort((a, b) => a.line_position - b.line_position).filter((_, i) => i % PRICER_CHUNK === 0).map((b) => b.boq_line_id);

export type BandFlag = "below" | "inside" | "above";

/** Where a figure sits against the historical range; null when there is no range or no figure. */
export function bandFlag(value: number | null | undefined, low: number | null, high: number | null): BandFlag | null {
  if (value == null || !Number.isFinite(value) || low == null || high == null) return null;
  if (value < low) return "below";
  if (value > high) return "above";
  return "inside";
}

export type PricerLine = {
  boq_line_id: string;
  verdict: "use_band" | "weak_evidence" | "no_evidence";
  position: "low" | "mid" | "high" | null;
  source_ids: string[];
  needs_supplier_quote: boolean;
  reason: string;
};

/** The agent's lines, keeping only citations of comparables shown for that same line. */
export function pricerLines(output: unknown): Map<string, PricerLine> {
  const lines = (output as { lines?: PricerLine[] } | null)?.lines ?? [];
  const out = new Map<string, PricerLine>();
  for (const l of lines) {
    if (!l || typeof l.boq_line_id !== "string") continue;
    out.set(l.boq_line_id, { ...l, source_ids: (l.source_ids ?? []).filter((id) => id.startsWith(`${l.boq_line_id}:`)) });
  }
  return out;
}

/** The cost the agent's position implies, over the comparables it cited: min / median / max. */
export function pricerFigure(line: PricerLine, comparables: BookComparable[]): number | null {
  if (line.verdict === "no_evidence" || !line.position) return null;
  const cited = new Set(line.source_ids.map((id) => id.split(":")[1]));
  const costs = comparables.filter((c) => cited.has(c.line_id)).map((c) => c.cost_sar).sort((a, b) => a - b);
  if (costs.length === 0) return null;
  if (line.position === "low") return costs[0];
  if (line.position === "high") return costs[costs.length - 1];
  const m = Math.floor(costs.length / 2);
  return costs.length % 2 ? costs[m] : Math.round(((costs[m - 1] + costs[m]) / 2) * 100) / 100;
}
