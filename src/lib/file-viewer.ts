/** What the in-system file viewer can show for a stored file; anything else is a download. */
export type ViewKind = "sheet" | "pdf" | "image" | "other";

const SHEET = /\.(xlsx|xlsm|xls|csv)$/i;

export function viewKind(name: string | null | undefined, mime: string | null | undefined): ViewKind {
  const n = (name ?? "").toLowerCase();
  const m = (mime ?? "").toLowerCase();
  if (m === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (m.startsWith("image/") && m !== "image/svg+xml") return "image";
  if (SHEET.test(n) || m.includes("spreadsheetml") || m === "application/vnd.ms-excel" || m === "text/csv") return "sheet";
  return "other";
}

/** A sheet is shown up to this many rows and columns; the rest is named, not silently dropped. */
export const VIEW_MAX_ROWS = 500;
export const VIEW_MAX_COLS = 40;

export function clipSheet(rows: unknown[][]): { rows: string[][]; cutRows: number; cutCols: number } {
  const width = Math.min(VIEW_MAX_COLS, rows.reduce((w, r) => Math.max(w, r.length), 0));
  const cut = (v: unknown) => (v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
  return {
    rows: rows.slice(0, VIEW_MAX_ROWS).map((r) => Array.from({ length: width }, (_, i) => cut(r[i]))),
    cutRows: Math.max(0, rows.length - VIEW_MAX_ROWS),
    cutCols: Math.max(0, rows.reduce((w, r) => Math.max(w, r.length), 0) - VIEW_MAX_COLS),
  };
}
