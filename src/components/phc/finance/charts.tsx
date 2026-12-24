import { Flex, Typography } from "antd";
import { Bar, BarChart, CartesianGrid, Cell, Legend, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatNumber } from "@/lib/i18n";
import { brand } from "@/components/phc/antd/theme";

const { Text } = Typography;
type Lang = "en" | "ar";
const nf = (n: number, lang: Lang) => formatNumber(n, lang, { maximumFractionDigits: 0 });

// Payment funnel: bar widths are proportional to the first step.
export function Funnel({ lang, steps }: { lang: Lang; steps: { label: string; value: number; color: string }[] }) {
  const max = Math.max(steps[0]?.value ?? 0, 1);
  const drop = lang === "ar" ? "الفرق للخطوة التالية" : "Drop to next step";
  return (
    <Flex vertical gap={10}>
      {steps.map((s, i) => (
        <div key={s.label}>
          <Flex justify="space-between" style={{ marginBottom: 4 }}>
            <Text strong>{s.label}</Text>
            <Text className="num">{nf(s.value, lang)} <Text type="secondary">· {nf(Math.round((s.value / max) * 100), lang)}%</Text></Text>
          </Flex>
          <div style={{ background: brand.page, borderRadius: 10, height: 30 }}>
            <div style={{ width: `${(s.value / max) * 100}%`, height: "100%", background: s.color, borderRadius: 10 }} />
          </div>
          {i < steps.length - 1 && s.value > steps[i + 1].value ? <Text type="secondary" style={{ fontSize: 12 }}>{drop}: <span className="num">{nf(s.value - steps[i + 1].value, lang)}</span></Text> : null}
        </div>
      ))}
    </Flex>
  );
}

// Donut with the total in the middle and a legend; zero slices are listed but not drawn.
export function Donut({ lang, title, slices }: { lang: Lang; title: string; slices: { label: string; value: number; color: string }[] }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const drawn = slices.filter((x) => x.value > 0);
  return (
    <Flex align="center" gap={16} wrap justify="center" style={{ minHeight: 240 }}>
      <div style={{ position: "relative", width: 190, height: 190 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={drawn} dataKey="value" nameKey="label" innerRadius={62} outerRadius={90} paddingAngle={2} stroke="none">
              {drawn.map((x) => <Cell key={x.label} fill={x.color} />)}
            </Pie>
            <Tooltip formatter={(v: unknown) => nf(Number(v), lang)} />
          </PieChart>
        </ResponsiveContainer>
        <Flex vertical align="center" justify="center" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <Text type="secondary" style={{ fontSize: 12 }}>{title}</Text>
          <Text strong className="num" style={{ fontSize: 20 }}>{nf(total, lang)}</Text>
        </Flex>
      </div>
      <Flex vertical gap={8} style={{ minWidth: 170 }}>
        {slices.map((x) => (
          <Flex key={x.label} justify="space-between" gap={16}>
            <Text><span style={{ color: x.color }}>●</span> {x.label}</Text>
            <Text className="num" strong>{nf(x.value, lang)}</Text>
          </Flex>
        ))}
      </Flex>
    </Flex>
  );
}

const grid = "rgba(19,22,27,0.08)";
const axis = { tick: { fontSize: 12, fill: brand.inkMuted }, axisLine: false, tickLine: false } as const;
const short = (n: number, lang: Lang) => (Math.abs(n) >= 1000 ? `${nf(n / 1000, lang)}k` : nf(n, lang));
const signed = (v: unknown, lang: Lang) => { const n = Number(v); return n < 0 ? `(${short(-n, lang)})` : short(n, lang); };

// Waterfall: first item rises, the rest fall (amounts are positive costs), the last bar is the running result.
export function Waterfall({ lang, items, resultLabel }: { lang: Lang; items: { label: string; amount: number; kind: "up" | "down" }[]; resultLabel: string }) {
  let run = 0;
  const data = items.map((it) => {
    const start = run;
    run += it.kind === "up" ? it.amount : -it.amount;
    return { n: it.label, base: Math.min(start, run), v: Math.abs(it.amount), c: it.kind === "up" ? brand.gold : brand.danger, label: it.kind === "up" ? it.amount : -it.amount };
  });
  data.push({ n: resultLabel, base: Math.min(0, run), v: Math.abs(run), c: brand.bronze, label: run });
  const rtl = lang === "ar";
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={grid} />
        <XAxis dataKey="n" reversed={rtl} interval={0} {...axis} />
        <YAxis orientation={rtl ? "right" : "left"} tickFormatter={(v) => short(Number(v), lang)} width={48} {...axis} />
        <Tooltip formatter={(_v: unknown, _n: unknown, p: { payload?: { label: number } }) => nf(p.payload?.label ?? 0, lang)} />
        <Bar dataKey="base" stackId="w" fill="transparent" />
        <Bar dataKey="v" stackId="w" radius={[6, 6, 0, 0]} maxBarSize={44}>
          {data.map((d) => <Cell key={d.n} fill={d.c} />)}
          <LabelList dataKey="label" position="top" formatter={(v: unknown) => signed(v, lang)} style={{ fontSize: 12, fill: brand.ink }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Horizontal bars with a signed value; negatives in red.
export function SignedBars({ lang, rows }: { lang: Lang; rows: { label: string; value: number }[] }) {
  const rtl = lang === "ar";
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 44 + 40)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 48, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={grid} />
        <XAxis type="number" reversed={rtl} tickFormatter={(v) => short(Number(v), lang)} {...axis} />
        <YAxis type="category" dataKey="label" orientation={rtl ? "right" : "left"} width={110} {...axis} />
        <Tooltip formatter={(v: unknown) => nf(Number(v), lang)} />
        <Bar dataKey="value" radius={6} barSize={16}>
          {rows.map((d) => <Cell key={d.label} fill={d.value < 0 ? brand.danger : brand.gold} />)}
          <LabelList dataKey="value" position="right" formatter={(v: unknown) => signed(v, lang)} style={{ fontSize: 12, fill: brand.ink }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Budget against actual per line item (two bars each).
export function BudgetBars({ lang, rows, budgetLabel, actualLabel }: { lang: Lang; rows: { label: string; budget: number; actual: number }[]; budgetLabel: string; actualLabel: string }) {
  const rtl = lang === "ar";
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={grid} />
        <XAxis dataKey="label" reversed={rtl} interval={0} {...axis} />
        <YAxis orientation={rtl ? "right" : "left"} tickFormatter={(v) => short(Number(v), lang)} width={48} {...axis} />
        <Tooltip formatter={(v: unknown) => nf(Number(v), lang)} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="budget" name={budgetLabel} fill={brand.gold} radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey="actual" name={actualLabel} fill={brand.bronze} radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
