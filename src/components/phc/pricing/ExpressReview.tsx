import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ActionDialog } from "@/components/phc/ActionDialog";
import { Callout } from "@/components/phc/Callout";
import { Panel } from "@/components/phc/Panel";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { StatusPill } from "@/components/phc/StatusPill";
import { useI18n, formatNumber } from "@/lib/i18n";
import {
  countOpenSuggestions, expressApprove, expressLeave, expressSetCost, getSellingTotals, listExpressLines,
  listLogisticsRates, listSellingGrid, type ExpressLineRow,
} from "@/lib/pricing-actions";
import { canApproveExpress, canWorkExpress } from "@/lib/pricing-access";
import { draftText, parseDraft, type DraftRules } from "@/lib/pricing-input";
import { asError, dbMessage, draftError, pick, type Bi } from "@/lib/pricing-text";
import { ExtrasPanel } from "@/components/phc/pricing/ExtrasPanel";
import type { PricingTabProps } from "@/components/phc/pricing/types";

/**
 * Measured on the 2026 lines against the 2025 and earlier book (2026-12-17). Shown on
 * the screen so nobody reads the system's price as a final one. Re-measure and edit
 * these two numbers when the book grows.
 */
const EXPRESS_ACCURACY = { withinPct: 18, bandPct: 52 } as const;

const TEXT = {
  title: { en: "Automatic price: review", ar: "التسعير الآلي: المراجعة" },
  subtitle: {
    en: "The system priced every line it had evidence for from the 2025-2026 price book. Check each line, type the cost where there is no evidence, then approve.",
    ar: "سعّر النظام كل بند له دليل من سجل أسعار 2025-2026. راجع كل بند، وأدخل التكلفة حيث لا دليل، ثم اعتمد.",
  },
  accuracy: {
    en: `This is a proposal, not a final price. Measured on 2026 lines against 2025 and earlier, only about ${EXPRESS_ACCURACY.withinPct}% land within 15% of the middle of the band, and ${EXPRESS_ACCURACY.bandPct}% fall inside the band at all. Check the lines that matter.`,
    ar: `هذا اقتراح وليس سعراً نهائياً. بالقياس على بنود 2026 مقابل 2025 وما قبلها، نحو ${EXPRESS_ACCURACY.withinPct}% فقط تقع ضمن 15% من منتصف النطاق، و${EXPRESS_ACCURACY.bandPct}% تقع داخل النطاق أصلاً. دقّق البنود المهمة.`,
  },
  selling: { en: "Selling price (excl. VAT)", ar: "سعر البيع (بدون ضريبة)" },
  cost: { en: "Total cost", ar: "إجمالي التكلفة" },
  margin: { en: "Margin", ar: "الهامش" },
  floor: { en: "Margin floor", ar: "حد الهامش" },
  cap: { en: "Automatic price limit", ar: "حد التسعير الآلي" },
  noFloor: { en: "None set", ar: "غير محدد" },
  overCap: { en: "This file is above the automatic price limit. Leave the lane and use the normal path.", ar: "الملف فوق حد التسعير الآلي. اترك المسار السريع واستخدم المسار العادي." },
  belowFloor: { en: "Below the margin floor: you must write why this price is worth taking when you approve.", ar: "تحت حد الهامش: عليك كتابة سبب استحقاق هذا السعر عند الاعتماد." },
  noCost: { en: "line(s) have no cost yet. Type it below; the file cannot be approved until every line has one.", ar: "بند بلا تكلفة بعد. أدخلها أدناه؛ لا يمكن اعتماد الملف قبل أن يكون لكل بند تكلفة." },
  openExtras: { en: "Suggested extras are open. Accept or dismiss each one before approving.", ar: "توجد بنود إضافية مقترحة. اقبل كل بند أو ارفضه قبل الاعتماد." },
  line: { en: "Line", ar: "البند" },
  qty: { en: "Qty", ar: "الكمية" },
  evidence: { en: "Evidence (cost band, SAR per unit)", ar: "الدليل (نطاق التكلفة، ر.س للوحدة)" },
  unitCost: { en: "Unit cost (SAR)", ar: "تكلفة الوحدة (ر.س)" },
  lineSelling: { en: "Selling", ar: "البيع" },
  tenders: { en: "tenders", ar: "عطاءات" },
  newest: { en: "newest", ar: "الأحدث" },
  noEvidence: { en: "No evidence in the book: type the cost", ar: "لا دليل في السجل: أدخل التكلفة" },
  bySystem: { en: "System", ar: "النظام" },
  byHuman: { en: "Typed", ar: "مُدخل" },
  fromBook: { en: "book selling price", ar: "سعر بيع من السجل" },
  fromMargin: { en: "cost plus margin", ar: "التكلفة + الهامش" },
  approve: { en: "Approve the price", ar: "اعتماد السعر" },
  approveTitle: { en: "Approve this automatic price?", ar: "اعتماد هذا التسعير الآلي؟" },
  approveDesc: {
    en: "The system is the author of the figure; you are its approver. It goes to the quotation exactly as shown. The BD manager and the rep are told.",
    ar: "النظام هو واضع الرقم وأنت معتمده. يذهب إلى عرض السعر كما هو معروض. يُبلَّغ مدير تطوير الأعمال والمندوب.",
  },
  why: { en: "Why is this price worth taking below the floor?", ar: "لماذا يستحق هذا السعر القبول تحت الحد الأدنى؟" },
  approved: { en: "Price approved", ar: "اعتُمد السعر" },
  leave: { en: "Leave the automatic lane", ar: "اترك المسار الآلي" },
  leaveTitle: { en: "Leave the automatic lane", ar: "ترك المسار الآلي" },
  leaveDesc: {
    en: "The system's costs are removed and the file goes back to the frozen BOQ for the normal supplier round. Costs you typed are removed too.",
    ar: "تُزال تكاليف النظام ويعود الملف إلى الكميات المجمّدة لدورة المورد العادية. وتُزال التكاليف التي أدخلتها أيضاً.",
  },
  reason: { en: "Reason", ar: "السبب" },
  left: { en: "Back on the normal path", ar: "عاد الملف إلى المسار العادي" },
  saved: { en: "Cost saved", ar: "حُفظت التكلفة" },
  readOnly: { en: "Estimation and finance review this price.", ar: "مراجعة هذا السعر للتقدير والمالية." },
  sourceCol: { en: "Source", ar: "المصدر" },
} satisfies Record<string, Bi>;

