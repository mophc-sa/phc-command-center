import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button, Card, Flex, Input, Select, Space, Table as AntTable, Tag, Typography } from "antd";
import { DeleteOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { useFinanceUi } from "@/components/phc/finance/useFinanceUi";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { BudgetBars } from "@/components/phc/finance/charts";
import { brand } from "@/components/phc/finance/theme";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { matchesQuery } from "@/components/phc/TableSearch";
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
  filter: { en: "Filter this table", ar: "ابحث في الجدول" },
  chart: { en: "Budget against actual", ar: "الموازنة مقابل الفعلي" },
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

const { Text } = Typography;
type Version = { id: string; fiscal_year: number; kind: "original" | "revised"; status: "draft" | "submitted" | "approved"; revision_reason: string | null; prepared_by: string; return_reason: string | null };
type Cmp = { category: string; line_item: string; budget: number; actual: number | null; variance: number | null; variance_pct: number | null };

function BudgetPage() {
  return <AntdScope><BudgetInner /></AntdScope>;
}

function BudgetInner() {
  const { toast, confirmAction } = useFinanceUi();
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

  const STATUS = { draft: "default", submitted: "warning", approved: "success" } as const;
  return (
    <>
      <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
        <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
        <Flex wrap gap={12} align="end">
          <label style={{ fontSize: 14 }}>{pick(TEXT.year, lang)}<br /><Input inputMode="numeric" value={yearText} maxLength={4} status={yearOk ? undefined : "error"} onChange={(e) => { setYearText(e.target.value.replace(/\D/g, "")); setOpenId(null); }} style={{ width: 110 }} /></label>
          {canWrite ? (
            !hasApprovedOriginal ? <Button type="primary" disabled={loading || !yearOk} loading={create.isPending} onClick={() => create.mutate("original")}>{pick(TEXT.newOriginal, lang)}</Button> : (
              <>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={pick(TEXT.reasonPh, lang)} aria-label={pick(TEXT.reasonPh, lang)} style={{ width: 260 }} />
                <Button disabled={reason.trim().length < 5 || !yearOk} loading={create.isPending} onClick={() => create.mutate("revised")}>{pick(TEXT.newRevised, lang)}</Button>
              </>
            )
          ) : null}
        </Flex>

        <Card title={pick(TEXT.versions, lang)}>
          {loading ? <SkeletonTable /> : list.length === 0 ? <EmptyState title={pick(TEXT.none, lang)} /> : (
            <Flex vertical>
              {list.map((v) => (
                <Flex key={v.id} wrap align="center" gap={12} style={{ padding: "10px 0", borderBottom: `1px solid ${brand.page}` }}>
                  <Text strong style={{ minWidth: 80 }}>{pick(TEXT[v.kind], lang)}</Text>
                  <Tag color={STATUS[v.status]}>{pick(TEXT[v.status], lang)}</Tag>
                  <span style={{ flex: 1, minWidth: 160 }}>
                    {v.return_reason && v.status === "draft" ? <Text type="secondary">{pick(TEXT.returned, lang)}: {v.return_reason} </Text> : null}
                    {v.revision_reason ? <Text type="secondary">{v.revision_reason}</Text> : null}
                  </span>
                  <Button size="small" type={openId === v.id ? "primary" : "default"} onClick={() => setOpenId(v.id)}>{pick(TEXT.open, lang)}</Button>
                  {canWrite && v.status === "draft" ? (
                    <Button size="small" danger onClick={async () => { if (await confirmAction(pick(TEXT.delDraftAsk, lang))) void deleteBudgetVersion(v.id).then(() => { if (openId === v.id) setOpenId(null); refresh(); }, fail); }}>{pick(TEXT.delDraft, lang)}</Button>
                  ) : null}
                </Flex>
              ))}
            </Flex>
          )}
        </Card>

        {open ? <VersionEditor key={open.id} v={open} userId={user?.id ?? null} canWrite={canWrite} canApprove={canApprove} onChanged={refresh} /> : null}
      </Flex>
    </>
  );
}

function VersionEditor({ v, userId, canWrite, canApprove, onChanged }: { v: Version; userId: string | null; canWrite: boolean; canApprove: boolean; onChanged: () => void }) {
  const { toast } = useFinanceUi();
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

  const catLabel = (c: string) => (c === "capex" ? (lang === "ar" ? "رأسمالي" : "Capex") : pick(MGMT_CLASS_LABEL[c as BudgetCategory & keyof typeof MGMT_CLASS_LABEL], lang));
  const data = (rows ?? []).map((r, i) => ({ ...r, i }));
  return (
    <>
      <datalist id="budget-items">{known.map((k) => <option key={k} value={k} />)}</datalist>
      <Card title={pick(TEXT.title, lang)} styles={{ body: { padding: 0 } }}
        extra={editable ? <Button icon={<PlusOutlined />} onClick={() => setRows([...(rows ?? []), { category: "overhead", line_item: "", months: Array<number>(12).fill(0) }])}>{pick(TEXT.addRow, lang)}</Button> : null}>
        {editable ? <div style={{ padding: "12px 16px 0" }}><Text type="secondary" style={{ fontSize: 12 }}>{pick(TEXT.itemsHint, lang)}</Text></div> : null}
        <AntTable
          size="small" pagination={false} rowKey="i" dataSource={data} scroll={{ x: 1650 }}
          columns={[
            { title: pick(TEXT.cat, lang), key: "cat", width: 150, fixed: "start" as const, render: (_: unknown, r: GridRow & { i: number }) => (
              <Select aria-label={pick(TEXT.cat, lang)} disabled={!editable} value={r.category} style={{ width: 130 }} onChange={(c) => set(r.i, { category: c as BudgetCategory })} options={BUDGET_CATEGORIES.map((c) => ({ value: c, label: catLabel(c) }))} />
            ) },
            { title: pick(TEXT.item, lang), key: "item", width: 170, fixed: "start" as const, render: (_: unknown, r: GridRow & { i: number }) => <Input aria-label={pick(TEXT.item, lang)} list="budget-items" disabled={!editable} value={r.line_item} onChange={(e) => set(r.i, { line_item: e.target.value })} /> },
            ...months.map((mn, k) => ({ title: mn, key: `m${k}`, width: 96, align: "end" as const, render: (_: unknown, r: GridRow & { i: number }) => (
              <Input aria-label={mn} type="number" min={0} disabled={!editable} value={r.months[k] || ""} className="num" style={{ textAlign: "end" }} onChange={(e) => set(r.i, { months: r.months.map((x, j) => (j === k ? Math.max(0, Number(e.target.value) || 0) : x)) })} />
            ) })),
            { title: pick(TEXT.total, lang), key: "tot", width: 110, align: "end" as const, render: (_: unknown, r: GridRow & { i: number }) => <Text strong className="num">{n(r.months.reduce((s0, x) => s0 + x, 0))}</Text> },
            ...(editable ? [{ title: "", key: "del", width: 56, render: (_: unknown, r: GridRow & { i: number }) => <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={pick(TEXT.delRow, lang)} onClick={() => setRows((rows ?? []).filter((_x, k) => k !== r.i))} /> }] : []),
          ]}
        />
        <Flex wrap align="center" gap={8} style={{ padding: 16 }}>
          {editable ? (
            <>
              <Button type="primary" onClick={act(save)}>{pick(TEXT.save, lang)}</Button>
              <Button onClick={act(async () => { await save(); await submitBudget(v.id); })}>{pick(TEXT.submit, lang)}</Button>
            </>
          ) : null}
          {canApprove && v.status === "submitted" ? (
            mine ? <Text type="secondary">{pick(TEXT.ownBudget, lang)}</Text> : (
              <>
                <Button type="primary" onClick={act(() => approveBudget(v.id))}>{pick(TEXT.approve, lang)}</Button>
                <Input value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder={pick(TEXT.retReason, lang)} aria-label={pick(TEXT.retReason, lang)} style={{ width: 240 }} />
                <Button disabled={retReason.trim().length < 5} onClick={act(() => returnBudget(v.id, retReason), () => setRetReason(""))}>{pick(TEXT.ret, lang)}</Button>
              </>
            )
          ) : null}
        </Flex>
      </Card>
      <Compare v={v} />
    </>
  );
}

function Compare({ v }: { v: Version }) {
  const { lang } = useI18n();
  const [from, setFrom] = useState(`${v.fiscal_year}-01-01`);
  const [to, setTo] = useState(`${v.fiscal_year}-12-31`);
  const [find, setFind] = useState("");
  const q = useQuery({ queryKey: ["budget-cmp", v.id, from, to], enabled: !!from && !!to, queryFn: () => ledgerRpc<Cmp>("budget_vs_actual", { _version: v.id, _from: from, _to: to }) });
  const m = (x: number | null) => (x == null ? "—" : formatNumber(x, lang, { maximumFractionDigits: 0 }));
  const cat = (c: string) => (c === "capex" ? (lang === "ar" ? "رأسمالي" : "Capex") : pick(MGMT_CLASS_LABEL[c as BudgetCategory & keyof typeof MGMT_CLASS_LABEL], lang));
  const shown = (q.data ?? []).filter((r) => matchesQuery(find, r.category, r.line_item));
  const chartRows = (q.data ?? []).filter((r) => Number(r.budget) !== 0 || Number(r.actual ?? 0) !== 0).map((r) => ({ label: r.line_item || cat(r.category), budget: Number(r.budget), actual: Number(r.actual ?? 0) }));
  return (
    <Card title={pick(TEXT.compare, lang)} styles={{ body: { padding: 0 } }}>
      <Flex wrap gap={12} align="end" style={{ padding: 16 }}>
        <label style={{ fontSize: 14 }}>{pick(TEXT.from, lang)}<br /><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 160 }} /></label>
        <label style={{ fontSize: 14 }}>{pick(TEXT.to, lang)}<br /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: 160 }} /></label>
        <Input allowClear prefix={<SearchOutlined />} value={find} onChange={(e) => setFind(e.target.value)} placeholder={pick(TEXT.filter, lang)} aria-label={pick(TEXT.filter, lang)} style={{ width: 240 }} />
      </Flex>
      {q.error ? <div style={{ padding: 16 }}><QueryFailure retry={() => void q.refetch()} /></div> : (
        <>
          {chartRows.length ? <div style={{ padding: "0 16px 16px" }}><BudgetBars lang={lang} rows={chartRows} budgetLabel={pick(TEXT.budget, lang)} actualLabel={pick(TEXT.actual, lang)} /></div> : null}
          <AntTable
            size="middle" pagination={false} rowKey={(r) => `${r.category}|${r.line_item}`} dataSource={shown} scroll={{ x: 720 }}
            columns={[
              { title: pick(TEXT.cat, lang), key: "c", width: 150, render: (_: unknown, r: Cmp) => cat(r.category) },
              { title: pick(TEXT.item, lang), key: "i", render: (_: unknown, r: Cmp) => <span>{r.line_item || "—"}{Number(r.budget) === 0 && r.actual != null ? <Tag variant="filled" style={{ marginInlineStart: 8 }}>{pick(TEXT.unbudgeted, lang)}</Tag> : null}</span> },
              { title: pick(TEXT.budget, lang), dataIndex: "budget", align: "end" as const, width: 130, render: (x: number) => <span className="num">{m(x)}</span> },
              { title: pick(TEXT.actual, lang), dataIndex: "actual", align: "end" as const, width: 130, render: (x: number | null) => <span className="num" title={x == null ? pick(TEXT.noActual, lang) : undefined}>{m(x)}</span> },
              { title: pick(TEXT.variance, lang), dataIndex: "variance", align: "end" as const, width: 130, render: (x: number | null) => <span className="num" style={{ color: x != null && x < 0 ? brand.danger : undefined }}>{m(x)}</span> },
              { title: pick(TEXT.pct, lang), dataIndex: "variance_pct", align: "end" as const, width: 90, render: (x: number | null) => <span className="num">{x == null ? "—" : `${x}%`}</span> },
            ]}
          />
        </>
      )}
    </Card>
  );
}
