// =============================================================================
// Tender-file reader — the pure part (no I/O, no Deno or DOM API), shared by the
// browser (extraction and the review panel), the orchestrator (the tender_reader
// agent's refinement) and bun test. The SQL in 20261218100000 mirrors normKey
// exactly (tender_norm_key); the vectors in KEY_VECTORS are asserted on both sides.
//
// Everything a model says is checked against the text the pricer's browser staged:
// a line without a quote found in that text is dropped, a fact without its own
// quote is nulled. No Arabic-Indic digit appears in this file
// (arabic-digits.test.ts): they are converted by code point.
// =============================================================================

export const TENDER_READER_VERSION = "tender-reader-1";

export const CAPS = {
  chunkChars: 9000, // under the orchestrator's 12 000-character context limit with the prompt around it
  maxModelChunks: 60, // per run; the rest is named "not read: over cap"
  maxFiles: 40,
  maxChunks: 160,
  sheetRows: 2000,
  sheetsPerFile: 6,
  pdfPages: 150,
  fileBytes: 25 * 1024 * 1024,
  linesPerOutput: 40,
  titleBlockChars: 2000, // the first page's head: where a drawing number lives
} as const;

export const FILE_KINDS = ["boq", "specification", "drawing_list", "drawing", "other", "bim_model"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

/** How far a file got. Anything but "ok" is shown to the pricer by name; nothing is dropped silently. */
export type FileStatus =
  | "ok"
  | "truncated" // read, but a cap cut it (the manifest says where)
  | "unreadable" // a scan or a protected PDF: no text layer
  | "failed" // download or parse error
  | "not_supported_yet" // .ifc model, .dwg: the extension point
  | "skipped"; // kind "other": not part of the reading

// ---- Normalisation ----------------------------------------------------------

/** Western digits from Arabic-Indic (U+0660–0669) and extended (U+06F0–06F9); the rest of the text is untouched. */
function digitsToWestern(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);
    else if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0);
    else out += ch;
  }
  return out;
}

/** Comparison form of a text: western digits, no invisible marks, one space between words, lower case. */
export function normText(s: string): string {
  return digitsToWestern(s)
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]/g, "") // zero-width, bidi marks, tatweel
    .replace(/[\u00a0\s]+/g, " ")
    .trim()
    .toLowerCase();
}

/** Alphanumeric key (letters and digits of any script, nothing else): "A-101 / Rev.2" → "a101rev2". Mirrors SQL tender_norm_key. */
export function normKey(s: string): string {
  return normText(s).replace(/[^a-z0-9\u0621-\u064a]/g, "");
}

/** Pairs asserted by src/lib/tender-read.test.ts and by the pgTAP suite: the two implementations must agree. */
export const KEY_VECTORS: readonly (readonly [string, string])[] = [
  ["A-101 / Rev.2", "a101rev2"],
  ["  dwg  no. 12-B ", "dwgno12b"],
  ["S\u200b-0\u00a07", "s07"],
  ["", ""],
  ["---", ""],
];

// ---- Quotes -----------------------------------------------------------------

export const MIN_QUOTE_CHARS = 6;

/** Is `quote` really in `text`? Whitespace, case and digit script are ignored; a quote under 6 characters proves nothing. */
export function quoteInText(quote: string | null | undefined, text: string): boolean {
  if (!quote) return false;
  const q = normText(quote);
  return q.length >= MIN_QUOTE_CHARS && normText(text).includes(q);
}

