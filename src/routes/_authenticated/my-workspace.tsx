import { riyadhDay, addDays } from "@/lib/riyadh-day";
import { MyDayTabs } from "@/components/phc/MyDayTabs";
import { localizeFlagText } from "@/lib/flag-text";
import { thisMonth, yearToDate, inPeriod, wonDate } from "@/lib/sales-kpis";
import { createFileRoute, Link, useNavigate, type LinkProps } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock, Sparkles, FileText,
  CheckCheck, Plus, ChevronDown, ChevronRight, AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { resolveCanonicalStage, CANONICAL_ACTIVE_STAGES } from "@/lib/stage-canonical";
import { listTeamMembers } from "@/lib/opportunity-actions";
import { runAiAgent } from "@/lib/ai-orchestrator-actions";
import { DailyAssistantPanel } from "@/components/phc/DailyAssistantPanel";
import { MyDayPanel } from "@/components/phc/MyDayPanel";
import { TargetDailyPanel } from "@/components/phc/TargetDailyPanel";
import { InboxSuggestionsPanel } from "@/components/phc/InboxSuggestionsPanel";
import { TeamDayPanel } from "@/components/phc/TeamDayPanel";
import { PageHeader } from "@/components/phc/PageHeader";
import { TodayPanel } from "@/components/phc/TodayPanel";
import { ChartFrame } from "@/components/phc/ChartFrame";
import { KpiCard } from "@/components/phc/KpiCard";
import { KpiDefinition } from "@/components/phc/KpiDefinition";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonChart } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { ActionDialog } from "@/components/phc/ActionDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RecommendationCard } from "@/components/phc/RecommendationCard";
import { TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n, formatCurrency, formatNumber, type Lang, localeFor } from "@/lib/i18n";
import { approvalTypeLabel } from "@/lib/approval-labels";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { isSalesperson } from "@/lib/roles";
import { logActivity, type ActivityType } from "@/lib/activity-actions";
import { ACTIVE_FLAG_STATUSES } from "@/lib/workflow-actions";
import { closeOutFollowUp, FOLLOW_UP_RESULTS, rescheduleFollowUp } from "@/lib/opportunity-actions";
import { useRecentRecords } from "@/hooks/useRecentRecords";
import { RECORD_TYPE_ICONS } from "@/components/phc/CommandPalette";
import { humanize } from "@/lib/utils";
import { kpiDefinition, sumRecorded, totalOrDash, unvaluedLabel, type ValueSum } from "@/lib/kpi-definitions";
import { sumOpportunityValue ,
  opportunityValue,
  isOpen as isOpenDeal,
} from "@/lib/sales-kpis";
import {
  daysUntil, daysSince, urgencyTone, urgencyLabel,
  computeAwardedTotal, computeJihPipelineTotal, computeTenderPipelineTotal,
  targetAchievementPct, remainingTarget as computeRemainingTarget,
  normalizeFollowUpChannel,
} from "@/lib/dashboard-helpers";
import { QUOTE_DEAL_STAGE, liveQuotes } from "@/lib/live-quotes";

export const Route = createFileRoute("/_authenticated/my-workspace")({
  head: () => ({ meta: [{ title: "PHC Sales Dashboard — PHC" }, { name: "robots", content: "noindex" }] }),
  component: WorkspacePage,
});

const ACTIVITY_TYPES: ActivityType[] = ["call", "visit", "meeting", "note", "email_draft", "whatsapp_draft"];

/** Closing a follow-up records the result and the next step with its date (Omar's review, 2026-11-18). */
function closeOutFields(lang: Lang) {
  const ar = lang === "ar";
  return [
    { key: "result", type: "select" as const, label: ar ? "النتيجة" : "Result", required: true, defaultValue: "reached",
      options: FOLLOW_UP_RESULTS.map((r) => ({ value: r.value, label: ar ? r.ar : r.en })) },
    { key: "outcome", type: "textarea" as const, label: ar ? "ماذا حدث؟" : "What happened?" },
    { key: "nextAction", type: "text" as const, label: ar ? "الخطوة التالية" : "Next step", required: true },
    { key: "nextDate", type: "date" as const, label: ar ? "موعد الخطوة التالية" : "Next step date", required: true },
  ];
}
function closeOut(lang: Lang, f: { id: string; oppId: string | null }, v: Record<string, string>) {
  const r = FOLLOW_UP_RESULTS.find((x) => x.value === v.result);
  return closeOutFollowUp({
    followUpId: f.id, opportunityId: f.oppId, result: v.result,
    resultLabel: r ? (lang === "ar" ? r.ar : r.en) : v.result,
    outcome: v.outcome, nextAction: v.nextAction, nextDate: v.nextDate,
  });
}

