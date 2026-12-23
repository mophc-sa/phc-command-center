import { useMemo, useState } from "react";
import { Alert, App as AntApp, Badge, Button, Card, Checkbox, Col, ConfigProvider, Dropdown, Flex, Grid, Input, Layout, List, Menu, Progress, Row, Segmented, Select, Space, Statistic, Steps, Table, Tabs, Tag, Typography, DatePicker } from "antd";
import enUS from "antd/locale/en_US";
import arEG from "antd/locale/ar_EG";
import { BankOutlined, BarChartOutlined, CheckCircleFilled, CloudUploadOutlined, DeleteOutlined, DollarOutlined, DownloadOutlined, EditOutlined, ExclamationCircleFilled, FileTextOutlined, FundOutlined, GlobalOutlined, HomeOutlined, MenuOutlined, PieChartOutlined, RobotOutlined, TagsOutlined, WalletOutlined } from "@ant-design/icons";
import { brand, phcTheme } from "./theme";
import { Insights, FlowDiagram, Funnel, CashTrend } from "./Insights";
import { T, incomeRows, lines, receivables, type Lang } from "./data";

const { Sider, Header, Content } = Layout;
const { Title, Text } = Typography;
type Page = "home" | "collections" | "tag" | "statements" | "insights" | "tokens";

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (new URLSearchParams(location.search).get("lang") === "ar" ? "ar" : "en"));
  const [page, setPage] = useState<Page>(() => (new URLSearchParams(location.search).get("page") as Page) || "home");
  const rtl = lang === "ar";
  document.documentElement.dir = rtl ? "rtl" : "ltr";
  document.documentElement.lang = lang;
  return (
    <ConfigProvider theme={phcTheme} direction={rtl ? "rtl" : "ltr"} locale={rtl ? arEG : enUS}>
      <AntApp><Shell lang={lang} setLang={setLang} page={page} setPage={setPage} /></AntApp>
    </ConfigProvider>
  );
}

function Shell({ lang, setLang, page, setPage }: { lang: Lang; setLang: (l: Lang) => void; page: Page; setPage: (p: Page) => void }) {
  const t = T[lang];
  const screens = Grid.useBreakpoint();
  const mobile = !screens.lg;
  const [drawer, setDrawer] = useState(false);
  const items = [
    { type: "group" as const, label: t.finance, children: [
      { key: "home", icon: <HomeOutlined />, label: t.home },
      { key: "upload", icon: <CloudUploadOutlined />, label: t.upload },
      { key: "tag", icon: <TagsOutlined />, label: t.tag },
      { key: "statements", icon: <BarChartOutlined />, label: t.statements },
      { key: "insights", icon: <PieChartOutlined />, label: lang === "ar" ? "الرؤى" : "Insights" },
      { key: "budget", icon: <WalletOutlined />, label: t.budget },
      { key: "contracts", icon: <FileTextOutlined />, label: t.contracts },
      { key: "collections", icon: <DollarOutlined />, label: t.collections },
      { key: "profit", icon: <PieChartOutlined />, label: t.profit },
    ] },
    { type: "divider" as const },
    { key: "tokens", icon: <FundOutlined />, label: t.tokens },
  ];
  const menu = <Menu mode="inline" selectedKeys={[page]} items={items} style={{ border: 0, padding: 8 }} onClick={(e) => { if (["home", "collections", "tag", "statements", "insights", "tokens"].includes(e.key)) setPage(e.key as Page); setDrawer(false); }} />;
  return (
    <Layout style={{ minHeight: "100%" }}>
      {!mobile ? (
        <Sider width={248} theme="light" style={{ borderInlineEnd: "1px solid rgba(19,22,27,0.09)" }}>
          <Flex align="center" gap={10} style={{ padding: "18px 20px" }}>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: brand.gold, display: "grid", placeItems: "center", color: brand.ink, fontWeight: 700 }}>P</div>
            <Text strong>{t.brand}</Text>
          </Flex>
          {menu}
        </Sider>
      ) : null}
      <Layout>
        <Header style={{ borderBottom: "1px solid rgba(19,22,27,0.09)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, height: 56, lineHeight: "56px" }}>
          <Space>
            {mobile ? <Dropdown trigger={["click"]} popupRender={() => <div style={{ background: "#fff", borderRadius: 12, boxShadow: "0 6px 24px rgba(0,0,0,.12)", width: 260 }}>{menu}</div>}><Button aria-label="Menu" icon={<MenuOutlined />} /></Dropdown> : null}
            <Input.Search placeholder={t.search} allowClear style={{ width: mobile ? 150 : 280 }} />
          </Space>
          <Space>
            <Tag color="gold" style={{ marginInlineEnd: 0, color: brand.bronze, background: brand.goldSoft, borderColor: "transparent" }}>{t.preview}</Tag>
            <Button icon={<GlobalOutlined />} onClick={() => setLang(lang === "en" ? "ar" : "en")}>{lang === "en" ? "AR" : "EN"}</Button>
          </Space>
        </Header>
        <Content style={{ padding: mobile ? 14 : 24, maxWidth: 1280, width: "100%", margin: "0 auto" }}>
          {page === "home" ? <Home lang={lang} go={setPage} /> : page === "collections" ? <Collections lang={lang} /> : page === "tag" ? <TagPage lang={lang} /> : page === "statements" ? <Statements lang={lang} /> : page === "insights" ? <Insights lang={lang} /> : <Tokens lang={lang} />}
        </Content>
      </Layout>
    </Layout>
  );
}

