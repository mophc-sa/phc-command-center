/**
 * Turns the archive extraction (price-memory-extract/out/lines.*.jsonl) into
 * price-book rows: one line per (tender, item), one price per distinct
 * (contractor, supplier USD rate, selling SAR rate). Design:
 * docs/superpowers/specs/2026-12-14-rfq-pricer-design.md step 1.
 *
 * Only selection and deduplication live here. Family, mounting, illumination,
 * size and UoM class are computed in SQL (price_book_classify and friends in
 * 20261214100000_price_book_lines.sql), so an archive line and a new RFQ line
 * are classified by the same code.
 */

export type RawRow = {
  code: string | null;
  contractor: string | null;
  path: string;
  revision: string | null;
  sheet: string | null;
  row: number | string | null;
  item_code: string | null;
  description: string | null;
  dimensions_text: string | null;
  width_m: number | null;
  height_m: number | null;
  depth_m: number | null;
  material: string | null;
  uom: string | null;
  qty: number | null;
  rate_sar: number | null;
  rate_usd: number | null;
  is_lump_sum: boolean | null;
};

// The nine projects Mo excluded on 2026-12-12 (mirrors price_book_excluded; the DB trigger is the real guard).
export const EXCLUDED_CODES = new Set([
  "AB25096", "AH26025", "AH26085", "AN23149-FA", "BA24127", "OM25167", "OM26020", "OM26075-FA",
]);

