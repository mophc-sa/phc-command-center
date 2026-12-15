/**
 * The BOQ as a sheet (2026-12-17): pure helpers for the editable grid on the
 * Package tab. A typed or pasted cell becomes the patch pricing_boq_line_update
 * takes; pasted rows beyond the existing lines become new lines. No network.
 */
import { parseBool, parseInstallType } from "@/lib/boq-import";
import type { InstallType } from "@/lib/pricing";
import type { BoqImportLine, BoqLineRow } from "@/lib/pricing-actions";
import type { Bi } from "@/lib/pricing-text";

export type SheetKey =
  | "sign_type" | "description" | "quantity" | "unit" | "install_type" | "width_mm" | "height_mm"
  | "weight_kg" | "mount_height_m" | "material" | "location" | "has_screen" | "needs_floor_cut";

export type SheetCol = { key: SheetKey; kind: "text" | "number" | "install" | "bool"; label: Bi; required?: boolean };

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
];

export type CellValue = string | number | boolean | InstallType | null;
export type CellResult = { ok: true; value: CellValue } | { ok: false; error: Bi };

const BAD_NUMBER: Bi = { en: "Not a number", ar: "ليست رقماً" };
const BAD_INSTALL: Bi = { en: "Unknown install type", ar: "نوع تركيب غير معروف" };
const BAD_BOOL: Bi = { en: "Use yes or no", ar: "استخدم نعم أو لا" };
const REQUIRED: Bi = { en: "Required", ar: "مطلوب" };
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
      return { ok: true, value: n };
    }
    case "install": {
      if (s === "") return { ok: true, value: null };
      const k = parseInstallType(s);
      return k ? { ok: true, value: k } : { ok: false, error: BAD_INSTALL };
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
  const v = line[col.key as keyof BoqLineRow];
  if (v == null) return "";
  if (col.kind === "bool") return v ? "yes" : "";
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
  updates: { lineId: string; patch: Record<string, CellValue>; row: number }[];
  /** Rows past the last line (or pasted into the empty tail): new lines. */
  adds: BoqImportLine[];
  /** Problems by pasted row (1-based) and column label, so the person can fix the text. */
  errors: { row: number; col: SheetCol; error: Bi }[];
};

/**
 * Where a pasted block lands: from (row, col) of the sheet, over the existing
 * lines and then as new lines. A row with a bad cell is skipped whole and named.
 */
export function planPaste(lines: BoqLineRow[], startRow: number, startCol: number, cells: string[][]): PastePlan {
  const plan: PastePlan = { updates: [], adds: [], errors: [] };
  cells.forEach((cellsRow, r) => {
    const target = startRow + r;
    const patch: Record<string, CellValue> = {};
    let bad = false;
    cellsRow.forEach((raw, c) => {
      const col = SHEET_COLS[startCol + c];
      if (!col) return;
      const res = parseCell(col, raw);
      if (!res.ok) { bad = true; plan.errors.push({ row: r + 1, col, error: res.error }); return; }
      patch[col.key] = res.value;
    });
    if (bad) return;
    const existing = lines[target];
    if (existing) {
      if (Object.keys(patch).length > 0) plan.updates.push({ lineId: existing.id, patch, row: r + 1 });
      return;
    }
    // A new line needs its two required columns; a half-pasted row is named, not guessed.
    if (typeof patch.sign_type !== "string" || typeof patch.quantity !== "number") {
      const missing = typeof patch.sign_type !== "string" ? SHEET_COLS[0] : SHEET_COLS[2];
      plan.errors.push({ row: r + 1, col: missing, error: REQUIRED });
      return;
    }
    plan.adds.push({ ...(patch as unknown as BoqImportLine) });
  });
  return plan;
}
