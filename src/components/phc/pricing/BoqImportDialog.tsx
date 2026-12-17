import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_UNITS, MAX_IMPORT_LINES, BOQ_FIELDS, BOQ_FIELD_LABEL, findHeaderRow, guessMapping, looksLikeBoq, mapSheets, readWorkbook, type BoqField, type ColumnMapping, type ImportUnits } from "@/lib/boq-import";
import { importBoqLines } from "@/lib/pricing-actions";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

const TEXT = {
  title: { en: "Import BOQ lines from Excel", ar: "استيراد بنود الكميات من Excel" },
  desc: { en: "Choose the file, check which column is which, then import. Nothing is saved until you press Import.", ar: "اختر الملف، وتحقق من الأعمدة، ثم استورد. لا يُحفظ شيء قبل الضغط على استيراد." },
  file: { en: "Spreadsheet (.xlsx, .xls, .csv)", ar: "جدول البيانات (.xlsx أو .xls أو .csv)" },
  sheets: { en: "Sheets to import (tick every sheet that holds BOQ lines)", ar: "الأوراق المستوردة (علّم كل ورقة فيها بنود كميات)" },
  setColumns: { en: "Set columns", ar: "ضبط الأعمدة" },
  columnsOf: { en: "Columns of sheet", ar: "أعمدة الورقة" },
  noSheet: { en: "Tick at least one sheet.", ar: "علّم ورقة واحدة على الأقل." },
  sheetWord: { en: "Sheet", ar: "الورقة" },
  header: { en: "Header row", ar: "صف العناوين" },
  column: { en: "Column", ar: "العمود" },
  none: { en: "Not in this file", ar: "غير موجود في الملف" },
  ready: { en: "lines ready", ar: "بنداً جاهزاً" },
  bad: { en: "rows with problems (not imported)", ar: "صفاً فيه مشكلة (لن يُستورد)" },
  skipped: { en: "blank or total rows skipped", ar: "صفاً فارغاً أو إجمالياً تُرك" },
  row: { en: "Row", ar: "الصف" },
  replaceNote: { en: "Importing replaces the lines already entered in this draft. Lines a supplier quote prices cannot be replaced.", ar: "الاستيراد يستبدل البنود المُدخلة في هذه المسودة. لا يمكن استبدال بنود يسعّرها عرض مورّد." },
  tooMany: { en: "At most 2000 lines can be imported at a time.", ar: "يمكن استيراد 2000 بند كحد أقصى في المرة." },
  importBtn: { en: "Import", ar: "استيراد" },
  cancel: { en: "Cancel", ar: "إلغاء" },
  done: { en: "lines imported", ar: "بنداً استُورد" },
  tooBig: { en: "This file is larger than 5 MB. Split it or remove images and unused sheets.", ar: "حجم الملف أكبر من 5 ميغابايت. قسّمه أو احذف الصور والأوراق غير المستخدمة." },
  reading: { en: "Reading the file…", ar: "جارٍ قراءة الملف…" },
  importing: { en: "Importing…", ar: "جارٍ الاستيراد…" },
  units: { en: "Units in this file", ar: "الوحدات في هذا الملف" },
  mountUnit: { en: "Mount height column is in", ar: "عمود ارتفاع التركيب بوحدة" },
  sizeUnit: { en: "Width and height columns are in", ar: "عمودا العرض والارتفاع بوحدة" },
  metres: { en: "metres", ar: "متر" },
  mm: { en: "millimetres", ar: "مليمتر" },
  cm: { en: "centimetres", ar: "سنتيمتر" },
  warnings: { en: "rows to check (still imported)", ar: "صفوف تحتاج مراجعة (ستُستورد)" },
  andMore: { en: "and", ar: "و" },
  more: { en: "more", ar: "أخرى" },
  frozenWarn: {
    en: "This revision is frozen. Importing opens a NEW revision that contains ONLY the imported lines. The frozen lines are not carried over, and selling prices are not carried over.",
    ar: "هذا الإصدار مجمّد. الاستيراد يفتح إصداراً جديداً يحوي البنود المستوردة فقط. لا تُنقل البنود المجمّدة ولا أسعار البيع.",
  },
  readFail: { en: "This file could not be read as a spreadsheet.", ar: "تعذّرت قراءة الملف كجدول بيانات." },
} satisfies Record<string, Bi>;

const FIELD =
  "w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SHOWN = 20;
type SheetState = { name: string; rows: unknown[][]; headerRow: number; mapping: ColumnMapping; on: boolean };

