import { queryRows } from "@/lib/query-rows";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { KpiRow } from "@/components/phc/KpiRow";
import { useWindowedList } from "@/lib/windowed-list";
import { ListWindowFooter } from "@/components/phc/ListWindowFooter";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button, Card, Flex, Input, Segmented, Table, Tag } from "antd";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/phc/PageHeader";
import { KpiCard } from "@/components/phc/KpiCard";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonCard } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { similarNames } from "@/lib/similar-names";
import { ActionDialog } from "@/components/phc/ActionDialog";
import { useI18n } from "@/lib/i18n";
import { createCompany, type CompanyType, type AccountStatus } from "@/lib/crm-actions";
import { ArchivedBadge } from "@/components/phc/RecordLifecycleMenu";

export const Route = createFileRoute("/_authenticated/accounts/")({
  head: () => ({
    meta: [{ title: "Accounts — PHC" }, { name: "robots", content: "noindex" }],
  }),
  component: AccountsPage,
});

const COMPANY_TYPES: CompanyType[] = [
  "main_contractor",
  "developer",
  "owner",
  "consultant",
  "existing_client",
  "previous_client",
  "target_account",
  "vendor",
  "do_not_target",
];

function statusTone(s: AccountStatus): "positive" | "attention" | "muted" | "danger" {
  if (s === "active") return "positive";
  if (s === "pending_review") return "attention";
  if (s === "do_not_target") return "danger";
  return "muted";
}

