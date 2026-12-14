import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/phc/Panel";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { StatusPill } from "@/components/phc/StatusPill";
import { useI18n, formatNumber } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";
import { runAiAgent } from "@/lib/ai-orchestrator-actions";
import { getLatestAgentOutput } from "@/lib/ai-review-actions";
import { bandFlag, chunkStarts, listRevisionBands, pricerFigure, pricerLines, type BandFlag, type PricerLine } from "@/lib/price-book";

const TEXT = {
  title: { en: "Historical comparables", ar: "المقارنات التاريخية" },
  sub: {
    en: "Similar lines from past tenders (same family and mounting, face area within ±25%, at most two years old), one per tender. Evidence for your decision, not a price: tested on 2026 lines, about one in five fell within ±15% of the middle.",
    ar: "بنود مشابهة من مناقصات سابقة (نفس النوع والتركيب، المساحة ضمن ±25%، عمرها سنتان على الأكثر)، بند واحد لكل مناقصة. أدلة لقرارك لا سعر: عند اختبارها على بنود 2026 وقع نحو بند من كل خمسة ضمن ±15% من الوسط.",
  },
  sign: { en: "Sign", ar: "اللوحة" },
  range: { en: "Supplier cost range (SAR/unit)", ar: "نطاق تكلفة المورد (ريال/وحدة)" },
  evidence: { en: "Evidence", ar: "الأدلة" },
  supplier: { en: "Supplier unit", ar: "سعر المورد للوحدة" },
  selling: { en: "Selling unit", ar: "سعر البيع للوحدة" },
  ai: { en: "AI review", ar: "مراجعة الذكاء الاصطناعي" },
  none: { en: "No evidence: ask the supplier", ar: "لا أدلة: اطلب من المورد" },
  tenders: { en: "tenders, newest", ar: "مناقصات، الأحدث" },
  below: { en: "Below the range", ar: "أقل من النطاق" },
  above: { en: "Above the range", ar: "أعلى من النطاق" },
  inside: { en: "Inside", ar: "داخل النطاق" },
  sellRange: { en: "Past selling", ar: "بيع سابق" },
  show: { en: "Comparables", ar: "المقارنات" },
  run: { en: "Review with AI", ar: "راجع بالذكاء الاصطناعي" },
  running: { en: "Reviewing", ar: "جارٍ المراجعة" },
  done: { en: "AI review saved for your review", ar: "حُفظت مراجعة الذكاء الاصطناعي لمراجعتك" },
  use_band: { en: "Good evidence", ar: "أدلة جيدة" },
  weak_evidence: { en: "Weak evidence", ar: "أدلة ضعيفة" },
  no_evidence: { en: "No evidence", ar: "لا أدلة" },
  quote: { en: "Needs a supplier quote", ar: "يحتاج عرض مورد" },
  implies: { en: "Implied cost", ar: "التكلفة المقترحة" },
  aiNote: {
    en: "The AI only chooses which past lines match and where this line sits among them; the figure is computed from those lines. It never prices a line.",
    ar: "يختار الذكاء الاصطناعي فقط البنود السابقة المطابقة وموقع هذا البند بينها؛ الرقم يُحسب من تلك البنود. لا يسعّر بندًا أبدًا.",
  },
  unclassified: { en: "Not classified", ar: "غير مصنَّف" },
} satisfies Record<string, Bi>;

type GridLine = {
  boq_line_id: string;
  line_number: number | null;
  sign_type: string;
  quantity: number;
  unit_cost: number | null;
  selling_price: number | null;
  currency_mismatch: boolean;
};

const FLAG_TONE: Record<BandFlag, "danger" | "attention" | "neutral"> = { below: "attention", above: "danger", inside: "neutral" };

