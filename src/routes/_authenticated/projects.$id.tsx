import { createFileRoute, Link } from "@tanstack/react-router";
import { numberWithEnterer } from "@/lib/person-label";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/phc/PageHeader";
import { Panel } from "@/components/phc/Panel";
import { DataField } from "@/components/phc/DataField";
import { StatusPill } from "@/components/phc/StatusPill";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonForm } from "@/components/phc/Skeleton";
import { ActionDialog } from "@/components/phc/ActionDialog";
import { listTeamMembers } from "@/lib/opportunity-actions";
import { isAssignableTeamMember } from "@/lib/team-members";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useI18n, formatCurrency } from "@/lib/i18n";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { assignProjectOwner, updateProject, verifyProject, type ProjectStage, type ProjectRow, type SourceConfidence } from "@/lib/crm-actions";
import { canApproveCommercialAction, canEditProject, canEditProjectBudget } from "@/lib/roles";
import { EmailComposeButton } from "@/components/phc/EmailComposeButton";
import { getProjectCoverUrl, uploadProjectCover, validateProjectCoverFile } from "@/lib/project-cover-actions";
import { ProjectKanban } from "@/components/phc/ProjectKanban";
import { ProjectBudget } from "@/components/phc/ProjectBudget";
import { DocumentsPanel } from "@/components/phc/DocumentsPanel";
import { sumOpportunityValue } from "@/lib/sales-kpis";
import { SITE_PROGRESS_STEPS, SITE_STAGES, siteProgressPct, siteStageLabel } from "@/lib/project-tracking";

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "Project — PHC" }, { name: "robots", content: "noindex" }] }),
  component: ProjectDetail,
});

const PROJECT_STAGES: ProjectStage[] = [...SITE_STAGES, "unknown"];

const SOURCE_CONFIDENCE_LEVELS: SourceConfidence[] = ["high", "medium", "low"];

type CompanyRef = { id: string; name: string } | null;
type OpportunityRef = {
  id: string; project_name: string; stage: string;
  estimated_value_max: number | null; currency: string;
  // Phase 5 (system-redesign request): a project can have several
  // opportunities — one per competing contractor — each with its own
  // package/BOQ tracking, independent of the others. Surfaced here so this
  // page answers "how do we monitor variable package/BOQ per contractor for
  // this project" without opening every linked opportunity individually.
  main_contractor: CompanyRef;
  signage_package_status: string | null;
  boqs: { status: string }[];
};
type ProjectDetailRow = ProjectRow & {
  main_contractor: CompanyRef;
  owner_company: CompanyRef;
  consultant: CompanyRef;
  opportunities: OpportunityRef[];
};

