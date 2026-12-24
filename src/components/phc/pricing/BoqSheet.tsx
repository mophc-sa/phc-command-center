// =============================================================================
// The BOQ as a sheet (2026-12-17). Click a cell and type, Enter / Tab / arrows
// move, Esc cancels, paste a block from Excel, add or delete a row. Every edit
// is one pricing_boq_line_update call (same rights as delete: estimation or
// finance, package review, not a frozen revision). Pricers also see the
// system's INTERNAL estimate per line, from past tenders: it is evidence for
// the pricer, never written to a supplier quote and never shown to a supplier.
// =============================================================================
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, Input, Select } from "antd";
import { ActionDialog } from "@/components/phc/ActionDialog";
import { confirmAction } from "@/components/phc/ConfirmHost";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n, formatNumber } from "@/lib/i18n";
import { asError, pick, dbMessage, type Bi } from "@/lib/pricing-text";
import { INSTALL_TYPES, INSTALL_TYPE_LABEL } from "@/lib/boq-import";
import { cellPatch, cellText, parseCell, parsePaste, planPaste, sheetCols, type SheetCol } from "@/lib/boq-sheet";
import { addBoqColumn, deleteBoqColumn, deleteBoqLine, importBoqLines, renameBoqColumn, updateBoqLine, type BoqLineRow, type FreeColumn } from "@/lib/pricing-actions";
import type { RevisionBand } from "@/lib/price-book";
import type { InstallType } from "@/lib/pricing";

const TEXT = {
  add: { en: "Add row", ar: "إضافة صف" },
  newLine: { en: "(new line)", ar: "(بند جديد)" },
  del: { en: "Delete row", ar: "حذف الصف" },
  hint: { en: "Click a cell and type · Enter ↓ · Tab → · Esc cancels · paste a block from Excel.", ar: "اضغط خلية واكتب · Enter للأسفل · Tab لليمين · Esc للإلغاء · الصق مجموعة من Excel." },
  est: { en: "System estimate (internal)", ar: "تقدير النظام (داخلي)" },
  estUnit: { en: "Cost / unit, SAR", ar: "التكلفة للوحدة، ريال" },
  estTotal: { en: "Cost × qty", ar: "التكلفة × الكمية" },
  estNote: {
    en: "From past tenders (same family and mounting, close size). Internal evidence only: not a supplier price, never sent to a supplier. On 2026 lines about one in five fell within ±15% of it.",
    ar: "من مناقصات سابقة (نفس النوع والتركيب ومقاس قريب). أدلة داخلية فقط: ليس سعر مورد ولا يُرسل لأي مورد. على بنود 2026 وقع نحو بند من كل خمسة ضمن ±15% منه.",
  },
  tenders: { en: "tenders", ar: "مناقصات" },
  none: { en: "No evidence", ar: "لا أدلة" },
  total: { en: "Estimate for the lines with evidence", ar: "تقدير البنود التي لها أدلة" },
  without: { en: "lines without evidence", ar: "بنود بلا أدلة" },
  saved: { en: "Saved", ar: "تم الحفظ" },
  addCol: { en: "Add column", ar: "إضافة عمود" },
  addColDesc: { en: "A column of your own, like in Excel. It is for the team only: it is never sent to a supplier and the system does not price it.", ar: "عمود خاص بك كما في Excel. للفريق فقط: لا يُرسل لأي مورد ولا يسعّره النظام." },
  colName: { en: "Column name", ar: "اسم العمود" },
  colType: { en: "Holds", ar: "نوع القيم" },
  colText: { en: "Text", ar: "نص" },
  colNumber: { en: "Numbers", ar: "أرقام" },
  renameCol: { en: "Rename column", ar: "إعادة تسمية العمود" },
  deleteCol: { en: "Delete column", ar: "حذف العمود" },
  deleteColAsk: { en: "Delete this column and every value in it? This cannot be undone.", ar: "حذف هذا العمود وكل القيم فيه؟ لا يمكن التراجع." },
  yes: { en: "Yes", ar: "نعم" },
  no: { en: "No", ar: "لا" },
  cancel: { en: "Cancel", ar: "إلغاء" },
  save: { en: "Save", ar: "حفظ" },
  pasted: { en: "Pasted: {u} updated, {a} added", ar: "تم اللصق: {u} محدّث، {a} مضاف" },
  pasteErr: { en: "Row {r}: {c} — {e}", ar: "الصف {r}: {c} — {e}" },
} satisfies Record<string, Bi>;

