import { Card, Col, Flex, Row, Typography } from "antd";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { ArrowRightOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { brand } from "./theme";
import type { Lang } from "./data";

const { Text } = Typography;
// Sample data only. Chart palette: brand gold + bronze for the main pair, slate for neutral, red only for "late".
const C = { gold: brand.gold, bronze: brand.bronze, slate: "#8A9099", red: brand.danger, blue: brand.info, green: brand.ok, grid: "rgba(19,22,27,0.08)" };
export const nf = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
const k = (n: number) => (Math.abs(n) >= 1000 ? `${nf(n / 1000)}k` : nf(n));
const L = (lang: Lang, en: string, ar: string) => (lang === "ar" ? ar : en);

const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthsAr = ["يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const submitted = [120, 180, 150, 240, 210, 280], received = [90, 130, 160, 170, 200, 190];

function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#fff", border: `1px solid ${C.grid}`, borderRadius: 10, padding: "8px 12px", boxShadow: "0 4px 16px rgba(19,22,27,.08)" }}>
      <Text strong>{label}</Text>
      {payload.map((p: any) => <div key={p.dataKey} style={{ fontSize: 12 }}><span style={{ color: p.color }}>●</span> {p.name}: <span className="num">{nf(p.value)}</span></div>)}
    </div>
  );
}
const axis = { tick: { fontSize: 12, fill: brand.inkMuted }, axisLine: false, tickLine: false } as const;