export function BoqImportDialog({
  open, onOpenChange, fileId, frozen = false, onDone,
}: { open: boolean; onOpenChange: (v: boolean) => void; fileId: string; frozen?: boolean; onDone: () => void }) {
  const { lang } = useI18n();
  // Every sheet keeps its own header row and column mapping; `on` is the tick.
  const [sheets, setSheets] = useState<SheetState[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<Bi | null>(null);
  const [units, setUnits] = useState<ImportUnits>(DEFAULT_UNITS);
  const [inputKey, setInputKey] = useState(0);
  const active = sheets[sheetIdx];
  const rows = active?.rows ?? [];
  const header = rows[active?.headerRow ?? 0] ?? [];
  const result = useMemo(() => mapSheets(sheets.filter((s) => s.on), units), [sheets, units]);
  const multi = sheets.filter((s) => s.on).length > 1;
  const patchSheet = (i: number, p: Partial<SheetState>) => setSheets((all) => all.map((s, j) => (j === i ? { ...s, ...p } : s)));

  function reset() {
    setSheets([]);
    setSheetIdx(0);
    setUnits(DEFAULT_UNITS);
    setFileError(null);
    setReading(false);
    setInputKey((k) => k + 1);
  }

  function changeOpen(v: boolean) {
    if (!v) reset();
    onOpenChange(v);
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setFileError(null);
    setSheets([]);
    if (f.size > MAX_FILE_BYTES) {
      setFileError(TEXT.tooBig);
      return;
    }
    setReading(true);
    try {
      const all = (await readWorkbook(f)).map((w) => {
        const headerRow = findHeaderRow(w.rows);
        const mapping = guessMapping(w.rows[headerRow] ?? []);
        return { ...w, headerRow, mapping, on: looksLikeBoq(mapping) };
      });
      // A workbook with no recognisable BOQ sheet starts with its first sheet ticked.
      if (all.length > 0 && !all.some((w) => w.on)) all[0].on = true;
      setSheets(all);
      setSheetIdx(Math.max(0, all.findIndex((w) => w.on)));
    } catch {
      setFileError(TEXT.readFail);
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    setBusy(true);
    try {
      const r = await importBoqLines(fileId, result.lines, true);
      toast.success(`${r.inserted} ${pick(TEXT.done, lang)}`);
      onDone();
      changeOpen(false);
    } catch (e) {
      toast.error(dbMessage(e, lang));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{pick(TEXT.title, lang)}</DialogTitle>
          <DialogDescription>{pick(TEXT.desc, lang)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span>{pick(TEXT.file, lang)}</span>
            <input key={inputKey} type="file" accept=".xlsx,.xls,.csv" className={FIELD} disabled={reading || busy} onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {reading ? <p className="text-sm text-muted-foreground">{pick(TEXT.reading, lang)}</p> : null}
          {fileError ? <p className="text-sm text-destructive">{pick(fileError, lang)}</p> : null}
          {frozen ? <p className="rounded-md border border-border p-2 text-sm font-medium text-destructive">{pick(TEXT.frozenWarn, lang)}</p> : null}
          {sheets.length > 0 ? (
            <>
              <fieldset className="space-y-1 text-sm">
                <legend className="mb-1 font-medium">{pick(TEXT.sheets, lang)}</legend>
                {sheets.map((s, i) => {
                  const per = result.perSheet.find((p) => p.name === s.name);
                  return (
                    <div key={s.name} className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" disabled={busy} checked={s.on} onChange={(e) => patchSheet(i, { on: e.target.checked })} />
                        <span className={i === sheetIdx ? "font-medium" : undefined}>{s.name}</span>
                      </label>
                      {per ? <span className="text-xs text-muted-foreground">{per.lines.length} {pick(TEXT.ready, lang)} · {per.errors.length} {pick(TEXT.bad, lang)}</span> : null}
                      {i !== sheetIdx ? <Button size="sm" variant="ghost" onClick={() => setSheetIdx(i)}>{pick(TEXT.setColumns, lang)}</Button> : null}
                    </div>
                  );
                })}
              </fieldset>
              <p className="text-sm font-medium">{pick(TEXT.columnsOf, lang)}: {active?.name}</p>
              <label className="block space-y-1 text-sm sm:max-w-[50%]">
                <span>{pick(TEXT.header, lang)}</span>
                <input
                  type="number" min={1} max={rows.length} className={FIELD} value={(active?.headerRow ?? 0) + 1}
                  onChange={(e) => {
                    const h = Math.max(0, Number(e.target.value) - 1);
                    patchSheet(sheetIdx, { headerRow: h, mapping: guessMapping(rows[h] ?? []) });
                  }}
                />
              </label>
              <div className="space-y-2">
                <p className="text-sm font-medium">{pick(TEXT.units, lang)}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>{pick(TEXT.mountUnit, lang)}</span>
                    <select className={FIELD} value={units.mountHeight} onChange={(e) => setUnits((u) => ({ ...u, mountHeight: e.target.value as ImportUnits["mountHeight"] }))}>
                      <option value="m">{pick(TEXT.metres, lang)}</option>
                      <option value="mm">{pick(TEXT.mm, lang)}</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>{pick(TEXT.sizeUnit, lang)}</span>
                    <select className={FIELD} value={units.size} onChange={(e) => setUnits((u) => ({ ...u, size: e.target.value as ImportUnits["size"] }))}>
                      <option value="mm">{pick(TEXT.mm, lang)}</option>
                      <option value="cm">{pick(TEXT.cm, lang)}</option>
                      <option value="m">{pick(TEXT.metres, lang)}</option>
                    </select>
                  </label>
                </div>
              </div>
              <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
                {BOQ_FIELDS.map((field: BoqField) => (
                  <label key={field} className="flex items-center justify-between gap-2 text-sm">
                    <span>{pick(BOQ_FIELD_LABEL[field], lang)}</span>
                    <select
                      className={`${FIELD} max-w-[60%]`}
                      aria-label={`${pick(TEXT.column, lang)}: ${pick(BOQ_FIELD_LABEL[field], lang)}`}
                      value={active?.mapping[field] ?? ""}
                      onChange={(e) =>
                        patchSheet(sheetIdx, { mapping: { ...active.mapping, [field]: e.target.value === "" ? undefined : Number(e.target.value) } })
                      }
                    >
                      <option value="">{pick(TEXT.none, lang)}</option>
                      {header.map((h, i) => (
                        <option key={i} value={i}>{String(h ?? "").trim() || `${pick(TEXT.column, lang)} ${i + 1}`}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="space-y-1 text-sm">
                <p>{result.lines.length} {pick(TEXT.ready, lang)} · {result.errors.length} {pick(TEXT.bad, lang)} · {result.skipped} {pick(TEXT.skipped, lang)}</p>
                {result.lines.length > MAX_IMPORT_LINES ? <p className="text-destructive">{pick(TEXT.tooMany, lang)}</p> : null}
                <ul className="max-h-32 overflow-y-auto text-destructive">
                  {result.errors.slice(0, SHOWN).map((er) => (
                    <li key={`${er.sheet}-${er.row}`}>{multi ? `${pick(TEXT.sheetWord, lang)} ${er.sheet} · ` : ""}{pick(TEXT.row, lang)} {er.row}: {pick(er.message, lang)}</li>
                  ))}
                  {result.errors.length > SHOWN ? (
                    <li>{pick(TEXT.andMore, lang)} {result.errors.length - SHOWN} {pick(TEXT.more, lang)}</li>
                  ) : null}
                </ul>
                {result.warnings.length > 0 ? (
                  <div>
                    <p className="font-medium">{result.warnings.length} {pick(TEXT.warnings, lang)}</p>
                    <ul className="max-h-32 overflow-y-auto text-amber-700 dark:text-amber-400">
                      {result.warnings.slice(0, SHOWN).map((w, i) => (
                        <li key={`${w.sheet}-${w.row}-${i}`}>{multi ? `${pick(TEXT.sheetWord, lang)} ${w.sheet} · ` : ""}{pick(TEXT.row, lang)} {w.row}: {pick(w.message, lang)}</li>
                      ))}
                      {result.warnings.length > SHOWN ? (
                        <li>{pick(TEXT.andMore, lang)} {result.warnings.length - SHOWN} {pick(TEXT.more, lang)}</li>
                      ) : null}
                    </ul>
                  </div>
                ) : null}
              </div>
              {!sheets.some((x) => x.on) ? <p className="text-sm text-destructive">{pick(TEXT.noSheet, lang)}</p> : null}
              <p className="text-sm text-muted-foreground">{pick(TEXT.replaceNote, lang)}</p>
            </>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => changeOpen(false)}>{pick(TEXT.cancel, lang)}</Button>
          <Button disabled={busy || reading || result.lines.length === 0 || result.lines.length > MAX_IMPORT_LINES} onClick={() => void submit()}>{busy ? pick(TEXT.importing, lang) : pick(TEXT.importBtn, lang)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
