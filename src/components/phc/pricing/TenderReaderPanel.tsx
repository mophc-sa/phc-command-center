// =============================================================================
// The tender reader (2026-12-18). Reads the package's files and PROPOSES BOQ
// lines and per-line facts; the pricer accepts, edits or rejects each one. The
// reader never writes a BOQ line or a price: accepting goes through
// tender_proposals_apply (the existing BOQ RPCs). Off by default; "shadow"
// shows proposals for review only; only the GM switches the mode.
// =============================================================================
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/phc/Panel";
import { FileViewerDialog } from "@/components/phc/FileViewerDialog";
import { useI18n, formatNumber } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";
import type { PricingTabProps } from "@/components/phc/pricing/types";
import { listEntityDocuments, type EntityDocument } from "@/lib/document-actions";
import {
  applyProposals, continueReading, getTenderMode, latestRun, listProposals, pendingChunkIds, readPackage, runChunks, setTenderMode, shadowReport,
  type Decision, type Progress, type Proposal, type TenderMode,
} from "@/lib/tender-read-actions";
import { bulkAcceptable } from "../../../../supabase/functions/_shared/tender-read";

const TEXT = {
  title: { en: "Tender reader (proposals)", ar: "قارئ ملفات المناقصة (اقتراحات)" },
  intro: {
    en: "Reads the package files and proposes BOQ lines and facts. It never changes the BOQ or any price: you accept, edit or reject each proposal. Scanned PDFs and BIM (.ifc) files are not read.",
    ar: "يقرأ ملفات الباكيج ويقترح بنوداً وحقائق لجدول الكميات. لا يغيّر الجدول ولا أي سعر: أنت تقبل أو تعدّل أو ترفض كل اقتراح. ملفات PDF الممسوحة وملفات BIM (.ifc) لا تُقرأ.",
  },
  shadow: { en: "Shadow mode: proposals are for review only. Nothing can be applied until the GM switches to live.", ar: "وضع الظل: الاقتراحات للاطلاع فقط. لا يمكن تطبيق شيء حتى يحوّل المدير العام إلى الفعلي." },
  mode: { en: "Mode", ar: "الوضع" },
  off: { en: "Off", ar: "متوقف" }, shadowL: { en: "Shadow", ar: "ظل" }, live: { en: "Live", ar: "فعلي" },
  read: { en: "Read the tender files", ar: "اقرأ ملفات المناقصة" },
  reading: { en: "Reading", ar: "جارٍ القراءة" },
  files: { en: "files", ar: "ملف" }, chunks: { en: "text blocks", ar: "مقطع نص" },
  notRead: { en: "Not read", ar: "لم تُقرأ" },
  moreChunks: { en: "text blocks were not read (over the per-run cap).", ar: "مقطع نص لم يُقرأ (تجاوز حد القراءة الواحدة)." },
  next: { en: "Read the next batch", ar: "اقرأ الدفعة التالية" },
  failedChunks: { en: "text blocks failed to read; run it again to retry them.", ar: "مقطع فشلت قراءته؛ أعد التشغيل لإعادة المحاولة." },
  empty: { en: "No pending proposals.", ar: "لا اقتراحات معلّقة." },
  sign: { en: "Sign type", ar: "نوع اللوحة" }, desc: { en: "Description", ar: "الوصف" }, qty: { en: "Qty", ar: "الكمية" }, unit: { en: "Unit", ar: "الوحدة" },
  facts: { en: "Facts", ar: "حقائق" }, evidence: { en: "Evidence", ar: "الدليل" }, conf: { en: "Confidence", ar: "الثقة" },
  accept: { en: "Accept", ar: "قبول" }, reject: { en: "Reject", ar: "رفض" },
  acceptSure: { en: "Accept the high-confidence ones", ar: "اقبل المرتفعة الثقة" },
  update: { en: "adds facts to an existing line", ar: "يضيف حقائق لبند موجود" },
  screen: { en: "screen", ar: "شاشة" }, finish: { en: "finish", ar: "تشطيب" },
  found: { en: "drawing found", ar: "الرسم موجود" }, missing: { en: "Missing Drawing", ar: "الرسم ناقص" }, notStated: { en: "no drawing stated", ar: "لا رسم مذكور" },
  complyYes: { en: "complies", ar: "مطابق" }, complyNo: { en: "does not comply", ar: "غير مطابق" },
  flagged: { en: "check the quantity", ar: "راجع الكمية" },
  view: { en: "Open source file", ar: "افتح الملف المصدر" },
  done: { en: "Done", ar: "تم" },
  compare: { en: "Compare with the final BOQ", ar: "قارن بالجدول النهائي" },
  decided: { en: "decided", ar: "محسومة" },
} satisfies Record<string, Bi>;

