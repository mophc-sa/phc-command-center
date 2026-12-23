import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button, Card, Flex, Input, Table as AntTable, Typography } from "antd";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { SignedBars } from "@/components/phc/finance/charts";
import { useFinanceUi } from "@/components/phc/finance/useFinanceUi";
import { brand } from "@/components/phc/finance/theme";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { useI18n, formatNumber } from "@/lib/i18n";
import { canSeePricingNav } from "@/lib/pricing-access";
import { isFinanceManager } from "@/lib/roles";
import { canSeeCollections, marginPct } from "@/lib/contract-billing";
import { getLateFinancingRate, listProfit, setFinanceSetting } from "@/lib/contract-terms-actions";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

// B5 (2026-11-12): the management board the meeting asked for: sold, cost,
// collected, late, and profit after the cost of late collection. Cost readers
// only (contract_profit is gated on them in SQL).
export const Route = createFileRoute("/_authenticated/project-profit")({
  head: () => ({ meta: [{ title: "Project profit — PHC" }, { name: "robots", content: "noindex" }] }),
  component: ProjectProfitPage,
});

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Project profit", ar: "ربحية المشاريع" },
  desc: { en: "Each approved contract: what it sold for, what it costs, what was collected and what is late. Late collection costs money: net profit takes it off.", ar: "كل عقد معتمد: بكم بيع، وكم يكلّف، وكم حُصّل، وما المتأخر. تأخر التحصيل تكلفة: صافي الربح يخصمها." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  none: { en: "No approved contracts yet.", ar: "لا توجد عقود معتمدة بعد." },
  noneHint: { en: "Profit starts when a contract's terms are recorded and approved.", ar: "تبدأ الربحية بعد تسجيل شروط العقد واعتمادها." },
  all: { en: "See all contracts and tenders", ar: "عرض كل العقود والمناقصات" },
  deal: { en: "Deal", ar: "الصفقة" },
  sold: { en: "Sold", ar: "البيع" },
  cost: { en: "Expected cost", ar: "التكلفة المتوقعة" },
  gross: { en: "Gross profit", ar: "الربح الإجمالي" },
  financing: { en: "Late cost", ar: "تكلفة التأخير" },
  net: { en: "Net profit", ar: "صافي الربح" },
  collected: { en: "Collected", ar: "المحصّل" },
  late: { en: "Late", ar: "المتأخر" },
  total: { en: "Total", ar: "الإجمالي" },
  rate: { en: "Cost of late collection: % a month", ar: "تكلفة تأخر التحصيل: % شهرياً" },
  save: { en: "Save", ar: "حفظ" },
  chart: { en: "Net profit by deal", ar: "صافي الربح لكل صفقة" },
  saved: { en: "Rate saved", ar: "حُفظت النسبة" },
} satisfies Record<string, Bi>;

function ProjectProfitPage() {
  return <AntdScope><ProfitInner /></AntdScope>;
}

const { Text } = Typography;