const CELL = "h-auto border border-border/60 px-1.5 py-1 align-top text-sm whitespace-nowrap";
const INPUT = "w-full min-w-[5rem] rounded-sm border border-ring bg-background px-1 py-0.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

export function BoqSheet({ fileId, lines, columns, editable, estimates, onChanged }: {
  fileId: string;
  lines: BoqLineRow[];
  /** The BOQ's free columns. */
  columns: FreeColumn[];
  editable: boolean;
  /** Per-line evidence from the price book; null when the reader may not see cost. */
  estimates: Map<string, RevisionBand> | null;
  onChanged: () => void;
}) {
  const { lang } = useI18n();
  const [sel, setSel] = useState<{ r: number; c: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const cols = useMemo(() => sheetCols(columns), [columns]);
  const [colDialog, setColDialog] = useState<{ rename: FreeColumn | null } | null>(null);
  const money = (n: number) => formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function guard(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); onChanged(); }
    catch (e) { toast.error(dbMessage(e, lang)); }
    finally { setBusy(false); root.current?.focus(); }
  }

  function move(r: number, c: number) {
    setSel({ r: Math.max(0, Math.min(lines.length - 1, r)), c: Math.max(0, Math.min(cols.length - 1, c)) });
  }

  async function commit(r: number, c: number, raw: string, then?: () => void) {
    setEditing(false);
    const line = lines[r];
    const col = cols[c];
    if (!line || !col) return;
    if (raw === cellText(col, line)) { then?.(); return; }
    const res = parseCell(col, raw);
    if (!res.ok) { toast.error(`${pick(col.label, lang)}: ${pick(res.error, lang)}`); return; }
    await guard(() => updateBoqLine(fileId, line.id, cellPatch(col, res.value)));
    then?.();
  }

  function startEdit(col: SheetCol, line: BoqLineRow, first?: string) {
    if (!editable) return;
    setDraft(first ?? cellText(col, line));
    setEditing(true);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!sel || editing) return;
    const col = cols[sel.c];
    const line = lines[sel.r];
    if (!col || !line) return;
    if (e.key === "ArrowDown") { e.preventDefault(); move(sel.r + 1, sel.c); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(sel.r - 1, sel.c); }
    else if (e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey)) { e.preventDefault(); move(sel.r, sel.c + (document.dir === "rtl" && e.key !== "Tab" ? -1 : 1)); }
    else if (e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)) { e.preventDefault(); move(sel.r, sel.c + (document.dir === "rtl" && e.key !== "Tab" ? 1 : -1)); }
    else if (!editable) return;
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); if (col.kind === "bool" || col.kind === "tri") void toggle(line, col); else startEdit(col, line); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); if (!col.required && col.kind !== "bool") void commit(sel.r, sel.c, ""); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && col.kind !== "bool" && col.kind !== "tri" && col.kind !== "install") { e.preventDefault(); startEdit(col, line, e.key); }
  }

  // A yes/no cell flips; comply cycles not stated -> yes -> no -> not stated.
  const toggle = (line: BoqLineRow, col: SheetCol) => {
    const cur = line[col.key as keyof BoqLineRow];
    const next = col.kind === "tri" ? (cur == null ? true : cur === true ? false : null) : !cur;
    return guard(() => updateBoqLine(fileId, line.id, cellPatch(col, next)));
  };

  async function onPaste(e: React.ClipboardEvent) {
    if (!editable || editing || !sel) return;
    const text = e.clipboardData.getData("text/plain");
    if (!text.trim()) return;
    e.preventDefault();
    const plan = planPaste(lines, sel.r, sel.c, parsePaste(text), cols);
    await guard(async () => {
      for (const u of plan.updates) await updateBoqLine(fileId, u.lineId, u.patch);
      if (plan.adds.length > 0) await importBoqLines(fileId, plan.adds);
    });
    toast.success(pick(TEXT.pasted, lang).replace("{u}", String(plan.updates.length)).replace("{a}", String(plan.adds.length)));
    for (const er of plan.errors.slice(0, 5)) {
      toast.error(pick(TEXT.pasteErr, lang).replace("{r}", String(er.row)).replace("{c}", pick(er.col.label, lang)).replace("{e}", pick(er.error, lang)));
    }
  }

  const sums = useMemo(() => {
    if (!estimates) return null;
    let total = 0, withEv = 0;
    for (const l of lines) {
      const mid = estimates.get(l.id)?.cost_mid_sar;
      if (mid != null) { total += mid * l.quantity; withEv++; }
    }
    return { total, withEv, without: lines.length - withEv };
  }, [estimates, lines]);

  const cell = (line: BoqLineRow, r: number, col: SheetCol, c: number) => {
    const active = sel?.r === r && sel?.c === c;
    const isEditing = active && editing;
    const text = cellText(col, line);
    const shown = col.kind === "install" && line.install_type
      ? pick(INSTALL_TYPE_LABEL[line.install_type], lang)
      : col.kind === "bool" ? (line[col.key as keyof BoqLineRow] ? "✓" : "")
      : col.kind === "tri" ? (text === "yes" ? `✓ ${pick(TEXT.yes, lang)}` : text === "no" ? `✗ ${pick(TEXT.no, lang)}` : "") : text;
    return (
      <TableCell key={col.key}
        className={`${CELL} ${active ? "outline outline-2 -outline-offset-2 outline-ring" : ""} ${col.kind === "number" ? "text-end tabular-nums" : ""} ${editable ? "cursor-cell" : ""}`}
        onMouseDown={() => { setSel({ r, c }); if (editing && !active) setEditing(false); }}
        onClick={() => { if (editable && (col.kind === "bool" || col.kind === "tri") && !busy) void toggle(line, col); }}
        onDoubleClick={() => { if (col.kind !== "bool" && col.kind !== "tri") startEdit(col, line); }}>
        {isEditing && col.kind === "install" ? (
          <Select popupMatchSelectWidth={false} autoFocus value={draft} onChange={(v: string) => setDraft(v)}
            onBlur={() => void commit(r, c, draft)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") void commit(r, c, draft, () => move(r + 1, c)); if (e.key === "Escape") { setEditing(false); root.current?.focus(); } }} size="small" className="w-full min-w-[5rem]">
            <Select.Option value="">—</Select.Option>
            {INSTALL_TYPES.map((t: InstallType) => <Select.Option key={t} value={t}>{pick(INSTALL_TYPE_LABEL[t], lang)}</Select.Option>)}
          </Select>
        ) : isEditing ? (
          <Input autoFocus value={draft} inputMode={col.kind === "number" ? "decimal" : undefined}
            onFocus={(e) => e.currentTarget.setSelectionRange(draft.length, draft.length)}
            onChange={(e) => setDraft(e.target.value)} onBlur={() => void commit(r, c, draft)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") { e.preventDefault(); void commit(r, c, draft, () => { move(r + 1, c); root.current?.focus(); }); }
              else if (e.key === "Tab") { e.preventDefault(); void commit(r, c, draft, () => { move(r, c + (e.shiftKey ? -1 : 1)); root.current?.focus(); }); }
              else if (e.key === "Escape") { setEditing(false); root.current?.focus(); }
            }}  size="small" className="w-full min-w-[5rem]" />
        ) : (
          <span className={shown ? "" : "text-muted-foreground"}>{shown || "·"}</span>
        )}
      </TableCell>
    );
  };

  return (
    <div className="space-y-2">
      {editable ? <p className="text-xs text-muted-foreground">{pick(TEXT.hint, lang)}</p> : null}
      <div ref={root} tabIndex={0} onKeyDown={onKeyDown} onPaste={(e) => void onPaste(e)}
        className="max-h-[70vh] overflow-auto rounded-md border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-busy={busy || undefined}>
        <Table className="w-full border-collapse">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className={`${CELL} w-8 text-center`}>#</TableHead>
              {cols.map((c) => (
                <TableHead key={c.key} className={`${CELL} text-start font-medium`}>
                  {pick(c.label, lang)}
                  {c.free && editable ? (
                    <span className="ms-1 inline-flex gap-1 align-middle">
                      <button type="button" aria-label={pick(TEXT.renameCol, lang)} title={pick(TEXT.renameCol, lang)} disabled={busy}
                        className="text-muted-foreground hover:text-foreground" onClick={() => setColDialog({ rename: columns.find((f) => f.key === c.key) ?? null })}><Pencil className="h-3 w-3" /></button>
                      <button type="button" aria-label={pick(TEXT.deleteCol, lang)} title={pick(TEXT.deleteCol, lang)} disabled={busy}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => void confirmAction(pick(TEXT.deleteColAsk, lang)).then((ok) => { if (ok) void guard(() => deleteBoqColumn(fileId, c.key)); })}><X className="h-3 w-3" /></button>
                    </span>
                  ) : null}
                </TableHead>
              ))}
              {estimates ? (<>
                <TableHead className={`${CELL} bg-primary/10 text-start font-medium`}>{pick(TEXT.est, lang)}<div className="text-2xs font-normal text-muted-foreground">{pick(TEXT.estUnit, lang)}</div></TableHead>
                <TableHead className={`${CELL} bg-primary/10 text-end font-medium`}>{pick(TEXT.estTotal, lang)}</TableHead>
              </>) : null}
              {editable ? <TableHead className={`${CELL} w-8`} /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l, r) => {
              const b = estimates?.get(l.id);
              const mid = b?.cost_mid_sar ?? null;
              return (
                <TableRow key={l.id} className={r % 2 ? "bg-muted/30" : ""}>
                  <TableCell className={`${CELL} text-center text-muted-foreground tabular-nums`}>{l.line_number ?? r + 1}</TableCell>
                  {cols.map((col, c) => cell(l, r, col, c))}
                  {estimates ? (<>
                    <TableCell className={`${CELL} bg-primary/5`} title={b && mid != null ? `${money(b.cost_low_sar ?? mid)} – ${money(b.cost_high_sar ?? mid)}` : undefined}>
                      {mid != null && b ? (<><span className="tabular-nums">{money(mid)}</span> <span className="text-2xs text-muted-foreground">({b.tenders} {pick(TEXT.tenders, lang)})</span></>)
                        : <span className="text-muted-foreground">{pick(TEXT.none, lang)}</span>}
                    </TableCell>
                    <TableCell className={`${CELL} bg-primary/5 text-end tabular-nums`}>{mid != null ? money(mid * l.quantity) : "—"}</TableCell>
                  </>) : null}
                  {editable ? (
                    <TableCell className={`${CELL} text-center`}>
                      <button type="button" aria-label={pick(TEXT.del, lang)} title={pick(TEXT.del, lang)} disabled={busy}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => void guard(() => deleteBoqLine(fileId, l.id))}><Trash2 className="h-3.5 w-3.5" /></button>
                    </TableCell>
                  ) : null}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {editable ? (
          <Button disabled={busy}
            onClick={() => void guard(async () => { await importBoqLines(fileId, [{ sign_type: pick(TEXT.newLine, lang), quantity: 1 }]); setSel({ r: lines.length, c: 0 }); })}>
            <Plus className="me-1 h-3.5 w-3.5" />{pick(TEXT.add, lang)}
          </Button>
        ) : <span />}
        {editable ? (
          <Button disabled={busy} onClick={() => setColDialog({ rename: null })}>
            <Plus className="me-1 h-3.5 w-3.5" />{pick(TEXT.addCol, lang)}
          </Button>
        ) : null}
        {sums ? (
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">{money(sums.total)}</span> {pick(TEXT.total, lang)}
            {sums.without > 0 ? ` · ${sums.without} ${pick(TEXT.without, lang)}` : ""}
          </p>
        ) : null}
      </div>
      {estimates ? <p className="text-2xs text-muted-foreground">{pick(TEXT.estNote, lang)}</p> : null}
      {colDialog ? (
        <ActionDialog
          open
          onOpenChange={(v) => { if (!v) setColDialog(null); }}
          title={pick(colDialog.rename ? TEXT.renameCol : TEXT.addCol, lang)}
          description={colDialog.rename ? undefined : pick(TEXT.addColDesc, lang)}
          fields={[
            { key: "name", type: "text", label: pick(TEXT.colName, lang), required: true, defaultValue: colDialog.rename?.name ?? "" },
            ...(colDialog.rename ? [] : [{
              key: "type", type: "select" as const, label: pick(TEXT.colType, lang), required: true, defaultValue: "text",
              options: [{ value: "text", label: pick(TEXT.colText, lang) }, { value: "number", label: pick(TEXT.colNumber, lang) }],
            }]),
          ]}
          submitLabel={pick(TEXT.save, lang)}
          recordId={fileId}
          onSubmit={async (v) => {
            const target = colDialog.rename;
            try {
              if (target) await renameBoqColumn(fileId, target.key, v.name);
              else await addBoqColumn(fileId, v.name, v.type as FreeColumn["type"]);
            } catch (e) {
              throw asError(e, lang);
            }
            onChanged();
          }}
        />
      ) : null}
    </div>
  );
}
