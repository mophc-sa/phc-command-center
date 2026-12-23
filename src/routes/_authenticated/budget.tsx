import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { confirmAction } from "@/components/phc/ConfirmHost";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { TableSearch, matchesQuery } from "@/components/phc/TableSearch";
import { StatusPill } from "@/components/phc/StatusPill";
import { useAuth } from "@/hooks/useSupabaseAuth";
import {
  approveBudget, deleteBudgetVersion, BUDGET_CATEGORIES, canReadLedger, canReopenLedger, canWriteLedger, createBudget, gridToLines, ledgerRpc, ledgerTable,
  linesToGrid, MGMT_CLASS_LABEL, returnBudget, saveBudgetLines, submitBudget, type BudgetCategory, type BudgetLine, type GridRow,
} from "@/lib/finance/ledger-actions";
import { formatNumber, useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

// Phase 5-1 + 7-4: the company budget (finance prepares, the GM approves) and its comparison with the ledger mirror.
export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({ meta: [{ title: "Budget — PHC" }, { name: "robots", content: "noindex" }] }),
  component: BudgetPage,
});

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Company budget", ar: "الموازنة التقديرية" },
  desc: { en: "Finance prepares the year by line item and month; the GM approves. An approved budget is never edited: a change is a new revised version with a reason. The comparison reads actuals from the ledger mirror.", ar: "تعدّ المالية السنة بالبند والشهر ويعتمدها المدير العام. الموازنة المعتمدة لا تُعدَّل؛ التغيير نسخة معدّلة جديدة بسبب. المقارنة تقرأ الفعلي من مرآة الدفتر." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  year: { en: "Fiscal year", ar: "السنة المالية" },
  newOriginal: { en: "New original budget", ar: "موازنة أصلية جديدة" },
  newRevised: { en: "New revision", ar: "نسخة معدّلة" },
  reasonPh: { en: "Reason for the revision", ar: "سبب التعديل" },
  versions: { en: "Versions", ar: "النسخ" },
  none: { en: "No budget yet for this year.", ar: "لا موازنة لهذه السنة بعد." },
  draft: { en: "Draft", ar: "مسودة" }, submitted: { en: "Submitted", ar: "مقدَّمة" }, approved: { en: "Approved", ar: "معتمدة" },
  original: { en: "Original", ar: "أصلية" }, revised: { en: "Revised", ar: "معدّلة" },
  open: { en: "Open", ar: "افتح" },
  returned: { en: "Returned", ar: "أُرجعت" },
  item: { en: "Line item", ar: "البند" }, cat: { en: "Category", ar: "النوع" }, total: { en: "Total", ar: "الإجمالي" },
  delRow: { en: "Delete row", ar: "احذف البند" }, delDraft: { en: "Delete draft", ar: "احذف المسودة" },
  delDraftAsk: { en: "Delete this draft budget? This cannot be undone.", ar: "حذف هذه المسودة؟ لا يمكن التراجع." },
  addRow: { en: "Add row", ar: "أضف بنداً" },
  save: { en: "Save", ar: "حفظ" }, submit: { en: "Submit for approval", ar: "قدّم للاعتماد" },
  approve: { en: "Approve", ar: "اعتمد" }, ret: { en: "Return", ar: "أرجع" }, retReason: { en: "Reason for returning", ar: "سبب الإرجاع" },
  ownBudget: { en: "You prepared this budget, so someone else approves it.", ar: "أنت من أعدّ هذه الموازنة، فيعتمدها غيرك." },
  itemsHint: { en: "Use the same line items as the management map (sales, operating, admin…): the comparison joins on them.", ar: "استخدم نفس بنود الربط الإداري (sales، operating، admin…): المقارنة تربط بها." },
  compare: { en: "Budget against actual", ar: "الموازنة مقابل الفعلي" },
  from: { en: "From", ar: "من" }, to: { en: "To", ar: "إلى" },
  budget: { en: "Budget", ar: "الموازنة" }, actual: { en: "Actual", ar: "الفعلي" }, variance: { en: "Variance", ar: "الانحراف" }, pct: { en: "%", ar: "%" },
  noActual: { en: "no ledger actual", ar: "بلا فعلي في الدفتر" },
  unbudgeted: { en: "not budgeted", ar: "غير مدرج في الموازنة" },
  mon: { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].join(","), ar: ["ينا", "فبر", "مار", "أبر", "ماي", "يون", "يول", "أغس", "سبت", "أكت", "نوف", "ديس"].join(",") },
} satisfies Record<string, Bi>;