function ProfitInner() {
  const { toast } = useFinanceUi();
  const { lang } = useI18n();
  const { roles } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const allowed = canSeePricingNav(roles);
  const finance = isFinanceManager(roles);
  const rows = useQuery({ queryKey: ["contract-profit-all"], queryFn: listProfit, enabled: allowed });
  const rate = useQuery({ queryKey: ["contract-late-rate"], queryFn: getLateFinancingRate, enabled: allowed });
  const [rateText, setRateText] = useState<string | null>(null);
  const money = (n: number | null | undefined) =>
    n == null ? "—" : formatNumber(Number(n), lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (rows.isLoading) return <SkeletonTable />;
  if (rows.error) return <QueryFailure retry={() => void rows.refetch()} />;
  const list = rows.data ?? [];
  const tot = (k: "sold" | "expected_cost" | "gross_profit_expected" | "financing_cost" | "net_profit" | "received" | "late_outstanding") =>
    list.reduce((s, r) => s + Number(r[k] ?? 0), 0);

  type Row = (typeof list)[number];
  const soldOf = (r: Row) => Number(r.executed_value ?? r.sold);
  const numCell = (v: number | null | undefined, bad = false) => <span className="num" style={{ color: bad ? brand.danger : undefined }}>{money(v)}</span>;
  const col = (title: Bi, f: (r: Row) => React.ReactNode, width = 130) => ({ title: pick(title, lang), key: title.en, align: "end" as const, width, render: (_: unknown, r: Row) => f(r) });
  const saveRate = async () => {
    try {
      await setFinanceSetting("late_financing_pct_month", Number(rateText));
      toast.success(pick(TEXT.saved, lang));
      setRateText(null);
      void qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("contract-") });
    } catch (e) {
      toast.error(dbMessage(e, lang));
    }
  };

  return (
    <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
      {finance ? (
        <Flex wrap gap={8} align="end">
          <label style={{ fontSize: 14 }}>{pick(TEXT.rate, lang)}<br />
            <Input inputMode="decimal" className="num" style={{ width: 110, textAlign: "end" }} value={rateText ?? String(rate.data ?? "")} onChange={(e) => setRateText(e.target.value)} />
          </label>
          <Button disabled={rateText == null} onClick={() => void saveRate()}>{pick(TEXT.save, lang)}</Button>
        </Flex>
      ) : null}
      {list.length === 0 ? (
        <EmptyState title={pick(TEXT.none, lang)} description={pick(TEXT.noneHint, lang)}
          primaryAction={canSeeCollections(roles) ? { label: pick(TEXT.all, lang), onClick: () => void navigate({ to: "/finance-deals" }) } : undefined} />
      ) : (
        <>
          <Card title={pick(TEXT.chart, lang)}>
            <SignedBars lang={lang} rows={list.map((r) => ({ label: r.project_name ?? "—", value: Number(r.net_profit ?? 0) }))} />
          </Card>
          <Card styles={{ body: { padding: 0 } }}>
            <AntTable
              size="middle" pagination={false} rowKey="contract_id" dataSource={list} scroll={{ x: 1000 }}
              columns={[
                { title: pick(TEXT.deal, lang), key: "d", ellipsis: true, render: (_: unknown, r: Row) => (
                  <span><Link to="/opportunities/$id" params={{ id: r.opportunity_id }}>{r.project_name ?? "—"}</Link>{r.project_code ? <><br /><Text type="secondary" style={{ fontSize: 12 }}>{r.project_code}</Text></> : null}</span>
                ) },
                col(TEXT.sold, (r) => numCell(soldOf(r))),
                col(TEXT.cost, (r) => numCell(r.expected_cost)),
                col(TEXT.gross, (r) => numCell(r.gross_profit_expected)),
                col(TEXT.financing, (r) => numCell(r.financing_cost)),
                col(TEXT.net, (r) => <span><Text strong className="num" style={{ color: Number(r.net_profit) < 0 ? brand.danger : undefined }}>{money(r.net_profit)}</Text> <Text type="secondary" style={{ fontSize: 12 }}>{marginPct(Number(r.net_profit), soldOf(r)) ?? "—"}%</Text></span>, 170),
                col(TEXT.collected, (r) => numCell(r.received)),
                col(TEXT.late, (r) => numCell(r.late_outstanding, Number(r.late_outstanding ?? 0) > 0)),
              ]}
              summary={() => (
                <AntTable.Summary.Row className="total-row">
                  <AntTable.Summary.Cell index={0}><Text strong>{pick(TEXT.total, lang)}</Text></AntTable.Summary.Cell>
                  {(["sold", "expected_cost", "gross_profit_expected", "financing_cost", "net_profit", "received", "late_outstanding"] as const).map((k, i) => (
                    <AntTable.Summary.Cell key={k} index={i + 1} align="end"><Text strong className="num">{money(tot(k))}</Text></AntTable.Summary.Cell>
                  ))}
                </AntTable.Summary.Row>
              )}
            />
          </Card>
        </>
      )}
    </Flex>
  );
}
