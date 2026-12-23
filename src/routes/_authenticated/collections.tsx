import { useState } from "react";
import { riyadhDay } from "@/lib/riyadh-day";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, Col, Flex, Input, Row, Segmented, Table as AntTable, Tag, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { Donut, Funnel } from "@/components/phc/finance/charts";
import { brand } from "@/components/phc/finance/theme";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { matchesQuery } from "@/components/phc/TableSearch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { useI18n, formatNumber } from "@/lib/i18n";
import { TIER_LABEL, canSeeCollections } from "@/lib/contract-billing";
import { listAllCertifications, listAllDuesToInvoice, listBillingSummaries, listCertificationSummaries, listContractDeals, listReceivables } from "@/lib/contract-terms-actions";
import { pick, type Bi } from "@/lib/pricing-text";

// B3 (2026-11-12): every open invoice across deals, most late first, for
// finance and management. The figures and who may read them are SQL's
// (contract_receivables, contract_billing_summary; the contracts' row security).
export const Route = createFileRoute("/_authenticated/collections")({
  head: () => ({ meta: [{ title: "Collections — PHC" }, { name: "robots", content: "noindex" }] }),
  component: CollectionsPage,
});

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Collections", ar: "التحصيل" },
  desc: { en: "Open invoices across all deals, most late first. Record receipts and claims on the deal.", ar: "الفواتير المفتوحة في كل الصفقات، الأكثر تأخراً أولاً. تُسجَّل المقبوضات والمطالبات في الصفقة." },
  noAccess: { en: "Collections are for finance and management.", ar: "التحصيل للمالية والإدارة." },
  outstanding: { en: "Outstanding (incl. VAT)", ar: "المتبقي للتحصيل (شامل الضريبة)" },
  late: { en: "Late", ar: "المتأخر" },
  notInvoiced: { en: "Due, not invoiced (excl. VAT)", ar: "مستحق غير مفوتر (بدون ضريبة)" },
  deal: { en: "Deal", ar: "الصفقة" },
  invoice: { en: "Invoice", ar: "الفاتورة" },
  dueOn: { en: "Due", ar: "الاستحقاق" },
  status: { en: "Status", ar: "الحالة" },
  none: { en: "No open invoices.", ar: "لا توجد فواتير مفتوحة." },
  toInvoice: { en: "Due, waiting to be invoiced", ar: "مستحق بانتظار الفوترة" },
  toInvoiceHint: { en: "Issue the tax invoice in the accounting system, then record it on the deal.", ar: "أصدر الفاتورة الضريبية من النظام المحاسبي ثم سجّلها في الصفقة." },
  amountExcl: { en: "Amount (excl. VAT)", ar: "المبلغ (بدون ضريبة)" },
  overdue: { en: "Past its date", ar: "تجاوز تاريخه" },
  openInvoices: { en: "Open invoices", ar: "الفواتير المفتوحة" },
  total: { en: "Submitted", ar: "المقدَّم" },
  certified: { en: "Certified", ar: "المعتمد" },
  received: { en: "Received", ar: "الواصل" },
  awaiting: { en: "Awaiting client", ar: "بانتظار العميل" },
  awaitingTile: { en: "Awaiting client certification (incl. VAT)", ar: "بانتظار اعتماد العميل (شامل الضريبة)" },
  toCollectTile: { en: "Certified, not received", ar: "معتمد ولم يصل" },
  cutTile: { en: "Cut by clients", ar: "المخصوم من العملاء" },
  fAll: { en: "All", ar: "الكل" },
  fLate: { en: "Late", ar: "متأخرة" },
  fAwaiting: { en: "Awaiting certification", ar: "بانتظار الاعتماد" },
  fCertified: { en: "Certified", ar: "معتمدة" },
  search: { en: "Search deals or invoices", ar: "ابحث في الصفقات أو الفواتير" },
  outstandingShort: { en: "Outstanding", ar: "المتبقي" },
  funnel: { en: "Payment funnel", ar: "مسار الدفع" },
  ageing: { en: "Outstanding by age", ar: "المتبقي حسب العمر" },
  ageTotal: { en: "Outstanding", ar: "المتبقي" },
  ageNotDue: { en: "Not due", ar: "لم يحن" },
  age30: { en: "1–30 days late", ar: "تأخر 1–30 يوماً" },
  age60: { en: "31–60 days late", ar: "تأخر 31–60 يوماً" },
  age60p: { en: "Over 60 days", ar: "أكثر من 60 يوماً" },
  noMatch: { en: "Nothing matches the filter.", ar: "لا شيء يطابق التصفية." },
} satisfies Record<string, Bi>;
const TAG = { 0: "default", 1: "warning", 2: "error", 3: "error" } as const;
const { Text } = Typography;

