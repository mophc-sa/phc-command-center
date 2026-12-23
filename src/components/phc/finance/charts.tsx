import { Flex, Typography } from "antd";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatNumber } from "@/lib/i18n";
import { brand } from "./theme";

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
