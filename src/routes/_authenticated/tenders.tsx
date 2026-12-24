import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Gavel, AlertTriangle, Trophy, GitMerge, History, Info, Sparkles } from "lucide-react";
import { AiRiskAssessment } from "@/components/phc/AiRiskAssessment";
import { KpiRow } from "@/components/phc/KpiRow";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/phc/PageHeader";
import { KpiCard } from "@/components/phc/KpiCard";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { ActionDialog, type DialogField } from "@/components/phc/ActionDialog";
import { useI18n, formatCurrency } from "@/lib/i18n";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canChangeCommercialStage, canManageSalesPipeline } from "@/lib/roles";
import { createRfqWithOpportunity } from "@/lib/rfq-actions";
import { overrideSalesStage, type SalesStage } from "@/lib/workflow-actions";
import { parseMoneyInput } from "@/lib/opportunity-collab-actions";
import {
  advanceTenderStage, requestTenderConversion, nextTenderStages, updateTender,
  TENDER_STAGES, type TenderStage,
} from "@/lib/tender-actions";
import { CommunicationActions } from "@/components/phc/CommunicationActions";
import { CommunicationTimeline } from "@/components/phc/CommunicationTimeline";
import { ArchivedBadge } from "@/components/phc/RecordLifecycleMenu";
import { Button, Card, Flex, Input, Modal, Segmented, Table, Tag } from "antd";

export const Route = createFileRoute("/_authenticated/tenders")({
  head: () => ({ meta: [{ title: "Tender Monitor — PHC" }, { name: "robots", content: "noindex" }] }),
  component: TenderMonitor,
});

function stageTone(s: TenderStage): "positive" | "attention" | "danger" | "muted" | "neutral" {
  if (s === "converted_to_jih") return "positive";
  if (s === "tender_lost_or_archived") return "danger";
  if (s === "awarded_to_contractor") return "attention";
  return "neutral";
}

function fieldsForTenderStage(t: string, tt: (k: string) => string, contractors: any[]): DialogField[] {
  if (t === "awarded_to_contractor") {
    return [
      { key: "main_contractor_id", type: "select", label: tt("wf_contractor"), required: true, options: contractors.map((c: any) => ({ value: c.id, label: c.name })) },
      { key: "award_evidence", type: "textarea", label: tt("wf_evidence"), required: true },
    ];
  }
  if (t === "tender_lost_or_archived") {
    return [{ key: "archive_reason", type: "textarea", label: tt("wf_loss_reason"), required: true }];
  }
  return [{ key: "notes", type: "textarea", label: tt("wf_notes") }];
}

// The PHC Tender Conversion Review — the questions that gate RFQ/Tender -> JIH.
function conversionReviewFields(tt: (k: string) => string, tender: any): DialogField[] {
  const yn = [
    { value: "yes", label: tt("conv_yes") },
    { value: "no", label: tt("conv_no") },
  ];
  return [
    { key: "project_stage_suitable", type: "select", label: tt("conv_stage_suitable"), required: true, options: yn },
    { key: "package_not_closed", type: "select", label: tt("conv_package_open"), required: true, options: yn },
    {
      key: "estimated_signage_value",
      type: "text",
      label: tt("conv_signage_value"),
      required: true,
      defaultValue: tender?.estimated_signage_value ?? tender?.estimated_project_value ?? "",
    },
    { key: "contact_plan_ready", type: "select", label: tt("conv_contact_plan"), required: true, options: yn },
    {
      key: "main_contractor_confirmed",
      type: "select",
      label: tt("conv_contractor_confirmed"),
      required: true,
      defaultValue: tender?.main_contractor_id ? "yes" : "",
      options: yn,
    },
    {
      key: "signage_package_status",
      type: "select",
      label: tt("conv_package_status"),
      required: true,
      options: [
        { value: "confirmed", label: "Confirmed / open" },
        { value: "likely", label: "Likely" },
        { value: "unknown", label: "Unknown" },
        { value: "no_package_identified", label: "No package" },
      ],
    },
    {
      key: "signage_package_confidence",
      type: "select",
      label: tt("conv_package_confidence"),
      required: true,
      defaultValue: tender?.signage_potential ?? "",
      options: [
        { value: "high", label: "High" },
        { value: "medium", label: "Medium" },
        { value: "low", label: "Low" },
      ],
    },
    { key: "conversion_reason", type: "textarea", label: tt("conv_reason"), required: true },
  ];
}