function AccountsPage() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const [view, setView] = useState<"table" | "cards">("table");
  const [createOpen, setCreateOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<CompanyType | "all">("all");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const { data: companies = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["companies"],
    staleTime: 60_000,
    queryFn: async () => queryRows(
      (
        await supabase
          .from("companies")
          .select("*, projects:projects!projects_main_contractor_id_fkey(id), contacts(id)")
          .order("updated_at", { ascending: false })
      )),
  });

  const typeLabel = (ct: CompanyType) => t(`company_type_${ct}` as never);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies
      .filter((c: any) => showArchived || !c.archived_at)
      .filter((c: any) => typeFilter === "all" || c.company_type === typeFilter)
      .filter(
        (c: any) =>
          !q ||
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.regions && c.regions.toLowerCase().includes(q)),
      );
  }, [companies, typeFilter, query, showArchived]);

  // Draw a window, not the whole list -- see src/lib/windowed-list.ts.
  // Reset on this page's own filter state, so narrowing a search collapses
  // the window instead of keeping whatever the reader had opened.
  const win = useWindowedList(filtered, JSON.stringify([companies, typeFilter, query, showArchived]));

  const kpis = useMemo(() => {
    const active = companies.filter((c: any) => c.account_status === "active").length;
    const pending = companies.filter((c: any) => c.account_status === "pending_review").length;
    const dnt = companies.filter((c: any) => c.account_status === "do_not_target").length;
    return { total: companies.length, active, pending, dnt };
  }, [companies]);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={t("nav_crm" as never) || "CRM"}
        title={t("nav_accounts")}
        description={t("crm_accounts_intro" as never) || undefined}
        actions={
          <Button type="primary" size="large" icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
            {t("crm_new_account")}
          </Button>
        }
      />

      <KpiRow>
        <KpiCard label={t("nav_accounts")} value={kpis.total} icon={<Building2 className="h-3.5 w-3.5" />} />
        <KpiCard label={t("account_status_active" as never) || "Active"} value={kpis.active} />
        <KpiCard label={t("crm_pending_review")} value={kpis.pending} />
        <KpiCard label={t("account_status_do_not_target" as never) || "Do not target"} value={kpis.dnt} />
      </KpiRow>

      <Card className="mb-4" styles={{ body: { padding: 8 } }}>
        <Flex wrap gap={8} align="center" justify="space-between">
          <Input
            className="w-full md:max-w-xs"
            prefix={<Search size={14} aria-hidden="true" />}
            allowClear
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("crm_search_accounts" as never) || "Search accounts"}
            aria-label={t("crm_search_accounts" as never) || "Search accounts"}
          />
          <Flex wrap gap={6} align="center">
            <Tag.CheckableTag checked={typeFilter === "all"} onChange={() => setTypeFilter("all")}>
              {t("crm_filter_all_types")}
            </Tag.CheckableTag>
            {COMPANY_TYPES.map((ct) => (
              <Tag.CheckableTag key={ct} checked={typeFilter === ct} onChange={() => setTypeFilter(ct)}>
                {typeLabel(ct)}
              </Tag.CheckableTag>
            ))}
            <Tag.CheckableTag checked={showArchived} onChange={() => setShowArchived((v) => !v)}>
              {t("lifecycle_include_archived")}
            </Tag.CheckableTag>
          </Flex>
          <Segmented
            value={view}
            onChange={(v) => setView(v as "table" | "cards")}
            aria-label={lang === "ar" ? "طريقة العرض" : "View"}
            options={[
              { value: "table", label: lang === "ar" ? "جدول" : "Table" },
              { value: "cards", label: lang === "ar" ? "بطاقات" : "Cards" },
            ]}
          />
        </Flex>
      </Card>

      {isError ? <QueryFailure retry={refetch} /> : isLoading ? (
        <SkeletonCard count={6} />
      ) : filtered.length === 0 ? (
        companies.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t("empty_title_accounts")}
            description={t("empty_desc_accounts")}
            primaryAction={{ label: t("crm_new_account"), onClick: () => setCreateOpen(true), icon: Plus }}
          />
        ) : (
          <EmptyState
            variant="no-results"
            title={t("empty_title_no_results")}
            description={t("empty_desc_no_results")}
            secondaryAction={{ label: t("empty_clear_filters"), onClick: () => { setTypeFilter("all"); setQuery(""); setShowArchived(false); } }}
          />
        )
      ) : (
        <>
        {view === "table" ? <div>
          <Table<any>
            aria-label={t("nav_accounts")}
            rowKey="id"
            dataSource={win.visible}
            pagination={false}
            scroll={{ x: 680 }}
            columns={[
              { key: "name", title: t("nav_accounts"), rowScope: "row",
                render: (_: unknown, c: any) => <Link to="/accounts/$id" params={{ id: c.id }} className="max-w-xs whitespace-normal text-sm font-medium text-foreground hover:underline">{c.name}</Link> },
              { key: "type", title: t("crm_filter_all_types"), render: (_: unknown, c: any) => typeLabel(c.company_type) },
              { key: "status", title: lang === "ar" ? "الحالة" : "Status",
                render: (_: unknown, c: any) => <StatusPill tone={statusTone(c.account_status)}>{c.account_status === "pending_review" ? t("crm_pending_review") : t(`account_status_${c.account_status}` as never)}</StatusPill> },
              { key: "next", title: t("crm_next_action"), render: (_: unknown, c: any) => <span className="max-w-xs">{c.next_action || "—"}</span> },
              { key: "contacts", title: t("crm_linked_contacts"), render: (_: unknown, c: any) => <span className="num">{c.contacts?.length ?? 0}</span> },
            ]}
          />
        </div> : <div className="grid gap-3 md:grid-cols-2">
          {win.visible.map((c: any) => (
            <Link
              key={c.id}
              to="/accounts/$id"
              params={{ id: c.id }}
              className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card hoverable className="h-full" styles={{ body: { padding: "16px 20px" } }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{c.name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{typeLabel(c.company_type)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <ArchivedBadge archived={!!c.archived_at} />
                  <StatusPill tone={statusTone(c.account_status)}>
                    {c.account_status === "pending_review" ? t("crm_pending_review") : t(`account_status_${c.account_status}` as never)}
                  </StatusPill>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="num" data-tabular="true">{t("crm_linked_projects")}: {c.projects?.length ?? 0}</span>
                <span className="num" data-tabular="true">{t("crm_linked_contacts")}: {c.contacts?.length ?? 0}</span>
                {c.regions ? <span className="truncate">{c.regions}</span> : null}
              </div>
              </Card>
            </Link>
          ))}
        </div>}
          <ListWindowFooter win={win} />
        </>
      )}

      <ActionDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t("crm_new_account")}
        description={t("crm_pending_review")}
        submitLabel={t("crm_add")}
        fields={[
          // Similar-name warning before a duplicate is created (Omar's review, 2026-11-18).
          { key: "name", type: "autocomplete", label: t("crm_company"), required: true,
            suggestions: companies.map((c: any) => c.name), knownHint: t("ibx_company_known"),
            hintFor: (v: string) => {
              const m = similarNames(v, companies.map((c: any) => c.name));
              return m.length ? (lang === "ar" ? `مشابه لسجل موجود: ${m.join("، ")} — تحقق قبل الإنشاء` : `Looks like an existing record: ${m.join(", ")} — check before creating`) : null;
            } },
          {
            key: "companyType",
            type: "select",
            label: t("crm_filter_all_types"),
            required: true,
            defaultValue: "target_account",
            options: COMPANY_TYPES.map((ct) => ({ value: ct, label: typeLabel(ct) })),
          },
          { key: "regions", type: "text", label: t("crm_regions") },
          { key: "relationshipLevel", type: "text", label: t("crm_relationship") },
          { key: "nextAction", type: "text", label: t("crm_next_action") },
          { key: "internalNotes", type: "textarea", label: t("crm_internal_notes") },
        ]}
        onSubmit={async (v) => {
          try {
            await createCompany({
              name: v.name,
              companyType: v.companyType as CompanyType,
              regions: v.regions || undefined,
              relationshipLevel: v.relationshipLevel || undefined,
              nextAction: v.nextAction || undefined,
              internalNotes: v.internalNotes || undefined,
              claimOwner: true,
            });
            toast.success(t("crm_saved"));
            qc.invalidateQueries({ queryKey: ["companies"] });
          } catch (e) {
            toast.error(t("toast_error") + (e instanceof Error ? `: ${e.message}` : ""));

          throw e;
        }
        }}
      />
    </div>
  );
}