const nf = (n: number, d = 0) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const Head = ({ title, desc, extra }: { title: string; desc?: string; extra?: React.ReactNode }) => (
  <Flex justify="space-between" align="flex-start" wrap gap={12} style={{ marginBottom: 16 }}>
    <div><Text type="secondary" style={{ fontSize: 12, letterSpacing: 0.3 }}>{T.en.finance === title ? "" : ""}</Text><Title level={3} style={{ margin: 0 }}>{title}</Title>{desc ? <Text type="secondary">{desc}</Text> : null}</div>{extra}
  </Flex>
);

function Home({ lang, go }: { lang: Lang; go: (p: Page) => void }) {
  const t = T[lang];
  const urgent = [
    { k: "late", n: 3, extra: `${nf(193_254)}`, text: t.a_late, to: "collections" as Page },
    { k: "dues", n: 1, extra: "", text: t.a_dues, to: "collections" as Page },
    { k: "budget", n: 1, extra: "", text: t.a_budget, to: "home" as Page },
  ];
  const routine = [`${nf(2)} ${t.a_cert}`, `${nf(49)} ${t.a_untagged}`];
  const steps = [
    { title: t.s1, description: t.s1n, status: "finish" as const },
    { title: t.s2, description: t.s2n, status: "finish" as const },
    { title: t.s3, description: t.s3n, status: "process" as const },
    { title: t.s4, description: t.s4n, status: "wait" as const },
    { title: t.s5, description: t.s5n, status: "wait" as const },
  ];
  return (
    <>
      <Head title={t.home} />
      <Card title={<Space><ExclamationCircleFilled style={{ color: brand.warn }} />{t.needs}</Space>} style={{ marginBottom: 16 }}>
        <List dataSource={urgent} renderItem={(u) => (
          <List.Item actions={[<Button key="o" size="small" type="primary" onClick={() => go(u.to)}>{t.open}</Button>]}>
            <Space><Badge status="error" /><Text strong className="num">{nf(u.n)}</Text><Text>{u.text}</Text>{u.extra ? <Tag className="num">{u.extra}</Tag> : null}</Space>
          </List.Item>)} />
        <Flex gap={8} wrap align="center" style={{ marginTop: 12, paddingTop: 12, borderTop: "1px dashed rgba(19,22,27,0.14)" }}>
          <Text type="secondary" strong>{t.routine}:</Text>{routine.map((r) => <Tag key={r} bordered={false}>{r}</Tag>)}
        </Flex>
      </Card>
      <Card title={lang === "ar" ? "كيف تصل الأرقام" : "How the numbers get here"} style={{ marginBottom: 16 }}><FlowDiagram lang={lang} /></Card>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title={t.monthly} style={{ height: "100%" }}><Steps direction="vertical" size="small" current={2} items={steps} /></Card>
        </Col>
        <Col xs={24} lg={10}>
          <Flex vertical gap={12} style={{ height: "100%" }}>
            {[[t.contracts, "collections"], [t.collections, "collections"], [t.profit, "statements"]].map(([n, p]) => (
              <Card key={n} hoverable onClick={() => go(p as Page)} style={{ flex: 1 }} styles={{ body: { height: "100%", display: "flex", alignItems: "center" } }}><Flex justify="space-between" align="center" style={{ width: "100%" }}><Text strong>{n}</Text><BankOutlined style={{ color: brand.gold }} /></Flex></Card>
            ))}
          </Flex>
        </Col>
      </Row>
    </>
  );
}