export function CashTrend({ lang }: { lang: Lang }) {
  const rtl = lang === "ar";
  const data = months.map((m, i) => ({ m: rtl ? monthsAr[i] : m, [L(lang, "Submitted", "المقدَّم")]: submitted[i] * 1000, [L(lang, "Received", "الواصل")]: received[i] * 1000 }));
  const keys = Object.keys(data[0]).slice(1);
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="m" reversed={rtl} {...axis} />
        <YAxis orientation={rtl ? "right" : "left"} tickFormatter={k} width={44} {...axis} />
        <Tooltip content={<Tip />} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey={keys[0]} fill={C.gold} radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey={keys[1]} fill={C.bronze} radius={[6, 6, 0, 0]} maxBarSize={28} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function Ageing({ lang }: { lang: Lang }) {
  const d = [
    { n: L(lang, "Not due", "لم يحن"), v: 158_250, c: C.slate },
    { n: L(lang, "1–30 days", "١–٣٠ يوماً"), v: 52_900, c: C.gold },
    { n: L(lang, "31–60 days", "٣١–٦٠ يوماً"), v: 140_354, c: C.bronze },
    { n: L(lang, "60+ days", "أكثر من ٦٠"), v: 0, c: C.red },
  ];
  const total = d.reduce((s, x) => s + x.v, 0);
  return (
    <Flex align="center" gap={16} wrap justify="center" style={{ minHeight: 280 }}>
      <div style={{ position: "relative", width: 190, height: 190 }}>
        <ResponsiveContainer><PieChart><Pie data={d.filter((x) => x.v)} dataKey="v" nameKey="n" innerRadius={62} outerRadius={90} paddingAngle={2} stroke="none">{d.filter((x) => x.v).map((x) => <Cell key={x.n} fill={x.c} />)}</Pie><Tooltip formatter={(v: any) => nf(Number(v))} /></PieChart></ResponsiveContainer>
        <Flex vertical align="center" justify="center" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <Text type="secondary" style={{ fontSize: 12 }}>{L(lang, "Outstanding", "المتبقي")}</Text>
          <Text strong className="num" style={{ fontSize: 20 }}>{nf(total)}</Text>
        </Flex>
      </div>
      <Flex vertical gap={8} style={{ minWidth: 170 }}>
        {d.map((x) => <Flex key={x.n} justify="space-between" gap={16}><Text><span style={{ color: x.c }}>●</span> {x.n}</Text><Text className="num" strong>{nf(x.v)}</Text></Flex>)}
      </Flex>
    </Flex>
  );
}

// Waterfall: transparent base bar + visible delta bar.
export function Waterfall({ lang }: { lang: Lang }) {
  const rows = [
    { n: L(lang, "Sales", "المبيعات"), a: 625_536, kind: "up" }, { n: L(lang, "Materials", "المواد"), a: -24_100, kind: "down" },
    { n: L(lang, "Installation", "التركيب"), a: -13_973, kind: "down" }, { n: L(lang, "Gross profit", "إجمالي الربح"), a: 0, kind: "total" },
    { n: L(lang, "Admin", "الإدارية"), a: -208_362, kind: "down" }, { n: L(lang, "Net result", "الصافي"), a: 0, kind: "total" },
  ];
  let run = 0;
  const data = rows.map((r) => {
    if (r.kind === "total") return { n: r.n, base: 0, v: run, c: C.bronze, label: run };
    const start = run; run += r.a;
    return { n: r.n, base: Math.min(start, run), v: Math.abs(r.a), c: r.kind === "up" ? C.gold : C.red, label: r.a };
  });
  const rtl = lang === "ar";
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="n" reversed={rtl} interval={0} {...axis} />
        <YAxis orientation={rtl ? "right" : "left"} tickFormatter={k} width={44} {...axis} />
        <Tooltip formatter={(_v: any, _n: any, p: any) => nf(p.payload.label)} />
        <Bar dataKey="base" stackId="w" fill="transparent" />
        <Bar dataKey="v" stackId="w" radius={[6, 6, 0, 0]} maxBarSize={44}>
          {data.map((d) => <Cell key={d.n} fill={d.c} />)}
          <LabelList dataKey="label" position="top" formatter={(v: any) => (v < 0 ? `(${k(-v)})` : k(v))} style={{ fontSize: 12, fill: brand.ink }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ProjectProfit({ lang }: { lang: Lang }) {
  const data = [
    { n: "KAFD tower", v: 118 }, { n: "Riyadh Metro", v: 74 }, { n: "City Gate Mall", v: 41 }, { n: "Diriyah villas", v: 12 }, { n: "Hospital wing", v: -9 },
  ].map((x) => ({ ...x, v: x.v * 1000 }));
  const rtl = lang === "ar";
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={C.grid} />
        <XAxis type="number" reversed={rtl} tickFormatter={k} {...axis} />
        <YAxis type="category" dataKey="n" orientation={rtl ? "right" : "left"} width={104} {...axis} />
        <Tooltip formatter={(v: any) => nf(Number(v))} />
        <Bar dataKey="v" radius={6} barSize={16}>
          {data.map((d) => <Cell key={d.n} fill={d.v < 0 ? C.red : C.gold} />)}
          <LabelList dataKey="v" position="right" formatter={(v: any) => (v < 0 ? `(${k(-v)})` : k(v))} style={{ fontSize: 12, fill: brand.ink }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Infographic 1: payment funnel (submitted → certified → received), widths proportional.
export function Funnel({ lang }: { lang: Lang }) {
  const steps = [
    { n: L(lang, "Submitted", "المقدَّم"), v: 581_504, c: C.gold }, { n: L(lang, "Certified", "المعتمد"), v: 300_500, c: C.bronze }, { n: L(lang, "Received", "الواصل"), v: 230_000, c: C.green },
  ];
  const max = steps[0].v;
  return (
    <Flex vertical gap={10}>
      {steps.map((s, i) => (
        <div key={s.n}>
          <Flex justify="space-between" style={{ marginBottom: 4 }}><Text strong>{s.n}</Text><Text className="num">{nf(s.v)} <Text type="secondary">· {Math.round((s.v / max) * 100)}%</Text></Text></Flex>
          <div style={{ background: brand.page, borderRadius: 10, height: 30 }}>
            <div style={{ width: `${(s.v / max) * 100}%`, height: "100%", background: s.c, borderRadius: 10, transition: "width .4s" }} />
          </div>
          {i < steps.length - 1 && <Text type="secondary" style={{ fontSize: 12 }}>{L(lang, "Drop to next step", "الفرق للخطوة التالية")}: <span className="num">{nf(s.v - steps[i + 1].v)}</span></Text>}
        </div>
      ))}
    </Flex>
  );
}

// Infographic 2: how the data flows (Al-Awael → mirror → statements). Pure markup, mirrors direction in RTL.
export function FlowDiagram({ lang }: { lang: Lang }) {
  const Arrow = lang === "ar" ? ArrowLeftOutlined : ArrowRightOutlined;
  const nodes = [
    { t: L(lang, "Al-Awael", "الأوائل"), s: L(lang, "Official ledger", "السجل الرسمي"), c: C.slate, who: L(lang, "Ahmed exports", "أحمد يصدّر") },
    { t: L(lang, "Excel upload", "رفع Excel"), s: L(lang, "Checked on arrival", "فحص عند الرفع"), c: C.blue, who: L(lang, "Finance manager", "مدير المالية") },
    { t: L(lang, "Mirror", "المرآة"), s: L(lang, "Tag to projects", "ربط المشاريع"), c: C.gold, who: L(lang, "AI suggests · you confirm", "الذكاء يقترح وأنت تؤكد") },
    { t: L(lang, "Statements", "القوائم"), s: L(lang, "Income · position · ageing", "دخل · مركز · أعمار"), c: C.bronze, who: L(lang, "Management reads", "الإدارة تقرأ") },
  ];
  return (
    <Flex gap={8} align="stretch" wrap>
      {nodes.map((n, i) => (
        <Flex key={n.t} align="center" gap={8} style={{ flex: "1 1 170px" }}>
          <div style={{ flex: 1, border: `1.5px solid ${n.c}`, borderRadius: 14, padding: 12, background: "#fff", height: "100%" }}>
            <div style={{ width: 28, height: 28, borderRadius: 14, background: n.c, color: "#fff", display: "grid", placeItems: "center", fontWeight: 600, marginBottom: 6 }} className="num">{i + 1}</div>
            <Text strong>{n.t}</Text><br /><Text type="secondary" style={{ fontSize: 12 }}>{n.s}</Text>
            <div style={{ marginTop: 6, fontSize: 12, color: brand.bronze }}>{n.who}</div>
          </div>
          {i < nodes.length - 1 && <Arrow style={{ color: brand.inkMuted }} />}
        </Flex>
      ))}
    </Flex>
  );
}

export function Insights({ lang }: { lang: Lang }) {
  const tt = (en: string, ar: string) => L(lang, en, ar);
  return (
    <>
      <Typography.Title level={3} style={{ marginTop: 0 }}>{tt("Insights", "الرؤى")}</Typography.Title>
      <Card title={tt("How the numbers get here", "كيف تصل الأرقام")} style={{ marginBottom: 16 }}><FlowDiagram lang={lang} /></Card>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={14}><Card style={{ height: "100%" }} title={tt("Submitted vs received, by month", "المقدَّم مقابل الواصل شهرياً")}><CashTrend lang={lang} /></Card></Col>
        <Col xs={24} xl={10}><Card title={tt("Payment funnel", "مسار الدفع")} style={{ height: "100%" }}><Funnel lang={lang} /></Card></Col>
        <Col xs={24} xl={10}><Card style={{ height: "100%" }} title={tt("Receivables ageing", "أعمار الذمم")}><Ageing lang={lang} /></Card></Col>
        <Col xs={24} xl={14}><Card style={{ height: "100%" }} title={tt("From sales to net result", "من المبيعات إلى الصافي")}><Waterfall lang={lang} /></Card></Col>
        <Col xs={24}><Card style={{ height: "100%" }} title={tt("Profit by project", "الربح لكل مشروع")}><ProjectProfit lang={lang} /></Card></Col>
      </Row>
    </>
  );
}
