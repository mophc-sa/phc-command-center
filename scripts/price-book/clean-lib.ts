/**
 * Turns the archive extraction (price-memory-extract/out/lines.*.jsonl) into
 * price-book rows: one line per (tender, item), one price per distinct
 * (contractor, supplier USD rate, selling SAR rate). Pure functions only, so
 * every rule below has a test. Design: docs/superpowers/specs/2026-12-14-rfq-pricer-design.md step 1.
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

export type Dims = { a: number; b: number; c: number | null };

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

/**
 * Sizes in metres from the text, or null. A single number ("200") is not a size —
 * that is the pollution the dimension-only key suffered. Unit: explicit mm/cm/m wins;
 * otherwise numbers above 20 are millimetres, smaller ones metres.
 */
export function parseDims(text: string | null): Dims | null {
  if (!text) return null;
  const t = text.toLowerCase().replace(/,/g, ".");
  const m = t.match(/(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*[wdhl]?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*[wdhl]?(?:\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?)?/);
  if (!m) return null;
  const vals = [m[1], m[3], m[5]].filter((v) => v !== undefined).map(Number);
  const units = [m[2], m[4], m[6]];
  const trailing = t.slice((m.index ?? 0) + m[0].length).match(/^\s*(mm|cm|m)\b/)?.[1];
  const unit = units.find(Boolean) ?? trailing ?? (Math.max(...vals) > 20 ? "mm" : "m");
  const f = unit === "mm" ? 0.001 : unit === "cm" ? 0.01 : 1;
  const metres = vals.map((v, i) => v * (units[i] === "mm" ? 0.001 : units[i] === "cm" ? 0.01 : units[i] === "m" ? 1 : f));
  if (metres.some((v) => v <= 0 || v > 30)) return null;
  // Face = the two largest sides, depth = the smallest: robust to W×H×D vs W×D×H (FA26036).
  const s = [...metres].sort((x, y) => y - x);
  return { a: round(s[0]), b: round(s[1]), c: s.length === 3 ? round(s[2]) : null };
}

/** Falls back to the extractor's own width/height when the text has no parseable size. */
export function dimsOf(r: RawRow): Dims | null {
  const p = parseDims(r.dimensions_text);
  if (p) return p;
  if (num(r.width_m) && num(r.height_m) && r.width_m > 0 && r.height_m > 0 && r.width_m <= 30 && r.height_m <= 30) {
    const s = [r.width_m, r.height_m, ...(num(r.depth_m) && r.depth_m > 0 ? [r.depth_m] : [])].sort((x, y) => y - x);
    return { a: round(s[0]), b: round(s[1]), c: s.length === 3 ? round(s[2]) : null };
  }
  return null;
}

const round = (v: number) => Math.round(v * 10000) / 10000;

export type Family =
  | "pylon_totem" | "channel_letters" | "directory_map" | "directional" | "regulatory_safety"
  | "vehicular_parking" | "identification" | "informational" | "other";

// First match wins; order goes from the most specific product to the most generic.
const FAMILY_RULES: [Family, RegExp][] = [
  ["pylon_totem", /\b(pylon|totem|monolith)/],
  ["channel_letters", /\b(channel letter|built[- ]?up letter|3d letter|letters?\b|logo)/],
  ["directory_map", /\b(directory|map|you are here)|خريطة|دليل/],
  ["directional", /\b(directional|direction|wayfinding)|إرشادي|اتجاه/],
  ["regulatory_safety", /\b(fire|exit|evacuation|warning|regulat|rules|smoking|safety|hazard|mandatory|prohibit)|تحذير|سلامة|حريق/],
  ["vehicular_parking", /\b(vehicular|parking|car park|traffic|road)|مواقف/],
  ["identification", /\b(identification|room|door sign|id sign|id\b|amenity|plaque|name ?plate|lift|toilet|wc|pictogram|seat number)|تعريف/],
  ["informational", /\b(information|interpretive)|معلومات/],
  // Sign-type codes from the schedules (ID02, DY403, REG-EXT07) when the text names nothing else.
  ["identification", /\bidi?s?[- ]?\d/],
  ["directional", /\b(dr|ds|dy|dir)[- ]?\d/],
  ["regulatory_safety", /\b(rg|reg)[- ]?(ext)?\d*\d/],
];

export function classifyFamily(description: string | null): Family {
  const d = (description ?? "").toLowerCase();
  return FAMILY_RULES.find(([, re]) => re.test(d))?.[0] ?? "other";
}

export type Mount = "suspended" | "freestanding" | "wall" | "other";
export function classifyMount(description: string | null): Mount {
  const d = (description ?? "").toLowerCase();
  if (/suspended|ceiling|hung/.test(d)) return "suspended";
  if (/free[- ]?standing|post|pylon|totem|ground mounted|floor standing/.test(d)) return "freestanding";
  if (/wall|door|flag mounted|projecting|fixed to/.test(d)) return "wall";
  return "other";
}

export const isIlluminated = (description: string | null) =>
  /illuminat|\bled\b|back[- ]?lit|\blit\b|lighting|light box|lightbox/.test((description ?? "").toLowerCase());

export type UomClass = "each" | "m2" | "lm" | "other";
export function uomClass(uom: string | null): UomClass {
  const u = (uom ?? "").toLowerCase().replace(/[.\s]/g, "");
  if (/^(nr|no|nos|ea|each|pcs?|pc|unit|units|set|sets|item|qty|number)$/.test(u)) return "each";
  if (/^(m2|sqm|sm|m²)$/.test(u)) return "m2";
  if (/^(lm|m|rm|lin\.?m|meter|metre)$/.test(u)) return "lm";
  return "other";
}

export const normDesc = (d: string | null) =>
  (d ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();

export const itemKey = (r: RawRow, dims: Dims | null) =>
  `${normDesc(r.description)}|${dims ? `${dims.a}x${dims.b}${dims.c !== null ? `x${dims.c}` : ""}` : ""}`;

/** Year from the code's digits (OM24189 → 2024); the register's year wins at load time where it exists. */
export const codeYear = (code: string) => {
  const m = code.match(/^[A-Z]{2}(\d{2})\d{3}/);
  return m ? 2000 + Number(m[1]) : null;
};

export type DropReason =
  | "no_code" | "excluded" | "lump_sum" | "no_usd_rate" | "implausible_rate" | "other_trade_sheet"
  | "hidden_sheet" | "loose_folder_copy" | "tender_clone" | "exact_copy";

export type BookLine = {
  tender_code: string; item_key: string; description: string; family: Family; mount: Mount;
  illuminated: boolean; size_a_m: number | null; size_b_m: number | null; size_c_m: number | null;
  material: string | null; uom: string | null; uom_class: UomClass; supplier: string; quote_year: number | null;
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
  type Kept = { r: RawRow; code: string; dims: Dims | null; key: string };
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
    const dims = dimsOf(r);
    kept.push({ r, code, dims, key: itemKey(r, dims) });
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
  for (const { r, code, dims, key } of afterClones) {
    const lk = `${code}|${key}`;
    if (!lines.has(lk)) {
      lines.set(lk, {
        tender_code: code, item_key: key, description: (r.description ?? "").trim(),
        family: classifyFamily(r.description), mount: classifyMount(r.description),
        illuminated: isIlluminated(r.description), size_a_m: dims?.a ?? null, size_b_m: dims?.b ?? null,
        size_c_m: dims?.c ?? null, material: r.material, uom: r.uom, uom_class: uomClass(r.uom),
        // shortcut: supplier is assumed COSUN (100 of 100 Production/ invoices), upgrade when a row names its supplier.
        supplier: "COSUN", quote_year: codeYear(code),
      });
    }
    const rate_sar = num(r.rate_sar) && r.rate_sar > 0 ? r.rate_sar : null;
    const pk = `${lk}|${r.contractor ?? ""}|${r.rate_usd}|${rate_sar ?? ""}`;
    if (prices.has(pk)) { dropped.exact_copy++; continue; }
    prices.set(pk, {
      item_key: key, tender_code: code, contractor: r.contractor, revision: r.revision, source_path: r.path,
      source_sheet: r.sheet, source_row: r.row === null ? null : String(r.row), qty: num(r.qty) ? r.qty : null, rate_usd: r.rate_usd as number, rate_sar,
    });
  }
  return { lines: [...lines.values()], prices: [...prices.values()], dropped, clones: [...clones].sort() };
}
