import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, localeFor } from "@/lib/i18n";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { EmptyState } from "@/components/phc/EmptyState";

// "Open Recent Activities" on the BD dashboard (Marie, 2026-12-02): the latest
// recorded activities first. RLS (can_read_activity) decides what each person sees.
export const Route = createFileRoute("/_authenticated/activities")({
  head: () => ({ meta: [{ title: "Recent activities — PHC" }, { name: "robots", content: "noindex" }] }),
  component: Activities,
});

function Activities() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const q = useQuery({
    queryKey: ["recent-activities"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("activities")
        .select("id, activity_type, summary, occurred_at, related_opportunity_id, opportunities:related_opportunity_id(project_name)")
        .order("occurred_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as { id: string; activity_type: string | null; summary: string | null; occurred_at: string; related_opportunity_id: string | null; opportunities: { project_name: string | null } | null }[];
    },
  });
  if (q.error) return <QueryFailure retry={() => void q.refetch()} />;
  if (!q.data) return <SkeletonTable rows={6} />;
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 sm:px-6 lg:px-8">
      <PageHeader title={ar ? "الأنشطة الأخيرة" : "Recent activities"} description={ar ? "الأحدث أولًا" : "Latest first"} />
      {q.data.length === 0 ? <EmptyState message={ar ? "لا نشاط مسجل." : "No recorded activity."} compact /> : (
        <ul className="divide-y divide-border rounded-xl border border-border/70 bg-surface">
          {q.data.map((a) => (
            <li key={a.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[9rem_1fr]">
              <time className="text-xs text-muted-foreground tabular-nums" dateTime={a.occurred_at}>
                {new Date(a.occurred_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" })}
              </time>
              <div className="min-w-0">
                <span className="me-2 rounded-full bg-muted px-2 py-0.5 text-xs">{(a.activity_type ?? "note").replace(/_/g, " ")}</span>
                {a.related_opportunity_id ? (
                  <Link to="/opportunities/$id" params={{ id: a.related_opportunity_id }} className="font-medium text-primary-on-tint hover:underline" dir="auto">
                    {a.opportunities?.project_name ?? (ar ? "الصفقة" : "Deal")}
                  </Link>
                ) : null}
                <p className="mt-0.5 whitespace-pre-line text-foreground" dir="auto">{a.summary ?? "—"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
