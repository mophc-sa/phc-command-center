import { TableSearch, matchesQuery } from "@/components/phc/TableSearch";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canReadLedger, ledgerRpc, ledgerTable, MGMT_CLASS_LABEL, type MgmtClass } from "@/lib/finance/ledger-actions";
import { formatNumber, useI18n } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";
import { cn } from "@/lib/utils";

// Phase 7-3: management statements read from the accepted ledger runs. Al-Awael remains the official books.
export const Route = createFileRoute("/_authenticated/ledger-reports")({
  head: () => ({ meta: [{ title: "Management statements — PHC" }, { name: "robots", content: "noindex" }] }),
  component: LedgerReportsPage,
});

type TabKey = "income" | "balance" | "trial" | "receivables" | "payables" | "projects" | "quality";
const TABS: { key: TabKey; label: Bi }[] = [
  { key: "income", label: { en: "Income statement", ar: "قائمة الدخل" } },
  { key: "balance", label: { en: "Financial position", ar: "المركز المالي" } },
  { key: "trial", label: { en: "Trial balance", ar: "ميزان المراجعة" } },
  { key: "receivables", label: { en: "Receivables ageing", ar: "أعمار الذمم المدينة" } },
  { key: "payables", label: { en: "Payables ageing", ar: "أعمار الذمم الدائنة" } },
  { key: "projects", label: { en: "Project profit", ar: "ربحية المشاريع" } },
  { key: "quality", label: { en: "Data quality", ar: "جودة البيانات" } },
];

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Management statements", ar: "القوائم الإدارية" },
  desc: { en: "Built from the journal uploaded from Al-Awael. They are for management; the official statements stay in Al-Awael.", ar: "مبنية من يومية الأوائل المرفوعة. للإدارة فقط؛ القوائم الرسمية تبقى في الأوائل." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  from: { en: "From", ar: "من" },
  to: { en: "To / as of", ar: "إلى / حتى" },
  none: { en: "No data for this period. Upload a journal on the sync page first.", ar: "لا بيانات لهذه الفترة. ارفع يومية من صفحة المزامنة أولاً." },
  export: { en: "Export Excel", ar: "تصدير Excel" },
  grossNote: { en: "Receivables and payables are shown gross, never netted against each other. “Not mapped” accounts are listed so the sheet is never silently incomplete.", ar: "الذمم المدينة والدائنة بالإجمالي ولا تُقاص ببعضها. الحسابات «غير المربوطة» مدرجة حتى لا تكون القائمة ناقصة بصمت." },
  unnote: { en: "The row without a cost centre is revenue and cost nobody has tagged yet. Without it every project margin would look better than it is.", ar: "الصف بلا مركز كلفة هو إيراد وتكلفة لم يوسمهما أحد بعد. بدونه يبدو هامش كل مشروع أحسن مما هو." },
  untagged: { en: "Not tagged", ar: "غير موسوم" },
  clean: { en: "No issues found.", ar: "لا ملاحظات." },
  class: { en: "Class", ar: "التصنيف" }, item: { en: "Item", ar: "البند" }, amount: { en: "Amount", ar: "المبلغ" },
  account: { en: "Account", ar: "الحساب" }, balance: { en: "Balance", ar: "الرصيد" },
  opening: { en: "Opening", ar: "افتتاحي" }, debit: { en: "Debit", ar: "مدين" }, credit: { en: "Credit", ar: "دائن" }, closing: { en: "Closing", ar: "ختامي" },
  b030: { en: "0–30", ar: "0–30" }, b3160: { en: "31–60", ar: "31–60" }, b6190: { en: "61–90", ar: "61–90" }, b90: { en: "90+", ar: "أكثر من 90" },
  unapplied: { en: "Unapplied credit", ar: "رصيد مقابل غير مطبَّق" }, total: { en: "Total", ar: "الإجمالي" },
  cc: { en: "Cost centre", ar: "مركز الكلفة" }, contract: { en: "Contract", ar: "العقد" }, revenue: { en: "Revenue", ar: "الإيراد" },
  cost: { en: "Direct cost", ar: "التكلفة المباشرة" }, margin: { en: "Margin", ar: "الهامش" }, pct: { en: "Margin %", ar: "الهامش %" },
  lines: { en: "Lines", ar: "السطور" }, unreviewed: { en: "Unreviewed", ar: "غير مراجَع" },
  check: { en: "Check", ar: "الفحص" }, count: { en: "Count", ar: "العدد" }, sample: { en: "Examples", ar: "أمثلة" },
} satisfies Record<string, Bi>;

