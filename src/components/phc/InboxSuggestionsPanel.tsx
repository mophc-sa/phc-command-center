// =============================================================================
// Marie's stage 2, part 3: the AI's pricing-request suggestions from MY inbox.
// outlook-sync parks them (info_mail via='scan'); nothing reaches the pipeline
// until the person opens one, reviews the pre-filled New Intake form and saves
// it (agents propose, humans apply — DECISIONS 2026-12-16). Hidden when the
// person has no Outlook connection. The switch is theirs: off clears the list.
// =============================================================================

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Inbox } from "lucide-react";
import { Panel } from "./Panel";
import { NewIntakeDialog } from "./NewIntakeDialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canCreateSalesRecords } from "@/lib/roles";
import {
  dismissSuggestion, getScanEnabled, listInboxSuggestions, openSuggestion, setScanEnabled,
  type EmailRead,
} from "@/lib/mail-request-actions";

export function InboxSuggestionsPanel() {
  const { t } = useI18n();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id ?? "";
  const allowed = canCreateSalesRecords(roles);
  const enabled = useQuery({ queryKey: ["scan-enabled", uid], queryFn: getScanEnabled, enabled: !!uid && allowed });
  const list = useQuery({
    queryKey: ["inbox-suggestions", uid],
    queryFn: listInboxSuggestions,
    enabled: enabled.data != null,
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [opened, setOpened] = useState<EmailRead | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["inbox-suggestions"] });

  if (!allowed || enabled.data == null) return null;
  const on = enabled.data;
  const rows = on ? list.data ?? [] : [];

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : t("error_generic")); }
    finally { setBusyId(null); }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <Panel
        title={t("sugg_title")}
        subtitle={t("sugg_subtitle")}
        action={
          <label className="flex items-center gap-2 text-xs text-muted-foreground" title={on ? t("sugg_on_hint") : t("sugg_off_hint")}>
            <Switch
              checked={on}
              onCheckedChange={(v) => run("switch", async () => {
                await setScanEnabled(v);
                await qc.invalidateQueries({ queryKey: ["scan-enabled"] });
                await refresh();
              })}
            />
            {t("sugg_on")}
          </label>
        }
      >
        {!on ? <p className="text-xs text-muted-foreground">{t("sugg_off_hint")}</p>
          : rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("sugg_empty")}</p>
          : (
            <ul className="divide-y">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Inbox className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.subject || "—"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[r.from_name || r.from_email, r.summary].filter(Boolean).join(" — ")}
                    </p>
                  </div>
                  <Button size="sm" disabled={busyId === r.id}
                    onClick={() => run(r.id, async () => setOpened(await openSuggestion(r.id)))}>
                    {t("sugg_create")}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busyId === r.id}
                    onClick={() => run(r.id, async () => { await dismissSuggestion(r.id); await refresh(); })}>
                    {t("sugg_dismiss")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
      </Panel>
      <NewIntakeDialog
        open={!!opened}
        onOpenChange={(v) => { if (!v) setOpened(null); }}
        initialEmail={opened}
        onSaved={() => { setOpened(null); refresh(); }}
      />
    </div>
  );
}
