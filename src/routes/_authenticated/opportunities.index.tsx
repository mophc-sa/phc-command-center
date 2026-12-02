import { riyadhDay } from "@/lib/riyadh-day";
import { SavedOpportunityViews } from "@/components/phc/SavedOpportunityViews";
import { KpiRow } from "@/components/phc/KpiRow";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createFileRoute, useNavigate, type SearchSchemaInput } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWindowedList } from "@/lib/windowed-list";
import {
  initialSearchBox,
  needsCommit,
  onCommit,
  onType,
  onUrlChange,
} from "@/lib/search-box";
import { ListWindowFooter } from "@/components/phc/ListWindowFooter";
import { useQuery } from "@tanstack/react-query";
import { Search, LayoutGrid, Rows3, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CANONICAL_STAGES, canonicalStageLabelKey, resolveCanonicalStage } from "@/lib/stage-canonical";
import type { OpportunitySearch } from "@/lib/drilldown";
import {
  DEFAULT_SEARCH,
  describeFilters,
  hasActiveFilters,
  matchesOpportunitySearch,
  parseOpportunitySearch,
} from "@/lib/drilldown";
import { useI18n, formatCurrency } from "@/lib/i18n";
import { OpportunityCard, type OpportunityRow } from "@/components/phc/OpportunityCard";
import { PageHeader } from "@/components/phc/PageHeader";
import { QuickOpportunityDialog } from "@/components/phc/QuickOpportunityDialog";
import { KpiTile } from "@/components/phc/KpiTile";
import {
  companyTargetSum, commercialBookKpis, thisMonth, yearToDate, type ClassifiedRow ,
  opportunityValue
} from "@/lib/sales-kpis";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { Link } from "@tanstack/react-router";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/opportunities/")({
  // Phase 5: parsed by the shared drilldown contract so a KPI link and this
  // page cannot disagree about what a filter means. `owner`, `from` and `to`
  // were added because a KPI scoped by salesperson or period has nowhere to put
  // that context otherwise.
  //
  // `SearchSchemaInput` splits the two directions apart: links may pass any
  // subset (the many existing <Link to="/opportunities"> callers send only the
  // original four), while `useSearch()` gets the parser's complete, defaulted
  // object back. Declaring owner/from/to optional on the OUTPUT — the previous
  // shape — was what pushed the page into `routeSearch.owner && ...` guards
  // and let them drift out of the filter's dependency array.
  validateSearch: (s: Record<string, unknown> & SearchSchemaInput): OpportunitySearch =>
    parseOpportunitySearch(s),
  head: () => ({
    meta: [
      { title: "Opportunities — PHC" },
      { name: "description", content: "Every active opportunity, its stage, owner, next action and commercial value." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OppList,
});

// The filter offers the real PHC pipeline, not the generic CRM buckets. It used
// to list discovery/qualification/preparation/... — stages a salesperson never
// sees anywhere else in the app, and which no longer matched what the rows show.

// The stage groups a drilldown can arrive with, in the order they read.
const STAGE_GROUP_FILTERS = ["open", "late_stage", "awarded", "closed"] as const;

/** One label for a stage filter, whether it names a group or a single stage. */
function stageFilterLabel(stage: string, t: (k: string) => string): string {
  if (stage.includes(",")) return stage.split(",").map(s => t(canonicalStageLabelKey(s.trim() as (typeof CANONICAL_STAGES)[number]))).join(" / ");
  return (STAGE_GROUP_FILTERS as readonly string[]).includes(stage)
    ? t(`filter_stage_${stage}`)
    : t(canonicalStageLabelKey(stage as (typeof CANONICAL_STAGES)[number]));
}

function OppList() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [newOpen, setNewOpen] = useState(false);
  const routeSearch = Route.useSearch();
  const { q: search, stage, tier, view } = routeSearch;

  // Every setter spreads the current search, so changing one filter never
  // silently drops the owner or date range a drilldown arrived with.
  const patch = (next: Partial<ReturnType<typeof parseOpportunitySearch>>) =>
    navigate({ to: ".", search: { ...routeSearch, ...next }, replace: true });
  // The search box keeps a draft of its own. Bound straight to `routeSearch.q`,
  // it re-rendered from the URL between keystrokes -- navigation is async -- and
  // dropped characters; Enter did nothing at all. See search-box.ts.
  const [box, setBox] = useState(() => initialSearchBox(search));
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitSearch = (b: typeof box) => {
    const next = onCommit(b);
    setBox(next);
    if (next !== b) patch({ q: next.committed });
  };

  // A change that did not come from this box -- a drilldown link, Clear
  // filters, the back button -- replaces the draft. Our own value echoing back
  // does not, or a commit still in flight would erase letters typed after it.
  useEffect(() => {
    setBox((b) => onUrlChange(b, search));
  }, [search]);

  // Still filters as you type; it just no longer navigates once per keystroke.
  useEffect(() => {
    if (!needsCommit(box)) return;
    commitTimer.current = setTimeout(() => commitSearch(box), 250);
    return () => { if (commitTimer.current) clearTimeout(commitTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.draft]);

  const setStage  = (v: string) => patch({ stage: v });
  const setTier   = (v: string) => patch({ tier: v });
  const setView   = (v: "cards" | "cards" | "table") => patch({ view: v as "cards" | "table" });

  // Resets every field, not just the three with controls on this page. A
  // drilldown can arrive carrying an owner and a date range that have no
  // visible control, so clearing only q/stage/tier left the list narrowed by
  // filters the user could neither see nor remove.
  const clearFilters = () =>
    navigate({ to: ".", search: { ...DEFAULT_SEARCH, view }, replace: true });

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["opps"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("opportunities")
        .select(
          "*, company:companies!opportunities_company_id_fkey(id, name), contractor_company:companies!opportunities_main_contractor_id_fkey(name), rfqs(classification, rfq_number, created_at), quotations(status, value, issued_date, created_at), opportunity_updates(kind, created_at)",
        )
        // Archived records (duplicates, rows not in the master list) stay out, as on every dashboard.
        .neq("stage", "archived")
        .order("last_activity_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as unknown as OpportunityRow[];
    },
  });

  type SortKey = "classification" | "sales_code" | "project_name" | "amount" | "quotation_status" | "submission_date" | "client_company" | "stage" | "completion" | "last_update" | "next_action";
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev?.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  // Latest RFQ and quotation per row, resolved ONCE.
  //
  // These used to be plain functions that copied and sorted a nested array on
  // every call, called from inside the sort comparator -- so ordering 739 rows
  // ran them 8,666 times, each doing its own spread and sort. Then the render
  // called them again per row.
  //
  // Measured, not assumed: 2.1ms -> 0.9ms for the sort at this row count. Real,
  // and small. An earlier version of this comment claimed it was most of the
  // delay on a column header click; benchmarking says otherwise, and the
  // window below is where the actual cost was. Kept because a linear max is
  // plainly the right shape -- "latest" does not need the other n-1
  // comparisons -- not because it rescued the page.
  const latest = useMemo(() => {
    const pick = <T extends { created_at?: string | null }>(xs: T[] | undefined): T | null => {
      let best: T | null = null;
      for (const x of xs ?? []) {
        if (!best || (x.created_at ?? "") > (best.created_at ?? "")) best = x;
      }
      return best;
    };
    const m = new Map<string, { rfq: any; quote: any; update: any }>();
    for (const o of data as any[]) {
      m.set(o.id, { rfq: pick(o.rfqs), quote: pick(o.quotations), update: pick(o.opportunity_updates) });
    }
    return m;
  }, [data]);
  const latestUpdate = (o: any) => latest.get(o.id)?.update ?? null;

  const latestRfq = (o: any) => latest.get(o.id)?.rfq ?? null;
  const latestQuotation = (o: any) => latest.get(o.id)?.quote ?? null;

  const filtered = useMemo(() => {
    // One shared predicate with the KPI engine, so "open" here means exactly
    // what "open" meant in the number that linked here — and so the owner and
    // period a drilldown arrives with cannot be quietly ignored.
    const rows = data.filter((o: any) => matchesOpportunitySearch(o, routeSearch));
    if (!sort) return rows;
    const sortValue = (o: any): string | number => {
      const rfq = latestRfq(o);
      const quote = latestQuotation(o);
      switch (sort.key) {
        case "classification": return rfq?.classification ?? "";
        case "sales_code": return rfq?.rfq_number ?? o.project_code ?? "";
        case "project_name": return o.project_name ?? "";
        case "amount": return opportunityValue(o as never) ?? 0;
        case "quotation_status": return quote?.status ?? "";
        case "submission_date": return quote?.issued_date ?? "";
        case "client_company": return o.company?.name ?? o.client ?? "";
        case "stage": return CANONICAL_STAGES.indexOf(resolveCanonicalStage(o).stage as never);
        // Unknown progress sorts below 0%: nobody has reported it.
        case "completion": return o.completion_pct ?? -1;
        case "last_update": return latestUpdate(o)?.created_at ?? "";
        // Undated next steps sort last when ascending: they have no date to keep.
        case "next_action": return o.next_action_due ?? "9999";
      }
    };
    const sorted = [...rows].sort((a, b) => {
      const av = sortValue(a);
      const bv = sortValue(b);
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [data, routeSearch, sort, latest]);

  // Draw a window, not the whole list. Filtering and sorting still run over
  // everything above; only the rendering is bounded. At 739 rows each carrying
  // a link, a seven-column grid and its badges, drawing them all builds around
  // twenty-two thousand DOM nodes that React reconciles on every keystroke in
  // the filter box.
  //
  // The reset key is the filter and sort state: without it, narrowing a search
  // would keep whatever window the reader had opened, and widening it again
  // would render everything at once -- the freeze this is here to prevent.
  const win = useWindowedList(
    filtered,
    JSON.stringify([routeSearch, sort, view]),
  );

  // The company sales target. Annual first, falling back to the current month
  // — the same rule Command Center and My Workspace already use, summed across
  // every rep rather than scoped to one. Nobody has set a company-wide target
  // row, so the number is the team's targets added up.
  const { data: teamTarget = null } = useQuery({
    queryKey: ["opps-team-target"],
    staleTime: 60_000,
    queryFn: async () => {
      const annYear = `${riyadhDay().slice(0, 4)}-01-01`;
      const monthStart = `${riyadhDay().slice(0, 7)}-01`;
      const [annual, monthly] = await Promise.all([
        supabase.from("sales_targets").select("user_id, sales_target").eq("period_type", "annual").eq("period_start", annYear),
        supabase.from("sales_targets").select("user_id, sales_target").eq("period_type", "monthly").eq("period_start", monthStart),
      ]);
      const sum = companyTargetSum;
      const annualSum = sum(annual.data);
      // 0 is not "a target of zero" — it is "no rows", which must render as a
      // dash. Returning null here is what makes KpiTile say so.
      if (annualSum > 0) return { amount: annualSum, period: "annual" as const };
      const monthlySum = sum(monthly.data);
      return monthlySum > 0 ? { amount: monthlySum, period: "monthly" as const } : null;
    },
  });

  // Every figure in the strip comes from the shared engine, so "open" here
  // means exactly what "open" means in the number that linked here, and this
  // page computes no metric of its own.
  const todayIso = riyadhDay();
  const book = useMemo(
    () =>
      commercialBookKpis(
        data as unknown as ClassifiedRow[],
        {
          today: todayIso,
          // Achievement is won value against the target, so it counts the
          // target's own period. With period null it set every deal ever won
          // (48 on 2026-10-19) against the 2026 target.
          period: teamTarget?.period === "annual" ? yearToDate(todayIso) : teamTarget ? thisMonth(todayIso) : null,
        },
        teamTarget?.amount ?? null,
      ),
    [data, teamTarget, todayIso],
  );

  return (
    <div className="mx-auto max-w-7xl">
      {/* Awarded Projects is this same list under a stage filter, and it said
          "Opportunities — every opportunity" over a list of four. Naming the
          view is what tells someone the filter took effect rather than the
          page being broken (client feedback 2026-08-25). */}
      <QuickOpportunityDialog open={newOpen} onOpenChange={setNewOpen} />
      <PageHeader
        actions={
          <button type="button" onClick={() => setNewOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            + {lang === "ar" ? "فرصة جديدة" : "New opportunity"}
          </button>
        }
        eyebrow={lang === "ar" ? "خط الأنابيب" : "Pipeline"}
        title={routeSearch.stage === "awarded" ? t("nav_awarded_projects") : t("nav_opportunities")}
        description={
          routeSearch.stage === "awarded"
            ? lang === "ar"
              ? "كل ما أُرسي علينا — من الترسية الشفهية حتى توقيع العقد."
              : "Everything awarded to us — from the verbal award through to a signed contract."
            : lang === "ar"
              ? "كل الفرص، حالتها، ومالكها والقيمة التجارية."
              : "Every opportunity, its stage, owner, and commercial value."
        }
      />

      <details className="mb-4 rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">{lang === "ar" ? "ملخص المبيعات العام — جميع السجلات المتاحة، مستقل عن مرشحات القائمة" : "Sales overview — all accessible records, independent of list filters"}</summary>
        <div className="mt-3">
      {/* Client feedback 2026-08-25, slide 4. This strip used to lead with Open
          Value / Tier A / Win Rate / Showing. Two of those were structurally
          stuck: Tier A read 0 because tiers are unset and Win Rate read 0%
          because nothing has closed in the system yet — half the width spent
          telling a manager nothing, twice. The figures below are the ones the
          team runs on. Each explains itself and links to its own records. */}
      <KpiRow className="mb-3">
        <KpiTile kpi={book.target} label={t("kpi_target_sales")} />
        <KpiTile kpi={book.achievement} label={t("kpi_sales_achievement")} />
        <KpiTile kpi={book.needToClose} label={t("kpi_need_to_close")} />
        <KpiTile kpi={book.pendingForSubmission} label={t("kpi_pending_submission")} />
      </KpiRow>

      {/* The book by shape rather than by money: how much is verbally awarded,
          how it splits between JIH and Tender, and what has not gone out yet.
          Stage and classification are different axes — a verbally-awarded JIH
          is counted in both, which is why they sit in one labelled group
          rather than reading as four slices of a whole. */}
      <section className="mb-6 rounded-lg border border-border/70 bg-surface/60 p-3">
        <h2 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
          {t("kpi_sales_project_status")}
        </h2>
        <KpiRow columns={5}>
          <KpiTile kpi={book.verballyAwarded} label={t("kpi_verbally_awarded")} />
          <KpiTile kpi={book.jih} label={t("kpi_jih")} />
          <KpiTile kpi={book.tenders} label={t("kpi_tenders")} />
          <KpiTile kpi={book.jihPending} label={t("kpi_jih_pending")} />
          <KpiTile kpi={book.tenderPending} label={t("kpi_tender_pending")} />
        </KpiRow>
      </section>

        </div>
      </details>
      <SavedOpportunityViews search={routeSearch} onSelect={next => void patch(next)} />
      {/* Filter bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-surface/60 p-2">
        <div className="relative min-w-0 w-full flex-1 sm:max-w-sm">
          <Search className="absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={box.draft}
            onChange={(e) => setBox((b) => onType(b, e.target.value))}
            onKeyDown={(e) => {
              // Enter commits now instead of waiting out the debounce, which is
              // what pressing it is for. Escape clears the box.
              if (e.key === "Enter") {
                e.preventDefault();
                if (commitTimer.current) clearTimeout(commitTimer.current);
                commitSearch(box);
              } else if (e.key === "Escape") {
                setBox((b) => onType(b, ""));
              }
            }}
            placeholder={t("filter_search")}
            aria-label={t("filter_search")}
            className="h-9 w-full rounded-md bg-transparent pe-3 ps-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        {/* The groups belong here, not only the individual stages. A KPI is
            usually defined over a SET of stages — "open pipeline", "late
            stage", "closed" — and that is what its drilldown puts in the URL.
            With only `all` + CANONICAL_STAGES as options, arriving from one of
            those numbers left this control rendering BLANK, because Radix has
            no item matching the value. Four of the eight KPI drilldowns do
            exactly that. */}
        <Select value={stage} onValueChange={setStage}>
          <SelectTrigger aria-label={t("filter_all_stages")} className="h-9 w-full sm:w-[180px] text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter_all_stages")}</SelectItem>
            {stage.includes(",") ? <SelectItem value={stage}>{stageFilterLabel(stage, k => t(k as never))}</SelectItem> : null}
            <SelectSeparator />
            {/* Radix requires SelectLabel to sit inside a SelectGroup — outside
                one it throws and takes the whole page to the error boundary. */}
            <SelectGroup>
              <SelectLabel className="text-2xs tracking-[0.02em] text-muted-foreground">
                {t("filter_group_heading" as never)}
              </SelectLabel>
              {STAGE_GROUP_FILTERS.map((g) => (
                <SelectItem key={g} value={g}>{t(`filter_stage_${g}` as never)}</SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className="text-2xs tracking-[0.02em] text-muted-foreground">
                {t("filter_stage_heading" as never)}
              </SelectLabel>
              {CANONICAL_STAGES.map((s) => (
                <SelectItem key={s} value={s}>{t(canonicalStageLabelKey(s))}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={tier} onValueChange={setTier}>
          <SelectTrigger aria-label={t("filter_all_tiers")} className="h-9 w-full sm:w-[140px] text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter_all_tiers")}</SelectItem>
            {(["A", "B", "C"] as const).map((x) => (
              <SelectItem key={x} value={x}>{t("label_tier")} {x}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ms-auto flex items-center gap-1 rounded-md border border-border/70 bg-background/40 p-1" role="group" aria-label={lang === "ar" ? "طريقة العرض" : "View"}>
          <button
            onClick={() => setView("cards")}
            type="button"
            aria-pressed={view === "cards"}
            className={`grid h-9 w-9 place-items-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${view === "cards" ? "bg-surface-2 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            aria-label={lang === "ar" ? "عرض البطاقات" : "Card view"}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("table")}
            type="button"
            aria-pressed={view === "table"}
            className={`grid h-9 w-9 place-items-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${view === "table" ? "bg-surface-2 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            aria-label={lang === "ar" ? "عرض الجدول" : "Table view"}
          >
            <Rows3 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* A drilldown can scope this list by owner and by period — neither of
          which has a control in the toolbar above. Without this the list just
          looked short, with no way to tell why. describeFilters/hasActiveFilters
          were already imported for exactly this and had never been rendered. */}
      {hasActiveFilters(routeSearch) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-surface/40 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t("filter_chip_filtered_by" as never)}
          </span>
          {describeFilters(routeSearch).map((chip) => (
            <span
              key={chip.kind}
              className="rounded-full border border-border/70 bg-background/50 px-2 py-0.5 text-xs text-foreground"
            >
              {chip.kind === "missing" ? (chip.field === "value" ? (lang === "ar" ? "القيمة غير مسجلة" : "Missing value") : (lang === "ar" ? "الاحتمال غير مسجل" : "Missing probability")) : chip.kind === "track" ? (chip.track === "jih" ? "JIH" : (lang === "ar" ? "مناقصة" : "Tender")) : chip.kind === "stage"
                ? `${t("filter_chip_stage" as never)}: ${stageFilterLabel(chip.stage, t as (k: string) => string)}`
                : chip.kind === "tier"
                  ? `${t("filter_chip_tier" as never)} ${chip.tier}`
                  : chip.kind === "owner"
                    ? t("filter_chip_owner" as never)
                    : chip.kind === "period"
                      ? `${chip.from} → ${chip.to}`
                      : `${t("filter_chip_search" as never)}: “${chip.q}”`}
            </span>
          ))}
          <button
            onClick={clearFilters}
            className="ms-auto text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            {t("empty_clear_filters")}
          </button>
        </div>
      )}

      <p className="mb-3 text-sm text-muted-foreground" role="status">{filtered.length} {lang === "ar" ? "نتيجة ضمن المرشحات الحالية" : "results matching current filters"}</p>
      {isError ? <EmptyState variant="error" title={lang === "ar" ? "تعذر تحميل الفرص" : "Could not load opportunities"} primaryAction={{ label: lang === "ar" ? "إعادة المحاولة" : "Try again", onClick: () => void refetch() }} /> : isLoading ? (
        <SkeletonTable rows={8} />
      ) : data.length === 0 ? (
        <EmptyState title={t("empty_opportunities")} description={t("empty_desc_opportunities")} />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="no-results"
          title={t("empty_title_no_results")}
          description={t("empty_desc_no_results")}
          secondaryAction={{ label: t("empty_clear_filters"), onClick: clearFilters }}
        />
      ) : view === "cards" ? (
        <div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {win.visible.map((o) => <OpportunityCard key={o.id} o={o} lang={lang} />)}
          </div>

        <ListWindowFooter win={win} />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/70 bg-surface/60">
          {/* Image 03: project, customer, stage, next action — readable without zooming. */}
          <Table className="min-w-[760px]">
            <TableCaption>{t("nav_opportunities")}</TableCaption>
            <TableHeader className="sticky top-0 z-10"><TableRow>
              {([
                ["project_name", lang === "ar" ? "المشروع" : "Project"],
                ["client_company", lang === "ar" ? "العميل" : "Customer"],
                ["stage", lang === "ar" ? "المرحلة" : "Stage"],
                ["next_action", lang === "ar" ? "الإجراء التالي" : "Next action"],
                ["amount", lang === "ar" ? "القيمة" : "Value"],
              ] as const).map(([key, label]) => <TableHead key={key} aria-sort={sort?.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}><SortHeader label={label} active={sort?.key === key} dir={sort?.dir} onClick={() => toggleSort(key)} /></TableHead>)}
            </TableRow></TableHeader>
            <TableBody>{win.visible.map((o: any) => {
              const rfq = latestRfq(o);
              const amount = opportunityValue(o as never);
              const st = resolveCanonicalStage(o).stage;
              const late = o.next_action_due && o.next_action_due < riyadhDay();
              return <TableRow key={o.id} className="align-top">
                {/* The project name is this row's header: it is what identifies
                    the record a screen reader is reading cells from. */}
                <TableHead scope="row" className="max-w-sm whitespace-normal text-base font-normal text-foreground">
                  <Link to="/opportunities/$id" params={{ id: o.id }} className="font-semibold text-foreground hover:underline" title={o.project_name}>{o.project_name}</Link>
                  <div className="mt-0.5 text-sm text-muted-foreground">
                    {[rfq?.rfq_number ?? o.project_code, o.contractor_company?.name ?? o.main_contractor].filter(Boolean).join(" · ")}
                  </div>
                </TableHead>
                <TableCell className="max-w-48 text-base">{o.company?.name ?? o.client ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-base">
                  {st ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: STAGE_DOT[st] ?? "var(--muted-foreground)" }} aria-hidden="true" />
                      {t(canonicalStageLabelKey(st))}
                    </span>
                  ) : "—"}
                </TableCell>
                <TableCell className="max-w-xs whitespace-normal text-base">
                  {o.next_action || <span className="text-muted-foreground">{lang === "ar" ? "غير مسجل" : "Not recorded"}</span>}
                  {o.next_action_due ? <span className={`num block text-sm ${late ? "font-semibold text-destructive-on-tint" : "text-muted-foreground"}`} data-tabular="true">{o.next_action_due}</span> : null}
                </TableCell>
                <TableCell className="num whitespace-nowrap text-base">{amount === null ? (lang === "ar" ? "غير مسجل" : "Not recorded") : formatCurrency(amount, lang, o.currency)}</TableCell>
              </TableRow>;
            })}</TableBody>
          </Table>

        <ListWindowFooter win={win} />
        </div>
      )}
    </div>
  );
}

/** Stage colours: the house pipeline ramp (styles.css --stage-*), outcomes in their own tones. */
const STAGE_DOT: Record<string, string> = {
  qualified: "var(--stage-1)", rfq_received: "var(--stage-2)", pricing: "var(--stage-3)", jih: "var(--stage-4)",
  jih_bafo: "var(--stage-5)", under_negotiation: "var(--stage-6)", verbally_awarded: "var(--stage-7)",
  contract_received: "var(--stage-8)", contract_signed: "var(--stage-9)",
  won: "var(--won)", lost: "var(--destructive)", on_hold: "var(--muted-foreground)",
};

function SortHeader({
  label,
  active,
  dir,
  onClick,
  className,
}: {
  label: string;
  active?: boolean;
  dir?: "asc" | "desc";
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1 text-start transition-colors hover:text-foreground ${active ? "text-foreground" : ""} ${className ?? ""}`}
    >
      {label}
      {active ? (
        dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-40" />
      )}
    </button>
  );
}
