import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPreference, deletePreference, feedbackHints, feedbackStats, listPreferences } from "@/lib/ai-preferences-actions";
import { formatNumber, useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

const TEXT = {
  title: { en: "How your AI assistant works with you", ar: "كيف يعمل مساعدك الذكي معك" },
  desc: { en: "Standing preferences the assistant follows every time (wording, order, length). Only you see them; delete any at any time. They never let it act on its own.", ar: "تفضيلات دائمة يتبعها المساعد في كل مرة (الصياغة والترتيب والطول). أنت وحدك تراها وتحذف ما تشاء. لا تسمح له بالتصرف من تلقاء نفسه." },
  ph: { en: "e.g. Start with the amounts. Keep summaries to three lines.", ar: "مثال: ابدأ بالمبالغ. اجعل الملخصات ثلاثة أسطر." },
  add: { en: "Add", ar: "أضف" },
  del: { en: "Delete", ar: "احذف" },
  none: { en: "No preferences yet.", ar: "لا تفضيلات بعد." },
  hintsH: { en: "From your own decisions (last 90 days)", ar: "من قراراتك أنت (آخر 90 يوماً)" },
  often: { en: "You rejected most of its outputs. Add a preference about what was wrong, or stop using it.", ar: "رفضت أغلب مخرجاته. أضف تفضيلاً يوضح الخلل، أو توقف عن استخدامه." },
  well: { en: "You accept most of its outputs. It may be worth using it more.", ar: "تقبل أغلب مخرجاته. قد يستحق استخدامه أكثر." },
  of: { en: "decided", ar: "قراراً" },
} satisfies Record<string, Bi>;

export function AiPreferencesCard() {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const prefs = useQuery({ queryKey: ["ai-prefs"], queryFn: listPreferences });
  const stats = useQuery({ queryKey: ["ai-feedback"], queryFn: feedbackStats });
  const fail = (e: unknown) => toast.error(dbMessage(e, lang));
  const done = () => void qc.invalidateQueries({ queryKey: ["ai-prefs"] });
  const add = useMutation({ mutationFn: () => addPreference(note), onSuccess: () => { setNote(""); done(); }, onError: fail });
  const del = useMutation({ mutationFn: deletePreference, onSuccess: done, onError: fail });
  const hints = feedbackHints(stats.data ?? []);
  return (
    <section className="space-y-3 rounded-xl border border-border/70 bg-surface/60 p-4">
      <h2 className="text-base font-semibold">{pick(TEXT.title, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.desc, lang)}</p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim().length >= 3) add.mutate(); }}>
        <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={pick(TEXT.ph, lang)} aria-label={pick(TEXT.ph, lang)} className="min-w-64 flex-1" />
        <Button type="submit" disabled={note.trim().length < 3 || add.isPending}>{pick(TEXT.add, lang)}</Button>
      </form>
      {(prefs.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{pick(TEXT.none, lang)}</p> : (
        <ul className="space-y-1 text-sm">
          {prefs.data!.map((p) => (
            <li key={p.id} className="flex items-center gap-2"><span className="flex-1">{p.note}</span>
              <Button size="sm" variant="ghost" disabled={del.isPending} onClick={() => del.mutate(p.id)}>{pick(TEXT.del, lang)}</Button></li>
          ))}
        </ul>
      )}
      {hints.length ? (
        <div className="space-y-1 border-t border-border/60 pt-3 text-sm">
          <h3 className="font-medium">{pick(TEXT.hintsH, lang)}</h3>
          <ul className="space-y-1 text-muted-foreground">
            {hints.map((h) => <li key={h.agent}><span className="font-mono text-xs">{h.agent}</span> · {formatNumber(Math.round(h.rate * 100), lang)}% ({formatNumber(h.total, lang)} {pick(TEXT.of, lang)}): {pick(h.kind === "often_rejected" ? TEXT.often : TEXT.well, lang)}</li>)}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