/** Every number written in the text, western digits, thousands commas removed ("1,250" → 1250). */
export function numbersIn(text: string): number[] {
  const t = normText(text).replace(/(\d),(?=\d{3}\b)/g, "$1");
  return (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Is the quantity a number the quote itself states? Catches "Item 12" read as 12 units only when 12 is not in the quote. */
export const quantityInQuote = (q: number, quote: string): boolean => numbersIn(quote).includes(q);

// ---- Keyword evidence (deterministic facts with the matched text as the quote) --------

const SCREEN =
  /\b(?:led|lcd|oled|touch)\s*(?:screen|display|panel)\b|\b(?:video wall|digital signage|monitor|screen)\b|شاشة|شاشات/i;
const FINISH =
  /\b(?:paint(?:ed|ing)?|powder[- ]?coat(?:ed|ing)?|ral\s*\d{4}|anodi[sz]ed|brushed|polished|lacquer(?:ed)?|epoxy|galvani[sz]ed|matt?e?|gloss(?:y)?)\b|دهان|طلاء|مطلي|بودرة/i;

function evidence(re: RegExp, text: string): { quote: string } | null {
  const m = re.exec(text);
  if (!m) return null;
  const from = Math.max(0, m.index - 24);
  const to = Math.min(text.length, m.index + m[0].length + 24);
  const quote = text.slice(from, to).replace(/\s+/g, " ").trim();
  return quote.length >= MIN_QUOTE_CHARS ? { quote } : null;
}

/** has_screen / finish read from a row's own words, each with the words around the match as its quote. */
export function keywordFacts(rowText: string): {
  has_screen: { value: true; quote: string } | null;
  finish: { value: string; quote: string } | null;
} {
  const s = evidence(SCREEN, rowText);
  const f = evidence(FINISH, rowText);
  const fm = FINISH.exec(rowText);
  return {
    has_screen: s ? { value: true, quote: s.quote } : null,
    finish: f && fm ? { value: fm[0].trim().slice(0, 120), quote: f.quote } : null,
  };
}

// ---- Classification (rules; the model never classifies a file) --------------

export type ClassifyInput = {
  name: string;
  mime?: string | null;
  /** Sheet names with their first rows, when the file is a spreadsheet. */
  sheets?: { name: string; looksLikeBoq: boolean }[];
  /** Page texts, when the file is a PDF. */
  pages?: string[];
};

const RE_BOQ = /\b(?:boq|bill of quantit(?:y|ies)|schedule of quantit(?:y|ies)|quantities)\b|جدول الكميات|كميات/i;
const RE_DRAWING_LIST = /\b(?:drawing (?:list|register|schedule|index)|dwg list|transmittal)\b|قائمة المخططات|فهرس المخططات/i;
const RE_SPEC = /\b(?:specs?|specification|technical)\b|المواصفات/i;
const RE_DRAWING = /\b(?:ifc|issued for construction|drawings?|dwg|(?:floor|site|ceiling|roof) plan|elevation|layout|shop)\b|مخطط|رسم/i;
const RE_DRAWING_NO = /(?:^|[^a-z0-9])[a-z]{1,3}[-_ ]?\d{2,4}(?:[-_.][a-z0-9]{1,4})?(?:[^a-z0-9]|$)/i;

/** The kind of a file and why (the reason is shown next to the file so a wrong guess is easy to spot). */
export function classifyFile(f: ClassifyInput): { kind: FileKind; reason: string } {
  const n = f.name.toLowerCase();
  const mime = (f.mime ?? "").toLowerCase();
  if (n.endsWith(".ifc")) return { kind: "bim_model", reason: "BIM model (.ifc): not read yet" };
  if (/\.(dwg|dxf|rvt|skp|3dm)$/.test(n)) return { kind: "other", reason: "CAD model file: not read" };
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|tiff?)$/.test(n)) return { kind: "other", reason: "image: not read (no OCR yet)" };
  const isSheet = /\.(xlsx|xlsm|xls|csv)$/.test(n) || mime.includes("spreadsheetml") || mime === "text/csv" || mime === "application/vnd.ms-excel";
  if (isSheet) {
    if (f.sheets?.some((s) => s.looksLikeBoq)) return { kind: "boq", reason: "a sheet has quantity and description columns" };
    if (RE_DRAWING_LIST.test(n)) return { kind: "drawing_list", reason: "file name says drawing list" };
    if (RE_BOQ.test(n)) return { kind: "boq", reason: "file name says BOQ" };
    if (RE_SPEC.test(n)) return { kind: "specification", reason: "file name says specification" };
    return { kind: "other", reason: "no quantity column and no telling name" };
  }
  const isPdf = mime === "application/pdf" || n.endsWith(".pdf");
  if (isPdf) {
    const pages = f.pages ?? [];
    const head = pages.slice(0, 2).join(" ").slice(0, 3000);
    const perPage = pages.length ? pages.reduce((a, p) => a + p.length, 0) / pages.length : 0;
    if (RE_DRAWING_LIST.test(n) || RE_DRAWING_LIST.test(head)) return { kind: "drawing_list", reason: "says drawing list" };
    if (RE_BOQ.test(n) || RE_BOQ.test(head)) return { kind: "boq", reason: "says BOQ / bill of quantities" };
    // A drawing is a sheet with a title block: little running text, a drawing number, drawing words.
    if (RE_DRAWING.test(n) || (perPage < 800 && (RE_DRAWING_NO.test(f.name) || RE_DRAWING.test(head)))) {
      return { kind: "drawing", reason: perPage < 800 ? "drawing words or number, little running text" : "file name says drawing" };
    }
    if (RE_SPEC.test(n) || RE_SPEC.test(head)) return { kind: "specification", reason: "says specification" };
    return perPage >= 800
      ? { kind: "specification", reason: "running text, no drawing words" }
      : { kind: "other", reason: "little text, no telling name" };
  }
  return { kind: "other", reason: "type not read" };
}