const FIELD =
  "w-28 rounded-md border border-border bg-background px-2 py-1 text-end text-sm tabular-nums text-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:text-muted-foreground";
const COST_RULES: DraftRules = { min: 0, below: 1e10 };

function CostBox({ saved, label, disabled, onCommit }: { saved: number | null; label: string; disabled: boolean; onCommit: (v: number) => void }) {
  const { lang } = useI18n();
  const [text, setText] = useState(draftText(saved));
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <input
        type="text" inputMode="decimal" className={FIELD} aria-label={label} value={text} disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        onBlur={() => {
          const r = parseDraft(text, COST_RULES);
          if (!r.ok) return setError(draftError(r.reason, lang, COST_RULES));
          if (r.value != null && r.value !== saved) onCommit(r.value);
        }}
      />
      {error ? <div className="mt-1 max-w-40 text-xs text-destructive">{error}</div> : null}
    </div>
  );
}

export function ExpressReview(props: PricingTabProps) {
  const { file, rights, onChanged } = props;
  const { lang } = useI18n();
  const [approveOpen, setApproveOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const totals = useQuery({ queryKey: ["pricing-totals", file.file_id], queryFn: () => getSellingTotals(file.file_id) });
  const grid = useQuery({ queryKey: ["pricing-grid", file.file_id], queryFn: () => listSellingGrid(file.file_id) });
  const xlines = useQuery({ queryKey: ["pricing-express-lines", file.file_id], queryFn: () => listExpressLines(file.file_id) });
  const open = useQuery({ queryKey: ["pricing-open-suggestions", file.file_id, file.boq_revision_id], queryFn: () => countOpenSuggestions(file.file_id) });
  const rates = useQuery({ queryKey: ["pricing-logistics"], queryFn: listLogisticsRates });

  const money = (n: number | null | undefined) => (n == null ? "—" : formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const pct = (n: number | null | undefined) => (n == null ? "—" : `${formatNumber(n, lang, { maximumFractionDigits: 2 })}%`);

  if (totals.isLoading || grid.isLoading || xlines.isLoading) return <SkeletonTable />;
  if (totals.isError || grid.isError || xlines.isError)
    return <QueryFailure retry={() => { void totals.refetch(); void grid.refetch(); void xlines.refetch(); }} />;

  const t = totals.data;
  const byLine = new Map<string, ExpressLineRow>((xlines.data ?? []).map((x) => [x.boq_line_id, x]));
  const noCost = (xlines.data ?? []).filter((x) => x.price_source == null).length;
  const cap = rates.data?.find((r) => r.key === "express_max_file_value_sar")?.value ?? null;
  const overCap = cap != null && t?.total_selling != null && t.total_selling > cap;
  const openExtras = (open.data ?? 0) > 0;
  const work = canWorkExpress(rights);
  const approver = canApproveExpress(rights);
  const ready = approver && noCost === 0 && !openExtras && !overCap && t?.total_selling != null && t.total_cost != null;

  async function run(fn: () => Promise<unknown>, ok?: string) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      onChanged();
    } catch (e) {
      toast.error(dbMessage(e, lang));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel title={pick(TEXT.title, lang)} subtitle={pick(TEXT.subtitle, lang)}>
        <Callout tone="warning" compact>{pick(TEXT.accuracy, lang)}</Callout>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <dt className="text-muted-foreground">{pick(TEXT.selling, lang)}</dt>
          <dd className="text-end font-semibold tabular-nums">{money(t?.total_selling)}</dd>
          <dt className="text-muted-foreground">{pick(TEXT.cost, lang)}</dt>
          <dd className="text-end tabular-nums">{money(t?.total_cost)}</dd>
          <dt className="text-muted-foreground">{pick(TEXT.margin, lang)}</dt>
          <dd className="text-end tabular-nums">{pct(t?.margin_pct)}</dd>
          <dt className="text-muted-foreground">{pick(TEXT.floor, lang)}</dt>
          <dd className="text-end tabular-nums">{t?.floor_pct == null ? pick(TEXT.noFloor, lang) : pct(t.floor_pct)}</dd>
          <dt className="text-muted-foreground">{pick(TEXT.cap, lang)}</dt>
          <dd className="text-end tabular-nums">{money(cap)}</dd>
        </dl>
        <div className="mt-3 space-y-2">
          {noCost > 0 ? <Callout tone="critical" compact>{formatNumber(noCost, lang)} {pick(TEXT.noCost, lang)}</Callout> : null}
          {openExtras ? <Callout tone="warning" compact>{pick(TEXT.openExtras, lang)}</Callout> : null}
          {overCap ? <Callout tone="critical" compact>{pick(TEXT.overCap, lang)}</Callout> : null}
          {t?.below_floor ? <Callout tone="warning" compact>{pick(TEXT.belowFloor, lang)}</Callout> : null}
        </div>
        {work ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {approver ? <Button disabled={!ready || busy} onClick={() => setApproveOpen(true)}>{pick(TEXT.approve, lang)}</Button> : null}
            <Button variant="outline" disabled={busy} onClick={() => setLeaveOpen(true)}>{pick(TEXT.leave, lang)}</Button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{pick(TEXT.readOnly, lang)}</p>
        )}
      </Panel>

      <ExtrasPanel {...props} />

      <Panel title={pick(TEXT.line, lang)}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{pick(TEXT.line, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.qty, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.evidence, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.unitCost, lang)}</TableHead>
              <TableHead>{pick(TEXT.sourceCol, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.lineSelling, lang)}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(grid.data ?? []).map((g) => {
              const x = byLine.get(g.boq_line_id);
              return (
                <TableRow key={g.boq_line_id}>
                  <TableCell className="font-medium">{`${g.line_number ?? ""} ${g.sign_type}`.trim()}</TableCell>
                  <TableCell className="text-end tabular-nums">{formatNumber(g.quantity, lang)}</TableCell>
                  <TableCell className="text-end text-sm tabular-nums">
                    {x && x.tenders > 0 ? (
                      <>
                        {money(x.cost_low_sar)} – {money(x.cost_high_sar)}
                        <div className="text-xs text-muted-foreground">
                          {formatNumber(x.tenders, lang)} {pick(TEXT.tenders, lang)}
                          {x.newest_year != null ? ` · ${pick(TEXT.newest, lang)} ${x.newest_year}` : ""}
                        </div>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-end">
                    <CostBox
                      key={`${g.boq_line_id}-${x?.unit_cost_sar ?? ""}`}
                      saved={x?.unit_cost_sar ?? null}
                      label={`${pick(TEXT.unitCost, lang)}: ${g.sign_type}`}
                      disabled={!work || busy}
                      onCommit={(v) => void run(() => expressSetCost(file.file_id, g.boq_line_id, v), pick(TEXT.saved, lang))}
                    />
                  </TableCell>
                  <TableCell>
                    {x?.price_source == null ? (
                      <StatusPill tone="danger">{pick(TEXT.noEvidence, lang)}</StatusPill>
                    ) : (
                      <StatusPill tone={x.price_source === "human" ? "neutral" : "muted"}>
                        {pick(x.price_source === "human" ? TEXT.byHuman : TEXT.bySystem, lang)}
                      </StatusPill>
                    )}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {money(g.selling_price)}
                    {x && g.selling_price != null ? (
                      <div className="text-xs text-muted-foreground">{pick(x.selling_from_book ? TEXT.fromBook : TEXT.fromMargin, lang)}</div>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Panel>

      <ActionDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        recordId={file.file_id}
        draftId={false}
        title={pick(TEXT.approveTitle, lang)}
        description={pick(TEXT.approveDesc, lang)}
        fields={t?.below_floor ? [{ key: "why", type: "textarea", label: pick(TEXT.why, lang), required: true }] : []}
        submitLabel={pick(TEXT.approve, lang)}
        onSubmit={async (v) => {
          try {
            await expressApprove(file.file_id, t?.total_selling as number, t?.total_cost as number, v.why);
            toast.success(pick(TEXT.approved, lang));
            onChanged();
          } catch (e) {
            throw asError(e, lang);
          }
        }}
      />
      <ActionDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        recordId={file.file_id}
        title={pick(TEXT.leaveTitle, lang)}
        description={pick(TEXT.leaveDesc, lang)}
        fields={[{ key: "reason", type: "textarea", label: pick(TEXT.reason, lang), required: true }]}
        submitLabel={pick(TEXT.leave, lang)}
        destructive
        onSubmit={async (v) => {
          try {
            await expressLeave(file.file_id, v.reason);
            toast.success(pick(TEXT.left, lang));
            onChanged();
          } catch (e) {
            throw asError(e, lang);
          }
        }}
      />
    </div>
  );
}
