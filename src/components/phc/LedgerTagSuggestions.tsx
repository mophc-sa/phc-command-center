import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AGGREGATE_ENTITY_ID, runAiAgent } from "@/lib/ai-orchestrator-actions";
import { decideOwnOutput } from "@/lib/ai-preferences-actions";
import { ledgerTable, setDims } from "@/lib/finance/ledger-actions";
import { useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

const TEXT = {
  title: { en: "AI suggestions", ar: "اقتراحات الذكاء الاصطناعي" },
  desc: { en: "Reads the untagged lines and the centres already in use and proposes a cost centre per line. Nothing is applied until you tick it and confirm.", ar: "يقرأ السطور غير الموسومة ومراكز الكلفة المستعملة ويقترح مركزاً لكل سطر. لا يُطبَّق شيء حتى تحدده وتؤكد." },
  run: { en: "Suggest tags", ar: "اقترح الوسوم" },
  working: { en: "Reading…", ar: "جارٍ القراءة…" },
  apply: { en: "Apply ticked", ar: "طبّق المحدد" },
  none: { en: "No usable suggestion.", ar: "لا اقتراح قابل للاستخدام." },
  off: { en: "The AI agent is not switched on for this system yet.", ar: "وكيل الذكاء الاصطناعي غير مفعّل في النظام بعد." },
  applied: { en: "lines tagged", ar: "سطر وُسم" },
  dismiss: { en: "Dismiss", ar: "تجاهل" },
  conf: { en: "confidence", ar: "الثقة" },
} satisfies Record<string, Bi>;

type Line = { line_key: string; memo: string };
type Suggestion = { line_key: string; cost_center: string; confidence: number; reason: string };

/** Proposes a cost centre for the untagged lines on screen. A person ticks and confirms; the tag goes through the same RPC as a manual one. */
export function LedgerTagSuggestions({ lines, onApplied }: { lines: Line[]; onApplied: () => void }) {
  const { lang } = useI18n();
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [outputId, setOutputId] = useState<string | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const centres = useQuery({
    queryKey: ["ledger-known-centres"],
    queryFn: async () => new Set((await ledgerTable<{ cost_center: string }>("ledger_allocatable", (q) => q.select("cost_center").not("cost_center", "is", null).limit(2000))).map((r) => r.cost_center)),
  });

  const run = useMutation({
    mutationFn: () => runAiAgent({ agent: "ledger_tag_suggester", entityType: "ledger_lines", entityId: AGGREGATE_ENTITY_ID }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.code === "AI_NOT_CONFIGURED" ? pick(TEXT.off, lang) : dbMessage(new Error(r.message), lang)); return; }
      // The model sees a snapshot; keep only lines still on screen and codes already in use.
      const shown = new Set(lines.map((l) => l.line_key));
      const known = centres.data ?? new Set<string>();
      const raw = ((r.result as { suggestions?: { line_key: string; cost_center: string | null; confidence: number; reason: string }[] }).suggestions ?? []);
      const ok = raw.filter((s): s is Suggestion => !!s.cost_center && shown.has(s.line_key) && known.has(s.cost_center));
      setItems(ok);
      setOutputId(r.outputId);
      setTicked(new Set(ok.filter((s) => s.confidence >= 0.8).map((s) => s.line_key)));
    },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });

  const apply = useMutation({
    mutationFn: async () => {
      const byCc = new Map<string, string[]>();
      for (const s of items ?? []) if (ticked.has(s.line_key)) byCc.set(s.cost_center, [...(byCc.get(s.cost_center) ?? []), s.line_key]);
      let n = 0;
      for (const [cc, keys] of byCc) n += await setDims(keys, cc, "");
      return n;
    },
    onSuccess: (n) => { toast.success(`${n} ${pick(TEXT.applied, lang)}`); if (outputId) void decideOwnOutput(outputId, "accepted").catch(() => undefined); setItems(null); onApplied(); },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });

  const dismiss = () => { if (outputId) void decideOwnOutput(outputId, "rejected").catch(() => undefined); setItems(null); };
  const memo = (k: string) => lines.find((l) => l.line_key === k)?.memo ?? "";
  return (
    <section className="space-y-2 rounded-md border p-3">
      <h2 className="text-base font-semibold">{pick(TEXT.title, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.desc, lang)}</p>
      <Button variant="outline" disabled={run.isPending || !lines.length || centres.isLoading} onClick={() => run.mutate()}>{run.isPending ? pick(TEXT.working, lang) : pick(TEXT.run, lang)}</Button>
      {items && items.length === 0 ? <p className="text-sm text-muted-foreground">{pick(TEXT.none, lang)}</p> : null}
      {items && items.length > 0 ? (
        <>
          <ul className="space-y-1 text-sm">
            {items.map((s) => (
              <li key={s.line_key} className="flex items-start gap-2">
                <Checkbox aria-label={memo(s.line_key)} checked={ticked.has(s.line_key)} onCheckedChange={(v) => { const n = new Set(ticked); if (v) n.add(s.line_key); else n.delete(s.line_key); setTicked(n); }} />
                <span><span className="tabular-nums font-medium">{s.cost_center}</span> · {memo(s.line_key)} <span className="text-muted-foreground">({pick(TEXT.conf, lang)} {Math.round(s.confidence * 100)}%) — {s.reason}</span></span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button disabled={!ticked.size || apply.isPending} onClick={() => apply.mutate()}>{pick(TEXT.apply, lang)} ({ticked.size})</Button>
            <Button variant="outline" onClick={dismiss}>{pick(TEXT.dismiss, lang)}</Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