const STATUS: Record<string, Bi> = {
  unreadable: { en: "no text (scanned)", ar: "بلا نص (ممسوح)" }, failed: { en: "failed", ar: "فشلت" }, truncated: { en: "partly read", ar: "قُرئ جزء منه" },
  not_supported_yet: { en: "not supported yet", ar: "غير مدعوم بعد" }, skipped: { en: "skipped", ar: "تُجوهل" },
};

const num = (v: unknown) => (typeof v === "number" ? v : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function TenderReaderPanel({ file, rights, onChanged }: Pick<PricingTabProps, "file" | "rights" | "onChanged">) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const mode = useQuery({ queryKey: ["tender-mode"], queryFn: getTenderMode, staleTime: 30_000 });
  const run = useQuery({ queryKey: ["tender-run", file.file_id], queryFn: () => latestRun(file.file_id), enabled: mode.data !== "off" });
  const props = useQuery({ queryKey: ["tender-proposals", run.data?.id], queryFn: () => listProposals(run.data!.id), enabled: !!run.data });
  const docs = useQuery({ queryKey: ["tender-docs", file.opportunity_id], queryFn: () => listEntityDocuments({ type: "opportunity", id: file.opportunity_id }), enabled: mode.data !== "off" });
  const [busy, setBusy] = useState<Progress | "apply" | null>(null);
  const [edits, setEdits] = useState<Record<string, Record<string, unknown>>>({});
  const [viewing, setViewing] = useState<EntityDocument | null>(null);
  const [cmp, setCmp] = useState<Record<string, number | string | null> | null>(null);
  const live = mode.data === "live";
  const reading = useRef(false);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["tender-run", file.file_id] });
    await qc.invalidateQueries({ queryKey: ["tender-proposals"] });
  };
  const guard = async (fn: () => Promise<unknown>) => {
    if (reading.current) return;
    reading.current = true;
    try { await fn(); toast.success(pick(TEXT.done, lang)); } catch (e) { toast.error(dbMessage(e, lang)); } finally { reading.current = false; setBusy(null); await refresh(); }
  };

  const pending = useMemo(() => (props.data ?? []).filter((p) => p.status === "pending"), [props.data]);
  const decided = (props.data?.length ?? 0) - pending.length;
  const stats = run.data?.stats ?? {};
  const unreadFiles = (run.data?.files ?? []).filter((f) => f.status !== "ok");
  const sure = pending.filter((p) => bulkAcceptable({ confidence: p.confidence, flags: p.flags, hasComply: "comply" in p.fields }));

  if (!rights.is_pricer && !rights.is_gm) return null;
  if (mode.data === "off" || mode.data === undefined) {
    return rights.is_gm ? (
      <Panel title={pick(TEXT.title, lang)}>
        <ModeSwitch mode={mode.data ?? "off"} onSet={(m) => guard(async () => { await setTenderMode(m); await qc.invalidateQueries({ queryKey: ["tender-mode"] }); })} lang={lang} />
      </Panel>
    ) : null;
  }

  const decide = (list: Decision[]) => guard(async () => { setBusy("apply"); await applyProposals(file.file_id, list); onChanged(); });
  const one = (p: Proposal, action: "accept" | "reject") => decide([{ id: p.id, action, ...(action === "accept" && edits[p.id] ? { patch: edits[p.id] } : {}) }]);
  const setEdit = (id: string, k: string, v: unknown) => setEdits((e) => ({ ...e, [id]: { ...e[id], [k]: v } }));

  return (
    <Panel
      title={pick(TEXT.title, lang)}
      subtitle={pick(TEXT.intro, lang)}
      action={file.state === "package_review" && rights.is_pricer ? (
        <Button size="sm" variant="outline" disabled={busy != null} onClick={() => guard(async () => {
          const d = docs.data ?? [];
          const r = await readPackage(file.file_id, d, setBusy);
          if (r.chunks_failed) toast.warning(`${r.chunks_failed} ${pick(TEXT.failedChunks, lang)}`);
        })}>
          {busy && busy !== "apply" ? `${pick(TEXT.reading, lang)} ${formatNumber(busy.done, lang)}/${formatNumber(busy.total, lang)}` : pick(TEXT.read, lang)}
        </Button>
      ) : undefined}
    >
      <div className="space-y-4">
        {mode.data === "shadow" ? <p className="rounded-md border border-amber px-3 py-2 text-sm">{pick(TEXT.shadow, lang)}</p> : null}
        {rights.is_gm ? <ModeSwitch mode={mode.data} onSet={(m) => guard(async () => { await setTenderMode(m); await qc.invalidateQueries({ queryKey: ["tender-mode"] }); })} lang={lang} /> : null}

        {unreadFiles.length > 0 ? (
          <div className="text-sm">
            <p className="font-medium">{pick(TEXT.notRead, lang)}</p>
            <ul className="list-disc space-y-0.5 ps-5 text-muted-foreground">
              {unreadFiles.map((f) => <li key={f.document_id}>{f.name} — {pick(STATUS[f.status] ?? STATUS.skipped, lang)}{f.reason ? ` (${f.reason})` : ""}{f.note ? ` · ${f.note}` : ""}</li>)}
            </ul>
          </div>
        ) : null}
        {(stats.chunks_skipped ?? 0) > 0 && run.data ? (
          <p className="text-sm">
            {formatNumber(stats.chunks_skipped, lang)} {pick(TEXT.moreChunks, lang)}{" "}
            <Button size="sm" variant="outline" disabled={busy != null} onClick={() => guard(async () => { await continueReading(run.data!.id); await runChunks(run.data!.id, await pendingChunkIds(run.data!.id), setBusy); })}>{pick(TEXT.next, lang)}</Button>
          </p>
        ) : null}
        {(stats.chunks_failed ?? 0) > 0 ? <p className="text-sm text-destructive">{formatNumber(stats.chunks_failed, lang)} {pick(TEXT.failedChunks, lang)}</p> : null}

        {mode.data === "shadow" && run.data ? (
          <div className="text-sm">
            <Button size="sm" variant="outline" onClick={() => guard(async () => setCmp(await shadowReport(file.file_id)))}>{pick(TEXT.compare, lang)}</Button>
            {cmp ? <p className="mt-2 text-muted-foreground">{`proposals ${cmp.proposals ?? 0} · final lines ${cmp.final_lines ?? 0} · matched ${cmp.matched ?? 0}`}</p> : null}
          </div>
        ) : null}

        {live && sure.length > 0 ? (
          <Button size="sm" disabled={busy != null} onClick={() => decide(sure.map((p) => ({ id: p.id, action: "accept" as const })))}>
            {pick(TEXT.acceptSure, lang)} ({formatNumber(sure.length, lang)})
          </Button>
        ) : null}

        {run.data && pending.length === 0 ? <p className="text-sm text-muted-foreground">{pick(TEXT.empty, lang)}{decided > 0 ? ` ${formatNumber(decided, lang)} ${pick(TEXT.decided, lang)}.` : ""}</p> : null}

        {pending.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{pick(TEXT.sign, lang)}</TableHead><TableHead>{pick(TEXT.qty, lang)}</TableHead><TableHead>{pick(TEXT.unit, lang)}</TableHead>
                <TableHead>{pick(TEXT.facts, lang)}</TableHead><TableHead>{pick(TEXT.evidence, lang)}</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pending.map((p) => {
                const e = edits[p.id] ?? {};
                const f = { ...p.fields, ...e };
                const doc = (docs.data ?? []).find((d) => d.id === p.evidence.document_id) ?? null;
                return (
                  <TableRow key={p.id}>
                    <TableCell className="min-w-40 align-top">
                      {live && p.kind === "new_line"
                        ? <Input aria-label={pick(TEXT.sign, lang)} value={str(f.sign_type)} onChange={(ev) => setEdit(p.id, "sign_type", ev.target.value)} />
                        : <span className="font-medium">{str(f.sign_type)}</span>}
                      <p className="text-xs text-muted-foreground">{str(f.description)}</p>
                      {p.kind === "update_line" ? <p className="text-xs text-muted-foreground">{pick(TEXT.update, lang)}</p> : null}
                    </TableCell>
                    <TableCell className="align-top">
                      {live && p.kind === "new_line"
                        ? <Input className="w-20" inputMode="decimal" aria-label={pick(TEXT.qty, lang)} value={String(f.quantity ?? "")} onChange={(ev) => setEdit(p.id, "quantity", ev.target.value === "" ? null : Number(ev.target.value))} />
                        : num(f.quantity)}
                      {p.flags.includes("qty_unverified") || p.flags.includes("no_quantity") ? <p className="text-xs text-destructive">{pick(TEXT.flagged, lang)}</p> : null}
                    </TableCell>
                    <TableCell className="align-top">{str(f.unit)}</TableCell>
                    <TableCell className="align-top text-xs">
                      {f.has_screen === true ? <p>{pick(TEXT.screen, lang)}</p> : null}
                      {str(f.finish) ? <p>{pick(TEXT.finish, lang)}: {str(f.finish)}</p> : null}
                      {str(f.drawing_ref) ? <p>{str(f.drawing_ref)}</p> : null}
                      {f.comply === true || f.comply === false ? <p>{pick(f.comply ? TEXT.complyYes : TEXT.complyNo, lang)}{str(f.comply_note) ? `: ${str(f.comply_note)}` : ""}</p> : null}
                      <p className={p.drawing_status === "missing" ? "text-destructive" : "text-muted-foreground"}>
                        {pick(p.drawing_status === "found" ? TEXT.found : p.drawing_status === "missing" ? TEXT.missing : TEXT.notStated, lang)}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-64 align-top text-xs text-muted-foreground">
                      <p className="line-clamp-3">{p.evidence.quote}</p>
                      <p>{p.evidence.locator} · {pick(TEXT.conf, lang)} {formatNumber(Math.round(p.confidence * 100), lang)}%</p>
                      {doc ? (
                        <Button size="sm" variant="ghost" aria-label={pick(TEXT.view, lang)} onClick={() => setViewing(doc)}><Eye className="size-4" /></Button>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      {live ? (
                        <div className="flex flex-col gap-1">
                          <Button size="sm" disabled={busy != null} onClick={() => one(p, "accept")}>{pick(TEXT.accept, lang)}</Button>
                          <Button size="sm" variant="outline" disabled={busy != null} onClick={() => one(p, "reject")}>{pick(TEXT.reject, lang)}</Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : null}
      </div>
      <FileViewerDialog open={viewing != null} onOpenChange={(v) => { if (!v) setViewing(null); }} storagePath={viewing?.storage_path ?? null} name={viewing?.title ?? viewing?.original_filename ?? ""} mime={viewing?.mime_type ?? null} />
    </Panel>
  );
}

function ModeSwitch({ mode, onSet, lang }: { mode: TenderMode; onSet: (m: TenderMode) => void; lang: "en" | "ar" }) {
  const opts: [TenderMode, Bi][] = [["off", TEXT.off], ["shadow", TEXT.shadowL], ["live", TEXT.live]];
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{pick(TEXT.mode, lang)}</span>
      {opts.map(([m, label]) => (
        <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} onClick={() => mode !== m && onSet(m)}>{pick(label, lang)}</Button>
      ))}
    </div>
  );
}