function daysUntil(d?: string | null): number | null {
  if (!d) return null;
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.round((dt.getTime() - Date.now()) / 86400000);
}

function TenderMonitor() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [advance, setAdvance] = useState<{ tender: any; toStage: TenderStage } | null>(null);
  const [convertReview, setConvertReview] = useState<any | null>(null);
  const [classFilter, setClassFilter] = useState<"all" | "A" | "B" | "C">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"board" | "table">("board");
  const [historyTender, setHistoryTender] = useState<{ id: string; label: string } | null>(null);
  const [riskTender, setRiskTender] = useState<{ id: string; label: string } | null>(null);
  // Every tender opens its details (Marie, 2026-11-22: a new tender showed only its action icons).
  const [detail, setDetail] = useState<any | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  // Marie, 2026-12-01: a tender we already quote (BAFO, revisions) is followed as a deal, with the full page.
  const [toDeal, setToDeal] = useState<any | null>(null);
  // Marie, 2026-12-01: clicking a tender opens the deal page. With no deal yet,
  // it starts one (contractor + stage) and lands on its page; read-only users
  // and the card's info icon get the summary instead.
  const openTender = (x: any) => (x.converted_opportunity_id
    ? navigate({ to: "/opportunities/$id", params: { id: x.converted_opportunity_id } })
    : canEditTender(x) ? setToDeal(x) : setDetail(x));
  const { user, roles } = useAuth();
  const canEditTender = (x: any) => !!x && (x.tender_owner_id === user?.id || canManageSalesPipeline(roles));
  const tstageLabel = (s: string) => t(`tstage_${s}` as never);

  const { data: tenders = [], isLoading } = useQuery({
    queryKey: ["tenders"],
    queryFn: async () => (await supabase.from("tenders").select("*, main_contractor:companies!tenders_main_contractor_id_fkey(id, name)").order("updated_at", { ascending: false })).data ?? [],
  });
  const { data: companies = [] } = useQuery({
    queryKey: ["companies-min"],
    queryFn: async () => (await supabase.from("companies").select("id, name").order("name")).data ?? [],
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["tenders"] });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenders
      .filter((x: any) => showArchived || !x.archived_at)
      .filter((x: any) => classFilter === "all" || x.tender_priority_classification === classFilter)
      .filter((x: any) => !q || (x.tender_name ?? "").toLowerCase().includes(q) || (x.main_contractor?.name ?? "").toLowerCase().includes(q));
  }, [tenders, classFilter, query, showArchived]);

  const kpis = useMemo(() => {
    const active = tenders.filter((x: any) => !["converted_to_jih", "tender_lost_or_archived"].includes(x.tender_stage)).length;
    const awarded = tenders.filter((x: any) => x.tender_stage === "awarded_to_contractor").length;
    const converted = tenders.filter((x: any) => x.tender_stage === "converted_to_jih").length;
    const urgent = tenders.filter((x: any) => {
      const d = daysUntil(x.expected_award_date);
      return d != null && d <= 14 && !["converted_to_jih", "tender_lost_or_archived"].includes(x.tender_stage);
    }).length;
    return { active, awarded, converted, urgent };
  }, [tenders]);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow="Execution"
        title={t("nav_tenders")}
        description={t("tender_monitor_intro" as never) !== "tender_monitor_intro" ? t("tender_monitor_intro" as never) : "Track live tenders, deadlines, and conversion readiness."}
        actions={
          <Link to="/lead-tender-inbox" className="inline-flex items-center gap-1.5 rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-xs font-medium text-amber-light hover:bg-amber/20">
            <Plus className="h-3.5 w-3.5" />
            {t("ibx_new_item")}
          </Link>
        }
      />

      <KpiRow>
        <KpiCard label={t("nav_tenders")} value={tenders.length} icon={<Gavel className="h-3.5 w-3.5" />} hint={`${kpis.active} active`} />
        <KpiCard label="Award pressure ≤ 14d" value={kpis.urgent} icon={<AlertTriangle className="h-3.5 w-3.5" />} />
        <KpiCard label={t("tstage_awarded_to_contractor")} value={kpis.awarded} icon={<Trophy className="h-3.5 w-3.5" />} />
        <KpiCard label={t("tstage_converted_to_jih")} value={kpis.converted} icon={<GitMerge className="h-3.5 w-3.5" />} />
      </KpiRow>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-xs">
          <Input
            prefix={<Search size={14} aria-hidden="true" />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tenders or contractor"
            aria-label="Search tenders or contractor"
          />
        </div>
        <Flex wrap align="center" gap={8}>
          <Flex wrap gap={4}>
            {(["all", "A", "B", "C"] as const).map((c) => (
              <Tag.CheckableTag key={c} checked={classFilter === c} onChange={() => setClassFilter(c)}>
                {c === "all" ? t("crm_filter_all_types") : c}
              </Tag.CheckableTag>
            ))}
            <Tag.CheckableTag checked={showArchived} onChange={() => setShowArchived((v) => !v)}>
              {t("lifecycle_include_archived")}
            </Tag.CheckableTag>
          </Flex>
          <Segmented
            size="small"
            value={view}
            onChange={(v) => setView(v as "board" | "table")}
            options={(["board", "table"] as const).map((v) => ({ value: v, label: <span className="capitalize">{v}</span> }))}
          />
        </Flex>
      </div>

      {isLoading ? (
        <SkeletonTable rows={6} />
      ) : filtered.length === 0 ? (
        tenders.length === 0 ? (
          <EmptyState
            icon={Gavel}
            title={t("empty_title_tenders")}
            description={t("empty_desc_tenders")}
            primaryAction={{ label: t("ibx_new_item"), onClick: () => navigate({ to: "/lead-tender-inbox" }), icon: Plus }}
          />
        ) : (
          <EmptyState
            variant="no-results"
            title={t("empty_title_no_results")}
            description={t("empty_desc_no_results")}
            secondaryAction={{ label: t("empty_clear_filters"), onClick: () => { setClassFilter("all"); setQuery(""); } }}
          />
        )
      ) : view === "board" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {TENDER_STAGES.map((stage) => {
            const items = filtered.filter((x: any) => x.tender_stage === stage);
            return (
              <Card key={stage} size="small" styles={{ body: { padding: 12 } }}>
                <div className="mb-3 flex items-center justify-between">
                  <StatusPill tone={stageTone(stage)}>{tstageLabel(stage)}</StatusPill>
                  <span className="text-xs text-muted-foreground num" data-tabular="true">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((x: any) => {
                    const d = daysUntil(x.expected_award_date);
                    const urgent = d != null && d <= 14 && d >= 0;
                    const overdue = d != null && d < 0;
                    return (
                      <div key={x.id} className="rounded-md border border-border/70 bg-background/40 px-3 py-2">
                        <div className="flex items-start justify-between gap-2">
                          <Button type="link" size="small" onClick={() => openTender(x)} className="truncate !px-0 text-start text-sm font-medium">{x.tender_name}</Button>
                          <ArchivedBadge archived={!!x.archived_at} />
                          {x.tender_priority_classification ? <StatusPill tone="muted">{x.tender_priority_classification}</StatusPill> : null}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {x.main_contractor?.name ? `${x.main_contractor.name} · ` : ""}
                          <span className="num" data-tabular="true">{formatCurrency(x.estimated_project_value, lang, "SAR")}</span>
                        </div>
                        {d != null ? (
                          <div className={`mt-1 flex items-center gap-1 text-xs ${overdue ? "text-destructive" : urgent ? "text-amber-light" : "text-muted-foreground"}`}>
                            {(overdue || urgent) ? <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
                            <span>{overdue ? `${t("urgency_overdue")} ${Math.abs(d)}d` : urgent ? `${t("urgency_due_soon")} · ${d}d` : `${d}d`}</span>
                          </div>
                        ) : null}
                        <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1">
                          <Button
                            size="small"
                            onClick={() => setDetail(x)}
                            title={lang === "ar" ? "التفاصيل" : "Details"}
                            aria-label={lang === "ar" ? "التفاصيل" : "Details"}
                            icon={<Info className="h-3 w-3" />}
                          />
                          <Button
                            size="small"
                            onClick={() => setHistoryTender({ id: x.id, label: x.tender_name })}
                            title={t("comm_history")}
                            aria-label={t("comm_history")}
                            icon={<History className="h-3 w-3" />}
                          />
                          <Button
                            size="small"
                            onClick={() => setRiskTender({ id: x.id, label: x.tender_name })}
                            title={lang === "ar" ? "تقييم المخاطر" : "Risk Assessment"}
                            aria-label={lang === "ar" ? "تقييم المخاطر" : "Risk Assessment"}
                            icon={<Sparkles className="h-3 w-3" />}
                          />
                          <CommunicationActions
                            size="xs"
                            linked={{
                              type: "tender",
                              id: x.id,
                              label: x.tender_name,
                              tenderId: x.id,
                              companyId: x.main_contractor?.id ?? null,
                            }}
                            emailTemplate="tender_clarification"
                            emailContext={{
                              tenderName: x.tender_name,
                              companyName: x.main_contractor?.name ?? null,
                              projectName: x.tender_name,
                            }}
                          />
                          {stage === "awarded_to_contractor" ? (
                            <Button size="small" color="green" variant="outlined" onClick={() => setConvertReview(x)}>
                              {t("wf_request_conversion")}
                            </Button>
                          ) : null}
                          {nextTenderStages(stage).map((ns) => (
                            <Button key={ns} size="small" onClick={() => setAdvance({ tender: x, toStage: ns })}>
                              → {tstageLabel(ns)}
                            </Button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {items.length === 0 ? <div className="text-xs text-muted-foreground">—</div> : null}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Table<any>
          aria-label={t("nav_tenders")}
          rowKey="id"
          dataSource={filtered}
          pagination={false}
          scroll={{ x: "max-content" }}
          columns={[
            {
              key: "tender", title: "Tender",
              render: (_: unknown, x: any) => <Button type="link" size="small" onClick={() => openTender(x)} className="!px-0 text-start font-medium">{x.tender_name}</Button>,
            },
            { key: "contractor", title: "Contractor", render: (_: unknown, x: any) => <span className="text-muted-foreground">{x.main_contractor?.name ?? "—"}</span> },
            { key: "stage", title: "Stage", render: (_: unknown, x: any) => <StatusPill tone={stageTone(x.tender_stage)}>{tstageLabel(x.tender_stage)}</StatusPill> },
            { key: "class", title: "Class", render: (_: unknown, x: any) => <span className="text-muted-foreground">{x.tender_priority_classification ?? "—"}</span> },
            {
              key: "value", title: "Value", align: "end" as const,
              render: (_: unknown, x: any) => <span className="text-foreground num" data-tabular="true">{formatCurrency(x.estimated_project_value, lang, "SAR")}</span>,
            },
            {
              key: "deadline", title: "Deadline", align: "end" as const,
              render: (_: unknown, x: any) => {
                const d = daysUntil(x.expected_award_date);
                const overdue = d != null && d < 0;
                const urgent = d != null && d <= 14 && d >= 0;
                return (
                  <span className={`num ${overdue ? "text-destructive" : urgent ? "text-amber-light" : "text-muted-foreground"}`} data-tabular="true">
                    {d == null ? "—" : (
                      <span className="inline-flex items-center justify-end gap-1">
                        {(overdue || urgent) ? <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
                        {overdue ? `${t("urgency_overdue")} ${Math.abs(d)}d` : urgent ? `${t("urgency_due_soon")} · ${d}d` : `${d}d`}
                      </span>
                    )}
                  </span>
                );
              },
            },
          ]}
        />
      )}

      <ActionDialog
        recordId={advance?.tender?.id}
        open={!!advance}
        onOpenChange={(o) => !o && setAdvance(null)}
        title={advance ? `${t("wf_move_to")}: ${tstageLabel(advance.toStage)}` : ""}
        submitLabel={t("wf_advance_stage")}
        fields={advance ? fieldsForTenderStage(advance.toStage, (k) => t(k as never), companies) : []}
        onSubmit={async (v) => {
          if (!advance) return;
          try {
            await advanceTenderStage({ tenderId: advance.tender.id, toStage: advance.toStage, fields: v });
            toast.success(t("crm_saved"));
            refresh();
          } catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          throw e;
        }
        }}
      />

      <ActionDialog
        recordId={convertReview?.id}
        open={!!convertReview}
        onOpenChange={(o) => !o && setConvertReview(null)}
        title={t("conv_review_title")}
        submitLabel={t("wf_request_conversion")}
        fields={convertReview ? conversionReviewFields((k) => t(k as never), convertReview) : []}
        onSubmit={async (v) => {
          if (!convertReview) return;
          try {
            const r: any = await requestTenderConversion(convertReview.id, {
              project_stage_suitable: v.project_stage_suitable === "yes",
              package_not_closed: v.package_not_closed === "yes",
              estimated_signage_value: v.estimated_signage_value ? Number(v.estimated_signage_value) : null,
              contact_plan_ready: v.contact_plan_ready === "yes",
              main_contractor_confirmed: v.main_contractor_confirmed === "yes",
              signage_package_status: v.signage_package_status || null,
              signage_package_confidence: v.signage_package_confidence || null,
              conversion_reason: v.conversion_reason || null,
            });
            toast.success(r?.pending_exception ? t("wf_pending_exception") : r?.pending_approval ? t("wf_pending_approval") : t("crm_saved"));
            qc.invalidateQueries({ queryKey: ["approvals"] });
            qc.invalidateQueries({ queryKey: ["tenders"] });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
        }}
      />

      <Modal open={!!detail} onCancel={() => setDetail(null)} title={detail?.tender_name ?? ""} footer={null} width={672} destroyOnHidden>
          {detail ? (
            <div className="grid gap-4">
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {([
                  [lang === "ar" ? "المرحلة" : "Stage", tstageLabel(detail.tender_stage)],
                  [lang === "ar" ? "التصنيف" : "Class", detail.tender_priority_classification],
                  [lang === "ar" ? "النوع" : "Type", detail.tender_subtype],
                  [lang === "ar" ? "المصدر" : "Source", detail.source],
                  [lang === "ar" ? "المقاول الرئيسي" : "Main contractor", detail.main_contractor?.name],
                  [lang === "ar" ? "المقاول الفائز" : "Winning contractor", detail.winning_contractor_name],
                  [lang === "ar" ? "قيمة المشروع" : "Project value", detail.estimated_project_value != null ? formatCurrency(detail.estimated_project_value, lang, "SAR") : null],
                  [lang === "ar" ? "قيمة اللوحات" : "Signage value", detail.estimated_signage_value != null ? formatCurrency(detail.estimated_signage_value, lang, "SAR") : null],
                  [lang === "ar" ? "الترسية المتوقعة" : "Expected award", detail.expected_award_date],
                  [lang === "ar" ? "المتابعة التالية" : "Next follow-up", detail.next_follow_up_date],
                  [lang === "ar" ? "أُضيفت" : "Added", String(detail.created_at ?? "").slice(0, 10)],
                ] as [string, unknown][]).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[9rem_1fr] gap-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium text-foreground">{v == null || v === "" ? "—" : String(v)}</dd>
                  </div>
                ))}
              </dl>
              {detail.converted_opportunity_id ? (
                <Link to="/opportunities/$id" params={{ id: detail.converted_opportunity_id }} className="text-sm font-medium text-primary hover:underline">
                  {lang === "ar" ? "فتح الفرصة المحوّلة" : "Open the converted opportunity"}
                </Link>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {canEditTender(detail) && !detail.converted_opportunity_id ? (
                  <Button type="primary" onClick={() => { setToDeal(detail); setDetail(null); }}>{lang === "ar" ? "متابعة كفرصة (صفحة كاملة)" : "Follow up as a deal (full page)"}</Button>
                ) : null}
                {canEditTender(detail) ? (
                  <Button type="primary" onClick={() => { setEditing(detail); setDetail(null); }}>{lang === "ar" ? "تعديل / إكمال البيانات" : "Edit / complete details"}</Button>
                ) : null}
                <Button onClick={() => { setHistoryTender({ id: detail.id, label: detail.tender_name }); setDetail(null); }}>{t("comm_history")}</Button>
                <Button onClick={() => { setRiskTender({ id: detail.id, label: detail.tender_name }); setDetail(null); }}>{lang === "ar" ? "تقييم المخاطر" : "Risk assessment"}</Button>
              </div>
            </div>
          ) : null}
      </Modal>

      <ActionDialog
        recordId={toDeal?.id}
        open={!!toDeal}
        onOpenChange={(o) => !o && setToDeal(null)}
        title={lang === "ar" ? "متابعة المناقصة كفرصة" : "Follow this tender up as a deal"}
        description={lang === "ar"
          ? "تُنشأ فرصة على مسار المناقصات مرتبطة بهذه المناقصة، بصفحتها الكاملة: الملاحظات، سجل التسعير، المراحل. مقاول واحد لكل فرصة."
          : "A deal on the Tender track is created and linked to this tender, with the full page: notes, pricing history, stages. One contractor per deal."}
        submitLabel={lang === "ar" ? "إنشاء الفرصة وفتحها" : "Create and open the deal"}
        fields={toDeal ? [
          { key: "contractor", type: "autocomplete", label: lang === "ar" ? "المقاول الذي سعّرنا له" : "The contractor we quoted", required: true,
            suggestions: companies.map((c: any) => c.name), defaultValue: toDeal.main_contractor?.name ?? "" },
          { key: "stage", type: "select", label: lang === "ar" ? "المرحلة الحالية" : "Where it stands now", required: true, defaultValue: "jih_bafo",
            options: (["rfq_received", "pricing", "jih", "jih_bafo", "under_negotiation"] as SalesStage[])
              .filter((x) => x === "rfq_received" || canChangeCommercialStage(roles))
              .map((x) => ({ value: x, label: t(`sstage_${x}` as never) })) },
          { key: "contactName", type: "text", label: lang === "ar" ? "جهة الاتصال (اختياري)" : "Contact (optional)" },
          { key: "contactPhone", type: "phone", label: lang === "ar" ? "الجوال (اختياري)" : "Mobile (optional)" },
          { key: "due", type: "date", label: lang === "ar" ? "موعد الرد / BAFO" : "Reply / BAFO due", required: true, defaultValue: toDeal.next_follow_up_date ?? toDeal.expected_award_date ?? "" },
        ] : []}
        onSubmit={async (v) => {
          if (!toDeal) return;
          try {
            const existing = companies.find((c: any) => c.name.trim().toLowerCase() === v.contractor.trim().toLowerCase());
            const res = await createRfqWithOpportunity({
              companyName: v.contractor.trim(),
              existingCompanyId: existing?.id ?? null,
              contactName: v.contactName?.trim() ?? "",
              contactPhone: v.contactPhone?.trim() ?? "",
              projectScope: toDeal.tender_name,
              responseDueDate: v.due,
              estimatedValue: toDeal.estimated_signage_value ?? null,
              opportunityType: "tender",
              sourceType: "tender_monitor",
            });
            await supabase.from("opportunities").update({ source_tender_id: toDeal.id, main_contractor_id: existing?.id ?? null } as never).eq("id", res.opportunityId);
            await supabase.from("tenders").update({ converted_opportunity_id: res.opportunityId }).eq("id", toDeal.id);
            if (v.stage && v.stage !== "rfq_received") {
              await overrideSalesStage({ opportunityId: res.opportunityId, toStage: v.stage as SalesStage, reason: "Tender followed up as a deal from the Tender Monitor" });
            }
            toast.success(lang === "ar" ? "أُنشئت الفرصة" : "Deal created");
            setToDeal(null);
            refresh();
            navigate({ to: "/opportunities/$id", params: { id: res.opportunityId } });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
            throw e;
          }
        }}
      />
      <ActionDialog
        recordId={editing?.id}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={lang === "ar" ? "تعديل بيانات المناقصة" : "Edit tender details"}
        submitLabel={t("action_save")}
        fields={editing ? [
          { key: "tender_name", type: "text", label: lang === "ar" ? "الاسم" : "Name", required: true, defaultValue: editing.tender_name ?? "" },
          { key: "cls", type: "select", label: lang === "ar" ? "التصنيف" : "Class", defaultValue: editing.tender_priority_classification ?? "",
            options: [{ value: "", label: "—" }, ...["A", "B", "C"].map((x) => ({ value: x, label: x }))] },
          { key: "subtype", type: "select", label: lang === "ar" ? "النوع" : "Type", defaultValue: editing.tender_subtype ?? "",
            options: [{ value: "", label: "—" }, { value: "contractor", label: lang === "ar" ? "مقاول" : "Contractor" }, { value: "government", label: lang === "ar" ? "حكومي" : "Government" }] },
          { key: "source", type: "text", label: lang === "ar" ? "المصدر" : "Source", defaultValue: editing.source ?? "" },
          { key: "contractor", type: "select", label: lang === "ar" ? "المقاول الرئيسي" : "Main contractor", defaultValue: editing.main_contractor_id ?? "",
            options: [{ value: "", label: "—" }, ...companies.map((c: any) => ({ value: c.id, label: c.name }))] },
          { key: "project_value", type: "text", label: lang === "ar" ? "قيمة المشروع (ر.س)" : "Project value (SAR)", defaultValue: editing.estimated_project_value != null ? String(editing.estimated_project_value) : "" },
          { key: "signage_value", type: "text", label: lang === "ar" ? "قيمة اللوحات (ر.س)" : "Signage value (SAR)", defaultValue: editing.estimated_signage_value != null ? String(editing.estimated_signage_value) : "" },
          { key: "award", type: "date", label: lang === "ar" ? "الترسية المتوقعة" : "Expected award", defaultValue: editing.expected_award_date ?? "" },
          { key: "follow_up", type: "date", label: lang === "ar" ? "المتابعة التالية" : "Next follow-up", defaultValue: editing.next_follow_up_date ?? "" },
        ] : []}
        onSubmit={async (v) => {
          if (!editing) return;
          const money = (x: string | undefined) => {
            const n = parseMoneyInput(x);
            if (n === undefined) { toast.error(t("figures_bad_number")); throw new Error("bad number"); }
            return n;
          };
          try {
            await updateTender(editing.id, {
              tender_name: v.tender_name.trim(),
              tender_priority_classification: (v.cls || null) as "A" | "B" | "C" | null,
              tender_subtype: (v.subtype || null) as "contractor" | "government" | null,
              source: v.source?.trim() || null,
              main_contractor_id: v.contractor || null,
              estimated_project_value: money(v.project_value),
              estimated_signage_value: money(v.signage_value),
              expected_award_date: v.award || null,
              next_follow_up_date: v.follow_up || null,
            });
            toast.success(t("crm_saved"));
            setEditing(null);
            refresh();
          } catch (e) {
            if (!(e instanceof Error && e.message === "bad number")) toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
            throw e;
          }
        }}
      />

      <Modal open={!!historyTender} onCancel={() => setHistoryTender(null)} footer={null} width={512} destroyOnHidden
        title={historyTender ? `${t("comm_history")} — ${historyTender.label}` : t("comm_history")}>
        {historyTender ? <CommunicationTimeline filter={{ tenderId: historyTender.id }} /> : null}
      </Modal>

      <Modal open={!!riskTender} onCancel={() => setRiskTender(null)} footer={null} width={512} destroyOnHidden title={riskTender?.label ?? ""}>
          {riskTender ? (
            <AiRiskAssessment
              entityType="tenders"
              entityId={riskTender.id}
              agentKey="commercial_risk_assessment"
              title={lang === "ar" ? "تقييم المخاطر" : "Risk Assessment"}
            />
          ) : null}
      </Modal>

    </div>
  );
}
