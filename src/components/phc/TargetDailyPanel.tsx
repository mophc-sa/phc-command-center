// =============================================================================
// Daily 10 on My Workspace: the rep's ten target accounts for today, best first.
// Each row opens a read-only card (every field with its source); one tap records
// the outcome, a note and the next date, which logs the call. Nothing here is
// written by AI: the list is a scored query, the card is the sheet's evidence.
// The Sales Management summary and the 2-week gate are at the bottom.
// =============================================================================

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, ExternalLink, Phone, Target } from "lucide-react";
import { Panel } from "./Panel";
import { StatusPill } from "./StatusPill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n, formatNumber, type Lang } from "@/lib/i18n";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canManageSalesPipeline } from "@/lib/roles";
import { riyadhDay, addDays } from "@/lib/riyadh-day";
import {
  OUTCOMES, buildToday, closePick, dailyList, dailySummary, defaultNextDate, gate, isDailyOwner,
  linkedinSearchUrl, reasonChips, safeUrl, type DailyPick, type DailyRun, type PickOutcome,
} from "@/lib/target-daily";

export function TargetDailyPanel() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id ?? "";
  const owner = useQuery({ queryKey: ["target-daily-owner", uid], queryFn: () => isDailyOwner(uid), enabled: !!uid });
  const list = useQuery({ queryKey: ["target-daily", uid], queryFn: dailyList, enabled: owner.data === true });
  if (owner.data !== true) return null;
  return (
    <div className="mx-auto max-w-7xl">
      <TargetDailyList
        lang={lang}
        picks={list.data ?? []}
        loading={list.isLoading}
        onClose={async (id, outcome, note, next) => {
          await closePick(id, outcome, note, next);
          await qc.invalidateQueries({ queryKey: ["target-daily"] });
        }}
      />
    </div>
  );
}

export function TargetDailyList({ lang, picks, loading, onClose, today = riyadhDay() }: {
  lang: Lang; picks: DailyPick[]; loading?: boolean; today?: string;
  onClose: (pickId: string, outcome: PickOutcome, note: string, next: string) => Promise<void>;
}) {
  const ar = lang === "ar";
  const open = picks.filter((p) => !p.closed_at);
  const done = picks.length - open.length;
  return (
    <Panel
      title={ar ? "العشرة اليومية — عملاء مستهدفون" : "Daily 10 — target accounts"}
      subtitle={ar
        ? `${formatNumber(done, lang)} من ${formatNumber(picks.length, lang)} أُغلقت اليوم. الأعلى أولوية أولًا.`
        : `${done} of ${picks.length} closed today. Highest priority first.`}
      tone={open.some((p) => p.rolled_over) ? "attention" : "default"}
    >
      {loading ? <p className="text-sm text-muted-foreground">{ar ? "جارٍ التحميل…" : "Loading…"}</p>
        : picks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {ar ? "لا قائمة اليوم بعد. تُبنى كل صباح عمل الساعة 5:00 بتوقيت الرياض." : "No list yet today. It is built every working morning at 05:00 Riyadh."}
          </p>
        ) : (
          <ol className="space-y-2">
            {picks.map((p) => <PickRow key={p.pick_id} p={p} lang={lang} today={today} onClose={onClose} />)}
          </ol>
        )}
    </Panel>
  );
}

