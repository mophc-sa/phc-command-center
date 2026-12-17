/**
 * The BOQ as a sheet (2026-12-17): pure helpers for the editable grid on the
 * Package tab. A typed or pasted cell becomes the patch pricing_boq_line_update
 * takes; pasted rows beyond the existing lines become new lines. No network.
 */
import { parseBool, parseInstallType } from "@/lib/boq-import";
import type { InstallType } from "@/lib/pricing";
import type { BoqImportLine, BoqLineRow, FreeColumn } from "@/lib/pricing-actions";
import type { Bi } from "@/lib/pricing-text";

export type SheetKey =
  | "sign_type" | "description" | "quantity" | "unit" | "install_type" | "width_mm" | "height_mm"
  | "weight_kg" | "mount_height_m" | "material" | "location" | "has_screen" | "needs_floor_cut"
  | "finish" | "comply" | "comply_note" | "drawing_ref" | "drawing_missing";

/** "tri" is yes / no / not stated (comply). A `free` column is user-defined: its key is the column key and its value lives in line.extra. */
export type SheetCol = { key: string; kind: "text" | "number" | "install" | "bool" | "tri"; label: Bi; required?: boolean; free?: true };

export const SHEET_COLS: readonly SheetCol[] = [
  { key: "sign_type", kind: "text", required: true, label: { en: "Sign", ar: "اللوحة" } },
  { key: "description", kind: "text", label: { en: "Description", ar: "الوصف" } },
  { key: "quantity", kind: "number", required: true, label: { en: "Qty", ar: "الكمية" } },
  { key: "unit", kind: "text", label: { en: "Unit", ar: "الوحدة" } },
  { key: "install_type", kind: "install", label: { en: "Install", ar: "التركيب" } },
  { key: "width_mm", kind: "number", label: { en: "Width (mm)", ar: "العرض (مم)" } },
  { key: "height_mm", kind: "number", label: { en: "Height (mm)", ar: "الارتفاع (مم)" } },
  { key: "weight_kg", kind: "number", label: { en: "Weight (kg)", ar: "الوزن (كجم)" } },
  { key: "mount_height_m", kind: "number", label: { en: "Mount height (m)", ar: "ارتفاع التركيب (م)" } },
  { key: "material", kind: "text", label: { en: "Material", ar: "الخامة" } },
  { key: "location", kind: "text", label: { en: "Location", ar: "الموقع" } },
  { key: "has_screen", kind: "bool", label: { en: "Screen", ar: "شاشة" } },
  { key: "needs_floor_cut", kind: "bool", label: { en: "Floor cut", ar: "قص أرضية" } },
  { key: "finish", kind: "text", label: { en: "Finish / paint", ar: "التشطيب / الدهان" } },
  { key: "comply", kind: "tri", label: { en: "Comply", ar: "مطابقة" } },
  { key: "comply_note", kind: "text", label: { en: "Comply note", ar: "ملاحظة المطابقة" } },
  { key: "drawing_ref", kind: "text", label: { en: "Drawing ref", ar: "مرجع الرسم" } },
  { key: "drawing_missing", kind: "bool", label: { en: "Missing drawing", ar: "رسم ناقص" } },
];

/** The fixed columns, then the BOQ's free ones (named by their owner, so one name serves both languages). */
export const sheetCols = (free: readonly FreeColumn[]): SheetCol[] => [
  ...SHEET_COLS,
  ...free.map((f): SheetCol => ({ key: f.key, kind: f.type, label: { en: f.name, ar: f.name }, free: true })),
];

export type CellValue = string | number | boolean | InstallType | null;
/** What pricing_boq_line_update takes: fixed columns by name, free ones inside `extra`. */
export type LinePatch = Record<string, CellValue | Record<string, CellValue>>;
/** One cell as a patch for pricing_boq_line_update. */
export const cellPatch = (col: SheetCol, value: CellValue): LinePatch => (col.free ? { extra: { [col.key]: value } } : { [col.key]: value });
export type CellResult = { ok: true; value: CellValue } | { ok: false; error: Bi };

const BAD_NUMBER: Bi = { en: "Not a number", ar: "ليست رقماً" };
const BAD_INSTALL: Bi = { en: "Unknown install type", ar: "نوع تركيب غير معروف" };
const BAD_BOOL: Bi = { en: "Use yes or no", ar: "استخدم نعم أو لا" };
const REQUIRED: Bi = { en: "Required", ar: "مطلوب" };
const LATER: Bi = { en: "A new row takes this column once it exists: paste this column again", ar: "يقبل الصف الجديد هذا العمود بعد إنشائه: الصق العمود مرة أخرى" };
const POSITIVE: Bi = { en: "Must be above zero", ar: "يجب أن تكون أكبر من صفر" };