export function HistoricalComparablesPanel({ revisionId, lines }: { revisionId: string; lines: GridLine[] }) {
  const { lang } = useI18n();
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const bands = useQuery({ queryKey: ["price-book-bands", revisionId], queryFn: () => listRevisionBands(revisionId) });
  const starts = chunkStarts(bands.data ?? []);
  const reviews = useQuery({
    queryKey: ["price-book-ai", revisionId, starts.join(",")],
    enabled: starts.length > 0,
    queryFn: async () => {
      const outs = await Promise.all(starts.map((id) => getLatestAgentOutput("boq_lines", id, "rfq_pricer")));
      const all = new Map<string, PricerLine>();
      for (const o of outs) for (const [k, v] of pricerLines(o?.structured_output ?? null)) all.set(k, v);
      return all;
    },
  });

  const money = (n: number | null | undefined) =>
    n == null ? "—" : formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function runReview() {
    if (progress) return;
    setProgress({ done: 0, of: starts.length });
    try {
      for (const [i, id] of starts.entries()) {
        const r = await runAiAgent({ agent: "rfq_pricer", entityType: "boq_lines", entityId: id });
        if (!r.ok) throw new Error(r.message);
        setProgress({ done: i + 1, of: starts.length });
      }
      toast.success(pick(TEXT.done, lang));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
      void reviews.refetch();
    }
  }

  if (bands.isLoading) return <SkeletonTable />;
  if (bands.isError) return <QueryFailure retry={() => void bands.refetch()} />;
  const byLine = new Map((bands.data ?? []).map((b) => [b.boq_line_id, b]));

  return (
    <Panel
      title={pick(TEXT.title, lang)}
      subtitle={pick(TEXT.sub, lang)}
      action={
        <Button variant="outline" disabled={progress != null || starts.length === 0} onClick={() => void runReview()}>
          {progress ? `${pick(TEXT.running, lang)} ${progress.done}/${progress.of}` : pick(TEXT.run, lang)}
        </Button>
      }
    >
      <p className="mb-2 text-xs text-muted-foreground">{pick(TEXT.aiNote, lang)}</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{pick(TEXT.sign, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.range, lang)}</TableHead>
            <TableHead>{pick(TEXT.evidence, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.supplier, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.selling, lang)}</TableHead>
            <TableHead>{pick(TEXT.ai, lang)}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((g) => {
            const b = byLine.get(g.boq_line_id);
            const supplierUnit = g.currency_mismatch ? null : g.unit_cost;
            const sellingUnit = g.selling_price != null && g.quantity > 0 ? g.selling_price / g.quantity : null;
            const costFlag = b ? bandFlag(supplierUnit, b.cost_low_sar, b.cost_high_sar) : null;
            const sellFlag = b ? bandFlag(sellingUnit, b.selling_low_sar, b.selling_high_sar) : null;
            const ai = reviews.data?.get(g.boq_line_id);
            const implied = ai && b ? pricerFigure(ai, b.comparables) : null;
            return (
              <TableRow key={g.boq_line_id}>
                <TableCell>
                  <div className="font-medium">{g.line_number != null ? `${g.line_number}. ` : ""}{g.sign_type}</div>
                  {b && b.comparables.length > 0 ? (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer text-muted-foreground">{pick(TEXT.show, lang)} ({b.comparables.length})</summary>
                      <ul className="mt-1 space-y-1">
                        {b.comparables.map((c) => (
                          <li key={c.line_id} className="text-muted-foreground">
                            <span className="tabular-nums text-foreground">{money(c.cost_sar)}</span> · {c.quote_year} · {c.description}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : b?.family === "other" ? (
                    <div className="mt-1 text-xs text-muted-foreground">{pick(TEXT.unclassified, lang)}</div>
                  ) : null}
                </TableCell>
                <TableCell className="text-end tabular-nums">
                  {b && b.tenders > 0 ? `${money(b.cost_low_sar)} – ${money(b.cost_mid_sar)} – ${money(b.cost_high_sar)}` : "—"}
                </TableCell>
                <TableCell>
                  {b && b.tenders > 0 ? (
                    <span className="text-sm">{b.tenders} {pick(TEXT.tenders, lang)} {b.newest_year}</span>
                  ) : (
                    <StatusPill tone="attention">{pick(TEXT.none, lang)}</StatusPill>
                  )}
                </TableCell>
                <TableCell className="text-end tabular-nums">
                  {money(supplierUnit)}
                  {costFlag && costFlag !== "inside" ? <div><StatusPill tone={FLAG_TONE[costFlag]}>{pick(TEXT[costFlag], lang)}</StatusPill></div> : null}
                </TableCell>
                <TableCell className="text-end tabular-nums">
                  {money(sellingUnit)}
                  {b && b.selling_tenders > 0 ? (
                    <div className="text-xs text-muted-foreground">{pick(TEXT.sellRange, lang)}: {money(b.selling_low_sar)} – {money(b.selling_high_sar)}</div>
                  ) : null}
                  {sellFlag && sellFlag !== "inside" ? <div><StatusPill tone={FLAG_TONE[sellFlag]}>{pick(TEXT[sellFlag], lang)}</StatusPill></div> : null}
                </TableCell>
                <TableCell className="max-w-xs">
                  {ai ? (
                    <div className="space-y-1 text-sm">
                      <div className="flex flex-wrap gap-1">
                        <StatusPill tone={ai.verdict === "use_band" ? "positive" : "attention"}>{pick(TEXT[ai.verdict], lang)}</StatusPill>
                        {ai.needs_supplier_quote ? <StatusPill tone="attention">{pick(TEXT.quote, lang)}</StatusPill> : null}
                      </div>
                      {implied != null ? <div className="tabular-nums">{pick(TEXT.implies, lang)}: {money(implied)}</div> : null}
                      <div className="text-xs text-muted-foreground">{ai.reason}</div>
                    </div>
                  ) : (
                    "—"
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}