/** One follow-up as image 10 draws it: project, customer, next action, due; complete it in place. */
function FollowUpCard({ f, lang, onDone, onReschedule, onDraft }: {
  f: any; lang: Lang; onDone: () => void; onReschedule: () => void; onDraft?: () => void;
}) {
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ result: "reached", outcome: "", nextAction: "", nextDate: "" });
  const [saving, setSaving] = useState(false);
  const opp = f.opportunities as any;
  const days = daysUntil(f.due_date);
  const name = opp?.project_name ?? f.companies?.name ?? "—";
  const field = "min-h-10 w-full rounded-md border border-border bg-background px-3 text-sm";
  async function save() {
    if (!v.nextAction.trim() || !v.nextDate) { toast.error(ar ? "الخطوة التالية وموعدها مطلوبان" : "Next step and its date are required"); return; }
    setSaving(true);
    try {
      await closeOut(lang, { id: f.id, oppId: f.opportunity_id }, v);
      toast.success(ar ? "سُجّلت المتابعة" : "Follow-up saved");
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <article className={`rounded-lg border p-3 ${open ? "border-primary/60 bg-primary/5" : "border-border/70 bg-background/60"}`}>
      <div className="flex flex-wrap items-start gap-3">
        <button type="button" onClick={() => setOpen((x) => !x)} aria-expanded={open} aria-label={ar ? "إتمام المتابعة" : "Complete follow-up"}
          className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-primary/40 text-primary hover:bg-primary/10">
          <CheckCheck className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          {f.opportunity_id ? (
            <Link to="/opportunities/$id" params={{ id: f.opportunity_id }} className="text-base font-semibold text-foreground hover:underline">{name}</Link>
          ) : f.companies ? (
            <Link to="/accounts/$id" params={{ id: f.companies.id }} className="text-base font-semibold text-foreground hover:underline">{name}</Link>
          ) : <span className="text-base font-semibold">{name}</span>}
          <div className="text-sm text-muted-foreground">{ar ? "العميل" : "Customer"}: {opp?.main_contractor ?? f.companies?.name ?? "—"}</div>
        </div>
        <div className="min-w-0 flex-1 border-s border-border/60 ps-3">
          <div className="text-xs text-muted-foreground">{ar ? "الإجراء التالي" : "Next action"}</div>
          <div className="text-sm text-foreground">{f.notes || opp?.next_action || (ar ? "لا خطوة تالية مسجلة" : "No next step recorded")}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusPill tone={urgencyTone(days)}>{urgencyLabel(days, lang)}</StatusPill>
          <div className="flex gap-1">
            <button type="button" onClick={onReschedule} title={ar ? "إعادة جدولة" : "Reschedule"} aria-label={ar ? "إعادة جدولة" : "Reschedule"} className="grid h-8 w-8 place-items-center rounded-md border border-border/70 text-muted-foreground hover:text-foreground"><CalendarClock className="h-4 w-4" /></button>
            {onDraft ? <button type="button" onClick={onDraft} title={ar ? "مسودة بالذكاء الاصطناعي" : "AI draft"} aria-label={ar ? "مسودة بالذكاء الاصطناعي" : "AI draft"} className="grid h-8 w-8 place-items-center rounded-md border border-border/70 text-muted-foreground hover:text-foreground"><Sparkles className="h-4 w-4" /></button> : null}
          </div>
        </div>
      </div>
      {open ? (
        <div className="mt-3 grid gap-3 rounded-md border border-border/70 bg-background p-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="grid gap-1 text-sm lg:col-span-1">
            <span className="font-medium">{ar ? "النتيجة" : "Outcome"} *</span>
            <select className={field} value={v.result} onChange={(e) => setV({ ...v, result: e.target.value })}>
              {FOLLOW_UP_RESULTS.map((r) => <option key={r.value} value={r.value}>{ar ? r.ar : r.en}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm lg:col-span-1">
            <span className="font-medium">{ar ? "ماذا حدث؟" : "What happened?"}</span>
            <input className={field} value={v.outcome} onChange={(e) => setV({ ...v, outcome: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm lg:col-span-1">
            <span className="font-medium">{ar ? "الخطوة التالية" : "Next action"} *</span>
            <input className={field} value={v.nextAction} onChange={(e) => setV({ ...v, nextAction: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm lg:col-span-1">
            <span className="font-medium">{ar ? "موعد المتابعة" : "Follow-up date"} *</span>
            <input type="date" className={field} value={v.nextDate} onChange={(e) => setV({ ...v, nextDate: e.target.value })} />
          </label>
          <div className="flex items-end">
            <button type="button" disabled={saving} onClick={() => void save()} className="min-h-10 w-full rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {saving ? (ar ? "جارٍ الحفظ…" : "Saving…") : (ar ? "حفظ المتابعة" : "Save follow-up")}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

type FuTab = "overdue" | "today" | "week";
const FU_TABS: { key: FuTab; en: string; ar: string }[] = [
  { key: "overdue", en: "Overdue", ar: "متأخر" },
  { key: "today", en: "Today", ar: "اليوم" },
  { key: "week", en: "Next 7 days", ar: "خلال 7 أيام" },
];
/** No due date is not overdue; it stays out of the three tabs. */
function fuTabOf(days: number | null): FuTab | null {
  if (days === null) return null;
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return days <= 7 ? "week" : null;
}

function monthStart() { return `${riyadhDay().slice(0, 7)}-01`; }
function yearStart() { return `${riyadhDay().slice(0, 4)}-01-01`; }

/** "—" when nothing has a value, never SAR 0 — missing is not zero. */
const moneyOrDash = (s: ValueSum, lang: Lang) => totalOrDash(s, (n) => formatCurrency(n, lang, "SAR"));
/** The total plus "N no value recorded" when it leaves rows out. */
const moneyText = (s: ValueSum, lang: Lang) => [moneyOrDash(s, lang), unvaluedLabel(s.unvalued, lang)].filter(Boolean).join(" · ");
const tenderSum = (rows: Array<{ estimated_project_value?: number | null }>) => sumRecorded(rows, (r) => r.estimated_project_value);

// Phase 1 — canonical stage.
//
// These four lists used to filter on the legacy `stage` column server-side
// (`.eq("stage","won")` / `.not("stage","in","(won,lost,archived)")`), while
// Command Center, Reports and the Opportunities list had already moved to
// `sales_stage`. My Workspace and the management views therefore disagreed
// about the same deal — a verbal award reads `verbally_awarded` in
// `sales_stage` but still sits under `quotation` in `stage`.
//
// The filter cannot simply be swapped to `.eq("sales_stage","won")`
// server-side: `sales_stage` is nullable, and rows created before it existed
// carry only the legacy value. resolveCanonicalStage() encodes that fallback
// (legacy is authoritative for won/lost, inferred otherwise), so filtering
// runs through it in the client — the same approach opportunities.index.tsx
// already uses. Volume is bounded: every one of these queries is scoped to a
// single owner.
type StageBearing = { sales_stage?: string | null; stage?: string | null };
const isCanonicallyWon = (o: StageBearing) => resolveCanonicalStage(o).stage === "won";
const isCanonicallyActive = (o: StageBearing) =>
  (CANONICAL_ACTIVE_STAGES as readonly string[]).includes(resolveCanonicalStage(o).stage ?? "");

const STAGE_ACTION: Record<string, { en: string; ar: string }> = {
  jih: { en: "Complete proposal / negotiation to reach BAFO", ar: "إتمام العرض أو التفاوض للوصول إلى BAFO" },
  jih_bafo: { en: "Finalize discount and obtain official award confirmation", ar: "إتمام الخصم والحصول على تأكيد الترسية الرسمي" },
  verbally_awarded: { en: "Obtain LOA / LOI / PO or official award document", ar: "الحصول على خطاب الترسية أو أمر الشراء" },
  contract_received: { en: "Review contract and resolve all commercial points", ar: "مراجعة العقد وحل جميع النقاط التجارية" },
  contract_signed: { en: "Complete handover and register as Awarded", ar: "إتمام التسليم وتسجيل الفرصة رسمياً" },
  won: { en: "Lock final awarded value and preserve award document", ar: "تأكيد القيمة النهائية وحفظ وثيقة الترسية" },
  rfq_received: { en: "Qualify opportunity and determine type (JIH or Tender)", ar: "تأهيل الفرصة وتحديد النوع" },
  under_negotiation: { en: "Close commercial negotiation and advance toward award", ar: "إغلاق التفاوض والمضي نحو الترسية" },
  tender_under_process: { en: "Confirm main contract result; consider JIH conversion", ar: "تأكيد نتيجة المناقصة والنظر في التحويل" },
  tender_bafo: { en: "Submit Tender BAFO and monitor main contract result", ar: "تقديم BAFO المناقصة ومتابعة نتيجة العقد الرئيسي" },
};


// ─── Submission status ────────────────────────────────────────────────────────
// Faisal, 2026-08-06: "it's urgent quotation submission ... I need to see the
// status of this thing on here, so I can follow up." The column that used to be
// headed "Status" showed days-remaining — that is urgency, not status, and it
// told him nothing about whether the quotation had actually gone out.
//
// Derived rather than stored: a quotation exists and has been submitted, or it
// is being prepared, or nothing has started. Three states is what a rep needs to
// decide whether to chase.
type UrgentRfqRow = {
  status?: string | null;
  quotations?: { status: string | null }[] | null;
};

export function submissionStatusKey(r: UrgentRfqRow): "sub_status_submitted" | "sub_status_in_progress" | "sub_status_not_started" {
  const quotes = r.quotations ?? [];
  if (quotes.some((q) => q.status && !["draft", "under_internal_review"].includes(q.status))) {
    return "sub_status_submitted";
  }
  if (quotes.length > 0) return "sub_status_in_progress";
  return "sub_status_not_started";
}

export function submissionTone(r: UrgentRfqRow): "positive" | "attention" | "muted" {
  const key = submissionStatusKey(r);
  if (key === "sub_status_submitted") return "positive";
  if (key === "sub_status_in_progress") return "attention";
  return "muted";
}

// ─── Pipeline diagram constants ──────────────────────────────────────────────

const STAGE_BOX_W = 108;
const ARROW_W = 22;

const PIPELINE_STAGES: Array<{
  key: string;
  label: { en: string; ar: string };
  isGoal?: boolean;
  note?: { en: string; ar: string };
}> = [
  { key: "tender",           label: { en: "Tender",                          ar: "مناقصة"                     } },
  { key: "tender_bafo",      label: { en: "Tender BAFO",                     ar: "BAFO مناقصة"                } },
  { key: "jih",              label: { en: "JIH",                             ar: "JIH"                        } },
  { key: "jih_bafo",         label: { en: "JIH BAFO",                        ar: "BAFO JIH"                   },
    note: { en: "Finalize discount & secure award confirmation", ar: "إتمام الخصم والحصول على تأكيد الترسية" } },
  { key: "verbally_awarded", label: { en: "Verbally Awarded",                ar: "ترسية شفهية"                },
    note: { en: "Get contractor LOA or SCA",                    ar: "الحصول على خطاب الترسية من المقاول"    } },
  { key: "contract_received",label: { en: "Contract Received / Final Neg.",  ar: "استلام العقد / التفاوض"     },
    note: { en: "Review, send comments & get final confirmation", ar: "مراجعة العقد وإرسال التعليقات والحصول على التأكيد النهائي" } },
  { key: "contract_signed",  label: { en: "Contract Signed",                 ar: "توقيع العقد"                } },
  { key: "won",              label: { en: "Awarded",                         ar: "ترسية نهائية"               }, isGoal: true },
];

// ─── Role router ─────────────────────────────────────────────────────────────

function WorkspacePage() {
  const { user, roles } = useAuth();
  const uid = user?.id ?? "";
  // "What needs you today" sits at the BOTTOM, asked for on 2026-09-02:
  // "the what-needs-your-day box should be at the bottom of the page", and
  // "move the notifications down — it should not scroll up and down".
  //
  // Phase 4 put it first on the reasoning that every role opens on the same
  // question. In use it did the opposite: the numbers people came for were
  // below the fold, so the day started by scrolling PAST the list and then
  // back up to it. Reading the figures first and ending on the list of things
  // to do is the order the people using it asked for, and it is also the one
  // that leaves them looking at the actions when they stop reading.
  return (
    <>
      <div className="mx-auto max-w-7xl"><MyDayTabs /></div>
      {/* Daily 10 first: the calls for today come before the figures (spec 2026-12-15). */}
      <TargetDailyPanel />
      <InboxSuggestionsPanel />
      {isSalesperson(roles) ? (
        <SalespersonDashboard uid={uid} user={user} />
      ) : (
        <ExistingWorkspaceContent uid={uid} user={user} />
      )}
      <MyDayPanel />
      <TeamDayPanel />
      <DailyAssistantPanel />
      <TodayPanel uid={uid} />
    </>
  );
}

// ─── Salesperson Dashboard ────────────────────────────────────────────────────

function SalespersonDashboard({ uid, user }: { uid: string; user: any }) {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const { data: teamForMap = [] } = useQuery({ queryKey: ["team-members-min"], queryFn: listTeamMembers });
  const teamMap = useMemo(
    () => new Map((teamForMap as any[]).map((m) => [m.id, m.full_name || m.email || "—"])),
    [teamForMap],
  );
  const navigate = useNavigate();
  const today = riyadhDay();

  // Dialog state
  const [logOpen, setLogOpen] = useState(false);
  const [completeFor, setCompleteFor] = useState<{ id: string; oppId: string } | null>(null);
  const [fuTab, setFuTab] = useState<FuTab>("today");
  const [rescheduleFor, setRescheduleFor] = useState<{ id: string; oppId: string; currentDate: string } | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftContent, setDraftContent] = useState("");
  const [draftFuId, setDraftFuId] = useState<string | null>(null);
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());

  function toggleStage(key: string) {
    setExpandedStages(prev => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); return next; }
      if (next.size >= 2) { const first = next.values().next().value; if (first) next.delete(first); }
      next.add(key); return next;
    });
  }

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: profile } = useQuery({
    queryKey: ["ws-profile", uid], enabled: !!uid,
    queryFn: async () => (await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle()).data,
  });

  const { data: annualTarget } = useQuery({
    queryKey: ["ws-annual-target", uid], enabled: !!uid,
    queryFn: async () => {
      const annYear = yearStart();
      const ann = await supabase.from("sales_targets").select("*").eq("user_id", uid).eq("period_type", "annual").eq("period_start", annYear).maybeSingle();
      if (ann.data) return ann.data;
      const mon = await supabase.from("sales_targets").select("*").eq("user_id", uid).eq("period_type", "monthly").eq("period_start", monthStart()).maybeSingle();
      return mon.data ?? null;
    },
  });

  const { data: allAwardedOpps = [], isLoading: loadingAwarded } = useQuery({
    queryKey: ["ws-awarded-full", uid], enabled: !!uid,
    queryFn: async () => ((await supabase.from("opportunities").select("id, project_name, client, main_contractor, estimated_value_max, contract_value, quotation_value, currency, updated_at, won_at, sales_stage, stage").eq("owner_id", uid).order("updated_at", { ascending: false })).data ?? []).filter(isCanonicallyWon),
  });

  const { data: stageOpps = [] } = useQuery({
    queryKey: ["ws-stage-opps", uid], enabled: !!uid,
    queryFn: async () => (await supabase.from("opportunities").select("id, project_name, client, main_contractor, sales_stage, estimated_value_max, contract_value, currency, verbal_award_date, expected_contract_date, contract_received_date, contract_reference_number, last_activity_at, next_action, updated_at").eq("owner_id", uid).in("sales_stage", ["verbally_awarded", "contract_received", "contract_signed"]).order("updated_at", { ascending: false })).data ?? [],
  });

  const { data: jihPipeline = [] } = useQuery({
    queryKey: ["ws-jih-pipeline", uid], enabled: !!uid,
    queryFn: async () => (await supabase.from("opportunities").select("id, project_name, main_contractor, stage, sales_stage, estimated_value_max, quotation_value, contract_value, currency, win_confidence, last_activity_at").eq("owner_id", uid).in("sales_stage", ["jih", "jih_bafo", "verbally_awarded", "contract_received", "contract_signed"]).order("updated_at", { ascending: false })).data ?? [],
  });

  const { data: activeTenders = [] } = useQuery({
    queryKey: ["ws-tenders-full", uid], enabled: !!uid,
    queryFn: async () => (await supabase.from("tenders").select("id, tender_name, tender_stage, estimated_project_value, expected_award_date, created_at").eq("tender_owner_id", uid).not("tender_stage", "in", "(converted_to_jih,tender_lost_or_archived)").order("expected_award_date", { ascending: true })).data ?? [],
  });

  const { data: urgentFUs = [] } = useQuery({
    queryKey: ["ws-urgent-fus", uid], enabled: !!uid,
    queryFn: async () => (await supabase.from("follow_ups").select("id, due_date, status, channel, notes, opportunity_id, opportunities(id, project_name, sales_stage, estimated_value_max, currency, main_contractor, last_activity_at, next_action), companies(id, name)").eq("owner_id", uid).neq("status", "completed").neq("status", "cancelled").order("due_date", { ascending: true }).limit(300)).data ?? [],
  });

  const { data: urgentRfqs = [] } = useQuery({
    queryKey: ["ws-urgent-rfqs", uid], enabled: !!uid,
    queryFn: async () => {
            // Spec §16 wants project name and client on this table, not just a code —
      // and the row has to open the record (§9 "Open full opportunity"). Pull
      // opportunity_id so the row knows where to navigate, plus the related
      // project/company names so the user recognises the deal at a glance.
      const result = await supabase.from("rfqs").select("id, rfq_number, response_due_date, estimated_value, status, opportunity_id, projects(name), companies(name)").eq("sales_owner_id", uid).eq("status", "open").not("response_due_date", "is", null).lte("response_due_date", addDays(riyadhDay(), 7)).order("response_due_date", { ascending: true });
      if (result.error) throw result.error;
      const rows = result.data ?? [];
      const ids = [...new Set(rows.map(r => r.opportunity_id).filter((id): id is string => !!id))];
      const latest = new Map<string, string>();
      if (ids.length) {
        const quotes = await supabase.from("quotations").select("related_opportunity_id, status, created_at").in("related_opportunity_id", ids).order("created_at", { ascending: false });
        if (quotes.error) throw quotes.error;
        for (const quote of quotes.data ?? []) if (!latest.has(quote.related_opportunity_id)) latest.set(quote.related_opportunity_id, quote.status);
      }
      return rows.map(r => ({ ...r, latest_quotation_status: r.opportunity_id ? latest.get(r.opportunity_id) : undefined }));
    },
  });

  const { data: oldTenders = [] } = useQuery({
    queryKey: ["ws-tender-90d", uid], enabled: !!uid,
    queryFn: async () => {
      const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 90);
      return (await supabase.from("tenders").select("id, tender_name, tender_stage, estimated_project_value, created_at, expected_award_date").eq("tender_owner_id", uid).not("tender_stage", "in", "(converted_to_jih,tender_lost_or_archived)").lte("created_at", cutoff.toISOString()).order("created_at", { ascending: true })).data ?? [];
    },
  });

  const { data: myOpps = [] } = useQuery({
    queryKey: ["ws-myopps-min", uid], enabled: !!uid,
    queryFn: async () => ((await supabase.from("opportunities").select("id, project_name, stage, sales_stage").eq("owner_id", uid).order("project_name")).data ?? []).filter(isCanonicallyActive),
  });

  // ── Derived ───────────────────────────────────────────────────────────────

  const displayName = (profile as any)?.full_name ?? user?.email?.split("@")[0] ?? "—";
  const tgt = annualTarget;
  const awardPeriod = tgt?.period_type === "monthly" ? thisMonth(riyadhDay()) : yearToDate(riyadhDay());
  const awardedOpps = allAwardedOpps.filter(o => inPeriod(wonDate(o), awardPeriod));
  const undatedAwards = allAwardedOpps.filter(o => !wonDate(o)).length;

  const salesTarget = tgt ? Number(tgt.sales_target) : 0;
  const awardedValue = computeAwardedTotal(awardedOpps as any[]);
  const achievementPct = targetAchievementPct(awardedValue, salesTarget);
  const remainingTarget = computeRemainingTarget(awardedValue, salesTarget);
  const jihValue = computeJihPipelineTotal(jihPipeline as any[]);
  const tenderValue = computeTenderPipelineTotal(activeTenders as any[]);
  const totalPipeline = jihValue + tenderValue;
  const jihSharePct = totalPipeline > 0 ? Math.round((jihValue / totalPipeline) * 100) : 0;
  const awardedSum = sumOpportunityValue(awardedOpps as never);
  const jihSum = sumOpportunityValue(jihPipeline as never);
  const tenderTotals = tenderSum(activeTenders as never);
  const awardPeriodLabel = tgt?.period_type === "monthly"
    ? (lang === "ar" ? `شهر ${awardPeriod.from.slice(0, 7)}` : `Month ${awardPeriod.from.slice(0, 7)}`)
    : (lang === "ar" ? `سنة ${awardPeriod.from.slice(0, 4)}` : `Year ${awardPeriod.from.slice(0, 4)}`);
  const verballyAwardedOpps = (stageOpps as any[]).filter(o => o.sales_stage === "verbally_awarded");
  const contractOpps = (stageOpps as any[]).filter(o => o.sales_stage === "contract_received" || o.sales_stage === "contract_signed");

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleDraftFollowUp(followUpId: string, opportunityId: string, channel: string | null) {
    setDraftFuId(followUpId); setDraftLoading(true);
    try {
      const result = await runAiAgent({
        agent: "smart_followup_draft",
        entityType: "opportunities",
        entityId: opportunityId,
        input: { follow_up_id: followUpId, language: lang, channel: normalizeFollowUpChannel(channel) },
      });
      if (!result.ok) throw new Error(result.message);
      const draft = result.result?.message ?? JSON.stringify(result.result ?? {}, null, 2);
      setDraftContent(typeof draft === "string" ? draft : JSON.stringify(draft, null, 2));
      setDraftOpen(true);
    } catch (e: any) { toast.error((lang === "ar" ? "تعذّر إنشاء المسودة: " : "Draft failed: ") + e.message); }
    finally { setDraftLoading(false); setDraftFuId(null); }
  }

  if (loadingAwarded && !awardedOpps.length) return <SkeletonChart kpis={4} charts={3} />;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1 — Main Dashboard
      ═══════════════════════════════════════════════════════════════ */}
      <section className="space-y-4">

        {/* Header: Hi [Name] + New RFQ */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-muted-foreground">{lang === "ar" ? "الصفحة الرئيسية" : "Main Page"} · {new Date().toLocaleDateString(localeFor(lang), { weekday: "long", month: "long", day: "numeric" })}</div>
            <div className="text-[22px] font-bold text-foreground">{lang === "ar" ? `مرحباً، ${displayName}` : `Hi, ${displayName}`}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/lead-tender-inbox"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-amber/90 px-4 text-sm font-semibold text-black transition-colors hover:bg-amber focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <Plus className="h-3.5 w-3.5" /> {t("ibx_new_item")}
            </Link>
            <button
              onClick={() => setLogOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <Sparkles className="h-3.5 w-3.5" /> {t("ws_log_activity")}
            </button>
          </div>
        </div>

        {/* Row 3: Urgent Follow-ups + Urgent Quotation Submissions */}
        <div className="grid gap-4 lg:grid-cols-2">

          {/* Follow-ups: Overdue · Today · Next 7 days (Omar's review, 2026-11-18). */}
          <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden lg:col-span-2">
            <div className="border-b border-border/40 px-4 py-3">
              <div className="text-base font-semibold text-foreground">{lang === "ar" ? "متابعاتي" : "My follow-ups"}</div>
              <div role="tablist" className="mt-2 flex flex-wrap gap-2">
                {FU_TABS.map((tb) => {
                  const n = (urgentFUs as any[]).filter((f) => fuTabOf(daysUntil(f.due_date)) === tb.key).length;
                  return (
                    <button key={tb.key} type="button" role="tab" aria-selected={fuTab === tb.key} onClick={() => setFuTab(tb.key)}
                      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium ${fuTab === tb.key ? "border-primary bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground hover:text-foreground"}`}>
                      {lang === "ar" ? tb.ar : tb.en}
                      <span className={`num rounded-full px-1.5 text-xs ${tb.key === "overdue" && n > 0 ? "bg-destructive/15 text-destructive-on-tint" : "bg-muted"}`} data-tabular="true">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {(urgentFUs as any[]).filter((f) => fuTabOf(daysUntil(f.due_date)) === fuTab).length === 0 ? (
              <div className="px-4 py-8"><EmptyState message={lang === "ar" ? "لا متابعات عاجلة" : "No urgent follow-ups"} compact /></div>
            ) : (
              // Image 10: one card per follow-up, completed in place.
              <div className="grid gap-3 p-3">
                {(urgentFUs as any[]).filter((f) => fuTabOf(daysUntil(f.due_date)) === fuTab).slice(0, 25).map((f) => (
                  <FollowUpCard
                    key={f.id}
                    f={f}
                    lang={lang}
                    onDone={() => qc.invalidateQueries({ queryKey: ["ws-urgent-fus", uid] })}
                    onReschedule={() => setRescheduleFor({ id: f.id, oppId: f.opportunity_id, currentDate: f.due_date ?? "" })}
                    onDraft={f.opportunity_id ? () => handleDraftFollowUp(f.id, f.opportunity_id, f.channel) : undefined}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Urgent Quotation Submissions table */}
          <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden">
            <div className="border-b border-border/40 px-4 py-3">
              <div className="text-base font-semibold text-foreground">{lang === "ar" ? "تقديمات عروض أسعار عاجلة" : "Urgent Quotation Submissions"}</div>
              <div className="text-xs text-muted-foreground">{lang === "ar" ? "المتأخر والمستحق خلال 7 أيام" : "Overdue and due within 7 days"}</div>
            </div>
            {(urgentRfqs as any[]).length === 0 ? (
              <div className="px-4 py-8"><EmptyState message={lang === "ar" ? "لا تقديمات عاجلة هذا الأسبوع" : "No urgent submissions this week"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "تقديمات عروض أسعار عاجلة" : "Urgent quotation submissions"}</TableCaption>
                <TableHeader>
                  <TableRow>
                    {/* Header said "رقم الطلب" in Arabic and "Project Name" in
                        English while the cell showed neither reliably — it fell
                        back to a raw UUID fragment. Split into the two columns
                        spec §16 actually asks for. */}
                    <TableHead>{lang === "ar" ? "رقم الطلب" : "RFQ No."}</TableHead>
                    <TableHead>{lang === "ar" ? "المشروع / العميل" : "Project / Client"}</TableHead>
                    <TableHead>{lang === "ar" ? "الموعد النهائي" : "Deadline"}</TableHead>
                    <TableHead>{lang === "ar" ? "أحدث عرض للفرصة" : "Latest opportunity quotation"}</TableHead>
                    <TableHead>{lang === "ar" ? "الإلحاح" : "Urgency"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(urgentRfqs as any[]).map(r => {
                    const days = daysUntil(r.response_due_date);
                    // The row used to be inert — it had a hover highlight, so it
                    // looked clickable, and did nothing (field report 2026-08-05).
                    // Spec §9/§16 require it to open the record. An RFQ that has
                    // been converted has an opportunity to open; one that has not
                    // still lives on the RFQ & JIH board.
                    const projectLabel = r.projects?.name ?? r.companies?.name ?? null;
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium text-foreground">
                          {r.opportunity_id ? (
                            <Link to="/opportunities/$id" params={{ id: r.opportunity_id }} className="text-foreground hover:underline">
                              {r.rfq_number || (lang === "ar" ? "بلا رقم" : "No number")}
                            </Link>
                          ) : (
                            <Link to="/quotations" search={{ tab: "rfq_jih" }} className="text-foreground hover:underline">
                              {r.rfq_number || (lang === "ar" ? "بلا رقم" : "No number")}
                            </Link>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{projectLabel ?? "—"}</TableCell>
                        <TableCell className="num text-muted-foreground">{r.response_due_date || "—"}</TableCell>
                        <TableCell>{r.latest_quotation_status ? humanize(r.latest_quotation_status) : (lang === "ar" ? "لا عرض مرتبط" : "No linked quotation")}</TableCell>
                        <TableCell><StatusPill tone={urgencyTone(days)}>{urgencyLabel(days, lang)}</StatusPill></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
        {undatedAwards > 0 ? <p className="rounded-md border border-amber/40 p-3 text-sm" role="status">{lang === "ar" ? `${undatedAwards} ترسية بلا تاريخ؛ مستبعدة من مقارنة الهدف لهذه الفترة.` : `${undatedAwards} awards have no date and are excluded from this period's target comparison.`}</p> : null}
        {/* Row 1: Circular gauge + Target KPIs */}
        <div className="rounded-xl border border-border/60 bg-surface/40 p-5">
          <div className="flex flex-wrap items-center gap-6">
            {/* Donut chart */}
            <TargetDonut
              salesTarget={salesTarget}
              awardedValue={awardedValue}
              jihValue={jihValue}
              lang={lang}
              achievementPct={achievementPct}
            />
            {/* KPI boxes right of gauge */}
            <div className="flex flex-1 flex-col gap-4">
              <div className="flex flex-wrap gap-4">
                <TargetKpiBox
                  label={lang === "ar" ? "المبلغ المستهدف" : "Target Amount"}
                  value={salesTarget > 0 ? formatCurrency(salesTarget, lang, "SAR") : "—"}
                  sub={tgt?.period_type === "annual" ? (lang === "ar" ? "هدف سنوي" : "Annual target") : (lang === "ar" ? "هدف شهري" : "Monthly target")}
                  definition={kpiDefinition("target", lang)}
                  period={awardPeriodLabel}
                />
                <TargetKpiBox
                  label={lang === "ar" ? "ترسيات رسمية" : "Awarded Contracts"}
                  value={moneyOrDash(awardedSum, lang)}
                  sub={[`${awardedOpps.length} ${lang === "ar" ? "مشروع" : "projects"}`, unvaluedLabel(awardedSum.unvalued, lang)].filter(Boolean).join(" · ")}
                  tone="positive"
                  definition={kpiDefinition("won_value", lang)}
                  period={awardPeriodLabel}
                />
                {remainingTarget !== null && (
                  <TargetKpiBox
                    label={lang === "ar" ? "المتبقي من الهدف" : "Remaining Target"}
                    value={formatCurrency(remainingTarget, lang, "SAR")}
                    tone={remainingTarget < salesTarget * 0.3 ? "positive" : "attention"}
                    definition={kpiDefinition("target_gap", lang)}
                    period={awardPeriodLabel}
                  />
                )}
              </div>
              {/* Chart legend */}
              {salesTarget > 0 && (
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-won" />
                    {lang === "ar" ? "ترسيات رسمية" : "Awarded"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber" />
                    {lang === "ar" ? "JIH في الإنجاز" : "JIH Pipeline"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-structural/60" />
                    {lang === "ar" ? "فجوة الهدف" : "Target Gap"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Nav links + Summary of Leads */}
        <div className="grid gap-4 lg:grid-cols-2">

          {/* Navigation links panel */}
          <div className="rounded-xl border border-border/60 bg-surface/40 p-4 space-y-2">
            <StageDashLink
              label={lang === "ar" ? "عرض الترسيات الرسمية" : "View Awarded Contracts"}
              count={awardedOpps.length}
              to="/opportunities"
              search={{ stage: "won", owner: uid, view: "table", from: awardPeriod.from, to: awardPeriod.to }}
              tone="positive"
            />
            <StageDashLink
              label={lang === "ar" ? "عرض العقود المستلمة والموقعة" : "View Received & Signed Contracts"}
              count={contractOpps.length}
              to="/opportunities"
              search={{ stage: "contract_received,contract_signed", owner: uid, view: "table" }}
              tone="attention"
            />
            <StageDashLink
              label={lang === "ar" ? "عرض الترسيات الشفهية" : "View Verbally Awarded"}
              count={verballyAwardedOpps.length}
              to="/opportunities"
              search={{ stage: "verbally_awarded", owner: uid, view: "table" }}
              tone="neutral"
            />
          </div>

          {/* Summary of Leads panel */}
          <div className="rounded-xl border border-border/60 bg-surface/40 p-4">
            <div className="text-xs font-medium tracking-[0.02em] text-muted-foreground mb-4">
              {lang === "ar" ? "ملخص الفرص" : "Summary of Leads"}
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">{lang === "ar" ? "إجمالي JIH" : "Total JIH"}</div>
                  <div className="text-xs text-muted-foreground">{jihPipeline.length} {lang === "ar" ? "فرصة" : "opportunities"}</div>
                </div>
                <span className="num text-lg font-bold text-amber-light">{moneyText(jihSum, lang)}</span>
              </div>
              <div className="h-px bg-border/30" />
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">{lang === "ar" ? "إجمالي المناقصات" : "Total Tenders"}</div>
                  <div className="text-xs text-muted-foreground">{activeTenders.length} {lang === "ar" ? "مناقصة" : "tenders"}</div>
                </div>
                <span className="num text-lg font-bold text-foreground">{moneyText(tenderTotals, lang)}</span>
              </div>
            </div>
          </div>
        </div>

      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3 — Stage Details (3 side-by-side panels)
      ═══════════════════════════════════════════════════════════════ */}
      <section className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-3">

          {/* Panel A — Awarded Projects */}
          <div className="rounded-xl border border-won-border bg-won-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-won-border/60 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-won">{lang === "ar" ? "الترسيات الرسمية" : "Awarded Projects"}</div>
                <div className="text-xs text-muted-foreground">{moneyText(awardedSum, lang)}</div>
              </div>
              <span className="rounded-full bg-won-surface/80 px-2 py-0.5 text-xs num text-won">{awardedOpps.length}</span>
            </div>
            {(awardedOpps as any[]).length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا ترسيات في الفترة المحددة" : "No awarded contracts in this period"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "الترسيات الرسمية" : "Awarded projects"}</TableCaption>
                <TableHeader>
                  <TableRow className="border-won-border/40">
                    <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                    <TableHead className="text-end">{lang === "ar" ? "القيمة" : "Value"}</TableHead>
                    <TableHead>{lang === "ar" ? "الحالة" : "Status"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(awardedOpps as any[]).slice(0, 6).map(o => (
                    <TableRow key={o.id} className="border-won-border/40 hover:bg-won-surface">
                      <TableCell>
                        <Link to="/opportunities/$id" params={{ id: o.id }} className="block max-w-[120px] truncate font-medium text-foreground hover:underline">{o.project_name}</Link>
                        {o.main_contractor ? <span className="block max-w-[120px] truncate text-2xs text-muted-foreground">{o.main_contractor}</span> : null}
                      </TableCell>
                      <TableCell className="text-end num text-won">{formatCurrency(opportunityValue(o as never), lang, o.currency || "SAR")}</TableCell>
                      <TableCell><StatusPill tone="positive">{lang === "ar" ? "رسمي" : "Won"}</StatusPill></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Panel B — Final Negotiation */}
          <div className="rounded-xl border border-amber/20 bg-amber/5 overflow-hidden">
            <div className="flex items-center justify-between border-b border-amber/15 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-amber-light">{lang === "ar" ? "التفاوض النهائي" : "Final Negotiation"}</div>
                <div className="text-xs text-muted-foreground">{moneyText(sumOpportunityValue(contractOpps as never), lang)}</div>
              </div>
              <span className="rounded-full bg-amber/15 px-2 py-0.5 text-xs num text-amber-light">{contractOpps.length}</span>
            </div>
            {contractOpps.length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا عقود بانتظار المراجعة" : "No contracts pending"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "التفاوض النهائي" : "Final negotiation"}</TableCaption>
                <TableHeader>
                  <TableRow className="border-amber/10">
                    <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                    <TableHead className="text-end">{lang === "ar" ? "القيمة" : "Value"}</TableHead>
                    <TableHead>{lang === "ar" ? "المرحلة" : "Current Status"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contractOpps.slice(0, 6).map((o: any) => (
                    <TableRow key={o.id} className="border-amber/10 hover:bg-amber/5">
                      <TableCell>
                        <Link to="/opportunities/$id" params={{ id: o.id }} className="block max-w-[120px] truncate font-medium text-foreground hover:underline">{o.project_name}</Link>
                        {o.main_contractor ? <span className="block max-w-[120px] truncate text-2xs text-muted-foreground">{o.main_contractor}</span> : null}
                      </TableCell>
                      <TableCell className="text-end num">{formatCurrency(opportunityValue(o as never), lang, o.currency || "SAR")}</TableCell>
                      <TableCell><StatusPill tone="attention">{t(`sstage_${o.sales_stage}` as never)}</StatusPill></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Panel C — Verbally Awarded */}
          <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-foreground">{lang === "ar" ? "ترسية شفهية" : "Verbally Awarded"}</div>
                <div className="text-xs text-muted-foreground">{moneyText(sumOpportunityValue(verballyAwardedOpps as never), lang)}</div>
              </div>
              <span className="rounded-full bg-surface-2/60 px-2 py-0.5 text-xs num text-foreground">{verballyAwardedOpps.length}</span>
            </div>
            {verballyAwardedOpps.length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا ترسيات شفهية" : "No verbal awards"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "ترسية شفهية" : "Verbally awarded"}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                    <TableHead className="text-end">{lang === "ar" ? "القيمة" : "Value"}</TableHead>
                    <TableHead>{lang === "ar" ? "أيام انتظار" : "Waiting"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {verballyAwardedOpps.slice(0, 6).map((o: any) => {
                    const waitDays = daysSince(o.verbal_award_date);
                    return (
                      <TableRow key={o.id}>
                        <TableCell>
                          <Link to="/opportunities/$id" params={{ id: o.id }} className="block max-w-[120px] truncate font-medium text-foreground hover:underline">{o.project_name}</Link>
                        {o.main_contractor ? <span className="block max-w-[120px] truncate text-2xs text-muted-foreground">{o.main_contractor}</span> : null}
                        </TableCell>
                        <TableCell className="text-end num">{formatCurrency(o.estimated_value_max, lang, o.currency || "SAR")}</TableCell>
                        <TableCell>
                          {waitDays !== null
                            ? <StatusPill tone={waitDays > 30 ? "danger" : waitDays > 14 ? "attention" : "neutral"}>{waitDays}{lang === "ar" ? "ي" : "d"}</StatusPill>
                            : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        {/* View All CTA buttons */}
        <div className="flex items-center justify-center gap-3 pt-1">
          <Link
            to="/opportunities"
            search={{}}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-amber/40 bg-amber/5 px-5 text-sm font-medium text-amber-light transition-colors hover:bg-amber/10"
          >
            {lang === "ar" ? "عرض كل الفرص (JIH)" : "View All JIH"} <ChevronRight className="rtl:rotate-180 h-3.5 w-3.5" />
          </Link>
          <Link
            to="/tenders"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-5 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
          >
            {lang === "ar" ? "عرض كل المناقصات" : "View All Tenders"} <ChevronRight className="rtl:rotate-180 h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* 90-day tenders alert (conditional) */}
      {(oldTenders as any[]).length > 0 && (
        <section className="rounded-xl border border-amber/25 bg-amber/5 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-light" />
            <div className="min-w-0 flex-1">
              <div className="text-base font-semibold text-amber-light">
                {oldTenders.length} {lang === "ar" ? "مناقصة تجاوزت 90 يومًا دون مراجعة" : "tenders older than 90 days without review"}
              </div>
              <p className="mt-0.5 text-sm text-amber-light">
                {lang === "ar" ? "يرجى تأكيد نتيجة المناقصة واتخاذ أحد الإجراءات: تحويل إلى JIH، وضع علامة خاملة، أو إغلاق." : "Confirm the main contract result and take action: convert to JIH, mark dormant, or close."}
              </p>
              <Link to="/tenders" className="mt-2 inline-flex items-center gap-1 text-sm text-amber-light hover:underline">
                {lang === "ar" ? "مراجعة المناقصات" : "Review Tenders"} <ChevronRight className="rtl:rotate-180 h-3 w-3" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── Dialogs ─────────────────────────────────────────────────────────── */}

      <ActionDialog open={logOpen} onOpenChange={setLogOpen} title={t("ws_log_activity")} submitLabel={t("crm_add")}
        fields={[
          { key: "type", type: "select", label: t("crm_filter_all_types"), required: true, defaultValue: "call", options: ACTIVITY_TYPES.map(a => ({ value: a, label: t(`activity_type_${a}` as never) })) },
          { key: "opportunityId", type: "select", label: t("crm_linked_opportunities"), options: [{ value: "", label: "—" }, ...(myOpps as any[]).map(o => ({ value: o.id, label: o.project_name }))] },
          { key: "summary", type: "text", label: t("activity_summary") },
          { key: "draftContent", type: "textarea", label: t("activity_draft_body") },
        ]}
        onSubmit={async v => {
          try { await logActivity({ type: v.type as ActivityType, opportunityId: v.opportunityId || null, summary: v.summary || undefined, draftContent: v.draftContent || undefined }); toast.success(t("crm_saved")); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <ActionDialog recordId={completeFor?.id} open={!!completeFor} onOpenChange={v => !v && setCompleteFor(null)} title={t("dialog_complete_title")} description={t("dialog_complete_desc")} submitLabel={t("action_complete")}
        fields={closeOutFields(lang)}
        onSubmit={async v => {
          try { await closeOut(lang, completeFor!, v); toast.success(t("toast_complete_ok" as never)); qc.invalidateQueries({ queryKey: ["ws-urgent-fus", uid] }); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <ActionDialog recordId={rescheduleFor?.id} open={!!rescheduleFor} onOpenChange={v => !v && setRescheduleFor(null)} title={lang === "ar" ? "إعادة جدولة المتابعة" : "Reschedule Follow-up"} submitLabel={lang === "ar" ? "إعادة الجدولة" : "Reschedule"}
        fields={[{ key: "dueDate", type: "date", label: lang === "ar" ? "التاريخ الجديد" : "New date", required: true, defaultValue: rescheduleFor?.currentDate ?? "" }, { key: "notes", type: "textarea", label: lang === "ar" ? "ملاحظات" : "Notes (optional)" }]}
        onSubmit={async v => {
          try { await rescheduleFollowUp({ followUpId: rescheduleFor!.id, opportunityId: rescheduleFor!.oppId, dueDate: v.dueDate, notes: v.notes || undefined }); toast.success(lang === "ar" ? "تمت إعادة الجدولة" : "Rescheduled"); qc.invalidateQueries({ queryKey: ["ws-urgent-fus", uid] }); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <AlertDialog open={draftOpen} onOpenChange={setDraftOpen}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>{lang === "ar" ? "مسودة المتابعة" : "Follow-up Draft"}</AlertDialogTitle>
            <AlertDialogDescription>{lang === "ar" ? "مسودة مقترحة من الذكاء الاصطناعي — راجعها قبل الإرسال." : "AI-suggested draft — review before sending."}</AlertDialogDescription>
          </AlertDialogHeader>
          <textarea value={draftContent} onChange={e => setDraftContent(e.target.value)} rows={10} className="mt-2 w-full rounded-md border border-border bg-surface/60 px-3 py-2 text-xs text-foreground focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <AlertDialogFooter>
            <AlertDialogCancel>{lang === "ar" ? "إغلاق" : "Close"}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (draftContent) navigator.clipboard.writeText(draftContent).then(() => toast.success(lang === "ar" ? "تم النسخ" : "Copied")).catch(() => {}); setDraftOpen(false); }}>{lang === "ar" ? "نسخ" : "Copy"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* RFQ Quick-Create Dialog — Steps 1 & 2 */}
    </div>
  );
}

// ─── Existing Workspace (manager / other roles) ───────────────────────────────

function ExistingWorkspaceContent({ uid, user }: { uid: string; user: any }) {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const today = riyadhDay();
  const [logOpen, setLogOpen] = useState(false);
  const [tab, setTab] = useState("today");
  const [completeFor, setCompleteFor] = useState<{ id: string; oppId: string } | null>(null);
  const [rescheduleFor, setRescheduleFor] = useState<{ id: string; oppId: string; currentDate: string } | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftContent, setDraftContent] = useState<string>("");
  const [draftFuId, setDraftFuId] = useState<string | null>(null);
  const { recent } = useRecentRecords();

  const { data, isLoading } = useQuery({
    queryKey: ["workspace", uid], enabled: !!uid,
    queryFn: async () => {
      const [target, accounts, opps, followups, tasks, activities, approvals] = await Promise.all([
        supabase.from("sales_targets").select("*").eq("user_id", uid).eq("period_start", monthStart()).maybeSingle(),
        supabase.from("companies").select("id, name, company_type, account_status").eq("account_owner_id", uid).order("updated_at", { ascending: false }),
        supabase.from("opportunities").select("id, project_name, stage, sales_stage, tier, pipeline_step, estimated_value_max, currency, owner_id").eq("owner_id", uid).order("updated_at", { ascending: false }),
        supabase.from("follow_ups").select("id, opportunity_id, due_date, status, channel, cadence_tier, notes, companies(id, name), opportunities(sales_stage, stage)").eq("owner_id", uid).neq("status", "completed").order("due_date", { ascending: true }),
        supabase.from("tasks").select("id, title, due_date, status").eq("owner_id", uid).neq("status", "done").order("due_date", { ascending: true }),
        supabase.from("activities").select("id, activity_type, summary, occurred_at, related_opportunity_id").eq("owner_id", uid).order("occurred_at", { ascending: false }).limit(12),
        supabase.from("approvals").select("*").eq("status", "pending"),
      ]);
      return { target: target.data, accounts: accounts.data ?? [], opps: opps.data ?? [], followups: followups.data ?? [], tasks: tasks.data ?? [], activities: activities.data ?? [], approvals: approvals.data ?? [] };
    },
  });

  const { data: myOpps = [] } = useQuery({ queryKey: ["ws-opps-min", uid], enabled: !!uid, queryFn: async () => (await supabase.from("opportunities").select("id, project_name").eq("owner_id", uid).order("project_name")).data ?? [] });
  const { data: recs = [] } = useQuery({ queryKey: ["ws-recs", uid], enabled: !!uid, queryFn: async () => (await supabase.from("recommendations").select("*").eq("suggested_owner_id", uid).eq("status", "pending").order("created_at", { ascending: false })).data ?? [] });
  const myOppIds = useMemo(() => (data?.opps ?? []).map((o: any) => o.id), [data]);
  const { data: flags = [] } = useQuery({ queryKey: ["ws-flags", uid, myOppIds.length], enabled: !!uid && myOppIds.length > 0, queryFn: async () => (await supabase.from("opportunity_flags").select("*").in("status", ACTIVE_FLAG_STATUSES).eq("linked_record_type", "opportunity").in("linked_record_id", myOppIds).order("created_at", { ascending: false })).data ?? [] });
  const { data: myRfqs = [] } = useQuery({ queryKey: ["ws-rfqs", uid], enabled: !!uid, queryFn: async () => (await supabase.from("rfqs").select("id, rfq_number, status, estimated_value, response_due_date").eq("sales_owner_id", uid).eq("status", "open").order("response_due_date", { ascending: true })).data ?? [] });
  const { data: myTenders = [] } = useQuery({ queryKey: ["ws-tenders", uid], enabled: !!uid, queryFn: async () => (await supabase.from("tenders").select("id, tender_name, tender_stage, tender_priority_classification, estimated_project_value, expected_award_date").eq("tender_owner_id", uid).not("tender_stage", "in", "(converted_to_jih,tender_lost_or_archived)").order("expected_award_date", { ascending: true })).data ?? [] });
  const { data: awardedOpps = [] } = useQuery({ queryKey: ["ws-awarded", uid], enabled: !!uid, queryFn: async () => ((await supabase.from("opportunities").select("id, project_name, estimated_value_max, contract_value, quotation_value, currency, sales_stage, stage, updated_at, won_at").eq("owner_id", uid).gte("won_at", yearStart()).order("won_at", { ascending: false })).data ?? []).filter(isCanonicallyWon) });
  const { data: urgentQuotations = [] } = useQuery({
    queryKey: ["ws-urgent-quotations", uid], enabled: !!uid,
    queryFn: async () => { return liveQuotes((await supabase.from("quotations").select(`id, related_opportunity_id, status, valid_until, value, currency, ${QUOTE_DEAL_STAGE}`).eq("owner_id", uid).in("status", ["approved_for_submission", "submitted", "follow_up"]).lte("valid_until", addDays(riyadhDay(), 7)).order("valid_until", { ascending: true })).data); },
  });
  const { data: jihOpps = [] } = useQuery({ queryKey: ["ws-jih", uid], enabled: !!uid, queryFn: async () => (await supabase.from("opportunities").select("id, project_name, stage, sales_stage, estimated_value_max, quotation_value, contract_value, currency, win_confidence").eq("owner_id", uid).in("sales_stage", ["jih", "jih_bafo", "verbally_awarded", "contract_received", "contract_signed"]).order("updated_at", { ascending: false })).data ?? [] });

  if (isLoading || !data) return <SkeletonChart kpis={4} charts={2} />;

  const pipelineValue = sumOpportunityValue(data.opps as never).total;
  const tg = data.target;
  const salesTargetValue = tg?.sales_target ? Number(tg.sales_target) : 0;
  const awardedValue = computeAwardedTotal(awardedOpps as any[]);
  const achievementPct = targetAchievementPct(awardedValue, salesTargetValue);
  // Overdue = still to do (not completed/cancelled) on an open deal or a
  // company-level follow-up. A follow-up on a won or lost deal is not work.
  const overdueFU = data.followups.filter((f: any) =>
    f.status !== "completed" && f.status !== "cancelled" &&
    (!f.opportunity_id || (f.opportunities && isOpenDeal(f.opportunities))) &&
    (f.status === "overdue" || (f.due_date && f.due_date < today)));
  const todayFU = data.followups.filter((f: any) => f.due_date === today);
  const upcomingFU = data.followups.filter((f: any) => f.due_date && f.due_date > today);
  const overdueTasks = data.tasks.filter((tk: any) => tk.due_date && tk.due_date < today);
  const todayTasks = data.tasks.filter((tk: any) => tk.due_date === today);
  const upcomingTasks = data.tasks.filter((tk: any) => !tk.due_date || tk.due_date > today);
  const myApprovals = data.approvals.filter((a: any) => a.assigned_approver === uid || a.requested_by === uid);
  const tierAOpps = data.opps.filter((o: any) => o.tier === "A");
  const missingDataFlags = (flags as any[]).filter(f => f.flag_kind === "action_required");
  const oppName = (id: string | null) => (id ? data.opps.find((o: any) => o.id === id)?.project_name ?? "—" : "—");

  const handleDraftFollowUp = async (followUpId: string, opportunityId: string, channel: string | null) => {
    setDraftFuId(followUpId); setDraftLoading(true);
    try {
      const result = await runAiAgent({
        agent: "smart_followup_draft",
        entityType: "opportunities",
        entityId: opportunityId,
        input: { follow_up_id: followUpId, language: lang, channel: normalizeFollowUpChannel(channel) },
      });
      if (!result.ok) throw new Error(result.message);
      const draft = result.result?.message ?? JSON.stringify(result.result ?? {}, null, 2);
      setDraftContent(typeof draft === "string" ? draft : JSON.stringify(draft, null, 2));
      setDraftOpen(true);
    } catch (e: any) { toast.error((lang === "ar" ? "تعذّر إنشاء المسودة: " : "Draft failed: ") + e.message); }
    finally { setDraftLoading(false); setDraftFuId(null); }
  };

  const jihValue = computeJihPipelineTotal(jihOpps as any[]);
  const tenderValue = computeTenderPipelineTotal(myTenders as any[]);
  const salesTarget = salesTargetValue;
  const remainingTarget = computeRemainingTarget(awardedValue, salesTarget);
  const awardedSum = sumOpportunityValue(awardedOpps as never);
  const ytdLabel = lang === "ar" ? `سنة ${yearStart().slice(0, 4)}` : `Year ${yearStart().slice(0, 4)}`;
  const displayName = user?.email?.split("@")[0] ?? "—";

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">
            {lang === "ar" ? "الصفحة الرئيسية" : "Main Page"} · {new Date().toLocaleDateString(localeFor(lang), { weekday: "long", month: "long", day: "numeric" })}
          </div>
          <div className="text-[22px] font-bold text-foreground">
            {lang === "ar" ? `مرحباً، ${displayName}` : `Hi, ${displayName}`}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/lead-tender-inbox"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-amber/90 px-4 text-sm font-semibold text-black transition-colors hover:bg-amber focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <Plus className="h-3.5 w-3.5" /> {t("ibx_new_item")}
          </Link>
          <button
            onClick={() => setLogOpen(true)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <Sparkles className="h-3.5 w-3.5" /> {t("ws_log_activity")}
          </button>
        </div>
      </section>

      {/* Target card — donut + KPIs */}
      <section className="rounded-xl border border-border/60 bg-surface/40 p-5">
        <div className="flex flex-wrap items-center gap-6">
          <TargetDonut
            salesTarget={salesTarget}
            awardedValue={awardedValue}
            jihValue={jihValue}
            lang={lang}
            achievementPct={achievementPct}
          />
          <div className="flex flex-1 flex-col gap-4">
            <div className="flex flex-wrap gap-4">
              <TargetKpiBox
                label={lang === "ar" ? "المبلغ المستهدف" : "Target Amount"}
                value={salesTarget > 0 ? formatCurrency(salesTarget, lang, "SAR") : "—"}
                sub={tg?.period_type === "annual" ? (lang === "ar" ? "هدف سنوي" : "Annual target") : (lang === "ar" ? "هدف شهري" : "Monthly target")}
                definition={kpiDefinition("target", lang)}
              />
              <TargetKpiBox
                label={lang === "ar" ? "ترسيات رسمية" : "Awarded Contracts"}
                value={moneyOrDash(awardedSum, lang)}
                sub={[`${awardedOpps.length} ${lang === "ar" ? "مشروع" : "projects"}`, unvaluedLabel(awardedSum.unvalued, lang)].filter(Boolean).join(" · ")}
                tone="positive"
                definition={kpiDefinition("won_value", lang)}
                period={ytdLabel}
              />
              {remainingTarget !== null && (
                <TargetKpiBox
                  label={lang === "ar" ? "المتبقي من الهدف" : "Remaining Target"}
                  value={formatCurrency(remainingTarget, lang, "SAR")}
                  tone={remainingTarget < salesTarget * 0.3 ? "positive" : "attention"}
                  definition={kpiDefinition("target_gap", lang)}
                  period={ytdLabel}
                />
              )}
            </div>
            {salesTarget > 0 && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-won" />{lang === "ar" ? "ترسيات رسمية" : "Awarded"}</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber" />{lang === "ar" ? "JIH في الإنجاز" : "JIH Pipeline"}</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-structural/60" />{lang === "ar" ? "فجوة الهدف" : "Target Gap"}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Nav links + Summary of Leads */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-surface/40 p-4 space-y-2">
          <StageDashLink label={lang === "ar" ? "نظرة خط المبيعات" : "Pipeline Overview"} count={data.opps.length} to="/command-center" tone="neutral" />
          <StageDashLink label={lang === "ar" ? "قرارات بانتظار الموافقة" : "Pending Approvals"} count={myApprovals.length} to="/approvals" tone="attention" />
          <StageDashLink label={lang === "ar" ? "مناقصاتي النشطة" : "Active Tenders"} count={myTenders.length} to="/tenders" tone="neutral" />
          <StageDashLink label={lang === "ar" ? "بنود تتطلب إجراء" : "Action Required"} count={missingDataFlags.length} to="/opportunities" tone="neutral" />
        </div>
        <div className="rounded-xl border border-border/60 bg-surface/40 p-4">
          <div className="text-xs font-medium tracking-[0.02em] text-muted-foreground mb-4">
            {lang === "ar" ? "ملخص الفرص" : "Summary of Leads"}
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">{lang === "ar" ? "إجمالي JIH" : "Total JIH"}</div>
                <div className="text-xs text-muted-foreground">{jihOpps.length} {lang === "ar" ? "فرصة" : "opportunities"}</div>
              </div>
              <span className="num text-lg font-bold text-amber-light">{moneyText(sumOpportunityValue(jihOpps as never), lang)}</span>
            </div>
            <div className="h-px bg-border/30" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">{lang === "ar" ? "إجمالي المناقصات" : "Total Tenders"}</div>
                <div className="text-xs text-muted-foreground">{myTenders.length} {lang === "ar" ? "مناقصة" : "tenders"}</div>
              </div>
              <span className="num text-lg font-bold text-foreground">{moneyText(tenderSum(myTenders as never), lang)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Urgent Follow-ups + Urgent Quotations */}
      <div className="grid gap-4 lg:grid-cols-2">

        {/* Urgent Follow-ups */}
        <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden">
          <div className="border-b border-border/40 px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-base font-semibold text-foreground">{lang === "ar" ? "متابعات عاجلة" : "Urgent Follow Ups"}</div>
              <div className="text-xs text-muted-foreground">
                {overdueFU.length} {lang === "ar" ? "متأخرة" : "overdue"} · {[...overdueFU, ...todayFU].length} {lang === "ar" ? "إجمالي" : "total"}
              </div>
            </div>
          </div>
          {[...overdueFU, ...todayFU].length === 0 ? (
            <div className="px-4 py-8"><EmptyState message={lang === "ar" ? "لا متابعات عاجلة" : "No urgent follow-ups"} compact /></div>
          ) : (
            <Table>
              <TableCaption>{lang === "ar" ? "متابعات عاجلة" : "Urgent follow-ups"}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>{lang === "ar" ? "المشروع" : "Project Name"}</TableHead>
                  <TableHead>{lang === "ar" ? "الحالة" : "Status"}</TableHead>
                  <TableHead>{lang === "ar" ? "إجراء" : "Action"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...overdueFU, ...todayFU].slice(0, 8).map((f: any) => {
                  const days = daysUntil(f.due_date);
                  return (
                    <TableRow key={f.id}>
                      <TableCell>
                        {f.opportunity_id ? (
                          <Link to="/opportunities/$id" params={{ id: f.opportunity_id }} className="block max-w-[160px] truncate font-medium text-foreground hover:underline">{oppName(f.opportunity_id)}</Link>
                        ) : f.companies ? (
                          <Link to="/accounts/$id" params={{ id: f.companies.id }} className="block max-w-[160px] truncate font-medium text-foreground hover:underline">{f.companies.name}</Link>
                        ) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell><StatusPill tone={urgencyTone(days)}>{urgencyLabel(days, lang)}</StatusPill></TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <button onClick={() => setCompleteFor({ id: f.id, oppId: f.opportunity_id })} title={lang === "ar" ? "تمت" : "Complete"} aria-label={lang === "ar" ? "تمت" : "Complete"} className="grid h-6 w-6 cursor-pointer place-items-center rounded border border-amber/40 bg-amber/10 text-amber-light hover:bg-amber/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"><CheckCheck className="h-3 w-3" /></button>
                          <button onClick={() => setRescheduleFor({ id: f.id, oppId: f.opportunity_id, currentDate: f.due_date ?? "" })} title={lang === "ar" ? "إعادة جدولة" : "Reschedule"} aria-label={lang === "ar" ? "إعادة جدولة" : "Reschedule"} className="grid h-6 w-6 cursor-pointer place-items-center rounded border border-border/70 text-muted-foreground hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"><CalendarClock className="h-3 w-3" /></button>
                          {f.opportunity_id && <button onClick={() => handleDraftFollowUp(f.id, f.opportunity_id, f.channel)} disabled={draftLoading && draftFuId === f.id} title={t("ai_draft" as never)} aria-label={t("ai_draft" as never)} className="grid h-6 w-6 cursor-pointer place-items-center rounded border border-border/70 text-muted-foreground hover:text-foreground disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"><Sparkles className="h-3 w-3" /></button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Urgent Quotations */}
        <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden">
          <div className="border-b border-border/40 px-4 py-3">
            <div className="text-base font-semibold text-foreground">{lang === "ar" ? "عروض أسعار عاجلة" : "Urgent Quotations"}</div>
            <div className="text-xs text-muted-foreground">{lang === "ar" ? "المتأخر والمستحق خلال 7 أيام" : "Overdue and due within 7 days"}</div>
          </div>
          {(urgentQuotations as any[]).length === 0 ? (
            <div className="px-4 py-8"><EmptyState message={lang === "ar" ? "لا عروض أسعار عاجلة" : "No urgent quotations this week"} compact /></div>
          ) : (
            <Table>
              <TableCaption>{lang === "ar" ? "عروض أسعار عاجلة" : "Urgent quotations"}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                  <TableHead>{lang === "ar" ? "الموعد النهائي" : "Due"}</TableHead>
                  <TableHead>{lang === "ar" ? "الحالة" : "Status"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(urgentQuotations as any[]).map((q: any) => {
                  const days = daysUntil(q.valid_until);
                  return (
                    <TableRow key={q.id}>
                      <TableCell className="font-medium text-foreground">{q.related_opportunity_id ? oppName(q.related_opportunity_id) : "—"}</TableCell>
                      <TableCell className="num text-muted-foreground">{q.valid_until || "—"}</TableCell>
                      <TableCell><StatusPill tone={urgencyTone(days)}>{urgencyLabel(days, lang)}</StatusPill></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {/* 3 panels: Tier A Opps | Pending Approvals | Action Required */}
      <section className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-3">

          {/* Panel A — Tier A Opportunities */}
          <div className="rounded-xl border border-won-border bg-won-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-won-border/60 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-won">{lang === "ar" ? "فرص الفئة A" : "Tier A Opportunities"}</div>
                <div className="text-xs text-muted-foreground">{moneyText(sumOpportunityValue(tierAOpps as never), lang)}</div>
              </div>
              <span className="rounded-full bg-won-surface/80 px-2 py-0.5 text-xs num text-won">{tierAOpps.length}</span>
            </div>
            {tierAOpps.length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا فرص فئة A" : "No Tier A opportunities"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "فرص الفئة A" : "Tier A opportunities"}</TableCaption>
                <TableHeader>
                  <TableRow className="border-won-border/40">
                    <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                    <TableHead className="text-end">{lang === "ar" ? "القيمة" : "Value"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tierAOpps as any[]).slice(0, 6).map((o: any) => (
                    <TableRow key={o.id} className="border-won-border/40 hover:bg-won-surface">
                      <TableCell>
                        <Link to="/opportunities/$id" params={{ id: o.id }} className="block min-w-[160px] whitespace-normal font-medium text-foreground hover:underline">{o.project_name}</Link>
                      </TableCell>
                      <TableCell className="text-end num text-won">{formatCurrency(o.estimated_value_max, lang, o.currency || "SAR")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Panel B — Pending Approvals */}
          <div className="rounded-xl border border-amber/20 bg-amber/5 overflow-hidden">
            <div className="flex items-center justify-between border-b border-amber/15 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-amber-light">{lang === "ar" ? "قرارات بانتظار الموافقة" : "Pending Approvals"}</div>
                <div className="text-xs text-muted-foreground">{lang === "ar" ? "تحتاج قرارك" : "Awaiting your decision"}</div>
              </div>
              <span className="rounded-full bg-amber/15 px-2 py-0.5 text-xs num text-amber-light">{myApprovals.length}</span>
            </div>
            {myApprovals.length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا قرارات معلقة" : "No pending approvals"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "قرارات بانتظار الموافقة" : "Pending approvals"}</TableCaption>
                <TableHeader>
                  <TableRow className="border-amber/10">
                    <TableHead>{lang === "ar" ? "المشروع" : "Project"}</TableHead>
                    <TableHead>{lang === "ar" ? "النوع" : "Type"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(myApprovals as any[]).slice(0, 6).map((a: any) => (
                    <TableRow key={a.id} className="border-amber/10 hover:bg-amber/5">
                      <TableCell>
                        {a.related_opportunity_id
                          ? <Link to="/opportunities/$id" params={{ id: a.related_opportunity_id }} className="block min-w-[160px] whitespace-normal font-medium text-foreground hover:underline">{oppName(a.related_opportunity_id)}</Link>
                          : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell><StatusPill tone="attention">{approvalTypeLabel(a.approval_type, lang)}</StatusPill></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Panel C — Action Required */}
          <div className="rounded-xl border border-border/60 bg-surface/40 overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
              <div>
                <div className="text-base font-semibold text-foreground">{lang === "ar" ? "بنود تتطلب إجراء" : "Action Required"}</div>
                <div className="text-xs text-muted-foreground">{lang === "ar" ? "بيانات ناقصة أو مخاطر" : "Missing data or risks"}</div>
              </div>
              <span className="rounded-full bg-surface-2/60 px-2 py-0.5 text-xs num text-foreground">{missingDataFlags.length}</span>
            </div>
            {missingDataFlags.length === 0 ? (
              <div className="px-4 py-6"><EmptyState message={lang === "ar" ? "لا بنود تتطلب إجراء" : "No action required"} compact /></div>
            ) : (
              <Table>
                <TableCaption>{lang === "ar" ? "بنود تتطلب إجراء" : "Action required"}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>{lang === "ar" ? "السبب" : "Reason"}</TableHead>
                    <TableHead>{lang === "ar" ? "الأولوية" : "Priority"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(missingDataFlags as any[]).slice(0, 6).map((f: any) => (
                    <TableRow key={f.id}>
                      <TableCell className="min-w-[160px] whitespace-normal text-foreground">{localizeFlagText(f.reason, lang) ?? humanize(f.flag_kind)}</TableCell>
                      <TableCell><StatusPill tone={f.flag_kind === "risk" ? "danger" : "attention"}>{humanize(f.priority ?? f.flag_kind)}</StatusPill></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        {/* View All buttons */}
        <div className="flex items-center justify-center gap-3 pt-1">
          <Link to="/opportunities" search={{}} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-won-border bg-won-surface px-5 text-sm font-medium text-won transition-colors hover:bg-won-surface/80">
            {lang === "ar" ? "عرض كل الفرص" : "View All Opportunities"} <ChevronRight className="rtl:rotate-180 h-3.5 w-3.5" />
          </Link>
          <Link to="/tenders" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-5 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground">
            {lang === "ar" ? "عرض كل المناقصات" : "View All Tenders"} <ChevronRight className="rtl:rotate-180 h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* ── Dialogs ─────────────────────────────────────────────────────────── */}

      <ActionDialog open={logOpen} onOpenChange={setLogOpen} title={t("ws_log_activity")} submitLabel={t("crm_add")}
        fields={[
          { key: "type", type: "select", label: t("crm_filter_all_types"), required: true, defaultValue: "call", options: ACTIVITY_TYPES.map(a => ({ value: a, label: t(`activity_type_${a}` as never) })) },
          { key: "opportunityId", type: "select", label: t("crm_linked_opportunities"), options: [{ value: "", label: "—" }, ...(myOpps as any[]).map(o => ({ value: o.id, label: o.project_name }))] },
          { key: "summary", type: "text", label: t("activity_summary") },
          { key: "draftContent", type: "textarea", label: t("activity_draft_body") },
        ]}
        onSubmit={async v => {
          try { await logActivity({ type: v.type as ActivityType, opportunityId: v.opportunityId || null, summary: v.summary || undefined, draftContent: v.draftContent || undefined }); toast.success(t("crm_saved")); qc.invalidateQueries({ queryKey: ["workspace", uid] }); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <ActionDialog recordId={completeFor?.id} open={!!completeFor} onOpenChange={v => !v && setCompleteFor(null)} title={t("dialog_complete_title")} description={t("dialog_complete_desc")} submitLabel={t("action_complete")}
        fields={closeOutFields(lang)}
        onSubmit={async v => {
          try { await closeOut(lang, completeFor!, v); toast.success(t("toast_complete_ok" as never)); qc.invalidateQueries({ queryKey: ["workspace", uid] }); qc.invalidateQueries({ queryKey: ["all-followups"] }); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <ActionDialog recordId={rescheduleFor?.id} open={!!rescheduleFor} onOpenChange={v => !v && setRescheduleFor(null)} title={lang === "ar" ? "إعادة جدولة المتابعة" : "Reschedule Follow-up"} submitLabel={lang === "ar" ? "إعادة الجدولة" : "Reschedule"}
        fields={[{ key: "dueDate", type: "date", label: lang === "ar" ? "التاريخ الجديد" : "New date", required: true, defaultValue: rescheduleFor?.currentDate ?? "" }, { key: "notes", type: "textarea", label: lang === "ar" ? "ملاحظات" : "Notes (optional)" }]}
        onSubmit={async v => {
          try { await rescheduleFollowUp({ followUpId: rescheduleFor!.id, opportunityId: rescheduleFor!.oppId, dueDate: v.dueDate, notes: v.notes || undefined }); toast.success(lang === "ar" ? "تمت إعادة الجدولة" : "Rescheduled"); qc.invalidateQueries({ queryKey: ["workspace", uid] }); qc.invalidateQueries({ queryKey: ["all-followups"] }); }
          catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <AlertDialog open={draftOpen} onOpenChange={setDraftOpen}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>{lang === "ar" ? "مسودة المتابعة" : "Follow-up Draft"}</AlertDialogTitle>
            <AlertDialogDescription>{lang === "ar" ? "مسودة مقترحة من الذكاء الاصطناعي — راجعها قبل الإرسال." : "AI-suggested draft — review before sending."}</AlertDialogDescription>
          </AlertDialogHeader>
          <textarea value={draftContent} onChange={e => setDraftContent(e.target.value)} rows={10} className="mt-2 w-full rounded-md border border-border bg-surface/60 px-3 py-2 text-xs text-foreground focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <AlertDialogFooter>
            <AlertDialogCancel>{lang === "ar" ? "إغلاق" : "Close"}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (draftContent) navigator.clipboard.writeText(draftContent).then(() => toast.success(lang === "ar" ? "تم النسخ" : "Copied")).catch(() => {}); setDraftOpen(false); }}>{lang === "ar" ? "نسخ" : "Copy"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* RFQ Quick-Create Dialog — 2-column layout */}
    </div>
  );
}

// ─── Shared Sub-components ────────────────────────────────────────────────────

// ─── Target Donut chart ───────────────────────────────────────────────────────

function TargetDonut({
  salesTarget,
  awardedValue,
  jihValue,
  lang,
  achievementPct,
}: {
  salesTarget: number;
  awardedValue: number;
  jihValue: number;
  lang: "ar" | "en";
  achievementPct: number | null;
}) {
  const noTarget = salesTarget <= 0;

  // Clamp values so slices never exceed the total ring
  const awarded = noTarget ? 1 : Math.min(awardedValue, salesTarget);
  const jihSlice = noTarget ? 0 : Math.min(jihValue, Math.max(0, salesTarget - awarded));
  const gap = noTarget ? 0 : Math.max(0, salesTarget - awarded - jihSlice);

  const data = noTarget
    ? [{ v: 1, key: "empty" }]
    : [
        { v: awarded,   key: "awarded" },
        { v: jihSlice,  key: "jih" },
        { v: gap,       key: "gap" },
      ].filter(d => d.v > 0);

  // Resolved directly from the design tokens so this chart never drifts
  // from styles.css when the palette changes.
  const COLORS: Record<string, string> = {
    awarded: "var(--color-won)",
    jih:     "var(--color-amber)",
    gap:     "var(--color-muted)",
    empty:   "var(--color-muted)",
  };

  const fmt = (n: number) =>
    new Intl.NumberFormat(localeFor(lang), {
      notation: "compact", maximumFractionDigits: 1,
    }).format(n);

  return (
    <div className="relative shrink-0" style={{ width: 156, height: 156 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="v"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={70}
            startAngle={90}
            endAngle={-270}
            strokeWidth={0}
            paddingAngle={data.length > 1 ? 2 : 0}
          >
            {data.map(d => (
              <Cell key={d.key} fill={COLORS[d.key] ?? COLORS.gap} />
            ))}
          </Pie>
          {!noTarget && (
            <RechartsTooltip
              content={({ payload }) => {
                const item = payload?.[0];
                if (!item) return null;
                const labels: Record<string, string> = {
                  awarded: lang === "ar" ? "ترسيات رسمية" : "Awarded",
                  jih: lang === "ar" ? "JIH في الإنجاز" : "JIH Pipeline",
                  gap: lang === "ar" ? "فجوة الهدف" : "Target Gap",
                };
                return (
                  <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-elevated">
                    <div className="font-medium text-foreground">{labels[(item.payload as any).key] ?? ""}</div>
                    <div className="num mt-0.5 text-muted-foreground">SAR {fmt(item.value as number)}</div>
                  </div>
                );
              }}
            />
          )}
        </PieChart>
      </ResponsiveContainer>
      {/* Center label */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[24px] font-bold leading-none text-foreground">
          {achievementPct !== null ? `${achievementPct}%` : "—"}
        </span>
        <span className="mt-1 text-2xs tracking-[0.02em] text-muted-foreground">
          {lang === "ar" ? "تم الإنجاز" : "achieved"}
        </span>
      </div>
    </div>
  );
}

function RadialProgress({ pct, size = 128 }: { pct: number; size?: number }) {
  const r = (size - 20) / 2;
  const cx = size / 2; const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const offset = circumference * (1 - clamped / 100);
  const color = clamped >= 80 ? "var(--color-won)" : clamped >= 50 ? "var(--color-amber)" : "var(--color-destructive)";
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--color-muted)" strokeWidth={10} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={10} strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ transition: "stroke-dashoffset 0.4s ease" }} />
    </svg>
  );
}

function TargetKpiBox({ label, value, sub, tone, definition, period }: { label: string; value: string; sub?: string; tone?: "positive" | "attention"; definition?: string; period?: string }) {
  const cls = tone === "positive" ? "border-won/20 bg-won/[0.05]" : tone === "attention" ? "border-amber/20 bg-amber/5" : "border-border/60 bg-surface-2/30";
  const valCls = tone === "positive" ? "text-won" : tone === "attention" ? "text-amber-light" : "text-foreground";
  return (
    <div className={`rounded-lg border p-4 ${cls}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium tracking-[0.02em] text-muted-foreground">
        {label}
        {definition ? <KpiDefinition label={label} definition={definition} period={period} /> : null}
      </div>
      <div className={`num mt-2 text-xl font-bold ${valCls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
      {period && <div className="mt-0.5 text-xs text-muted-foreground">{period}</div>}
    </div>
  );
}

function StageToggleRow({ id, label, count, value, lang, tone, isOpen, onToggle, children }: {
  id: string; label: string; count: number; value: number; lang: Lang; tone: "positive" | "attention" | "neutral"; isOpen: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  const border = tone === "positive" ? "border-won/25 bg-won/[0.05] text-won" : tone === "attention" ? "border-amber/25 bg-amber/5 text-amber-light" : "border-border/60 bg-surface-2/20 text-foreground";
  return (
    <div className={`rounded-lg border overflow-hidden ${border}`}>
      <button onClick={onToggle} aria-expanded={isOpen} aria-controls={id} className="flex w-full items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-foreground/[0.03]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-base font-semibold">{label}</span>
          <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-xs num">{count}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="num text-base font-medium">{formatCurrency(value, lang, "SAR")}</span>
          {isOpen ? <ChevronDown className="h-4 w-4 opacity-60" /> : <ChevronRight className="rtl:rotate-180 h-4 w-4 opacity-60" />}
        </div>
      </button>
      {isOpen && <div id={id} className="border-t border-white/10 bg-background/50 px-5 py-4">{children}</div>}
    </div>
  );
}

function StageTable({ caption, headers, children }: { caption: string; headers: string[]; children: React.ReactNode }) {
  return (
    <Table>
      <TableCaption>{caption}</TableCaption>
      <TableHeader>
        <TableRow>{headers.map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

function TabItem({ value, icon, label, count }: { value: string; icon: React.ReactNode; label: string; count: number }) {
  return (
    <TabsTrigger value={value} className="h-8 gap-2 rounded-md px-3 text-sm font-medium data-[state=active]:bg-surface-2 data-[state=active]:text-foreground data-[state=active]:shadow-none">
      {icon}<span>{label}</span>
      <span className="num rounded-full bg-surface-2 px-1.5 py-0 text-2xs text-muted-foreground" data-tabular="true">{count}</span>
    </TabsTrigger>
  );
}

function TargetMetric({ label, target, actual, lang, isCount = false }: { label: string; target: number | null | undefined; actual: number | undefined; lang: Lang; isCount?: boolean }) {
  const { t } = useI18n();
  const format = (n: number) => (isCount ? formatNumber(n, lang) : formatCurrency(n, lang, "SAR"));
  return (
    <div className="rounded-lg border border-border/60 bg-surface-2/30 p-3">
      <div className="text-xs font-medium tracking-[0.02em] text-muted-foreground">{label}</div>
      <div className="num mt-1.5 text-lg font-semibold text-foreground" data-tabular="true">{target != null ? format(target) : "—"}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{actual != null ? `${format(actual)} ${t("ws_of")} ${lang === "ar" ? "الهدف" : "target"}` : t("ws_actual_not_tracked")}</div>
    </div>
  );
}

// ─── Pipeline diagram sub-components ─────────────────────────────────────────

function PipelineStageBox({
  stage,
  lang,
  isLast,
}: {
  stage: (typeof PIPELINE_STAGES)[number];
  lang: "ar" | "en";
  isLast: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center">
      <div
        className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center ${
          stage.isGoal
            ? "border-amber bg-amber/15 text-amber-light shadow-[0_0_14px_rgba(251,191,36,0.12)]"
            : "border-border/60 bg-surface-2/40 text-foreground"
        }`}
        style={{ width: STAGE_BOX_W, minHeight: 52 }}
      >
        {stage.isGoal && (
          <span className="mb-0.5 text-2xs font-bold tracking-[0.02em] text-amber-light">
            ★ FINAL GOAL
          </span>
        )}
        <span className="text-2xs font-semibold leading-tight">{stage.label[lang]}</span>
      </div>
      {!isLast && (
        <div
          className="flex shrink-0 items-center justify-center text-muted-foreground"
          style={{ width: ARROW_W }}
        >
          <ChevronRight className="rtl:rotate-180 h-4 w-4" />
        </div>
      )}
    </div>
  );
}

function StageDashLink({
  label,
  count,
  to,
  search,
  tone,
}: {
  label: string;
  count: number;
  // Was `string`, and the <Link> below cast it to `any`. That cast is what let
  // `to="/pipeline-overview"` — a route that has never existed — ship as the
  // first tile on this dashboard: TanStack Router types `to` against the
  // generated route tree, and the cast threw that check away. Typed against
  // the route tree, a bad path is now a build error.
  to: LinkProps["to"];
  search?: LinkProps["search"];
  tone: "positive" | "attention" | "neutral";
}) {
  const borderCls =
    tone === "positive"
      ? "border-won-border hover:border-won-border/60 hover:bg-won-surface"
      : tone === "attention"
        ? "border-amber/20 hover:border-amber/40 hover:bg-amber/5"
        : "border-border/30 hover:border-border-strong hover:bg-surface-2/40";
  const countCls =
    tone === "positive"
      ? "bg-won-surface/80 text-won"
      : tone === "attention"
        ? "bg-amber/15 text-amber-light"
        : "bg-surface-2/60 text-foreground";
  return (
    <Link
      to={to}
      search={search}
      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-base font-medium text-foreground transition-colors ${borderCls}`}
    >
      <span>{label}</span>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs num ${countCls}`}>{count}</span>
        <ChevronRight className="rtl:rotate-180 h-3.5 w-3.5 text-muted-foreground" />
      </div>
    </Link>
  );
}

type ListItem = { key: string; primary: string; secondary?: string; tone?: "attention" | "neutral" | "muted" | "danger" | "positive"; label?: string; right?: string; href?: { to: "/opportunities/$id"; params: { id: string } } };

function List({ items, empty }: { items: ListItem[]; empty: string }) {
  if (items.length === 0) return <div className="px-5 py-8"><EmptyState message={empty} /></div>;
  return (
    <ul>{items.map(it => {
      const inner = (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t border-border/60 px-5 py-3 first:border-t-0">
          <div className="min-w-0"><div className="truncate text-base font-medium text-foreground">{it.primary}</div>{it.secondary ? <div className="mt-0.5 truncate text-xs text-muted-foreground">{it.secondary}</div> : null}</div>
          <div className="flex shrink-0 items-center gap-2">{it.label ? <StatusPill tone={(it.tone as any) ?? "muted"}>{it.label}</StatusPill> : null}{it.right ? <span className="num text-xs text-muted-foreground" data-tabular="true">{it.right}</span> : null}</div>
        </div>
      );
      return <li key={it.key} className="transition-colors hover:bg-surface-2/40">{it.href ? <Link to={it.href.to} params={it.href.params} className="block">{inner}</Link> : inner}</li>;
    })}</ul>
  );
}