function CollectionsPage() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const allowed = canSeeCollections(roles);
  const rec = useQuery({ queryKey: ["contract-collections"], queryFn: () => listReceivables(), enabled: allowed });
  const sums = useQuery({ queryKey: ["contract-collections-sums"], queryFn: listBillingSummaries, enabled: allowed });
  const certSums = useQuery({ queryKey: ["contract-collections-cert-sums"], queryFn: listCertificationSummaries, enabled: allowed });
  const certs = useQuery({ queryKey: ["contract-collections-certs"], queryFn: listAllCertifications, enabled: allowed });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "late" | "awaiting" | "certified">("all");
  const dues = useQuery({ queryKey: ["contract-collections-dues"], queryFn: listAllDuesToInvoice, enabled: allowed });
  const dueContracts = [...new Set((dues.data ?? []).map((d) => d.contract_id))];
  const dueDeals = useQuery({
    queryKey: ["contract-collections-due-deals", dueContracts.join(",")],
    queryFn: () => listContractDeals(dueContracts),
    enabled: dueContracts.length > 0,
  });
  const ids = [...new Set([...(rec.data ?? []).map((r) => r.opportunity_id), ...(dueDeals.data?.values() ?? [])])];
  const names = useQuery({
    queryKey: ["contract-collections-deals", ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("opportunities").select("id, project_name").in("id", ids);
      return new Map((data ?? []).map((o) => [o.id, o.project_name as string]));
    },
  });
  const money = (n: number) => formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (rec.isLoading || sums.isLoading) return <SkeletonTable />;
  if (rec.error || sums.error) return <QueryFailure retry={() => { void rec.refetch(); void sums.refetch(); }} />;
  const certified = certs.data ?? {};
  const rows = (rec.data ?? []).filter((r) => {
    if (filter === "late" && r.days_late <= 0) return false;
    if (filter === "awaiting" && certified[r.invoice_id] != null) return false;
    if (filter === "certified" && certified[r.invoice_id] == null) return false;
    return matchesQuery(q, names.data?.get(r.opportunity_id), r.invoice_number);
  });
  const sumCert = (k: "awaiting_certification" | "to_collect" | "cut") => (certSums.data ?? []).reduce((s, r) => s + Number(r[k]), 0);
  const totalOut = rows.reduce((s, r) => s + Number(r.outstanding), 0);
  const totalLate = rows.filter((r) => r.days_late > 0).reduce((s, r) => s + Number(r.outstanding), 0);
  const notInvoiced = (sums.data ?? []).reduce((s, r) => s + Number(r.amount_not_invoiced), 0);

  const kpis = [[TEXT.outstanding, totalOut, false], [TEXT.late, totalLate, true], [TEXT.notInvoiced, notInvoiced, false], [TEXT.awaitingTile, sumCert("awaiting_certification"), false], [TEXT.toCollectTile, sumCert("to_collect"), false], [TEXT.cutTile, sumCert("cut"), false]] as const;
  // Charts read every open invoice, not the filtered rows, so they do not change while you search.
  const all = rec.data ?? [];
  const sum = (f: (r: (typeof all)[number]) => number) => all.reduce((s, r) => s + f(r), 0);
  const funnel = [
    { label: pick(TEXT.total, lang), value: sum((r) => Number(r.total_incl_vat)), color: brand.gold },
    { label: pick(TEXT.certified, lang), value: sum((r) => certified[r.invoice_id] ?? 0), color: brand.bronze },
    { label: pick(TEXT.received, lang), value: sum((r) => Number(r.received)), color: brand.ok },
  ];
  const bucket = (lo: number, hi: number) => sum((r) => (r.days_late >= lo && r.days_late <= hi ? Number(r.outstanding) : 0));
  const ageing = [
    { label: pick(TEXT.ageNotDue, lang), value: bucket(-1e9, 0), color: "#8A9099" },
    { label: pick(TEXT.age30, lang), value: bucket(1, 30), color: brand.gold },
    { label: pick(TEXT.age60, lang), value: bucket(31, 60), color: brand.bronze },
    { label: pick(TEXT.age60p, lang), value: bucket(61, 1e9), color: brand.danger },
  ];
  const num = (v: number) => <span className="num">{money(v)}</span>;
  const dealLink = (opp?: string) => (opp ? <Link to="/opportunities/$id" params={{ id: opp }}>{names.data?.get(opp) ?? "—"}</Link> : "—");
  const today = riyadhDay();
  const dueRows = (dues.data ?? []).filter((d) => matchesQuery(q, names.data?.get(dueDeals.data?.get(d.contract_id) ?? "")));

  return (
    <AntdScope>
      <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
        <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
        <Row gutter={[12, 12]}>
          {kpis.map(([l, v, bad]) => (
            <Col key={l.en} xs={12} md={8} xl={4}>
              <Card size="small" style={{ height: "100%" }}>
                <Flex vertical justify="space-between" style={{ minHeight: 76 }}>
                  <span style={{ fontSize: 12, color: brand.inkMuted, lineHeight: "18px", minHeight: 36 }}>{pick(l, lang)}</span>
                  <span className="num" style={{ fontSize: 20, fontWeight: 500, color: bad && v > 0 ? brand.danger : brand.ink }}>{money(v)}</span>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={12}><Card title={pick(TEXT.funnel, lang)} style={{ height: "100%" }}><Funnel lang={lang} steps={funnel} /></Card></Col>
          <Col xs={24} xl={12}><Card title={pick(TEXT.ageing, lang)} style={{ height: "100%" }}><Donut lang={lang} title={pick(TEXT.ageTotal, lang)} slices={ageing} /></Card></Col>
        </Row>
        {(dues.data ?? []).length > 0 ? (
          <Card title={pick(TEXT.toInvoice, lang)} extra={<Text type="secondary" style={{ fontSize: 12 }}>{pick(TEXT.toInvoiceHint, lang)}</Text>} styles={{ body: { padding: 0 } }}>
            <AntTable
              size="middle" pagination={false} rowKey="id" dataSource={dueRows} scroll={{ x: 640 }}
              columns={[
                { title: pick(TEXT.deal, lang), key: "deal", render: (_: unknown, d: (typeof dueRows)[number]) => dealLink(dueDeals.data?.get(d.contract_id)) },
                { title: pick(TEXT.dueOn, lang), dataIndex: "due_on", width: 120, render: (v: string) => <span className="num">{v}</span> },
                { title: pick(TEXT.amountExcl, lang), dataIndex: "amount", align: "end", width: 170, render: (v: number) => num(Number(v)) },
                { title: pick(TEXT.status, lang), key: "st", width: 150, render: (_: unknown, d: (typeof dueRows)[number]) => (d.due_on < today ? <Tag color="warning">{pick(TEXT.overdue, lang)}</Tag> : null) },
              ]}
            />
          </Card>
        ) : null}
        <Card title={pick(TEXT.openInvoices, lang)} styles={{ body: { padding: 0 } }}>
          <Flex gap={12} wrap align="center" style={{ padding: 16 }}>
            <Input allowClear prefix={<SearchOutlined />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={pick(TEXT.search, lang)} style={{ width: 260 }} />
            <Segmented
              value={filter} onChange={(v) => setFilter(v as typeof filter)}
              options={[{ label: pick(TEXT.fAll, lang), value: "all" }, { label: pick(TEXT.fLate, lang), value: "late" }, { label: pick(TEXT.fAwaiting, lang), value: "awaiting" }, { label: pick(TEXT.fCertified, lang), value: "certified" }]}
            />
          </Flex>
          {rows.length === 0 ? (
            <div style={{ padding: "0 16px 16px" }}><EmptyState title={pick((rec.data ?? []).length ? TEXT.noMatch : TEXT.none, lang)} /></div>
          ) : (
            <AntTable
              size="middle" pagination={false} rowKey="invoice_id" dataSource={rows} scroll={{ x: 980 }}
              columns={[
                { title: pick(TEXT.deal, lang), key: "deal", ellipsis: true, render: (_: unknown, r: (typeof rows)[number]) => dealLink(r.opportunity_id) },
                { title: pick(TEXT.invoice, lang), dataIndex: "invoice_number", width: 120, render: (v: string) => <Text strong>{v}</Text> },
                { title: pick(TEXT.dueOn, lang), dataIndex: "due_on", width: 116, render: (v: string) => <span className="num">{v}</span> },
                { title: pick(TEXT.total, lang), dataIndex: "total_incl_vat", align: "end", width: 130, render: (v: number) => num(Number(v)) },
                { title: pick(TEXT.certified, lang), key: "cert", align: "end", width: 150, render: (_: unknown, r: (typeof rows)[number]) => (certified[r.invoice_id] != null ? num(certified[r.invoice_id]) : <Tag variant="filled">{pick(TEXT.awaiting, lang)}</Tag>) },
                { title: pick(TEXT.received, lang), dataIndex: "received", align: "end", width: 130, render: (v: number) => num(Number(v)) },
                { title: pick(TEXT.outstandingShort, lang), dataIndex: "outstanding", align: "end", width: 130, render: (v: number) => <Text strong className="num">{money(Number(v))}</Text> },
                { title: pick(TEXT.status, lang), key: "st", width: 170, render: (_: unknown, r: (typeof rows)[number]) => <Tag color={TAG[r.tier]}>{pick(TIER_LABEL[r.tier], lang)}{r.days_late > 0 ? ` · ${r.days_late}` : ""}</Tag> },
              ]}
            />
          )}
        </Card>
      </Flex>
    </AntdScope>
  );
}
