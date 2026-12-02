// BD dashboard (Marie, 2026-12-02): three pipeline cards, recent activities,
// 2026 awarded against SAR 40M, and the received-contracts table with an
// editable contract status and note. Refreshes on open, on focus and every
// 60 s while visible; never while a dropdown is open or a save is running.
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { useI18n, localeFor, type Lang } from "@/lib/i18n";
import { riyadhDay } from "@/lib/riyadh-day";
import { fetchAllRows } from "@/lib/fetch-all";
import { canManageSalesPipeline } from "@/lib/roles";
import {
  awardYears, bdSummary, CONTRACT_NOTES, CONTRACT_STATUSES, PRE_AWARD_STAGES, type BdOpp, type ContractRow,
} from "@/lib/bd-dashboard";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const COLS =
  "id, project_name, client, stage, sales_stage, quotation_value, contract_value, estimated_value_max, currency, owner_id, won_at, lost_at, contract_received_date, contract_signed_date, hold_reason, hold_from_stage, next_action, next_action_due, last_activity_at, created_at, extra_data, project_code, flow_type, contract_status, contract_note, contract_year_awarded, rfqs(classification, rfq_number)";

const sar = (n: number, lang: Lang) =>
  `SAR ${n.toLocaleString(localeFor(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const amount = (n: number | null, lang: Lang) =>
  n == null ? "—" : n.toLocaleString(localeFor(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Field = "status" | "note" | "year";
type SortKey = "code" | "name" | "amount" | "year" | "status" | "note";

export function BdDashboard() {
  const { roles } = useAuth();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const qc = useQueryClient();
  const canEdit = canManageSalesPipeline(roles);
  const [busy, setBusy] = useState(0); // open dropdowns + saves in flight
  const q = useQuery({
    queryKey: ["bd-dashboard"],
    queryFn: async () => {
      const r = await fetchAllRows(() => supabase.from("opportunities").select(COLS).neq("stage", "archived").order("id"));
      return r.rows as unknown as BdOpp[];
    },
    refetchOnWindowFocus: busy === 0,
    refetchInterval: busy === 0 ? 60_000 : false,
    placeholderData: (prev) => prev,
  });

  const s = useMemo(() => (q.data ? bdSummary(q.data, riyadhDay()) : null), [q.data]);
  if (!q.data && q.error) return <QueryFailure retry={() => void q.refetch()} />;
  if (!s) return <SkeletonTable rows={4} />;

  const stageList = PRE_AWARD_STAGES.join(",");
  const cards = [
    { label: ar ? "الترسيات الشفهية" : "Verbally Awarded", value: s.verbal.value, count: s.verbal.count,
      link: ar ? "فتح كل الترسيات الشفهية" : "Open all Verbal Awards", search: { stage: "verbally_awarded" } },
    { label: ar ? "كل JIH" : "All JIH", value: s.jih.value, count: s.jih.count,
      link: ar ? "فتح كل JIH" : "Open all JIH", search: { track: "jih", stage: stageList } },
    { label: ar ? "كل المناقصات" : "All Tenders", value: s.tender.value, count: s.tender.count,
      link: ar ? "فتح مناقصات BAFO" : "Open all Tender BAFOs", search: { track: "tender", stage: "jih_bafo" },
      hint: ar ? "الرابط يعرض مناقصات مرحلة BAFO فقط، وهي جزء من كل المناقصات." : "The link shows tenders at the BAFO stage only, a part of All Tenders." },
  ];
  const updated = q.dataUpdatedAt ? new Date(q.dataUpdatedAt).toLocaleTimeString(localeFor(lang), { hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
      <PageHeader title={ar ? "تطوير الأعمال" : "Business Development"} description={ar ? "لوحتي" : "My Dashboard"} />
      <p className="-mt-5 text-xs text-muted-foreground" aria-live="polite">
        {ar ? "آخر تحديث" : "Last refreshed"} {updated}
        {q.isFetching ? (ar ? " · جارٍ التحديث…" : " · refreshing…") : null}
        {q.error ? <span className="text-destructive-on-tint">{ar ? " · تعذّر التحديث، تُعرض آخر بيانات محمّلة" : " · refresh failed; showing the last loaded data"}</span> : null}
      </p>

      <div className="grid gap-5 md:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="flex min-h-[160px] flex-col rounded-xl border border-border/70 bg-surface p-5 sm:p-6">
            <div className="text-sm font-medium text-muted-foreground">{c.label}</div>
            <div className="num mt-2 whitespace-nowrap text-[clamp(1.5rem,2.2vw,1.875rem)] font-semibold text-foreground" data-tabular="true">{sar(c.value, lang)}</div>
            <div className="text-xs text-muted-foreground">{c.count} {ar ? "صفقة" : c.count === 1 ? "deal" : "deals"}</div>
            <Link to="/opportunities" search={c.search as never} title={c.hint}
              className="mt-auto inline-flex min-h-[44px] items-center self-start text-sm font-medium text-primary-on-tint underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {c.link}
            </Link>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-border/70 bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">{ar ? "الأنشطة" : "Activities"}</h2>
          <Link to="/activities" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-medium text-primary-on-tint underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {ar ? "فتح الأنشطة الأخيرة" : "Open Recent Activities"}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-5 rounded-xl border border-border/70 bg-surface p-5 sm:p-6">
          <Ring pct={s.achievementPct} ar={ar} />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">{ar ? "المشاريع المرساة 2026" : "Awarded Projects 2026"}</h2>
            <div className="num text-[clamp(1.5rem,2.2vw,1.875rem)] font-semibold text-foreground" data-tabular="true">{sar(s.awarded, lang)}</div>
            <div className="text-sm text-muted-foreground">
              {ar ? "تحقيق الهدف السنوي" : "Annual Target Achieved"}: <span className="font-semibold text-foreground">{s.achievementPct.toFixed(1)}%</span>
              {" · "}{ar ? "الهدف" : "Target"} {sar(s.target, lang)}
            </div>
          </div>
        </div>
      </div>

      <ContractsTable rows={s.contracts} canEdit={canEdit} lang={lang}
        onBusy={(d) => setBusy((b) => Math.max(0, b + d))}
        onSaved={() => void qc.invalidateQueries({ queryKey: ["bd-dashboard"] })} />
    </div>
  );
}

function Ring({ pct, ar }: { pct: number; ar: boolean }) {
  const p = Math.max(0, Math.min(100, pct));
  const r = 16, c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 40 40" className="h-20 w-20" role="img" aria-label={`${pct.toFixed(1)}%`}>
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="6" className="stroke-muted" />
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="6" className="stroke-primary"
          strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 20 20)" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold text-foreground tabular-nums" aria-hidden="true">{pct.toFixed(1)}%</span>
      </div>
      <ul className="space-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />{ar ? "المحقق" : "Achieved"}</li>
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-muted" aria-hidden="true" />{ar ? "المتبقي" : "Remaining"}</li>
      </ul>
    </div>
  );
}

const ALL = "__all";
const BLANK = "__blank";

function ContractsTable({ rows, canEdit, lang, onBusy, onSaved }: {
  rows: ContractRow[]; canEdit: boolean; lang: Lang; onBusy: (delta: number) => void; onSaved: () => void;
}) {
  const ar = lang === "ar";
  const [text, setText] = useState("");
  const [fStatus, setFStatus] = useState(ALL);
  const [fNote, setFNote] = useState(ALL);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "amount", dir: "desc" });
  // Saved-but-not-yet-refetched values, and per-row save state.
  const [local, setLocal] = useState<Record<string, Partial<Record<Field, string | null>>>>({});
  const [saving, setSaving] = useState<Record<string, Field | undefined>>({});
  const [failed, setFailed] = useState<Record<string, { field: Field; value: string } | undefined>>({});

  const label = (list: readonly { value: string; en: string; ar: string }[], v: string | null) => {
    const x = list.find((o) => o.value === v);
    return x ? (ar ? x.ar : x.en) : v ?? "";
  };
  const years = awardYears(riyadhDay()).map((y) => ({ value: y, en: y, ar: y }));
  const listOf = (f: Field) => (f === "status" ? CONTRACT_STATUSES : f === "note" ? CONTRACT_NOTES : years);
  const pick = (r: ContractRow, f: Field) => (local[r.id]?.[f] !== undefined ? local[r.id]![f]! : r[f]);
  const view = rows.map((r) => ({ ...r, status: pick(r, "status"), note: pick(r, "note"), year: pick(r, "year") }));
  const needle = text.trim().toLowerCase();
  const shown = view
    .filter((r) => !needle || r.code.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle))
    .filter((r) => fStatus === ALL || (fStatus === BLANK ? !r.status : r.status === fStatus))
    .filter((r) => fNote === ALL || (fNote === BLANK ? !r.note : r.note === fNote))
    .sort((a, b) => {
      const k = sort.key;
      const d = k === "amount" ? (a.amount ?? -1) - (b.amount ?? -1)
        : String((k === "status" || k === "note" ? label(listOf(k), a[k]) : a[k]) ?? "")
          .localeCompare(String((k === "status" || k === "note" ? label(listOf(k), b[k]) : b[k]) ?? ""));
      return sort.dir === "asc" ? d : -d;
    });

  async function save(id: string, field: Field, value: string) {
    setSaving((x) => ({ ...x, [id]: field }));
    setFailed((x) => ({ ...x, [id]: undefined }));
    onBusy(1);
    const { error } = await supabase.rpc("set_contract_tracking", { _opportunity_id: id, _field: field, _value: value });
    onBusy(-1);
    setSaving((x) => ({ ...x, [id]: undefined }));
    if (error) {
      setFailed((x) => ({ ...x, [id]: { field, value } })); // the select shows the last saved value again
      return;
    }
    setLocal((x) => ({ ...x, [id]: { ...x[id], [field]: value } }));
    toast.success(ar ? "حُفظ" : "Saved");
    onSaved();
  }

  const head = (key: SortKey, text: string, end = false) => {
    const active = sort.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <TableHead scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
        className={`px-3 py-3 text-xs font-semibold text-muted-foreground sm:px-4 ${end ? "text-end" : "text-start"}`}>
        <button type="button" onClick={() => setSort((p) => ({ key, dir: p.key === key && p.dir === "asc" ? "desc" : "asc" }))}
          className={`inline-flex items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${end ? "flex-row-reverse" : ""}`}>
          {text}<Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TableHead>
    );
  };

  const cell = (r: (typeof view)[number], field: Field) => {
    const list = listOf(field);
    const v = r[field];
    const name = field === "status" ? (ar ? "حالة العقد" : "Contract status") : field === "note" ? (ar ? "ملاحظة" : "Note") : (ar ? "سنة الترسية" : "Year awarded");
    if (!canEdit) return <span>{v ? label(list, v) : "—"}</span>;
    return (
      <div className="flex items-center gap-2">
        <Select value={v ?? undefined} onValueChange={(nv) => void save(r.id, field, nv)} disabled={saving[r.id] === field}
          onOpenChange={(o) => onBusy(o ? 1 : -1)}>
          <SelectTrigger className={`h-9 ${field === "year" ? "min-w-[7rem]" : "min-w-[10rem]"}`} aria-label={`${name} — ${r.code}`}>
            <SelectValue placeholder={field === "status" ? (ar ? "اختر الحالة" : "Select status") : field === "note" ? (ar ? "اختر ملاحظة" : "Select note") : (ar ? "اختر السنة" : "Select year")} />
          </SelectTrigger>
          <SelectContent>
            {list.map((o) => <SelectItem key={o.value} value={o.value}>{ar ? o.ar : o.en}</SelectItem>)}
          </SelectContent>
        </Select>
        {saving[r.id] === field ? <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />{ar ? "جارٍ الحفظ" : "Saving"}</span> : null}
      </div>
    );
  };

  const filterSel = (value: string, set: (v: string) => void, list: readonly { value: string; en: string; ar: string }[], name: string) => (
    <Select value={value} onValueChange={set}>
      <SelectTrigger className="h-9 w-full sm:w-52" aria-label={name}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{name}: {ar ? "الكل" : "All"}</SelectItem>
        <SelectItem value={BLANK}>{ar ? "غير محدد" : "Not set"}</SelectItem>
        {list.map((o) => <SelectItem key={o.value} value={o.value}>{ar ? o.ar : o.en}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  return (
    <section className="rounded-xl border border-border/70 bg-surface p-5 sm:p-6" aria-labelledby="received-contracts">
      <h2 id="received-contracts" className="text-lg font-semibold text-foreground">{ar ? "العقود المستلمة" : "Received Contracts"}</h2>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={ar ? "ابحث بالرمز أو الاسم" : "Search code or name"} aria-label={ar ? "بحث" : "Search contracts"} className="h-9 sm:w-64" />
        {filterSel(fStatus, setFStatus, CONTRACT_STATUSES, ar ? "الحالة" : "Status")}
        {filterSel(fNote, setFNote, CONTRACT_NOTES, ar ? "الملاحظة" : "Note")}
      </div>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[64rem]">
          <TableHeader>
            <TableRow>
              {head("code", ar ? "رمز المشروع" : "Project Code")}
              {head("name", ar ? "اسم المشروع" : "Project Name")}
              {head("amount", ar ? "المبلغ المحدّث (ر.س)" : "Updated Amount (SAR)", true)}
              {head("year", ar ? "سنة الترسية" : "Year Awarded")}
              {head("status", ar ? "حالة العقد" : "Contract Status")}
              {head("note", ar ? "ملاحظات" : "Notes")}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="px-3 py-3 sm:px-4"><Link to="/opportunities/$id" params={{ id: r.id }} className="font-medium text-primary-on-tint hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{r.code}</Link></TableCell>
                <TableCell className="max-w-[22rem] whitespace-normal px-3 py-3 sm:px-4"><Link to="/opportunities/$id" params={{ id: r.id }} className="text-foreground hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" dir="auto">{r.name}</Link></TableCell>
                <TableCell className="num px-3 py-3 text-end sm:px-4" data-tabular="true">{amount(r.amount, lang)}</TableCell>
                <TableCell className="px-3 py-3 sm:px-4">{cell(r, "year")}</TableCell>
                <TableCell className="px-3 py-3 sm:px-4">{cell(r, "status")}</TableCell>
                <TableCell className="px-3 py-3 sm:px-4">
                  {cell(r, "note")}
                  {failed[r.id] ? (
                    <div role="alert" className="mt-1 text-xs text-destructive-on-tint">
                      {ar ? "تعذّر الحفظ." : "Couldn't save."}{" "}
                      <button type="button" className="underline" onClick={() => void save(r.id, failed[r.id]!.field, failed[r.id]!.value)}>{ar ? "أعد المحاولة" : "Retry"}</button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {shown.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {rows.length === 0 ? (ar ? "لا عقود مستلمة بعد." : "No received contracts yet.") : (ar ? "لا نتائج تطابق المرشحات." : "No contracts match these filters.")}
          </p>
        ) : null}
      </div>
    </section>
  );
}