const QUALITY_LABEL: Record<string, Bi> = {
  unmapped_accounts: { en: "Accounts with activity but no management class", ar: "حسابات عليها حركة بلا تصنيف إداري" },
  unnatural_balance: { en: "Balance on the wrong side for its class", ar: "رصيد بعكس طبيعة تصنيفه" },
  untagged_revenue_cost_lines: { en: "Revenue and cost lines without a cost centre", ar: "سطور إيراد وتكلفة بلا مركز كلفة" },
  tags_awaiting_review: { en: "Tags awaiting review", ar: "وسوم تنتظر المراجعة" },
  gap_between_runs: { en: "Gap between accepted uploads", ar: "فجوة بين الرفعات المقبولة" },
  run_not_checked_against_tb: { en: "Uploads not checked against a trial balance", ar: "رفعات لم تُطابَق مع ميزان" },
  resource_error_memo: { en: "Lines whose narration is “RESOURCE ERROR”", ar: "سطور بيانها «RESOURCE ERROR»" },
  duplicate_invoice: { en: "Same supplier invoice posted more than once", ar: "فاتورة مورد نفسها مقيَّدة أكثر من مرة" },
};

type Row = Record<string, any>;
type Cell = ReactNode;
type Col = { label: Bi; num?: boolean };

function ReportTable({ cols, rows: allRows, empty, exportName }: { cols: Col[]; rows: Cell[][]; empty: boolean; exportName: string }) {
  const { lang } = useI18n();
  const [q, setQ] = useState("");
  const rows = allRows.filter((r) => matchesQuery(q, ...r.map((c) => (typeof c === "string" || typeof c === "number" ? c : ""))));
  if (empty) return <EmptyState title={pick(TEXT.none, lang)} />;
  async function exportExcel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const text = (c: Cell) => (typeof c === "string" || typeof c === "number" ? c : "");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cols.map((c) => pick(c.label, lang)), ...rows.map((r) => r.map(text))]), "Report");
    XLSX.writeFile(wb, `${exportName}.xlsx`);
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <TableSearch value={q} onChange={setQ} />
        <Button size="sm" variant="outline" onClick={() => void exportExcel()}>{pick(TEXT.export, lang)}</Button>
      </div>
      <Table>
        <TableHeader><TableRow>{cols.map((c) => <TableHead key={c.label.en} className={c.num ? "text-end" : undefined}>{pick(c.label, lang)}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((r, i) => <TableRow key={i}>{r.map((c, j) => <TableCell key={j} className={cn(cols[j].num && "text-end tabular-nums")}>{c}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  );
}

function LedgerReportsPage() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const allowed = canReadLedger(roles);
  const [tab, setTab] = useState<TabKey>("income");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const m = (n: number | null) => (n == null ? "—" : formatNumber(Number(n), lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const cls = (c: string) => (c in MGMT_CLASS_LABEL ? pick(MGMT_CLASS_LABEL[c as MgmtClass | "unmapped" | "current_result"], lang) : c);

  // The accepted uploads set the default period: first day covered to last day covered.
  const span = useQuery({
    queryKey: ["ledger-span"], enabled: allowed,
    queryFn: async () => {
      const rows = await ledgerTable<{ period_from: string; period_to: string }>("ledger_sync_runs", (q) => q.select("period_from, period_to").eq("status", "accepted"));
      if (!rows.length) return null;
      return { from: rows.map((r) => r.period_from).sort()[0], to: rows.map((r) => r.period_to).sort().at(-1)! };
    },
  });
  const f = from || span.data?.from || "";
  const t = to || span.data?.to || "";
  const ready = allowed && !!f && !!t;

  const data = useQuery({
    queryKey: ["ledger-report", tab, f, t], enabled: tab === "quality" ? allowed : ready,
    queryFn: () => {
      switch (tab) {
        case "income": return ledgerRpc<Row>("ledger_income_statement", { _from: f, _to: t });
        case "balance": return ledgerRpc<Row>("ledger_balance_sheet", { _to: t });
        case "trial": return ledgerRpc<Row>("ledger_trial_balance", { _from: f, _to: t });
        case "receivables": case "payables": return ledgerRpc<Row>("ledger_ageing", { _as_of: t, _kind: tab });
        case "projects": return ledgerRpc<Row>("ledger_project_pl", { _from: f, _to: t });
        default: return ledgerRpc<Row>("ledger_data_quality");
      }
    },
  });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (span.isLoading) return <SkeletonTable />;
  if (span.error || data.error) return <QueryFailure retry={() => { void span.refetch(); void data.refetch(); }} />;
  const rows = data.data ?? [];

  let body: ReactNode;
  if (data.isLoading) body = <SkeletonTable />;
  else if (tab === "income") body = <ReportTable exportName="income-statement" empty={!rows.length} cols={[{ label: TEXT.class }, { label: TEXT.item }, { label: TEXT.amount, num: true }]} rows={rows.map((r) => [cls(r.mgmt_class), r.line_item || "—", m(r.amount)])} />;
  else if (tab === "balance") body = (<><p className="text-sm text-muted-foreground">{pick(TEXT.grossNote, lang)}</p><ReportTable exportName="financial-position" empty={!rows.length} cols={[{ label: TEXT.class }, { label: TEXT.account }, { label: TEXT.balance, num: true }]} rows={rows.map((r) => [cls(r.mgmt_class), r.account_code ? `${r.account_code} ${r.account_name}` : "—", m(r.balance)])} /></>);
  else if (tab === "trial") body = <ReportTable exportName="trial-balance" empty={!rows.length} cols={[{ label: TEXT.account }, { label: TEXT.class }, { label: TEXT.opening, num: true }, { label: TEXT.debit, num: true }, { label: TEXT.credit, num: true }, { label: TEXT.closing, num: true }]} rows={rows.map((r) => [`${r.account_code} ${r.account_name}`, cls(r.mgmt_class), m(r.opening), m(r.period_debit), m(r.period_credit), m(r.closing)])} />;
  else if (tab === "receivables" || tab === "payables") body = <ReportTable exportName={`${tab}-ageing`} empty={!rows.length} cols={[{ label: TEXT.account }, { label: TEXT.b030, num: true }, { label: TEXT.b3160, num: true }, { label: TEXT.b6190, num: true }, { label: TEXT.b90, num: true }, { label: TEXT.unapplied, num: true }, { label: TEXT.total, num: true }]} rows={rows.map((r) => [`${r.account_code} ${r.account_name}`, m(r.b_0_30), m(r.b_31_60), m(r.b_61_90), m(r.b_90_plus), m(r.unapplied), m(r.total)])} />;
  else if (tab === "projects") body = (<><p className="text-sm text-muted-foreground">{pick(TEXT.unnote, lang)}</p><ReportTable exportName="project-profit" empty={!rows.length} cols={[{ label: TEXT.cc }, { label: TEXT.contract }, { label: TEXT.revenue, num: true }, { label: TEXT.cost, num: true }, { label: TEXT.margin, num: true }, { label: TEXT.pct, num: true }, { label: TEXT.lines, num: true }, { label: TEXT.unreviewed, num: true }]} rows={rows.map((r) => [r.cost_center ?? pick(TEXT.untagged, lang), r.contract_name ?? "—", m(r.revenue), m(r.direct_cost), m(r.margin), r.margin_pct == null ? "—" : `${r.margin_pct}%`, formatNumber(r.line_count, lang), formatNumber(r.unreviewed, lang)])} /></>);
  else body = rows.every((r) => Number(r.n) === 0) ? <EmptyState title={pick(TEXT.clean, lang)} /> : (
    <ReportTable exportName="data-quality" empty={false} cols={[{ label: TEXT.check }, { label: TEXT.count, num: true }, { label: TEXT.amount, num: true }, { label: TEXT.sample }]}
      rows={rows.filter((r) => Number(r.n) > 0).map((r) => [pick(QUALITY_LABEL[r.check_name] ?? { en: r.check_name, ar: r.check_name }, lang), <StatusPill key={r.check_name} tone={r.severity === "error" ? "danger" : r.severity === "warn" ? "attention" : "neutral"}>{formatNumber(r.n, lang)}</StatusPill>, r.amount == null ? "—" : m(r.amount), (r.sample ?? []).slice(0, 6).join("، ")])} />
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((x) => <Button key={x.key} size="sm" role="tab" aria-selected={tab === x.key} variant={tab === x.key ? "default" : "outline"} onClick={() => setTab(x.key)}>{pick(x.label, lang)}</Button>)}
      </div>
      {tab !== "quality" ? (
        <div className="flex flex-wrap items-end gap-3">
          {tab === "income" || tab === "trial" || tab === "projects" ? <label className="text-sm">{pick(TEXT.from, lang)} <Input type="date" value={f} onChange={(e) => setFrom(e.target.value)} className="w-40" /></label> : null}
          <label className="text-sm">{pick(TEXT.to, lang)} <Input type="date" value={t} onChange={(e) => setTo(e.target.value)} className="w-40" /></label>
        </div>
      ) : null}
      {!span.data && tab !== "quality" ? <EmptyState title={pick(TEXT.none, lang)} /> : body}
    </div>
  );
}
