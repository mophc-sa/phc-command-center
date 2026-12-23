import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button, Card, Flex, Input, Space, Table as AntTable, Tag, Typography } from "antd";
import { DownloadOutlined, SearchOutlined } from "@ant-design/icons";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { useFinanceUi } from "@/components/phc/finance/useFinanceUi";
import { brand } from "@/components/phc/finance/theme";
import { usePricingRights } from "@/components/phc/pricing/usePricingRights";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { supabase } from "@/integrations/supabase/client";
import { isFinanceManager } from "@/lib/roles";
import { runAiAgent } from "@/lib/ai-orchestrator-actions";
import { canSeeCollections } from "@/lib/contract-billing";
import { TERMS_STATUS_LABEL } from "@/lib/contract-terms";
import { fetchRequiredRows } from "@/lib/fetch-all";
import {
  FINANCE_GROUPS, FINANCE_GROUP_LABEL, financeDeals, financeSheetRows, financeTotals,
  type FinanceGroup, type FinanceOpp, type FinanceTender,
} from "@/lib/finance-deals";
import { formatNumber, useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";
import { openPricingFile } from "@/lib/pricing-actions";
import { canOpenPricing, NO_RIGHTS } from "@/lib/pricing-access";
import { canonicalStageLabelKey } from "@/lib/stage-canonical";
import { cn } from "@/lib/utils";

// 2026-12-20 (Mo): every contract and tender in the system, for finance and
// management. Read only; row security decides what each person sees.
export const Route = createFileRoute("/_authenticated/finance-deals")({
  head: () => ({ meta: [{ title: "Contracts and tenders — PHC" }, { name: "robots", content: "noindex" }] }),
  component: FinanceDealsPage,
});

const OPP_COLS =
  "id, project_name, client, project_code, stage, sales_stage, quotation_value, contract_value, estimated_value_max, owner_id, flow_type, extra_data, rfqs(classification), contracts(terms_status)";
const TENDER_COLS = "id, tender_name, main_contractor:companies!tenders_main_contractor_id_fkey(name)";

const TEXT = {
  eyebrow: { en: "Pricing & Finance", ar: "التسعير والمالية" },
  title: { en: "Contracts and tenders", ar: "العقود والمناقصات" },
  desc: { en: "Every deal in the system, priced and submitted or not. A project quoted to several contractors counts once in the totals.", ar: "كل صفقات النظام، سواء سُعّرت وقُدّمت أو لا. المشروع المقدَّم لأكثر من مقاول يُحسب مرة واحدة في الإجمالي." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  groups: { en: "Filter by status", ar: "التصفية حسب الحالة" },
  search: { en: "Search by project, code or client", ar: "ابحث بالمشروع أو الكود أو العميل" },
  none: { en: "No matching records.", ar: "لا توجد سجلات مطابقة." },
  deal: { en: "Project", ar: "المشروع" },
  client: { en: "Client", ar: "العميل" },
  track: { en: "Type", ar: "النوع" },
  stage: { en: "Stage", ar: "المرحلة" },
  value: { en: "Value (SAR)", ar: "القيمة (ر.س)" },
  terms: { en: "Contract in finance", ar: "العقد في المالية" },
  noTerms: { en: "Terms not recorded", ar: "الشروط غير مسجّلة" },
  tender: { en: "Tender", ar: "مناقصة" },
  early: { en: "Tender Monitor, no deal yet", ar: "متابعة المناقصات، بلا صفقة بعد" },
  once: { en: "Counted on another contractor's record", ar: "محسوبة في سجل مقاول آخر" },
  price: { en: "Price from past records", ar: "سعّر من السجلات" },
  priceHint: { en: "Opens the pricing file. On its Package tab, press Price automatically.", ar: "يفتح ملف التسعير. من تبويب الباكيج اضغط «سعّر تلقائياً»." },
  actions: { en: "Actions", ar: "إجراءات" },
  export: { en: "Export Excel", ar: "تصدير Excel" },
  record: { en: "Record contract", ar: "تسجيل عقد" },
  recordHint: { en: "Opens the deal; the contract card there records it.", ar: "يفتح الصفقة؛ وبطاقة العقد فيها تسجّله." },
  ai: { en: "AI analysis", ar: "تحليل بالذكاء الاصطناعي" },
  aiHint: { en: "Runs the risk agent on this deal and opens it to review the result. Nothing is applied.", ar: "يشغّل وكيل المخاطر على هذه الصفقة ويفتحها لمراجعة النتيجة. لا يُطبَّق شيء." },
  records: { en: "records", ar: "سجل" },
} satisfies Record<string, Bi>;

function FinanceDealsPage() {
  return <AntdScope><DealsInner /></AntdScope>;
}

const { Text } = Typography;

function DealsInner() {
  const { toast } = useFinanceUi();
  const { lang, t } = useI18n();
  const { roles } = useAuth();
  const allowed = canSeeCollections(roles);
  const [group, setGroup] = useState<FinanceGroup>("contracts");
  const [text, setText] = useState("");
  const navigate = useNavigate();
  const rights = usePricingRights();
  const canPrice = canOpenPricing(rights.data ?? NO_RIGHTS);
  const [busyId, setBusyId] = useState<string | null>(null);
  const canRecord = isFinanceManager(roles);
  async function analyse(id: string) {
    setBusyId(id);
    try {
      await runAiAgent({ agent: "risk_finance", entityType: "opportunities", entityId: id });
      await navigate({ to: "/opportunities/$id", params: { id } });
    } catch (e) {
      toast.error(dbMessage(e, lang));
    } finally {
      setBusyId(null);
    }
  }
  async function exportExcel(list: Parameters<typeof financeSheetRows>[0]) {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(financeSheetRows(list, lang, (st) => t(canonicalStageLabelKey(st)))), "Contracts and tenders");
    XLSX.writeFile(wb, `contracts-and-tenders-${group}.xlsx`);
  }
  async function priceFrom(id: string) {
    setBusyId(id);
    try {
      const f = await openPricingFile(id);
      await navigate({ to: "/pricing/$id", params: { id: f.id }, search: {} });
    } catch (e) {
      toast.error(dbMessage(e, lang));
    } finally {
      setBusyId(null);
    }
  }
  const q = useQuery({
    queryKey: ["finance-deals"],
    enabled: allowed,
    queryFn: async () => {
      const [opps, tenders] = await Promise.all([
        fetchRequiredRows(() => supabase.from("opportunities").select(OPP_COLS).neq("stage", "archived").order("id")),
        fetchRequiredRows(() =>
          supabase.from("tenders").select(TENDER_COLS).is("converted_opportunity_id", null).is("archived_at", null).neq("tender_stage", "converted_to_jih").order("id"),
        ),
      ]);
      return financeDeals(opps.data as unknown as FinanceOpp[], tenders.data as unknown as FinanceTender[]);
    },
  });
  const totals = useMemo(() => financeTotals(q.data ?? []), [q.data]);
  const money = (n: number | null) =>
    n == null ? "—" : formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (q.isLoading) return <SkeletonTable />;
  if (q.error) return <QueryFailure retry={() => void q.refetch()} />;
  const needle = text.trim().toLowerCase();
  const rows = (q.data ?? []).filter(
    (r) => r.group === group && (!needle || [r.name, r.code, r.client].some((v) => v?.toLowerCase().includes(needle))),
  );

  type Row = (typeof rows)[number];
  const TERMS_TAG = (r: Row) => (r.terms === "approved" ? "success" : r.terms ? "default" : "warning");
  const colsAll = [
    { title: pick(TEXT.deal, lang), key: "d", ellipsis: true, render: (_: unknown, r: Row) => (
      <span>{r.kind === "deal" ? <Link to="/opportunities/$id" params={{ id: r.id }}>{r.name}</Link> : <Link to="/tenders">{r.name}</Link>}{r.code ? <><br /><Text type="secondary" style={{ fontSize: 12 }}>{r.code}</Text></> : null}</span>
    ) },
    { title: pick(TEXT.client, lang), key: "c", width: 170, ellipsis: true, render: (_: unknown, r: Row) => r.client ?? "—" },
    { title: pick(TEXT.track, lang), key: "t", width: 110, render: (_: unknown, r: Row) => (r.track === "jih" ? "JIH" : r.track === "tender" ? pick(TEXT.tender, lang) : "—") },
    { title: pick(TEXT.stage, lang), key: "s", width: 160, render: (_: unknown, r: Row) => (r.kind === "tender" ? pick(TEXT.early, lang) : r.stage ? t(canonicalStageLabelKey(r.stage)) : "—") },
    { title: pick(TEXT.value, lang), key: "v", align: "end" as const, width: 170, render: (_: unknown, r: Row) => <span><span className="num">{money(r.amount)}</span>{r.secondary ? <><br /><Text type="secondary" style={{ fontSize: 12 }}>{pick(TEXT.once, lang)}</Text></> : null}</span> },
    ...(group === "contracts" ? [{ title: pick(TEXT.terms, lang), key: "x", width: 150, render: (_: unknown, r: Row) => <Tag color={TERMS_TAG(r)}>{pick(r.terms ? TERMS_STATUS_LABEL[r.terms] : TEXT.noTerms, lang)}</Tag> }] : []),
    { title: pick(TEXT.actions, lang), key: "a", width: 330, render: (_: unknown, r: Row) => (r.kind === "deal" ? (
      <Space size={6} wrap>
        {canPrice && (group === "unpriced" || group === "priced") ? <Button size="small" title={pick(TEXT.priceHint, lang)} disabled={busyId === r.id} onClick={() => void priceFrom(r.id)}>{pick(TEXT.price, lang)}</Button> : null}
        {canRecord && (group === "contracts" || group === "verbal") && r.terms == null ? <Link to="/opportunities/$id" params={{ id: r.id }}><Button size="small" title={pick(TEXT.recordHint, lang)}>{pick(TEXT.record, lang)}</Button></Link> : null}
        <Button size="small" title={pick(TEXT.aiHint, lang)} disabled={busyId === r.id} onClick={() => void analyse(r.id)}>{pick(TEXT.ai, lang)}</Button>
      </Space>
    ) : null) },
  ];

  return (
    <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
      <div role="group" aria-label={pick(TEXT.groups, lang)} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        {FINANCE_GROUPS.map((g) => (
          <Card key={g} size="small" hoverable role="button" tabIndex={0} aria-pressed={group === g} onClick={() => setGroup(g)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setGroup(g); } }}
            style={{ height: "100%", borderColor: group === g ? brand.gold : undefined, background: group === g ? brand.goldSoft + "88" : undefined }}>
            <Flex vertical justify="space-between" style={{ minHeight: 84 }}>
              <span style={{ fontSize: 13, color: brand.inkMuted, lineHeight: "18px", minHeight: 36 }}>{pick(FINANCE_GROUP_LABEL[g], lang)}</span>
              <span className="num" style={{ fontSize: 20, fontWeight: 500 }}>{money(totals[g].value)}</span>
              <span style={{ fontSize: 12, color: brand.inkMuted }}>{formatNumber(totals[g].count, lang)} {pick(TEXT.records, lang)}</span>
            </Flex>
          </Card>
        ))}
      </div>
      <Card styles={{ body: { padding: 0 } }}>
        <Flex wrap gap={12} align="center" style={{ padding: 16 }}>
          <Input allowClear prefix={<SearchOutlined />} value={text} onChange={(e) => setText(e.target.value)} style={{ width: 300 }} placeholder={pick(TEXT.search, lang)} aria-label={pick(TEXT.search, lang)} />
          <Button icon={<DownloadOutlined />} disabled={rows.length === 0} onClick={() => void exportExcel(rows)}>{pick(TEXT.export, lang)}</Button>
        </Flex>
        {rows.length === 0 ? <div style={{ padding: "0 16px 16px" }}><EmptyState title={pick(TEXT.none, lang)} /></div> : (
          <AntTable size="middle" pagination={false} rowKey={(r) => `${r.kind}-${r.id}`} dataSource={rows} columns={colsAll} scroll={{ x: 1000 }} />
        )}
      </Card>
    </Flex>
  );
}