/** Numbers as typed in Excel: thousands commas, Arabic-Indic digits. */
function toNumber(raw: string): number {
  // Arabic-Indic (U+0660..) and Persian (U+06F0..) digits to Western; the separators Excel prints in Arabic.
  const s = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[,\u066c\s]/g, "")
    .replace("\u066b", ".");
  return s === "" ? NaN : Number(s);
}

/** What a typed or pasted cell means for its column. */
export function parseCell(col: SheetCol, raw: string): CellResult {
  const s = raw.trim();
  switch (col.kind) {
    case "text":
      return s === "" && col.required ? { ok: false, error: REQUIRED } : { ok: true, value: s === "" ? null : s };
    case "number": {
      if (s === "") return col.required ? { ok: false, error: REQUIRED } : { ok: true, value: null };
      const n = toNumber(s);
      if (!Number.isFinite(n)) return { ok: false, error: BAD_NUMBER };
      if (col.key === "quantity" && n <= 0) return { ok: false, error: POSITIVE };
      // A free number keeps four decimals, what the database stores; more would only be refused there.
      return { ok: true, value: col.free ? Math.round(n * 1e4) / 1e4 : n };
    }
    case "install": {
      if (s === "") return { ok: true, value: null };
      const k = parseInstallType(s);
      return k ? { ok: true, value: k } : { ok: false, error: BAD_INSTALL };
    }
    case "tri": {
      if (s === "") return { ok: true, value: null };
      const b = parseBool(s);
      return b == null ? { ok: false, error: BAD_BOOL } : { ok: true, value: b };
    }
    case "bool": {
      if (s === "") return { ok: true, value: false };
      const b = parseBool(s);
      return b == null ? { ok: false, error: BAD_BOOL } : { ok: true, value: b };
    }
  }
}

/** The cell as the text an editor starts from. */
export function cellText(col: SheetCol, line: BoqLineRow): string {
  const v = col.free ? line.extra?.[col.key] : line[col.key as keyof BoqLineRow];
  if (v == null) return "";
  if (col.kind === "bool") return v ? "yes" : "";
  if (col.kind === "tri") return v ? "yes" : "no";
  return String(v);
}

/** Excel's clipboard text as rows of cells; a quoted cell may hold tabs and line breaks. */
export function parsePaste(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const t = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === "\t") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

export type PastePlan = {
  /** Edits to existing lines: line id → patch. */
  updates: { lineId: string; patch: LinePatch; row: number }[];
  /** Rows past the last line (or pasted into the empty tail): new lines. */
  adds: BoqImportLine[];
  /** Problems by pasted row (1-based) and column label, so the person can fix the text. */
  errors: { row: number; col: SheetCol; error: Bi }[];
};

/**
 * Where a pasted block lands: from (row, col) of the sheet, over the existing
 * lines and then as new lines. A row with a bad cell is skipped whole and named.
 */
export function planPaste(lines: BoqLineRow[], startRow: number, startCol: number, cells: string[][], cols: readonly SheetCol[] = SHEET_COLS): PastePlan {
  const plan: PastePlan = { updates: [], adds: [], errors: [] };
  cells.forEach((cellsRow, r) => {
    const target = startRow + r;
    const patch: Record<string, CellValue> = {};
    const free: Record<string, CellValue> = {};
    let bad = false;
    cellsRow.forEach((raw, c) => {
      const col = cols[startCol + c];
      if (!col) return;
      const res = parseCell(col, raw);
      if (!res.ok) { bad = true; plan.errors.push({ row: r + 1, col, error: res.error }); return; }
      if (col.free) free[col.key] = res.value;
      else patch[col.key] = res.value;
    });
    if (bad) return;
    const existing = lines[target];
    if (existing) {
      const full: LinePatch = Object.keys(free).length > 0 ? { ...patch, extra: free } : patch;
      if (Object.keys(full).length > 0) plan.updates.push({ lineId: existing.id, patch: full, row: r + 1 });
      return;
    }
    // A new line needs its two required columns; a half-pasted row is named, not guessed.
    if (typeof patch.sign_type !== "string" || typeof patch.quantity !== "number") {
      const missing = typeof patch.sign_type !== "string" ? SHEET_COLS[0] : SHEET_COLS[2];
      plan.errors.push({ row: r + 1, col: missing, error: REQUIRED });
      return;
    }
    // pricing_boq_import has no place for these: say so, rather than drop them quietly.
    const later: SheetKey[] = ["comply", "comply_note", "drawing_ref", "drawing_missing"];
    for (const k of later) {
      const v = patch[k];
      if (v != null && v !== false) plan.errors.push({ row: r + 1, col: cols.find((c) => c.key === k) ?? SHEET_COLS[0], error: LATER });
      delete patch[k];
    }
    for (const k of Object.keys(free)) {
      if (free[k] != null) plan.errors.push({ row: r + 1, col: cols.find((c) => c.key === k) ?? SHEET_COLS[0], error: LATER });
    }
    plan.adds.push({ ...(patch as unknown as BoqImportLine) });
  });
  return plan;
}
