import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { useI18n, formatCurrency, formatNumber } from "@/lib/i18n";
import { riyadhDay } from "@/lib/riyadh-day";
import { fetchAllRows } from "@/lib/fetch-all";
import { targetKpis, targetForPeriod, yearToDate, type OppRow, type TargetRow } from "@/lib/sales-kpis";
import { rfqIntake, toRec, verbalAwards, type ClosingOpp } from "@/lib/board-closing";
import { PageHeader } from "@/components/phc/PageHeader";
import { KpiRow } from "@/components/phc/KpiRow";
import { SalesTotalCard, AchievementRing } from "@/components/phc/SalesTotalCard";
import { KpiTile } from "@/components/phc/KpiTile";
import { KpiCard } from "@/components/phc/KpiCard";
import { CloseList } from "@/components/phc/CloseList";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { BdDashboard } from "@/components/phc/bd/BdDashboard";

// The salesperson's own dashboard (Mo, 2026-11-18): the manager's image-04
// layout, for one person — their target, their signed sales, their verbal
// awards, their active deals and RFQs, and the two lists they act on.
export const Route = createFileRoute("/_authenticated/my-dashboard")({
  head: () => ({ meta: [{ title: "My dashboard — PHC" }, { name: "robots", content: "noindex" }] }),
  component: MyDashboard,
});

const COLS =
  "id, project_name, client, stage, sales_stage, quotation_value, contract_value, estimated_value_max, currency, owner_id, next_action, next_action_due, last_activity_at, won_at, lost_at, contract_received_date, contract_signed_date, hold_reason, hold_from_stage, created_at, extra_data";

function MyDashboard() {
  const { roles } = useAuth();
  // Marie, 2026-12-02: the BD manager's dashboard is the BD pipeline, not a personal sales card.
  return roles?.includes("bd_manager") ? <BdDashboard /> : <SalesDashboard />;
}

function SalesDashboard() {
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const { lang } = useI18n();
  const ar = lang === "ar";
  const today = riyadhDay();
  const year = today.slice(0, 4);
  const q = useQuery({
    queryKey: ["my-dashboard", uid],
    enabled: !!uid,
    queryFn: async () => {
      const [opps, targets] = await Promise.all([
        fetchAllRows(() => supabase.from("opportunities").select(COLS).eq("owner_id", uid).neq("stage", "archived").order("id")),
        supabase.from("sales_targets").select("user_id, period_type, period_start, sales_target").eq("user_id", uid),
      ]);
      if (targets.error) throw targets.error;
      return { opps: opps.rows as unknown as OppRow[], targets: (targets.data ?? []) as TargetRow[] };
    },
  });
  if (q.error) return <QueryFailure retry={() => void q.refetch()} />;
  if (!q.data) return <SkeletonTable rows={3} />;

  const ctx = { today, period: yearToDate(today), ownerId: uid };
  const target = targetForPeriod(q.data.targets, ctx.period);
  const t = targetKpis(q.data.opps, ctx, target);
  const recs = q.data.opps.map((o) => toRec(o as unknown as ClosingOpp));
  const v = verbalAwards(recs);
  const rfq = rfqIntake(recs, today);
  const active = recs.filter((r) => r.open && !r.held);
  const client = (id: string) => (q.data.opps.find((o) => o.id === id) as { client?: string | null } | undefined)?.client ?? "—";
  const period = ar ? `العام ${year}` : `Year ${year}`;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader eyebrow={ar ? "لوحتي" : "My dashboard"} title={ar ? "أدائي ومبيعاتي" : "My sales and performance"} description={ar ? "هدفك، ما تعاقدت عليه، وما يحتاج إغلاقًا ومتابعة." : "Your target, what you have signed, and what needs closing and following up."} />
      {/* Review 81/82 items 22–24: same layout as the Command Center. */}
      <KpiRow columns={4}>
        <KpiTile size="lead" kpi={t.target} label={ar ? "هدفي السنوي" : "My annual target"} hint={period} accent="count" icon={<Target className="h-4 w-4" />} />
        <SalesTotalCard lang={lang} label={ar ? "مبيعاتي" : "My sales"} hint={period}
          verbal={{ value: v.all.value, count: v.all.count }}
          signed={{ value: t.actual.value ?? 0, count: t.actual.recordCount }} />
        <KpiTile size="lead" kpi={t.achievement} label={ar ? "نسبة التحقيق" : "Achievement"} hint={period} accent="won" icon={<Target className="h-4 w-4" />}
          delta={<AchievementRing pct={t.achievement.value} />} />
        <KpiCard label={ar ? "فرصي النشطة" : "My active opportunities"} value={formatCurrency(active.reduce((a, r) => a + (r.value ?? 0), 0), lang, "SAR")}
          hint={ar ? `${formatNumber(active.length, lang)} فرصة · ${formatNumber(rfq.last30.count, lang)} طلب تسعير آخر 30 يومًا` : `${formatNumber(active.length, lang)} opportunities · ${formatNumber(rfq.last30.count, lang)} RFQs in the last 30 days`} />
      </KpiRow>
      <div className="grid gap-4 lg:grid-cols-2">
        <CloseList
          title={ar ? "ترسيات شفهية تحتاج إغلاقًا" : "Verbal awards to close"}
          empty={ar ? "لا ترسيات شفهية مفتوحة." : "No open verbal awards."}
          head={[ar ? "الفرصة" : "Opportunity", ar ? "العميل" : "Account", ar ? "القيمة" : "Amount", ar ? "الخطوة التالية" : "Next step"]}
          rows={v.all.rows.slice(0, 8).map((r) => ({
            id: r.id, project: r.project, account: client(r.id), third: formatCurrency(r.value ?? r.quoted, lang, "SAR"),
            fourth: r.nextAction ?? (ar ? "سجّل العقد أو أمر الشراء" : "Record the contract or PO"),
          }))}
        />
        <CloseList
          title={ar ? "متابعاتي المتأخرة" : "My overdue follow-ups"}
          empty={ar ? "لا متابعات متأخرة." : "Nothing overdue."}
          head={[ar ? "الفرصة" : "Opportunity", ar ? "العميل" : "Account", ar ? "متأخرة منذ" : "Due since", ""]}
          rows={recs
            .filter((r) => r.open && r.nextActionDate && r.nextActionDate < today)
            .sort((a, b) => (a.nextActionDate ?? "").localeCompare(b.nextActionDate ?? ""))
            .slice(0, 8)
            .map((r) => {
              const days = Math.round((Date.parse(today) - Date.parse(r.nextActionDate!)) / 86_400_000);
              return { id: r.id, project: r.project, account: client(r.id), third: ar ? `${days} يومًا` : `${days} days`, fourth: ar ? "متابعة" : "Follow up", action: true };
            })}
        />
      </div>
    </div>
  );
}