function PickRow({ p, lang, today, onClose }: {
  p: DailyPick; lang: Lang; today: string;
  onClose: (pickId: string, outcome: PickOutcome, note: string, next: string) => Promise<void>;
}) {
  const ar = lang === "ar";
  const [card, setCard] = useState(false);
  const [outcome, setOutcome] = useState<PickOutcome | null>(null);
  const [note, setNote] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);
  const closed = !!p.closed_at;
  const phone = p.contact_phone ?? p.company_phone;
  const chips = reasonChips(p.reason, ar);
  const low = p.reason?.confidence === "low";
  const field = "min-h-10 rounded-md border border-border bg-background px-3 text-sm";

  function choose(o: PickOutcome) {
    setOutcome(o);
    setNext(defaultNextDate(o, today));
  }
  async function save() {
    if (!outcome) return;
    if (outcome !== "not_relevant" && !next) { toast.error(ar ? "اختر موعد المتابعة التالي" : "Choose the next date"); return; }
    setSaving(true);
    try {
      await onClose(p.pick_id, outcome, note, next);
      toast.success(ar ? "سُجّلت النتيجة والمكالمة" : "Outcome and call logged");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className={`rounded-lg border p-3 ${closed ? "border-border/50 opacity-60" : "border-border/70 bg-background/60"}`}>
      <div className="flex flex-wrap items-start gap-3">
        <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border text-sm font-semibold" data-tabular="true">{p.rank}</span>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => setCard((x) => !x)} aria-expanded={card}
            className="flex items-center gap-1 text-start text-base font-semibold text-foreground hover:underline">
            {card ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" />}
            {p.project_name}
          </button>
          <div className="text-sm text-muted-foreground">
            {p.company_name ?? p.main_contractor_guess ?? (ar ? "المقاول غير معروف" : "Contractor unknown")}
            {p.location ? ` · ${p.location}` : ""}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <StatusPill tone={low ? "muted" : "neutral"}>{ar ? "الأولوية" : "Priority"} {p.score}{low ? (ar ? " · بيانات ناقصة" : " · thin data") : ""}</StatusPill>
            {chips.map((c) => <StatusPill key={c} tone="muted">{c}</StatusPill>)}
            {p.rolled_over && !closed ? <StatusPill tone="attention">{ar ? "مُرحّل من يوم سابق" : "Carried over"}</StatusPill> : null}
            {closed ? <StatusPill tone="positive">{OUTCOMES.find((o) => o.value === p.outcome)?.[ar ? "ar" : "en"]}</StatusPill> : null}
          </div>
        </div>
        {phone ? (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-surface-2" dir="ltr">
            <Phone className="h-4 w-4" />{phone}
          </a>
        ) : <span className="text-xs text-muted-foreground">{ar ? "لا رقم موثّق" : "No verified number"}</span>}
      </div>

      {card ? <TargetCard p={p} ar={ar} /> : null}

      {!closed ? (
        <div className="mt-3 border-t border-border/60 pt-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={ar ? "النتيجة" : "Outcome"}>
            {OUTCOMES.map((o) => (
              <button key={o.value} type="button" aria-pressed={outcome === o.value} onClick={() => choose(o.value)}
                className={`min-h-10 rounded-md border px-3 text-sm ${outcome === o.value ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:bg-surface-2"}`}>
                {ar ? o.ar : o.en}
              </button>
            ))}
          </div>
          {outcome ? (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-muted-foreground">
                {ar ? "ملاحظة" : "Note"}
                <input className={field} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                {ar ? "المتابعة التالية" : "Next touch"}{outcome === "not_relevant" ? (ar ? " (اختياري: 180 يومًا)" : " (optional: 180 days)") : ""}
                <input type="date" className={field} value={next} min={addDays(today, 1)} onChange={(e) => setNext(e.target.value)} />
              </label>
              <Button onClick={save} disabled={saving}>{saving ? (ar ? "جارٍ الحفظ…" : "Saving…") : (ar ? "حفظ" : "Save")}</Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** The read-only card: Mo's fields, each with where it came from. */
function TargetCard({ p, ar }: { p: DailyPick; ar: boolean }) {
  const x = p.lead_extra ?? {};
  const src = (x.sources ?? {}) as Record<string, string | null>;
  const pct = x.completion?.value;
  const photos = (Array.isArray(x.photo_urls) ? x.photo_urls : []).map(safeUrl).filter(Boolean) as string[];
  const website = safeUrl(p.company_website);
  const linkedin = safeUrl(p.contact_linkedin);
  const rows: [string, React.ReactNode, string | null | undefined][] = [
    [ar ? "المشروع" : "Project", p.project_name, src.project],
    [ar ? "المقاول" : "Contractor", p.company_name ?? p.main_contractor_guess, src.project],
    [ar ? "المالك" : "Owner", x.owner_name, src.project],
    [ar ? "الشخص المسؤول" : "Key person", p.contact_name ? `${p.contact_name}${p.contact_title ? ` — ${p.contact_title}` : ""}` : null, src.person],
    [ar ? "الموبايل" : "Mobile", p.contact_phone, src.person],
    [ar ? "رقم الشركة" : "Company phone", p.company_phone, src.company_contact],
    [ar ? "الموقع الإلكتروني" : "Website", website ? <a href={website} target="_blank" rel="noreferrer" className="underline" dir="ltr">{website}</a> : null, src.company_contact],
    [ar ? "نسبة الإنجاز" : "Completion", pct != null ? `${pct}%${x.completion?.as_of ? ` (${x.completion.as_of})` : ""}` : null, x.completion?.source],
    [ar ? "مكان المشروع" : "Location", p.location, src.project],
    [ar ? "قيمة العقد (الحزمة كاملة)" : "Contract value (whole package)", x.contract_value ? formatNumber(Number(x.contract_value), ar ? "ar" : "en") : null, src.project],
    [ar ? "حالة المشروع" : "Status", x.project_status, src.status],
  ];
  return (
    <div className="mt-3 rounded-md border border-border/60 bg-surface-2/40 p-3 text-sm">
      <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {rows.map(([k, v, s]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="break-words">
              {v ?? <span className="text-muted-foreground">{ar ? "غير متحقق" : "Not verified"}</span>}
              {v && safeUrl(s) ? <a href={safeUrl(s)!} target="_blank" rel="noreferrer" className="ms-1 inline-flex align-middle text-muted-foreground" aria-label={ar ? "المصدر" : "Source"}><ExternalLink className="h-3 w-3" /></a> : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {linkedin
          ? <a href={linkedin} target="_blank" rel="noreferrer" className="rounded-md border border-border px-3 py-1.5 text-xs">{ar ? "ملف لينكدإن" : "LinkedIn profile"}</a>
          : <a href={linkedinSearchUrl(p.company_name, p.project_name)} target="_blank" rel="noreferrer" className="rounded-md border border-border px-3 py-1.5 text-xs">{ar ? "ابحث في لينكدإن عن مسؤول المشتريات" : "Find procurement on LinkedIn"}</a>}
        {photos.map((u, i) => (
          <a key={u} href={u} target="_blank" rel="noreferrer" className="rounded-md border border-border px-3 py-1.5 text-xs">{ar ? `صورة ${i + 1}` : `Photo ${i + 1}`}</a>
        ))}
      </div>
      {p.research_notes ? <p className="mt-3 whitespace-pre-line text-xs text-muted-foreground">{p.research_notes}</p> : null}
    </div>
  );
}

/** Sales Management: each rep's lists over the last 14 days and the 2-week gate. */
export function TargetDailySummary() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const qc = useQueryClient();
  const ar = lang === "ar";
  const today = riyadhDay();
  const from = addDays(today, -13);
  const q = useQuery({ queryKey: ["target-daily-summary", from, today], queryFn: () => dailySummary(from, today) });
  const [building, setBuilding] = useState(false);
  const runs = q.data ?? [];
  const builtToday = runs.some((r) => r.run_date === today);
  async function build() {
    setBuilding(true);
    try {
      const n = await buildToday();
      toast.success(ar ? `أُضيف ${formatNumber(n, lang)} عميل إلى قوائم اليوم` : `${n} accounts added to today's lists`);
      await qc.invalidateQueries({ queryKey: ["target-daily-summary"] });
      await qc.invalidateQueries({ queryKey: ["target-daily"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBuilding(false);
    }
  }
  return (
    <Panel
      title={ar ? "العشرة اليومية — آخر 14 يومًا" : "Daily 10 — last 14 days"}
      subtitle={ar
        ? "النجاح: إغلاق 60% من القائمة في 7 أيام من 10، و3 اجتماعات لكل مندوب."
        : "Pass: 60% of the list closed on 7 of 10 days, and 3 meetings per rep."}
      action={canManageSalesPipeline(roles) && !builtToday
        ? <Button size="sm" variant="outline" onClick={build} disabled={building}><Target className="me-1 h-4 w-4" />{ar ? "ابنِ قوائم اليوم" : "Build today's lists"}</Button>
        : undefined}
    >
      <TargetDailyGate runs={runs} lang={lang} />
    </Panel>
  );
}

export function TargetDailyGate({ runs, lang }: { runs: DailyRun[]; lang: Lang }) {
  const ar = lang === "ar";
  const rows = gate(runs);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{ar ? "لم تُبنَ أي قائمة بعد." : "No list has been built yet."}</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{ar ? "المندوب" : "Rep"}</TableHead>
          <TableHead className="text-end">{ar ? "أيام" : "Days"}</TableHead>
          <TableHead className="text-end">{ar ? "أيام ≥60%" : "Days ≥60%"}</TableHead>
          <TableHead className="text-end">{ar ? "أُغلقت / في القوائم" : "Closed / listed"}</TableHead>
          <TableHead className="text-end">{ar ? "اجتماعات" : "Meetings"}</TableHead>
          <TableHead className="text-end">{ar ? "الحالة" : "Status"}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="num" data-tabular="true">
        {rows.map((r) => (
          <TableRow key={r.owner_name}>
            <TableCell>{r.owner_name}</TableCell>
            <TableCell className="text-end">{formatNumber(r.days, lang)}</TableCell>
            <TableCell className="text-end">{formatNumber(r.goodDays, lang)}</TableCell>
            <TableCell className="text-end">{formatNumber(r.closed, lang)} / {formatNumber(r.listed, lang)}</TableCell>
            <TableCell className="text-end">{formatNumber(r.meetings, lang)}</TableCell>
            <TableCell className="text-end">
              <StatusPill tone={r.pass ? "positive" : r.days < 10 ? "muted" : "danger"}>
                {r.pass ? (ar ? "ناجح" : "Passing") : r.days < 10 ? (ar ? "قيد القياس" : "Measuring") : (ar ? "دون الهدف" : "Below gate")}
              </StatusPill>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
