// =============================================================================
// Tender reader, browser side: fetch the package's files, extract text, stage a
// reading (RPC), run the tender_reader agent chunk by chunk through the one
// ai-orchestrator, then finalize. Proposals are read from boq_line_proposals and
// applied only through tender_proposals_apply (a pricer's explicit click).
// Authorization is in SQL; these only call it (dbMessage() shows its message).
// =============================================================================
import { supabase } from "@/integrations/supabase/client";
import { readWorkbookBuffer } from "@/lib/boq-import";
import { runAiAgent } from "@/lib/ai-orchestrator-actions";
import type { EntityDocument } from "@/lib/document-actions";
import { resolveAttachmentUrl } from "@/lib/storage-actions";
import { buildReading, type SourceContent, type SourceFile } from "@/lib/tender-read-extract";
import { CAPS, TENDER_READER_VERSION, type FileStatus } from "../../supabase/functions/_shared/tender-read";

const db = supabase as unknown as { from: (t: string) => any };

async function call<T = Record<string, unknown>>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  return data as T;
}

export type TenderMode = "off" | "shadow" | "live";

export async function getTenderMode(): Promise<TenderMode> {
  const { data, error } = await db.from("tender_reader_settings").select("mode").maybeSingle();
  if (error) throw error;
  return ((data as { mode?: TenderMode } | null)?.mode ?? "off") as TenderMode;
}
export const setTenderMode = (mode: TenderMode) => call("tender_reader_set_mode", { _mode: mode });

export type Proposal = {
  id: string; run_id: string; kind: "new_line" | "update_line"; target_line_id: string | null; origin: "sheet" | "model";
  fields: Record<string, unknown>;
  evidence: { document_id?: string; locator?: string; source?: string; quote?: string; facts?: Record<string, string>; drawing_listed?: boolean };
  confidence: number; flags: string[]; drawing_status: "found" | "missing" | "not_stated"; drawing_document_id: string | null;
  status: "pending" | "accepted" | "edited" | "rejected" | "stale";
};
export type RunFile = { document_id: string; name: string; kind: string; status: FileStatus; reason?: string; note?: string; pages?: number; rows?: number };
export type TenderRun = { id: string; status: "reading" | "ready" | "failed" | "superseded"; mode: "shadow" | "live"; files: RunFile[]; stats: Record<string, number>; created_at: string };

export async function latestRun(fileId: string): Promise<TenderRun | null> {
  const { data, error } = await db.from("tender_read_runs").select("id, status, mode, files, stats, created_at")
    .eq("pricing_file_id", fileId).neq("status", "superseded").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return (data ?? null) as TenderRun | null;
}

export async function listProposals(runId: string): Promise<Proposal[]> {
  const { data, error } = await db.from("boq_line_proposals")
    .select("id, run_id, kind, target_line_id, origin, fields, evidence, confidence, flags, drawing_status, drawing_document_id, status")
    .eq("run_id", runId).order("created_at", { ascending: true }).limit(1000);
  if (error) throw error;
  return (data ?? []) as Proposal[];
}

export type Decision = { id: string; action: "accept" | "reject"; patch?: Record<string, unknown> };
export const applyProposals = (fileId: string, decisions: Decision[]) =>
  call<{ new_lines: number; updated_lines: number; rejected: number; stale: number }>("tender_proposals_apply", { _file_id: fileId, _decisions: decisions });
export const continueReading = (runId: string) => call<number>("tender_read_continue", { _run_id: runId });
export const shadowReport = (fileId: string) => call<Record<string, number | string | null>>("tender_read_shadow_report", { _file_id: fileId });

// ---- Fetch and parse ----------------------------------------------------------

async function pdfPages(buf: ArrayBuffer): Promise<{ pages: string[]; total: number }> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text, totalPages } = await extractText(pdf, { mergePages: false });
  return { pages: text, total: totalPages };
}