function humanize(s: string | null | undefined) {
  if (!s) return "—";
  return s.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function ProjectDetail() {
  const { id } = Route.useParams();
  const { t, lang } = useI18n();
  const { roles, user } = useAuth();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [tab, setTab] = useState<"overview" | "pipeline" | "budget" | "opportunities">("overview");
  const isManager = canApproveCommercialAction(roles);

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: async () =>
      (
        await supabase
          .from("projects")
          .select(
            "*, main_contractor:companies!projects_main_contractor_id_fkey(id, name), owner_company:companies!projects_owner_company_id_fkey(id, name), consultant:companies!projects_consultant_id_fkey(id, name), opportunities:opportunities!opportunities_project_id_fkey(id, project_name, stage, estimated_value_max, currency, signage_package_status, main_contractor:companies!opportunities_main_contractor_id_fkey(id, name), boqs(status))",
          )
          .eq("id", id)
          .single()
      ).data as ProjectDetailRow | null,
  });

  // Permissions depend on who owns the project, so they are derived from the
  // row rather than from roles alone. The rules live in roles.ts and mirror
  // can_edit_project / can_edit_project_budget in the database.
  const ownerCtx = { ownerId: (project?.owner_id as string | null) ?? null, userId: user?.id ?? null };
  const mayEditProject = canEditProject(roles, ownerCtx);
  const mayEditBudget = canEditProjectBudget(roles, ownerCtx);

  const ownerQ = useQuery({
    queryKey: ["project-owner", project?.owner_id],
    enabled: !!project?.owner_id,
    queryFn: async () =>
      (await supabase.from("profiles").select("full_name, email").eq("id", project!.owner_id!).maybeSingle()).data,
  });
  const teamQ = useQuery({ queryKey: ["team"], queryFn: listTeamMembers, enabled: isManager });

  // Who entered this project, to sit beside its number. A separate read rather
  // than a PostgREST embed: `projects.created_by` carries no foreign key to
  // profiles, so an embed would silently return nothing.
  const entererQ = useQuery({
    queryKey: ["project-enterer", project?.created_by],
    enabled: !!project?.created_by,
    queryFn: async () =>
      (
        await supabase
          .from("profiles")
          .select("full_name, email, sales_code")
          .eq("id", project!.created_by!)
          .maybeSingle()
      ).data,
  });

  const coverUrlQ = useQuery({
    queryKey: ["project-cover", id, project?.cover_image_path],
    queryFn: () => getProjectCoverUrl(project?.cover_image_path ?? null),
    enabled: !!project,
  });

  const [uploadingCover, setUploadingCover] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleCoverSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !project) return;
    const check = validateProjectCoverFile(file);
    if (!check.ok) {
      toast.error(
        check.reason === "file_too_large"
          ? (lang === "ar" ? "الصورة أكبر من 10 ميجابايت" : "Image is larger than 10MB")
          : (lang === "ar" ? "نوع الملف غير مسموح" : "File type not allowed"),
      );
      return;
    }
    setUploadingCover(true);
    try {
      await uploadProjectCover(project.id, file);
      toast.success(lang === "ar" ? "تم تحديث صورة الغلاف" : "Cover photo updated");
      qc.invalidateQueries({ queryKey: ["project", id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : (lang === "ar" ? "فشل رفع الصورة" : "Upload failed"));
    } finally {
      setUploadingCover(false);
    }
  }

  if (isLoading) return <SkeletonForm />;
  if (!project) return <EmptyState message={t("crm_no_projects")} />;
  const p = project;
  const oppCount = p.opportunities?.length ?? 0;
  const oppValue = sumOpportunityValue((p.opportunities ?? []) as never).total;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link to="/projects" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> {t("nav_projects")}
      </Link>

      {/* Cover photo */}
      <div className={coverUrlQ.data ? "group relative h-40 overflow-hidden rounded-xl border border-border/70 bg-surface sm:h-56" : "relative flex min-h-12 items-center justify-end"}>
        {coverUrlQ.data ? (
          <img src={coverUrlQ.data} alt={p.name} className="h-full w-full object-cover" />
        ) : (
          null
        )}
        {mayEditProject ? (
          <>
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleCoverSelected} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingCover}
              className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur transition-opacity hover:bg-background disabled:opacity-60"
            >
              {uploadingCover ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {coverUrlQ.data ? (lang === "ar" ? "تغيير الصورة" : "Change photo") : (lang === "ar" ? "إضافة صورة" : "Add photo")}
            </button>
          </>
        ) : null}
      </div>

      <PageHeader
        eyebrow={siteStageLabel(p.project_stage, lang)}
        title={p.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusPill tone={p.verification_status === "verified" ? "positive" : "attention"}>
              {p.verification_status === "verified" ? t("crm_verified") : t("crm_pending_verification")}
            </StatusPill>
            {p.project_number ? (
              <span className="num rounded border border-border/70 px-1.5 py-0.5 text-2xs text-muted-foreground" data-tabular="true">
                {numberWithEnterer(p.project_number, entererQ.data)}
              </span>
            ) : null}
            {p.owner_id ? (
              <span className="text-xs text-muted-foreground">
                {(lang === "ar" ? "المسؤول: " : "Owner: ") + (ownerQ.data?.full_name ?? ownerQ.data?.email ?? "—")}
              </span>
            ) : (
              /* Unassigned is a state a manager acts on, so it is said plainly
                 rather than left as an empty space. */
              <StatusPill tone="muted">{lang === "ar" ? "غير مُسنَد" : "Unassigned"}</StatusPill>
            )}
            {p.location ? <span className="text-xs text-muted-foreground">{p.location}</span> : null}
          </span>
        }
        actions={
          <div className="flex gap-2">
            <button onClick={() => setEditOpen(true)} className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
              {t("crm_edit")}
            </button>
            {isManager ? (
              <button onClick={() => setAssignOpen(true)} className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
                {lang === "ar" ? "إسناد المشروع" : "Assign project"}
              </button>
            ) : null}
            {isManager && p.verification_status !== "verified" ? (
              <button
                onClick={async () => {
                  try { await verifyProject(p.id); toast.success(t("crm_saved")); qc.invalidateQueries({ queryKey: ["project", id] }); }
                  catch (e) { toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : "")); }
                }}
                className="rounded-md border border-won/30 bg-won/10 px-3 py-1.5 text-xs text-won hover:bg-won/20"
              >
                {lang === "ar" ? "اعتماد التحقق" : "Mark as verified"}
              </button>
            ) : null}
            <EmailComposeButton
              template="contractor_introduction"
              context={{
                recipientName: null,
                recipientEmail: null,
                companyName: p.main_contractor?.name ?? null,
                projectName: p.name,
              }}
              linked={{ type: "project", id: p.id, label: p.name, companyId: p.main_contractor?.id ?? null }}
            />
          </div>
        }
      />

      {/* Key facts strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
          <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("crm_completion")}</div>
          <div className="mt-2 num text-lg font-semibold text-foreground" data-tabular="true">
            {p.completion_pct != null ? `${p.completion_pct}%` : "—"}
          </div>
          {p.completion_pct != null ? (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, p.completion_pct))}%` }} />
            </div>
          ) : null}
          {/* Review 81/82 item 9: tick the standard site steps; the percentage follows. */}
          {(() => {
            const done: string[] = ((p.extra_data ?? {}) as { site_progress?: string[] }).site_progress ?? [];
            return (
              <div className="mt-2 grid gap-1">
                {SITE_PROGRESS_STEPS.map((step) => (
                  <label key={step.key} className="flex items-center gap-2 text-xs text-foreground">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={done.includes(step.key)} disabled={!mayEditProject}
                      onChange={async (e) => {
                        const next = e.target.checked ? [...done, step.key] : done.filter((k) => k !== step.key);
                        try {
                          await updateProject(p.id, { completion_pct: siteProgressPct(next), extra_data: { ...((p.extra_data ?? {}) as object), site_progress: next } } as never);
                          qc.invalidateQueries({ queryKey: ["project", id] });
                        } catch (err) { toast.error(t("toast_error") + (err instanceof Error ? `: ${err.message}` : "")); }
                      }} />
                    <span className="flex-1">{lang === "ar" ? step.ar : step.en}</span>
                    <span className="num text-muted-foreground" data-tabular="true">{step.weight}%</span>
                  </label>
                ))}
              </div>
            );
          })()}
        </div>
        <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
          <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("crm_total_value")}</div>
          <div className="mt-2 num text-lg font-semibold text-foreground" data-tabular="true">
            {formatCurrency(p.total_value, lang, p.currency)}
          </div>
        </div>
        <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
          <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("crm_linked_opportunities")}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num text-lg font-semibold text-foreground" data-tabular="true">{oppCount}</span>
            {oppValue > 0 ? (
              <span className="num text-xs text-muted-foreground" data-tabular="true">
                {formatCurrency(oppValue, lang)}
              </span>
            ) : null}
          </div>
        </div>
        <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
          <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("crm_expected_boq")}</div>
          <div className="mt-2 num text-sm font-medium text-foreground" data-tabular="true">
            {p.expected_boq_date ?? "—"}
          </div>
        </div>
        <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
          <div className="text-2xs font-medium tracking-[0.02em] text-muted-foreground">{t("crm_expected_signage")}</div>
          <div className="mt-2 num text-sm font-medium text-foreground" data-tabular="true">
            {p.expected_signage_date ?? "—"}
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="mb-4">
          <TabsTrigger value="overview">{lang === "ar" ? "نظرة عامة" : "Overview"}</TabsTrigger>
          <TabsTrigger value="pipeline">{lang === "ar" ? "خط سير العمل" : "Job Pipeline"}</TabsTrigger>
          <TabsTrigger value="budget">{lang === "ar" ? "الميزانية" : "Budget"}</TabsTrigger>
          <TabsTrigger value="opportunities">{t("crm_linked_opportunities")} ({oppCount})</TabsTrigger>
          <TabsTrigger value="files">{t("doc_files")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Panel title={t("nav_projects")}>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <DataField label={t("crm_location")} value={p.location} />
              <DataField label={t("crm_sector")} value={p.sector} />
              <DataField label={t("crm_main_contractor")} value={p.main_contractor ? <Link to="/accounts/$id" params={{ id: p.main_contractor.id }} className="hover:underline">{p.main_contractor.name}</Link> : null} />
              <DataField label={t("company_type_owner")} value={p.owner_company?.name} />
              <DataField label={t("company_type_consultant")} value={p.consultant?.name} />
              <DataField label={t("crm_signage_package")} value={humanize(p.signage_package_status)} />
              <DataField label={t("crm_source_confidence")} value={humanize(p.source_confidence)} />
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="pipeline">
          <Panel title={lang === "ar" ? "خط سير العمل" : "Job Pipeline"} subtitle={lang === "ar" ? "لوحة مرنة — أضف/عدّل/احذف المراحل والبطاقات كما تحتاج." : "A flexible board — add/edit/delete stages and cards as needed."}>
            <ProjectKanban projectId={p.id} canEdit={mayEditProject} />
          </Panel>
        </TabsContent>

        <TabsContent value="budget">
          <Panel title={lang === "ar" ? "الميزانية" : "Budget"}>
            <ProjectBudget projectId={p.id} canEdit={mayEditBudget} />
          </Panel>
        </TabsContent>

        <TabsContent value="files">
          {/* Site photos and project documents are the same records — see
              DocumentsPanel. A project is where photos actually accumulate. */}
          <DocumentsPanel entity={{ type: "project", id }} />
        </TabsContent>

        <TabsContent value="opportunities">
          <Panel title={t("crm_linked_opportunities")} subtitle={String(oppCount)}>
            {(p.opportunities ?? []).length === 0 ? (
              <div className="text-xs text-muted-foreground">—</div>
            ) : (
              <>
              {oppCount > 1 ? (
                <p className="mb-3 text-xs text-muted-foreground">{t("crm_multi_contractor_hint")}</p>
              ) : null}
              <ul className="divide-y divide-border/60">
                {p.opportunities.map((o) => {
                  const boq = o.boqs?.[0];
                  return (
                    <li key={o.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Link to="/opportunities/$id" params={{ id: o.id }} className="truncate text-sm font-semibold text-primary underline-offset-2 hover:underline">{o.project_name} →</Link>
                        <div className="flex items-center gap-2">
                          <StatusPill tone="muted">{humanize(o.stage)}</StatusPill>
                          <span className="num text-xs text-muted-foreground" data-tabular="true">{formatCurrency(o.estimated_value_max, lang, o.currency)}</span>
                        </div>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{o.main_contractor?.name ?? t("crm_no_contractor")}</span>
                        <span>·</span>
                        <StatusPill
                          tone={
                            o.signage_package_status === "confirmed" ? "positive"
                            : o.signage_package_status === "no_package_identified" ? "danger"
                            : "muted"
                          }
                        >
                          {t("crm_package")}: {humanize(o.signage_package_status)}
                        </StatusPill>
                        <StatusPill tone={boq?.status === "verified" ? "positive" : boq?.status === "missing" || !boq ? "danger" : "attention"}>
                          {t("crm_boq")}: {boq ? humanize(boq.status) : t("boq_status_missing" as never)}
                        </StatusPill>
                      </div>
                    </li>
                  );
                })}
              </ul>
              </>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      <ActionDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={lang === "ar" ? "إسناد المشروع" : "Assign project"}
        submitLabel={t("crm_saved")}
        fields={[
          {
            key: "ownerId",
            type: "select",
            label: lang === "ar" ? "المسؤول" : "Owner",
            defaultValue: p.owner_id ?? "",
            options: [
              { value: "", label: lang === "ar" ? "بدون مسؤول" : "Unassigned" },
              ...((teamQ.data ?? []) as { id: string; full_name: string | null; email: string | null; status?: string | null; is_display_account?: boolean | null }[])
                .filter(isAssignableTeamMember)
                .map((m) => ({ value: m.id, label: m.full_name ?? m.email ?? m.id })),
            ],
          },
        ]}
        onSubmit={async (v) => {
          try {
            await assignProjectOwner(p.id, (v.ownerId as string) || null);
            toast.success(t("crm_saved"));
            qc.invalidateQueries({ queryKey: ["project", id] });
            setAssignOpen(false);
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));
          }
        }}
      />

      <ActionDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title={t("crm_edit")}
        submitLabel={t("crm_add")}
        fields={[
          { key: "name", type: "text", label: t("nav_projects"), required: true, defaultValue: p.name },
          { key: "location", type: "text", label: t("crm_location"), defaultValue: p.location ?? "" },
          { key: "sector", type: "text", label: t("crm_sector"), defaultValue: p.sector ?? "" },
          { key: "projectStage", type: "select", label: t("crm_project_stage"), defaultValue: p.project_stage, options: PROJECT_STAGES.map((s) => ({ value: s, label: siteStageLabel(s, lang) })) },
          { key: "totalValue", type: "text", label: t("crm_total_value"), defaultValue: p.total_value != null ? String(p.total_value) : "" },
          { key: "expectedBoqDate", type: "date", label: t("crm_expected_boq"), defaultValue: p.expected_boq_date ?? "" },
          { key: "expectedSignageDate", type: "date", label: t("crm_expected_signage"), defaultValue: p.expected_signage_date ?? "" },
          { key: "sourceConfidence", type: "select", label: t("crm_source_confidence"), defaultValue: p.source_confidence, options: SOURCE_CONFIDENCE_LEVELS.map((c) => ({ value: c, label: humanize(c) })) },
        ]}
        onSubmit={async (v) => {
          try {
            await updateProject(p.id, {
              name: v.name,
              location: v.location || null,
              sector: v.sector || null,
              project_stage: v.projectStage as ProjectStage,
              total_value: v.totalValue ? Number(v.totalValue) : null,
              expected_boq_date: v.expectedBoqDate || null,
              expected_signage_date: v.expectedSignageDate || null,
              source_confidence: v.sourceConfidence as SourceConfidence,
            });
            toast.success(t("crm_saved"));
            qc.invalidateQueries({ queryKey: ["project", id] });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
        }}
      />
    </div>
  );
}
