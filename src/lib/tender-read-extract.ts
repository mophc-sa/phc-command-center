// =============================================================================
// Tender reader, step 1 (in the browser): turn the files already fetched and
// parsed into what tender_read_start stages — a manifest of files (kind and
// status named by rules, never by the model) and chunks of text. A clean BOQ
// sheet becomes det_lines here (no model call); everything else is text for the
// model. Pure: fetching bytes and parsing PDFs is in tender-read-actions.ts.
// =============================================================================
import { findHeaderRow, guessMapping, looksLikeBoq, mapRows, type ColumnMapping } from "@/lib/boq-import";
import {
  CAPS, chunkUnits, classifyFile, isScanned, keywordFacts, pageToUnit, rowToUnit,
  type FileKind, type FileStatus, type ReaderLine, type Unit,
} from "../../supabase/functions/_shared/tender-read";

export type SourceContent =
  | { type: "sheets"; sheets: { name: string; rows: unknown[][] }[] }
  | { type: "pages"; pages: string[]; truncated?: boolean }
  | { type: "none"; status: Extract<FileStatus, "failed" | "unreadable" | "not_supported_yet" | "skipped">; reason: string };

export type SourceFile = { document_id: string; name: string; mime: string | null; content: SourceContent };

export type StagedFile = {
  document_id: string; name: string; kind: FileKind; status: FileStatus; reason: string;
  rows?: number; pages?: number; note?: string; title_text?: string;
};
export type StagedChunk = { seq: number; document_id: string; locator: string; text: string; det_lines?: ReaderLine[] };
export type Reading = { files: StagedFile[]; chunks: StagedChunk[] };

const ROW_NO = /^R(\d+):/;

/** One mapped BOQ row as the reader's own line shape, quoting the row it came from. */
function detLine(sheet: string, rows: unknown[][], header: number, mapping: ColumnMapping, rowNo: number, unitText: string): ReaderLine | null {
  const { lines } = mapRows([rows[header] ?? [], rows[rowNo - 1] ?? []], 0, mapping);
  const l = lines[0];
  if (!l) return null;
  const kw = keywordFacts(unitText);
  return {
    sign_type: l.sign_type, description: l.description ?? null, quantity: l.quantity, unit: l.unit ?? null,
    dimensions: l.dimensions ?? null, material: l.material ?? null, location: l.location ?? null,
    finish: l.finish ? { value: l.finish, quote: unitText.slice(0, 300) } : kw.finish,
    has_screen: kw.has_screen, drawing_ref: null, comply: null,
    quote: unitText.slice(0, 300), source: `${sheet}!R${rowNo}`, confidence: 0.9,
  };
}

export function buildReading(sources: SourceFile[]): Reading {
  const files: StagedFile[] = [];
  const chunks: StagedChunk[] = [];
  const push = (document_id: string, unitsList: Unit[], det?: (unitText: string, label: string) => ReaderLine | null) => {
    for (const c of chunkUnits(unitsList)) {
      const text = c.text;
      const staged: StagedChunk = { seq: chunks.length + 1, document_id, locator: c.locator, text };
      if (det) {
        staged.det_lines = text.split("\n").flatMap((t) => { const l = det(t, t.match(ROW_NO)?.[0] ?? ""); return l ? [l] : []; });
      }
      chunks.push(staged);
    }
  };

  for (const s of sources.slice(0, CAPS.maxFiles)) {
    const base = { document_id: s.document_id, name: s.name };
    const c = s.content;
    if (c.type === "none") {
      const kind = classifyFile({ name: s.name, mime: s.mime }).kind;
      files.push({ ...base, kind, status: c.status, reason: c.reason });
      continue;
    }

    if (c.type === "sheets") {
      const info = c.sheets.slice(0, CAPS.sheetsPerFile).map((sh) => {
        const rows = sh.rows.slice(0, CAPS.sheetRows);
        const header = findHeaderRow(rows);
        const mapping = guessMapping(rows[header] ?? []);
        return { name: sh.name, rows, header, mapping, boq: looksLikeBoq(mapping) };
      });
      const cls = classifyFile({ name: s.name, mime: s.mime, sheets: info.map((i) => ({ name: i.name, looksLikeBoq: i.boq })) });
      let rowsSeen = 0;
      let unread = 0;
      for (const sh of info) {
        const units: Unit[] = [];
        sh.rows.forEach((r, i) => {
          if (i <= sh.header) return;
          const u = rowToUnit(i + 1, sh.rows[sh.header] ?? [], r);
          if (u) units.push({ label: `${sh.name}!${u.label}`, text: u.text });
        });
        rowsSeen += units.length;
        if (cls.kind === "boq" && sh.boq) {
          const before = chunks.length;
          push(s.document_id, units.map((u) => ({ label: u.label, text: u.text })), (t) => {
            const n = t.match(ROW_NO)?.[1];
            return n ? detLine(sh.name, sh.rows, sh.header, sh.mapping, Number(n), t) : null;
          });
          unread += units.length - chunks.slice(before).reduce((a, k) => a + (k.det_lines?.length ?? 0), 0);
        } else if (units.length) {
          push(s.document_id, units);
        }
      }
      files.push({
        ...base, kind: cls.kind, status: c.sheets.length > CAPS.sheetsPerFile || c.sheets.some((x) => x.rows.length > CAPS.sheetRows) ? "truncated" : "ok",
        reason: cls.reason, rows: rowsSeen, ...(unread > 0 ? { note: `${unread} rows had no usable quantity` } : {}),
      });
      continue;
    }

    // PDF text, page by page.
    const pages = c.pages.slice(0, CAPS.pdfPages);
    const cls = classifyFile({ name: s.name, mime: s.mime, pages });
    if (isScanned(pages)) {
      files.push({ ...base, kind: cls.kind, status: "unreadable", reason: "scanned PDF: no text layer (no OCR yet)", pages: c.pages.length });
      continue;
    }
    const status: FileStatus = c.truncated || c.pages.length > CAPS.pdfPages ? "truncated" : "ok";
    if (cls.kind === "drawing") {
      // A drawing is not read by the model: only its title block, so a reference can be matched to it.
      files.push({ ...base, kind: "drawing", status, reason: cls.reason, pages: c.pages.length, title_text: pages[0]?.slice(0, CAPS.titleBlockChars) ?? "" });
    } else if (cls.kind === "boq" || cls.kind === "specification" || cls.kind === "drawing_list") {
      push(s.document_id, pages.flatMap((p, i) => { const u = pageToUnit(i + 1, p); return u ? [u] : []; }));
      files.push({ ...base, kind: cls.kind, status, reason: cls.reason, pages: c.pages.length });
    } else {
      files.push({ ...base, kind: cls.kind, status: "skipped", reason: cls.reason, pages: c.pages.length });
    }
  }

  // The staging cap: the run takes at most maxChunks; what does not fit is named, not dropped silently.
  if (chunks.length > CAPS.maxChunks) {
    const over = new Set(chunks.slice(CAPS.maxChunks).map((k) => k.document_id));
    chunks.length = CAPS.maxChunks;
    for (const f of files) if (over.has(f.document_id)) { f.status = "truncated"; f.note = `${f.note ? f.note + "; " : ""}over ${CAPS.maxChunks} chunks: the tail is not read`; }
  }
  return { files, chunks };
}