async function parse(d: EntityDocument): Promise<SourceContent> {
  const name = d.original_filename.toLowerCase();
  if (name.endsWith(".ifc")) return { type: "none", status: "not_supported_yet", reason: "BIM model (.ifc): not read yet" };
  const sheet = /\.(xlsx|xlsm|xls|csv)$/.test(name);
  const pdf = name.endsWith(".pdf") || d.mime_type === "application/pdf";
  if (!sheet && !pdf) return { type: "none", status: "skipped", reason: "type not read" };
  if ((d.size_bytes ?? 0) > CAPS.fileBytes) return { type: "none", status: "skipped", reason: "over 25 MB" };
  try {
    const url = await resolveAttachmentUrl(d.storage_path);
    if (!url) return { type: "none", status: "failed", reason: "no link to the file" };
    const res = await fetch(url);
    if (!res.ok) return { type: "none", status: "failed", reason: `download failed (${res.status})` };
    const buf = await res.arrayBuffer();
    if (sheet) return { type: "sheets", sheets: await readWorkbookBuffer(buf) };
    const { pages, total } = await pdfPages(buf);
    return { type: "pages", pages, truncated: total > pages.length };
  } catch (e) {
    return { type: "none", status: "failed", reason: e instanceof Error ? e.message.slice(0, 160) : "could not be read" };
  }
}

export type Progress = { phase: "reading_files" | "staging" | "model"; done: number; total: number };
type StartResult = { run_id: string; reused: boolean; chunks: { id: string; status: string; model: boolean }[] };

/**
 * Reads the package's files and stages a reading. The model runs one chunk at a time (the orchestrator's own
 * quota applies to each call); a chunk that fails is recorded with its error code and the rest go on.
 */
export async function readPackage(fileId: string, docs: EntityDocument[], onProgress: (p: Progress) => void): Promise<{ run_id: string; chunks_failed: number }> {
  const sources: SourceFile[] = [];
  for (const [i, d] of docs.entries()) {
    onProgress({ phase: "reading_files", done: i, total: docs.length });
    sources.push({ document_id: d.id, name: d.original_filename, mime: d.mime_type, content: await parse(d) });
  }
  onProgress({ phase: "staging", done: 0, total: 1 });
  const { files, chunks } = buildReading(sources);
  const run = await call<StartResult>("tender_read_start", { _file_id: fileId, _files: files, _chunks: chunks, _prompt_version: TENDER_READER_VERSION });
  return runChunks(run.run_id, run.chunks.filter((c) => c.model && c.status === "pending").map((c) => c.id), onProgress);
}

/** Runs the model chunks of a run (also used after tender_read_continue releases the next ones). */
export async function runChunks(runId: string, chunkIds: string[], onProgress: (p: Progress) => void): Promise<{ run_id: string; chunks_failed: number }> {
  let failed = 0;
  for (const [i, id] of chunkIds.entries()) {
    onProgress({ phase: "model", done: i, total: chunkIds.length });
    const res = await runAiAgent({ agent: "tender_reader", entityType: "tender_read_chunks", entityId: id, clientRequestId: id });
    if (res.ok) await call("tender_read_chunk_result", { _chunk_id: id, _output_id: res.outputId, _error_code: null });
    else {
      failed++;
      await call("tender_read_chunk_result", { _chunk_id: id, _output_id: null, _error_code: /^AI_[A-Z_]{3,60}$/.test(res.code) ? res.code : "AI_UNKNOWN_ERROR" });
    }
  }
  await call("tender_read_finalize", { _run_id: runId });
  return { run_id: runId, chunks_failed: failed };
}

/** The chunks a run still has to read (after "continue"). */
export async function pendingChunkIds(runId: string): Promise<string[]> {
  const { data, error } = await db.from("tender_read_chunks").select("id").eq("run_id", runId).eq("status", "pending").is("det_lines", null).order("seq");
  if (error) throw error;
  return ((data ?? []) as { id: string }[]).map((r) => r.id);
}