type Version = { id: string; fiscal_year: number; kind: "original" | "revised"; status: "draft" | "submitted" | "approved"; revision_reason: string | null; prepared_by: string; return_reason: string | null };
type Cmp = { category: string; line_item: string; budget: number; actual: number | null; variance: number | null; variance_pct: number | null };

function BudgetPage() {
  const { lang } = useI18n();
  const { roles, user } = useAuth();
  const qc = useQueryClient();
  const allowed = canReadLedger(roles);
  const canWrite = canWriteLedger(roles);
  const canApprove = canReopenLedger(roles);
  // Typed as text: a half-typed year ("2", "20") must not fetch or create anything.
  const [yearText, setYearText] = useState(String(new Date().getFullYear()));
  const year = Number(yearText);
  const yearOk = Number.isInteger(year) && year >= 2020 && year <= 2100;
  const [openId, setOpenId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const fail = (e: unknown) => toast.error(dbMessage(e, lang));
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["budget-versions"] }); void qc.invalidateQueries({ queryKey: ["budget-lines"] }); void qc.invalidateQueries({ queryKey: ["budget-cmp"] }); };

  const versions = useQuery({
    queryKey: ["budget-versions", year], enabled: allowed && yearOk,
    queryFn: () => ledgerTable<Version>("budget_versions", (q) => q.select("*").eq("fiscal_year", year).order("created_at", { ascending: false })),
  });
  const create = useMutation({
    mutationFn: (kind: "original" | "revised") => createBudget(year, kind, reason),
    onSuccess: (id) => { setOpenId(id); setReason(""); refresh(); }, onError: fail,
  });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (versions.error) return <QueryFailure retry={() => void versions.refetch()} />;
  const loading = versions.isLoading && yearOk;
  const list = yearOk ? (versions.data ?? []) : [];
  const hasApprovedOriginal = list.some((v) => v.kind === "original" && v.status === "approved");
  const open = list.find((v) => v.id === openId) ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">{pick(TEXT.year, lang)} <Input inputMode="numeric" value={yearText} maxLength={4} aria-invalid={!yearOk} onChange={(e) => { setYearText(e.target.value.replace(/\D/g, "")); setOpenId(null); }} className="w-28" /></label>
        {canWrite ? (
          <>
            {!hasApprovedOriginal ? <Button disabled={create.isPending || loading || !yearOk} onClick={() => create.mutate("original")}>{pick(TEXT.newOriginal, lang)}</Button> : (
              <>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={pick(TEXT.reasonPh, lang)} aria-label={pick(TEXT.reasonPh, lang)} className="w-64" />
                <Button variant="outline" disabled={reason.trim().length < 5 || create.isPending || !yearOk} onClick={() => create.mutate("revised")}>{pick(TEXT.newRevised, lang)}</Button>
              </>
            )}
          </>
        ) : null}
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{pick(TEXT.versions, lang)}</h2>
        {loading ? <SkeletonTable /> : list.length === 0 ? <EmptyState title={pick(TEXT.none, lang)} /> : (
          <ul className="space-y-1 text-sm">
            {list.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3">
                <span>{pick(TEXT[v.kind], lang)}</span>
                <StatusPill tone={v.status === "approved" ? "positive" : v.status === "submitted" ? "attention" : "neutral"}>{pick(TEXT[v.status], lang)}</StatusPill>
                {v.return_reason && v.status === "draft" ? <span className="text-muted-foreground">{pick(TEXT.returned, lang)}: {v.return_reason}</span> : null}
                {v.revision_reason ? <span className="text-muted-foreground">{v.revision_reason}</span> : null}
                <Button size="sm" variant={openId === v.id ? "default" : "outline"} onClick={() => setOpenId(v.id)}>{pick(TEXT.open, lang)}</Button>
                {canWrite && v.status === "draft" ? (
                  <Button size="sm" variant="outline" onClick={async () => { if (await confirmAction(pick(TEXT.delDraftAsk, lang))) void deleteBudgetVersion(v.id).then(() => { if (openId === v.id) setOpenId(null); refresh(); }, fail); }}>{pick(TEXT.delDraft, lang)}</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {open ? <VersionEditor key={open.id} v={open} userId={user?.id ?? null} canWrite={canWrite} canApprove={canApprove} onChanged={refresh} /> : null}
    </div>
  );
}

function VersionEditor({ v, userId, canWrite, canApprove, onChanged }: { v: Version; userId: string | null; canWrite: boolean; canApprove: boolean; onChanged: () => void }) {
  const { lang } = useI18n();
  const [rows, setRows] = useState<GridRow[] | null>(null);
  const [retReason, setRetReason] = useState("");
  const fail = (e: unknown) => toast.error(dbMessage(e, lang));
  const editable = canWrite && v.status === "draft";
  const months = pick(TEXT.mon, lang).split(",");
  const n = (x: number) => formatNumber(x, lang, { maximumFractionDigits: 0 });

  const lines = useQuery({ queryKey: ["budget-lines", v.id], queryFn: () => ledgerTable<BudgetLine>("budget_lines", (q) => q.select("category, line_item, month, amount").eq("version_id", v.id).limit(3000)) });
  const items = useQuery({ queryKey: ["budget-items"], queryFn: () => ledgerTable<{ mgmt_class: string; line_item: string | null }>("mgmt_account_map", (q) => q.select("mgmt_class, line_item").limit(3000)) });
  useEffect(() => { if (lines.data && rows === null) setRows(linesToGrid(lines.data)); }, [lines.data, rows]);

  const act = <T,>(fn: () => Promise<T>, after?: () => void) => () => void fn().then(() => { onChanged(); after?.(); }, fail);
  const save = () => saveBudgetLines(v.id, gridToLines(rows ?? [], v.fiscal_year));
  const known = [...new Set((items.data ?? []).map((i) => i.line_item).filter((x): x is string => !!x))];
  const set = (i: number, patch: Partial<GridRow>) => setRows((rows ?? []).map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const mine = userId !== null && v.prepared_by === userId;

  return (
    <section className="space-y-3">
      <datalist id="budget-items">{known.map((k) => <option key={k} value={k} />)}</datalist>
      {editable ? <p className="text-xs text-muted-foreground">{pick(TEXT.itemsHint, lang)}</p> : null}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>{pick(TEXT.cat, lang)}</TableHead><TableHead>{pick(TEXT.item, lang)}</TableHead>
            {months.map((m) => <TableHead key={m} className="text-end">{m}</TableHead>)}<TableHead className="text-end">{pick(TEXT.total, lang)}</TableHead>{editable ? <TableHead /> : null}
          </TableRow></TableHeader>
          <TableBody>
            {(rows ?? []).map((r, i) => (
              <TableRow key={i}>
                <TableCell>
                  <select aria-label={pick(TEXT.cat, lang)} disabled={!editable} value={r.category} className="h-9 rounded-md border border-input bg-background px-2 text-sm" onChange={(e) => set(i, { category: e.target.value as BudgetCategory })}>
                    {BUDGET_CATEGORIES.map((c) => <option key={c} value={c}>{c === "capex" ? (lang === "ar" ? "رأسمالي" : "Capex") : pick(MGMT_CLASS_LABEL[c], lang)}</option>)}
                  </select>
                </TableCell>
                <TableCell><Input aria-label={pick(TEXT.item, lang)} list="budget-items" disabled={!editable} value={r.line_item} className="h-9 w-36" onChange={(e) => set(i, { line_item: e.target.value })} /></TableCell>
                {r.months.map((a, k) => (
                  <TableCell key={k} className="p-1"><Input aria-label={months[k]} type="number" min={0} disabled={!editable} value={a || ""} className="h-9 w-24 text-end tabular-nums" onChange={(e) => set(i, { months: r.months.map((x, j) => (j === k ? Math.max(0, Number(e.target.value) || 0) : x)) })} /></TableCell>
                ))}
                <TableCell className="text-end tabular-nums">{n(r.months.reduce((s, x) => s + x, 0))}</TableCell>
                {editable ? <TableCell><Button size="sm" variant="ghost" onClick={() => setRows((rows ?? []).filter((_, k) => k !== i))}>{pick(TEXT.delRow, lang)}</Button></TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {editable ? (
          <>
            <Button variant="outline" onClick={() => setRows([...(rows ?? []), { category: "overhead", line_item: "", months: Array<number>(12).fill(0) }])}>{pick(TEXT.addRow, lang)}</Button>
            <Button onClick={act(save)}>{pick(TEXT.save, lang)}</Button>
            <Button variant="outline" onClick={act(async () => { await save(); await submitBudget(v.id); })}>{pick(TEXT.submit, lang)}</Button>
          </>
        ) : null}
        {canApprove && v.status === "submitted" ? (
          mine ? <span className="text-sm text-muted-foreground">{pick(TEXT.ownBudget, lang)}</span> : (
            <>
              <Button onClick={act(() => approveBudget(v.id))}>{pick(TEXT.approve, lang)}</Button>
              <Input value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder={pick(TEXT.retReason, lang)} aria-label={pick(TEXT.retReason, lang)} className="w-56" />
              <Button variant="outline" disabled={retReason.trim().length < 5} onClick={act(() => returnBudget(v.id, retReason), () => setRetReason(""))}>{pick(TEXT.ret, lang)}</Button>
            </>
          )
        ) : null}
      </div>
      <Compare v={v} />
    </section>
  );
}

function Compare({ v }: { v: Version }) {
  const { lang } = useI18n();
  const [from, setFrom] = useState(`${v.fiscal_year}-01-01`);
  const [to, setTo] = useState(`${v.fiscal_year}-12-31`);
  const [find, setFind] = useState("");
  const q = useQuery({ queryKey: ["budget-cmp", v.id, from, to], enabled: !!from && !!to, queryFn: () => ledgerRpc<Cmp>("budget_vs_actual", { _version: v.id, _from: from, _to: to }) });
  const m = (x: number | null) => (x == null ? "—" : formatNumber(x, lang, { maximumFractionDigits: 0 }));
  return (
    <div className="space-y-2 pt-4">
      <h2 className="text-lg font-semibold">{pick(TEXT.compare, lang)}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">{pick(TEXT.from, lang)} <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" /></label>
        <label className="text-sm">{pick(TEXT.to, lang)} <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" /></label>
        <TableSearch value={find} onChange={setFind} />
      </div>
      {q.error ? <QueryFailure retry={() => void q.refetch()} /> : (
        <Table>
          <TableHeader><TableRow>
            <TableHead>{pick(TEXT.cat, lang)}</TableHead><TableHead>{pick(TEXT.item, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.budget, lang)}</TableHead><TableHead className="text-end">{pick(TEXT.actual, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.variance, lang)}</TableHead><TableHead className="text-end">{pick(TEXT.pct, lang)}</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {(q.data ?? []).filter((r) => matchesQuery(find, r.category, r.line_item)).map((r) => (
              <TableRow key={`${r.category}|${r.line_item}`}>
                <TableCell>{r.category === "capex" ? (lang === "ar" ? "رأسمالي" : "Capex") : pick(MGMT_CLASS_LABEL[r.category as BudgetCategory & keyof typeof MGMT_CLASS_LABEL], lang)}</TableCell>
                <TableCell>{r.line_item || "—"}{Number(r.budget) === 0 && r.actual != null ? <span className="ms-2 text-xs text-muted-foreground">{pick(TEXT.unbudgeted, lang)}</span> : null}</TableCell>
                <TableCell className="text-end tabular-nums">{m(r.budget)}</TableCell>
                <TableCell className="text-end tabular-nums" title={r.actual == null ? pick(TEXT.noActual, lang) : undefined}>{m(r.actual)}</TableCell>
                <TableCell className="text-end tabular-nums">{m(r.variance)}</TableCell>
                <TableCell className="text-end tabular-nums">{r.variance_pct == null ? "—" : `${r.variance_pct}%`}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