function Collections({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const data = useMemo(() => receivables.filter((r) => (filter === "late" ? r.late > 0 : filter === "awaiting" ? r.cert == null : filter === "cert" ? r.cert != null : true) && (q ? `${r.deal} ${r.inv}`.toLowerCase().includes(q.toLowerCase()) : true)), [filter, q]);
  const cols = [
    { title: t.deal, dataIndex: "deal", ellipsis: true },
    { title: t.invoice, dataIndex: "inv", width: 110, render: (v: string) => <Text className="num">{v}</Text> },
    { title: t.due, dataIndex: "due", width: 110, render: (v: string) => <Text className="num">{v}</Text> },
    { title: t.submitted, dataIndex: "total", align: "end" as const, width: 120, render: (v: number) => <span className="num">{nf(v)}</span> },
    { title: t.certified, dataIndex: "cert", align: "end" as const, width: 140, render: (v: number | null) => v == null ? <Tag color="default" bordered={false}>{t.awaitingClient}</Tag> : <span className="num">{nf(v)}</span> },
    { title: t.received, dataIndex: "recv", align: "end" as const, width: 120, render: (v: number) => <span className="num">{nf(v)}</span> },
    { title: t.outstanding.split(" (")[0], dataIndex: "out", align: "end" as const, width: 130, render: (v: number) => <Text strong className="num">{nf(v)}</Text> },
    { title: t.status, dataIndex: "late", width: 150, render: (v: number) => v > 0 ? <Tag color="error">{nf(v)} {t.days}</Tag> : <Tag color="success">{t.okTag}</Tag> },
  ];
  const kpis = [[t.outstanding, 301_504, false], [t.late, 193_254, true], [t.notInvoiced, 10_640, false], [t.awaiting, 275_504, false], [t.certNotRecv, 120_000, false], [t.cut, 5_500, false]] as const;
  return (
    <>
      <Head title={t.collections} extra={<Button icon={<DownloadOutlined />}>{t.export}</Button>} />
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {kpis.map(([label, v, bad]) => (
          <Col key={label} xs={12} md={8} xl={4}><Card size="small" style={{ height: "100%" }}><Flex vertical justify="space-between" style={{ minHeight: 76 }}><span style={{ fontSize: 12, color: brand.inkMuted, lineHeight: "18px", minHeight: 36 }}>{label}</span><Statistic value={v} formatter={(x) => <span className="num" style={{ fontSize: 20, color: bad ? brand.danger : brand.ink }}>{nf(Number(x))}</span>} /></Flex></Card></Col>
        ))}
      </Row>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} xl={10}><Card title={lang === "ar" ? "مسار الدفع" : "Payment funnel"} style={{ height: "100%" }}><Funnel lang={lang} /></Card></Col>
        <Col xs={24} xl={14}><Card style={{ height: "100%" }} title={lang === "ar" ? "المقدَّم مقابل الواصل شهرياً" : "Submitted vs received, by month"}><CashTrend lang={lang} /></Card></Col>
      </Row>
      <Card styles={{ body: { padding: 0 } }}>
        <Flex gap={12} wrap align="center" style={{ padding: 16 }}>
          <Input.Search allowClear placeholder={t.filter} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />
          <Segmented value={filter} onChange={(v) => setFilter(String(v))} options={[{ label: t.all, value: "all" }, { label: t.fLate, value: "late" }, { label: t.fAwaiting, value: "awaiting" }, { label: t.fCertified, value: "cert" }]} />
        </Flex>
        <Table size="middle" pagination={false} columns={cols} dataSource={data} scroll={{ x: 900 }} />
      </Card>
    </>
  );
}

