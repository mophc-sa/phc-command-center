import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { brand } from "@/components/phc/finance/theme";
import { Alert, Badge, Button, Card, Col, Flex, List, Row, Skeleton, Space, Steps, Tag, Typography } from "antd";
import { BankOutlined, ExclamationCircleFilled } from "@ant-design/icons";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { financeAttention } from "@/lib/finance/attention";
import { canReadLedger, canReopenLedger, ledgerRpc, ledgerTable } from "@/lib/finance/ledger-actions";
import { listAllCertifications, listAllDuesToInvoice, listReceivables } from "@/lib/contract-terms-actions";
import { riyadhDay } from "@/lib/riyadh-day";
import { formatNumber, useI18n } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";

// The finance home: the monthly routine in order, with where each step stands, and the rest of finance one click away.
export const Route = createFileRoute("/_authenticated/finance")({
  head: () => ({ meta: [{ title: "Finance — PHC" }, { name: "robots", content: "noindex" }] }),
  component: FinancePage,
});

const TEXT = {
  title: { en: "Finance", ar: "المالية" },
  desc: { en: "Al-Awael stays the official ledger. Here: the monthly routine in order, then contracts and collection.", ar: "الأوائل يبقى الدفتر الرسمي. هنا: الروتين الشهري بالترتيب، ثم العقود والتحصيل." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  monthly: { en: "Every month, in this order", ar: "كل شهر، بهذا الترتيب" },
  other: { en: "Contracts and collection", ar: "العقود والتحصيل" },
  open: { en: "Open", ar: "افتح" },
  ok: { en: "Done", ar: "تم" },
  todo: { en: "To do", ar: "مطلوب" },
  attn: { en: "Needs you today", ar: "يحتاجك اليوم" },
  attnNone: { en: "Nothing needs you today.", ar: "لا شيء يحتاجك اليوم." },
  routineH: { en: "Routine, no rush", ar: "روتيني، بلا استعجال" },
  attnFail: { en: "Could not read some of the figures above. Retry later.", ar: "تعذّرت قراءة بعض الأرقام أعلاه. أعد المحاولة لاحقاً." },
  a_late: { en: "late invoices", ar: "فواتير متأخرة" },
  a_dues: { en: "dues past their date and not yet invoiced", ar: "استحقاقات تجاوزت موعدها ولم تُفوتر" },
  a_budget: { en: "budget waiting for your approval", ar: "موازنة تنتظر اعتمادك" },
  a_stale: { en: "days since the last accepted ledger period ended: upload the next journal", ar: "يوماً منذ انتهاء آخر فترة مقبولة: ارفع اليومية التالية" },
  a_cert: { en: "invoices still waiting for client certification (over 30 days)", ar: "فواتير ما زالت بانتظار اعتماد العميل (أكثر من 30 يوماً)" },
  a_unmapped: { en: "accounts have no class", ar: "حساب بلا تصنيف" },
  a_untagged: { en: "lines have no cost centre", ar: "سطر بلا مركز كلفة" },
  s1: { en: "Upload the journal from Al-Awael", ar: "ارفع اليومية من الأوائل" },
  s1ok: { en: "Last accepted period ends", ar: "آخر فترة مقبولة تنتهي في" },
  s1none: { en: "Nothing uploaded yet.", ar: "لم يُرفع شيء بعد." },
  s2: { en: "Give each account its class", ar: "حدّد تصنيف كل حساب" },
  s2n: { en: "accounts have no class", ar: "حساب بلا تصنيف" },
  wait: { en: "Waiting for the first upload.", ar: "بانتظار أول رفع." },
  s2ok: { en: "Every account has a class.", ar: "لكل حساب تصنيف." },
  s3: { en: "Tag revenue and cost to projects", ar: "اربط الإيراد والتكلفة بالمشاريع" },
  s3n: { en: "lines have no cost centre", ar: "سطر بلا مركز كلفة" },
  s3ok: { en: "Every line is tagged.", ar: "كل الأسطر مربوطة." },
  s4: { en: "Read the statements", ar: "اقرأ القوائم" },
  s4d: { en: "Income statement, financial position, ageing, project profit, data quality.", ar: "قائمة الدخل، المركز المالي، الأعمار، ربح المشاريع، جودة البيانات." },
  s5: { en: "Company budget", ar: "الموازنة" },
  s5d: { en: "Prepare, submit, approve and compare with actuals.", ar: "إعداد واعتماد ومقارنة مع الفعلي." },
  c1: { en: "Contracts and tenders", ar: "العقود والمناقصات" },
  c1d: { en: "Terms, invoices, certification and receipts per contract.", ar: "الشروط والفواتير والاعتماد والمقبوضات لكل عقد." },
  c2: { en: "Collections", ar: "التحصيل" },
  c2d: { en: "Dues to invoice and invoices still unpaid, most late first.", ar: "استحقاقات تنتظر الفوترة وفواتير غير مسدّدة، الأكثر تأخراً أولاً." },
  c3: { en: "Project profit", ar: "ربح المشاريع" },
  c3d: { en: "Sold, cost and profit per contract.", ar: "المباع والتكلفة والربح لكل عقد." },
} satisfies Record<string, Bi>;

const { Text } = Typography;
type Check = { check_name: string; n: number };

function FinancePage() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const allowed = canReadLedger(roles);
  const runs = useQuery({
    queryKey: ["finance-last-run"], enabled: allowed,
    queryFn: () => ledgerTable<{ period_to: string }>("ledger_sync_runs", (q) => q.select("period_to").eq("status", "accepted").order("period_to", { ascending: false }).limit(1)),
  });
  const { user } = useAuth();
  const approver = canReopenLedger(roles);
  const recv = useQuery({ queryKey: ["finance-attn-recv"], enabled: allowed, retry: false, queryFn: () => listReceivables() });
  const dues = useQuery({ queryKey: ["finance-attn-dues"], enabled: allowed, retry: false, queryFn: listAllDuesToInvoice });
  const certs = useQuery({ queryKey: ["finance-attn-certs"], enabled: allowed, retry: false, queryFn: listAllCertifications });
  const budgets = useQuery({
    queryKey: ["finance-attn-budgets"], enabled: allowed && approver, retry: false,
    queryFn: () => ledgerTable<{ id: string; prepared_by: string }>("budget_versions", (q) => q.select("id, prepared_by").eq("status", "submitted")),
  });
  const quality = useQuery({ queryKey: ["finance-quality"], enabled: allowed, queryFn: () => ledgerRpc<Check>("ledger_data_quality") });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;

  const count = (name: string) => Number(quality.data?.find((c) => c.check_name === name)?.n ?? 0);
  const last = runs.data?.[0]?.period_to;
  const unmapped = count("unmapped_accounts");
  const untagged = count("untagged_revenue_cost_lines");
  const loaded = !runs.isLoading && !quality.isLoading;

  const attnFailed = recv.isError || dues.isError || certs.isError || quality.isError || budgets.isError;
  const attn = financeAttention({
    today: riyadhDay(), receivables: recv.data ?? [], duesToInvoice: dues.data ?? [], certifiedInvoiceIds: new Set(Object.keys(certs.data ?? {})),
    lastAcceptedPeriodEnd: last ?? null, unmappedAccounts: unmapped, untaggedLines: untagged,
    budgetsAwaitingApproval: (budgets.data ?? []).filter((b) => b.prepared_by !== user?.id).length,
  });
  const attnLoaded = loaded && !recv.isLoading && !dues.isLoading && !certs.isLoading;
  const money = (n: number) => formatNumber(n, lang, { maximumFractionDigits: 0 });
  const attnText = (a: (typeof attn)[number]) => `${formatNumber(a.count, lang)} ${pick(TEXT[`a_${a.key}` as keyof typeof TEXT] as Bi, lang)}${a.amount ? ` · ${money(a.amount)}` : ""}`;
  const urgent = attn.filter((a) => a.urgent);
  const routine = attn.filter((a) => !a.urgent);

  type Step = { to: string; title: Bi; note: string; done: boolean | null };
  const steps: Step[] = [
    { to: "/ledger-sync", title: TEXT.s1, done: last ? true : false, note: last ? `${pick(TEXT.s1ok, lang)} ${last}` : pick(TEXT.s1none, lang) },
    { to: "/ledger-sync", title: TEXT.s2, done: !last ? null : unmapped === 0, note: !last ? pick(TEXT.wait, lang) : unmapped ? `${unmapped} ${pick(TEXT.s2n, lang)}` : pick(TEXT.s2ok, lang) },
    { to: "/ledger-allocation", title: TEXT.s3, done: !last ? null : untagged === 0, note: !last ? pick(TEXT.wait, lang) : untagged ? `${untagged} ${pick(TEXT.s3n, lang)}` : pick(TEXT.s3ok, lang) },
    { to: "/ledger-reports", title: TEXT.s4, done: null, note: pick(TEXT.s4d, lang) },
    { to: "/budget", title: TEXT.s5, done: null, note: pick(TEXT.s5d, lang) },
  ];
  const links = [
    { to: "/finance-deals", title: TEXT.c1, note: TEXT.c1d },
    { to: "/collections", title: TEXT.c2, note: TEXT.c2d },
    { to: "/project-profit", title: TEXT.c3, note: TEXT.c3d },
  ];

  return (
    <AntdScope>
      <Flex vertical gap={16}>
        <PageHeader title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />
        <Card
          aria-live="polite"
          title={<Space><ExclamationCircleFilled style={{ color: brand.warn }} />{pick(TEXT.attn, lang)}</Space>}
        >
          {!attnLoaded ? <Skeleton active paragraph={{ rows: 2 }} title={false} /> : attn.length === 0 && !attnFailed ? <Text type="secondary">{pick(TEXT.attnNone, lang)}</Text> : (
            <>
              {urgent.length ? (
                <List
                  dataSource={urgent}
                  renderItem={(a) => (
                    <List.Item actions={[<Link key="o" to={a.to}><Button size="small" type="primary">{pick(TEXT.open, lang)}</Button></Link>]}>
                      <Space><Badge status="error" /><Text className="num">{attnText(a)}</Text></Space>
                    </List.Item>
                  )}
                />
              ) : null}
              {routine.length ? (
                <Flex gap={8} wrap align="center" style={{ marginTop: urgent.length ? 12 : 0, paddingTop: urgent.length ? 12 : 0, borderTop: urgent.length ? `1px dashed ${brand.inkMuted}33` : undefined }}>
                  <Text type="secondary" strong>{pick(TEXT.routineH, lang)}:</Text>
                  {routine.map((a) => <Link key={a.key} to={a.to}><Tag bordered={false} className="num" style={{ cursor: "pointer" }}>{attnText(a)}</Tag></Link>)}
                </Flex>
              ) : null}
              {attnFailed ? <Alert type="warning" showIcon message={pick(TEXT.attnFail, lang)} style={{ marginTop: 12 }} /> : null}
            </>
          )}
        </Card>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card title={pick(TEXT.monthly, lang)} style={{ height: "100%" }}>
              <Steps
                orientation="vertical"
                size="small"
                current={steps.findIndex((s) => s.done !== true)}
                items={steps.map((s) => ({
                  title: <Link to={s.to}>{pick(s.title, lang)}</Link>,
                  content: loaded ? s.note : "…",
                  status: !loaded || s.done === null ? ("wait" as const) : s.done ? ("finish" as const) : ("process" as const),
                }))}
              />
            </Card>
          </Col>
          <Col xs={24} lg={10}>
            <Flex vertical gap={12} style={{ height: "100%" }}>
              <Text strong>{pick(TEXT.other, lang)}</Text>
              {links.map((l) => (
                <Link key={l.to} to={l.to} style={{ flex: 1, display: "flex" }}>
                  <Card hoverable style={{ width: "100%" }} styles={{ body: { height: "100%", display: "flex", alignItems: "center" } }}>
                    <Flex justify="space-between" align="center" gap={12} style={{ width: "100%" }}>
                      <span><Text strong style={{ display: "block" }}>{pick(l.title, lang)}</Text><Text type="secondary" style={{ fontSize: 12 }}>{pick(l.note, lang)}</Text></span>
                      <BankOutlined style={{ color: brand.gold }} />
                    </Flex>
                  </Card>
                </Link>
              ))}
            </Flex>
          </Col>
        </Row>
      </Flex>
    </AntdScope>
  );
}