// Sheets recorded in the handoff as another trade or another currency, not signage supplier cost.
const OTHER_TRADE_SHEETS: Record<string, RegExp> = {
  OM25014: /^PVT_BUILD/i,
  OM25020: /^(K ?- ?ACCESSORIES|Specialty Equipment)/i,
  NI25008: /civil/i,
};

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export const normDesc = (d: string | null) =>
  (d ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();

/** Dedup key: the normalised description plus the size exactly as given (text, else the extractor's sides). */
export const itemKey = (r: RawRow) => {
  const dims = (r.dimensions_text ?? "").toLowerCase().replace(/\s+/g, "");
  const sides = [r.width_m, r.height_m, r.depth_m].map((v) => (num(v) ? v : "")).join("x");
  return `${normDesc(r.description)}|${dims || (sides === "xx" ? "" : sides)}`;
};

/** Year from the code's digits (OM24189 → 2024); the register's year wins at load time where it exists. */
export const codeYear = (code: string) => {
  const m = code.match(/^[A-Z]{2}(\d{2})\d{3}/);
  return m ? 2000 + Number(m[1]) : null;
};

export type DropReason =
  | "no_code" | "excluded" | "lump_sum" | "no_usd_rate" | "implausible_rate" | "other_trade_sheet"
  | "hidden_sheet" | "loose_folder_copy" | "tender_clone" | "exact_copy";

export type BookLine = {
  tender_code: string; item_key: string; description: string; dimensions_text: string | null;
  width_m: number | null; height_m: number | null; depth_m: number | null;
  material: string | null; uom: string | null; supplier: string; quote_year: number | null;
};
export type BookPrice = {
  item_key: string; tender_code: string; contractor: string | null; revision: string | null;
  source_path: string; source_sheet: string | null; source_row: string | null; qty: number | null;
  rate_usd: number; rate_sar: number | null;
};

const LOOSE = /\/(Marie|Projects)\//;

export function buildBook(rows: RawRow[]) {
  const dropped: Record<DropReason, number> = {
    no_code: 0, excluded: 0, lump_sum: 0, no_usd_rate: 0, implausible_rate: 0, other_trade_sheet: 0,
    hidden_sheet: 0, loose_folder_copy: 0, tender_clone: 0, exact_copy: 0,
  };
  type Kept = { r: RawRow; code: string; key: string };
  const kept: Kept[] = [];
  for (const r of rows) {
    const code = r.code?.trim();
    if (!code) { dropped.no_code++; continue; }
    if (EXCLUDED_CODES.has(code)) { dropped.excluded++; continue; }
    if (r.is_lump_sum) { dropped.lump_sum++; continue; }
    if (!num(r.rate_usd) || r.rate_usd <= 0) { dropped.no_usd_rate++; continue; }
    if (r.rate_usd < 1 || r.rate_usd > 200_000) { dropped.implausible_rate++; continue; }
    if (/\[hidden\]|\(hide/i.test(r.sheet ?? "")) { dropped.hidden_sheet++; continue; }
    if (OTHER_TRADE_SHEETS[code]?.test(r.sheet ?? "")) { dropped.other_trade_sheet++; continue; }
    kept.push({ r, code, key: itemKey(r) });
  }

  // Marie/ and Projects/ hold copies of project-folder files: drop a loose row the project folder already has.
  const fp = (k: Kept) => `${k.code}|${k.key}|${k.r.rate_usd}`;
  const inProjectFolder = new Set(kept.filter((k) => !LOOSE.test(k.r.path)).map(fp));
  const afterLoose = kept.filter((k) => {
    if (LOOSE.test(k.r.path) && inProjectFolder.has(fp(k))) { dropped.loose_folder_copy++; return false; }
    return true;
  });

  // A tender whose (item, rate) pairs are ≥80% another tender's is a copy (FA26058 Tabuk = Abqiq): count it once.
  const pairs = new Map<string, Set<string>>();
  for (const k of afterLoose) {
    const s = pairs.get(k.code) ?? new Set<string>();
    s.add(`${k.key}|${k.r.rate_usd}`);
    pairs.set(k.code, s);
  }
  const clones = new Set<string>();
  const codes = [...pairs.keys()].sort();
  for (const a of codes) {
    const sa = pairs.get(a)!;
    if (sa.size < 5) continue;
    for (const b of codes) {
      if (a === b || clones.has(b)) continue;
      const sb = pairs.get(b)!;
      if (sb.size < sa.size || (sb.size === sa.size && b > a)) continue; // keep the larger, or the earlier code
      let hit = 0;
      for (const p of sa) if (sb.has(p)) hit++;
      if (hit / sa.size >= 0.8) { clones.add(a); break; }
    }
  }
  const afterClones = afterLoose.filter((k) => {
    if (clones.has(k.code)) { dropped.tender_clone++; return false; }
    return true;
  });

  const lines = new Map<string, BookLine>();
  const prices = new Map<string, BookPrice>();
  for (const { r, code, key } of afterClones) {
    const lk = `${code}|${key}`;
    if (!lines.has(lk)) {
      lines.set(lk, {
        tender_code: code, item_key: key, description: (r.description ?? "").trim(),
        dimensions_text: r.dimensions_text, width_m: num(r.width_m) ? r.width_m : null,
        height_m: num(r.height_m) ? r.height_m : null, depth_m: num(r.depth_m) ? r.depth_m : null,
        material: r.material, uom: r.uom,
        // shortcut: supplier is assumed COSUN (100 of 100 Production/ invoices), upgrade when a row names its supplier.
        supplier: "COSUN", quote_year: codeYear(code),
      });
    }
    const rate_sar = num(r.rate_sar) && r.rate_sar > 0 ? r.rate_sar : null;
    const pk = `${lk}|${r.contractor ?? ""}|${r.rate_usd}|${rate_sar ?? ""}`;
    if (prices.has(pk)) { dropped.exact_copy++; continue; }
    prices.set(pk, {
      item_key: key, tender_code: code, contractor: r.contractor, revision: r.revision, source_path: r.path,
      source_sheet: r.sheet, source_row: r.row === null ? null : String(r.row), qty: num(r.qty) ? r.qty : null,
      rate_usd: r.rate_usd as number, rate_sar,
    });
  }
  return { lines: [...lines.values()], prices: [...prices.values()], dropped, clones: [...clones].sort() };
}