/** A PDF with (almost) no text on every page is a scan: it is reported, never guessed at. */
export function isScanned(pages: string[]): boolean {
  if (!pages.length) return true;
  const withText = pages.filter((p) => p.replace(/\s+/g, "").length >= 20).length;
  return withText / pages.length < 0.2;
}

// ---- Chunking ---------------------------------------------------------------

export type Unit = { label: string; text: string };
export type Chunk = { locator: string; text: string; cut: boolean };

/** Fills chunks up to `max` characters from consecutive units (rows or pages); locator "first–last" of the unit labels. A unit longer than `max` is cut and marked. */
export function chunkUnits(units: Unit[], max: number = CAPS.chunkChars): Chunk[] {
  const out: Chunk[] = [];
  let buf: Unit[] = [];
  let len = 0;
  let cut = false;
  const flush = () => {
    if (!buf.length) return;
    const first = buf[0].label;
    const last = buf[buf.length - 1].label;
    out.push({ locator: first === last ? first : `${first}-${last}`, text: buf.map((u) => u.text).join("\n"), cut });
    buf = [];
    len = 0;
    cut = false;
  };
  for (const u of units) {
    let text = u.text;
    let wasCut = false;
    if (text.length > max) {
      text = text.slice(0, max);
      wasCut = true;
    }
    if (len + text.length + 1 > max) flush();
    buf.push({ label: u.label, text });
    len += text.length + 1;
    cut ||= wasCut;
  }
  flush();
  return out;
}

/** A sheet row as the model reads it: "R12: Sign type=P1 | Qty=4 | Size=900x2400", empty cells left out. */
export function rowToUnit(rowNumber: number, header: readonly unknown[], row: readonly unknown[]): Unit | null {
  const cells: string[] = [];
  row.forEach((v, i) => {
    const s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).replace(/\s+/g, " ").trim();
    if (!s) return;
    const h = header[i] == null ? "" : String(header[i]).replace(/\s+/g, " ").trim();
    cells.push(h && i < header.length ? `${h}=${s}` : s);
  });
  return cells.length ? { label: `R${rowNumber}`, text: `R${rowNumber}: ${cells.join(" | ")}` } : null;
}

/** A PDF page as the model reads it. */
export const pageToUnit = (pageNumber: number, text: string): Unit | null =>
  text.replace(/\s+/g, "").length ? { label: `p${pageNumber}`, text: `[p${pageNumber}] ${text.replace(/[ \t]+/g, " ").trim()}` } : null;

// ---- The model's output, after the checks -----------------------------------

type Fact<T> = { value: T; quote: string } | null;
export type ReaderLine = {
  sign_type: string;
  description: string | null;
  quantity: number | null;
  unit: string | null;
  dimensions: string | null;
  material: string | null;
  location: string | null;
  finish: Fact<string>;
  has_screen: Fact<boolean>;
  drawing_ref: Fact<string>;
  comply: { value: boolean | null; note: string | null; quote: string } | null;
  quote: string;
  source: string;
  confidence: number;
};
export type ReaderOutput = {
  lines: ReaderLine[];
  drawings: { ref: string; title: string | null; quote: string }[];
  notes: string[];
};
export type RefinedLine = ReaderLine & { flags: string[] };
export type RefineStats = { dropped_unverified: number; nulled_facts: number; qty_unverified: number; ref_dropped: number };
export type Refined = { lines: RefinedLine[]; drawings: ReaderOutput["drawings"]; notes: string[]; stats: RefineStats };