function TagPage({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [ran, setRan] = useState(true);
  const [ticked, setTicked] = useState<string[]>(["a", "b", "c"]);
  const [sel, setSel] = useState<React.Key[]>([]);
  const cols = [
    { title: t.date, dataIndex: "date", width: 110, render: (v: string) => <span className="num">{v}</span> },
    { title: t.account, dataIndex: "acc", width: 200 },
    { title: t.memo, dataIndex: "memo", ellipsis: true },
    { title: t.amount, dataIndex: "amount", align: "end" as const, width: 120, render: (v: number) => <span className="num">{nf(v)}</span> },
    { title: t.cc, width: 120, render: () => <Text type="secondary">—</Text> },
  ];
  const ccOptions = ["CC-MED", "CC-DIR", "CC-MTR", "CC-KAF", "CC-HRM"].map((v) => ({ value: v, label: v }));
  return (
    <>
      <Head title={t.tag} />
      <Card style={{ marginBottom: 16, borderColor: brand.gold, background: "#FFFCF8" }}
        title={<Space><RobotOutlined style={{ color: brand.bronze }} />{t.aiTitle}</Space>}
        extra={<Button onClick={() => setRan(true)}>{t.aiRun}</Button>}>
        <Text type="secondary">{t.aiDesc}</Text>
        {ran ? (
          <>
            <List style={{ marginTop: 8 }} dataSource={lines.filter((l) => l.sug)} renderItem={(l) => (
              <List.Item>
                <Flex gap={12} align="center" style={{ width: "100%" }} wrap>
                  <Checkbox checked={ticked.includes(l.key)} onChange={(e) => setTicked(e.target.checked ? [...ticked, l.key] : ticked.filter((k) => k !== l.key))} />
                  <Tag color="gold" style={{ color: brand.bronze, background: brand.goldSoft, borderColor: "transparent" }} className="num">{l.sug}</Tag>
                  <Text style={{ flex: 1, minWidth: 180 }} ellipsis>{l.memo}</Text>
                  <Flex gap={8} align="center" style={{ width: 150 }}><Progress percent={Math.round(l.conf * 100)} size="small" showInfo={false} strokeColor={l.conf >= 0.8 ? brand.ok : brand.warn} style={{ margin: 0, flex: 1 }} /><Text type="secondary" className="num" style={{ fontSize: 12 }}>{Math.round(l.conf * 100)}%</Text></Flex>
                </Flex>
              </List.Item>)} />
            <Space style={{ marginTop: 8 }}><Button type="primary" disabled={!ticked.length}>{t.aiApply} ({ticked.length})</Button><Button onClick={() => setRan(false)}>{t.aiDismiss}</Button></Space>
          </>
        ) : null}
      </Card>
      <Card styles={{ body: { padding: 0 } }}>
        <Flex gap={12} wrap align="center" style={{ padding: 16 }}>
          <Input.Search allowClear placeholder={t.filter} style={{ width: 260 }} />
          <Select placeholder={t.cc} options={ccOptions} style={{ width: 160 }} />
          <Button type="primary" disabled={!sel.length}>{t.applyCc} ({sel.length})</Button>
        </Flex>
        <Table size="middle" pagination={false} rowSelection={{ selectedRowKeys: sel, onChange: setSel }} columns={cols} dataSource={lines} scroll={{ x: 760 }} />
      </Card>
      <Card title={t.rules} style={{ marginTop: 16 }} extra={<Button>{t.add}</Button>}>
        <List dataSource={[["بوابة المدينة", "CC-MED"], ["Aluminium sheets", "CC-DIR"], ["payroll", "CC-HRM"]]} renderItem={([m, c]) => (
          <List.Item actions={[<Button key="e" size="small" icon={<EditOutlined />}>{t.edit}</Button>, <Button key="d" size="small" danger icon={<DeleteOutlined />}>{t.del}</Button>]}>
            <Space>«{m}» → <Tag className="num">{c}</Tag><Badge status="success" /></Space>
          </List.Item>)} />
      </Card>
    </>
  );
}

function Statements({ lang }: { lang: Lang }) {
  const t = T[lang];
  const cols = [
    { title: t.cls, dataIndex: "cls", width: 180, render: (v: string, r: (typeof incomeRows)[number]) => r.bold ? <Text strong>{v}</Text> : v },
    { title: t.item, dataIndex: "item" },
    { title: t.amount, dataIndex: "amount", align: "end" as const, width: 180, render: (v: number, r: (typeof incomeRows)[number]) => <span className="num" style={{ fontWeight: r.bold ? 700 : 400, color: v < 0 ? brand.danger : brand.ink }}>{v < 0 ? `(${nf(-v, 2)})` : nf(v, 2)}</span> },
  ];
  return (
    <>
      <Head title={t.statements} extra={<Space wrap><DatePicker.RangePicker /><Button icon={<DownloadOutlined />}>{t.export}</Button></Space>} />
      <Card styles={{ body: { padding: 0 } }}>
        <Tabs style={{ padding: "0 16px" }} items={[t.income, t.position, t.trial, t.ageing, t.quality].map((l, i) => ({ key: String(i), label: l }))} />
        <Flex style={{ padding: "0 16px 12px" }}><Input.Search allowClear placeholder={t.filter} style={{ width: 260 }} /></Flex>
        <Table size="middle" pagination={false} columns={cols} dataSource={incomeRows} rowClassName={(r) => (r.bold ? "total-row" : "")} />
      </Card>
      <Alert style={{ marginTop: 16 }} type="info" showIcon message={lang === "ar" ? "مبنية من اليومية المرفوعة من الأوائل. للإدارة فقط؛ الرسمي يبقى في الأوائل." : "Built from the journal uploaded from Al-Awael. For management; the official books stay in Al-Awael."} />
    </>
  );
}

function Tokens({ lang }: { lang: Lang }) {
  const t = T[lang];
  const rows = [
    ["--primary  oklch(.66 .105 68)", brand.gold, "colorPrimary", "Fills: primary buttons, active bars, progress"],
    ["--primary-foreground", brand.ink, "Button.primaryColor", "Dark ink on gold (the app does the same)"],
    ["--primary-on-tint  oklch(.50 .09 62)", brand.bronze, "colorLink, Menu selected", "Text on white or on the gold tint (readable)"],
    ["--primary-soft", brand.goldSoft, "Menu.itemSelectedBg, Segmented selected", "Active nav, tags"],
    ["--foreground", brand.ink, "colorTextBase", ""],
    ["--muted-foreground", brand.inkMuted, "colorTextSecondary", ""],
    ["--surface / page", brand.page, "colorBgLayout", "Page behind the cards"],
    ["--destructive", brand.danger, "colorError", "Late, negative amounts"],
    ["--info", brand.info, "colorInfo", ""],
    ["--radius 18px", "18 → 16", "borderRadiusLG 16, borderRadius 10", "Soft cards kept; controls tighter for density"],
    ["Lama Sans / Manifa Pro", "font", "fontFamily", "Same stack as the app; Arabic via the same family"],
  ];
  return (
    <>
      <Head title={t.tokens} desc={t.note} />
      <Card styles={{ body: { padding: 0 } }}>
        <Table size="small" pagination={false} rowKey={(r) => r[0] as string} dataSource={rows} columns={[
          { title: "PHC token", dataIndex: 0 },
          { title: "", dataIndex: 1, width: 110, render: (v: string) => v.startsWith("#") ? <Space><span style={{ width: 18, height: 18, borderRadius: 5, background: v, display: "inline-block", border: "1px solid rgba(0,0,0,.15)" }} /><Text code>{v}</Text></Space> : v },
          { title: "Ant Design token", dataIndex: 2, render: (v: string) => <Text code>{v}</Text> },
          { title: "", dataIndex: 3 },
        ]} />
      </Card>
    </>
  );
}
