import { useQuery } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/phc/Panel";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { StatusPill } from "@/components/phc/StatusPill";
import { useI18n, formatNumber, localeFor } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";
import { listPromotion, listScoreboard } from "@/lib/price-book";

const TEXT = {
  title: { en: "Historical comparables: how good is the band?", ar: "المقارنات التاريخية: ما مدى دقة النطاق؟" },
  sub: {
    en: "Every approved price keeps each line's supplier cost, the GM's selling price and the band shown then. Last 12 months, by month and sign family.",
    ar: "كل سعر معتمد يحفظ تكلفة المورد لكل بند وسعر البيع من المدير العام والنطاق المعروض وقتها. آخر 12 شهرًا، حسب الشهر ونوع اللوحة.",
  },
  empty: { en: "No approved price yet since the comparables went live.", ar: "لا سعر معتمد بعد منذ تشغيل المقارنات." },
  month: { en: "Month", ar: "الشهر" },
  family: { en: "Sign family", ar: "نوع اللوحة" },
  lines: { en: "Lines (with band)", ar: "البنود (بنطاق)" },
  inside: { en: "Supplier inside band", ar: "المورد داخل النطاق" },
  within: { en: "Within ±15% of middle", ar: "ضمن ±15% من الوسط" },
  bias: { en: "Median bias", ar: "الانحراف الوسيط" },
  sellInside: { en: "Selling inside band", ar: "البيع داخل النطاق" },
  wonLost: { en: "Files won / lost", ar: "ملفات فازت / خسرت" },
  hours: { en: "Hours to price", ar: "ساعات حتى السعر" },
  promoTitle: { en: "Ready to pre-fill a rate?", ar: "جاهز لاقتراح سعر تلقائيًا؟" },
  promoRule: {
    en: "A family qualifies with at least 100 lines from 10 deals, 80% within ±15% of the middle and a median bias within ±5%. It drops out by itself if it drifts. Nothing pre-fills yet.",
    ar: "يتأهل النوع بـ100 بند على الأقل من 10 صفقات، و80% ضمن ±15% من الوسط، وانحراف وسيط ضمن ±5%. ويخرج وحده إن انحرف. لا شيء يُقترح تلقائيًا بعد.",
  },
  qualifies: { en: "Qualifies", ar: "مؤهل" },
  notYet: { en: "Not yet", ar: "ليس بعد" },
} satisfies Record<string, Bi>;

export function PriceBookScoreboard() {
  const { lang } = useI18n();
  const board = useQuery({ queryKey: ["price-book-scoreboard"], queryFn: listScoreboard });
  const promo = useQuery({ queryKey: ["price-book-promotion"], queryFn: listPromotion });
  const pct = (n: number | null) => (n == null ? "—" : `${formatNumber(n, lang)}%`);
  const month = (iso: string) => new Date(iso).toLocaleDateString(localeFor(lang, "en-GB"), { month: "short", year: "numeric", timeZone: "UTC" });

  if (board.isLoading || promo.isLoading) return <SkeletonTable />;
  if (board.isError || promo.isError) return <QueryFailure retry={() => { void board.refetch(); void promo.refetch(); }} />;
  const rows = board.data ?? [];

  return (
    <Panel title={pick(TEXT.title, lang)} subtitle={pick(TEXT.sub, lang)}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{pick(TEXT.empty, lang)}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{pick(TEXT.month, lang)}</TableHead>
              <TableHead>{pick(TEXT.family, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.lines, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.inside, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.within, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.bias, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.sellInside, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.wonLost, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.hours, lang)}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={`${r.month}-${r.family}`}>
                <TableCell>{month(r.month)}</TableCell>
                <TableCell>{r.family}</TableCell>
                <TableCell className="text-end tabular-nums">{r.lines} ({r.banded})</TableCell>
                <TableCell className="text-end tabular-nums">{pct(r.cost_inside_pct)}</TableCell>
                <TableCell className="text-end tabular-nums">{pct(r.within_15_pct)}</TableCell>
                <TableCell className="text-end tabular-nums">{pct(r.median_bias_pct)}</TableCell>
                <TableCell className="text-end tabular-nums">{pct(r.selling_inside_pct)}</TableCell>
                <TableCell className="text-end tabular-nums">{r.files_won} / {r.files_lost}</TableCell>
                <TableCell className="text-end tabular-nums">{r.median_hours_to_price == null ? "—" : formatNumber(r.median_hours_to_price, lang)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <h4 className="mt-6 text-xs font-semibold text-muted-foreground">{pick(TEXT.promoTitle, lang)}</h4>
      <p className="mt-1 text-xs text-muted-foreground">{pick(TEXT.promoRule, lang)}</p>
      {(promo.data ?? []).length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {(promo.data ?? []).map((p) => (
            <StatusPill key={p.family} tone={p.promoted ? "positive" : "muted"}>
              {p.family}: {pick(p.promoted ? TEXT.qualifies : TEXT.notYet, lang)} · {p.lines} · {pct(p.within_15_pct)}
            </StatusPill>
          ))}
        </div>
      ) : null}
    </Panel>
  );
}