/** Confidence a flagged line may keep, and the lowest a line needs to be in a bulk accept. */
export const FLAGGED_CONFIDENCE_CAP = 0.4;
export const BULK_MIN_CONFIDENCE = 0.85;

/**
 * Checks a schema-valid model output against the text it was shown.
 * - a line whose quote is not in the text is dropped (the model made it up or misquoted);
 * - a fact (finish, has_screen, drawing_ref, comply) whose own quote is not in the text becomes null;
 * - a quantity that is not a number of the line's quote is nulled and the line flagged qty_unverified;
 * - drawing-list entries must be quoted too.
 * Never adds a value the model did not give.
 */
export function refineReaderOutput(out: ReaderOutput, chunkText: string): Refined {
  const stats: RefineStats = { dropped_unverified: 0, nulled_facts: 0, qty_unverified: 0, ref_dropped: 0 };
  const lines: RefinedLine[] = [];
  for (const l of out.lines) {
    if (!quoteInText(l.quote, chunkText)) {
      stats.dropped_unverified++;
      continue;
    }
    const flags: string[] = [];
    const keep = <T extends { quote: string } | null>(f: T): T => {
      if (f && !quoteInText(f.quote, chunkText)) {
        stats.nulled_facts++;
        return null as T;
      }
      return f;
    };
    let quantity = l.quantity;
    if (quantity != null && !quantityInQuote(quantity, l.quote)) {
      quantity = null;
      stats.qty_unverified++;
      flags.push("qty_unverified");
    }
    const fixed: RefinedLine = {
      ...l,
      quantity,
      finish: keep(l.finish),
      has_screen: keep(l.has_screen),
      drawing_ref: keep(l.drawing_ref),
      comply: keep(l.comply),
      flags,
    };
    // A comply with neither a yes/no nor a note says nothing.
    if (fixed.comply && fixed.comply.value == null && !fixed.comply.note) fixed.comply = null;
    if (quantity == null) flags.push("no_quantity");
    fixed.confidence = flags.length ? Math.min(l.confidence, FLAGGED_CONFIDENCE_CAP) : l.confidence;
    lines.push(fixed);
  }
  const drawings = out.drawings.filter((d) => {
    const ok = quoteInText(d.quote, chunkText);
    if (!ok) stats.ref_dropped++;
    return ok;
  });
  return { lines, drawings, notes: out.notes, stats };
}

/** May this proposal be part of "accept all high-confidence"? Never comply, never a flagged or duplicate line. */
export function bulkAcceptable(p: { confidence: number; flags: readonly string[]; hasComply?: boolean }): boolean {
  return p.confidence >= BULK_MIN_CONFIDENCE && p.flags.length === 0 && !p.hasComply;
}

// ---- Drawing cross-check (mirrors the SQL in tender_read_finalize) -----------

export type DrawingStatus = "found" | "missing" | "not_stated";

/**
 * A stated reference is found when its key sits inside the key of an attached drawing's file name or
 * title block; missing when stated and found nowhere (also when no drawing is attached); not_stated
 * when the line gives none. A key under 3 characters never matches (it would match everything).
 */
export function drawingStatus(ref: string | null | undefined, drawingKeys: readonly string[]): DrawingStatus {
  const k = ref ? normKey(ref) : "";
  if (!k) return "not_stated";
  if (k.length < 3) return "missing";
  return drawingKeys.some((d) => d.includes(k)) ? "found" : "missing";
}

/** A line's identity across the xlsx and the pdf of the same BOQ: sign type or description, quantity, unit. */
export const duplicateKey = (l: { sign_type: string; description?: string | null; quantity?: number | null; unit?: string | null }) =>
  [normKey(l.sign_type || l.description || ""), l.quantity ?? "", normKey(l.unit ?? "")].join("|");
