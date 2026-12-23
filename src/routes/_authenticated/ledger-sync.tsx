import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { confirmAction } from "@/components/phc/ConfirmHost";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { StatusPill } from "@/components/phc/StatusPill";
import { useAuth } from "@/hooks/useSupabaseAuth";
import {
  accountsFromLines, addAccounts, applySuggestedMap, canReadLedger, clearMgmtMap, deleteAccount, canReopenLedger, canWriteLedger, describeReason, ledgerTable, lockMonth,
  loadTrialBalance, MGMT_CLASSES, MGMT_CLASS_LABEL, readJournalFile, readTrialBalanceFile, reopenMonth, setMgmtMap, submitLedgerSync, suggestPeriod,
  type MgmtClass, type SyncResult,
} from "@/lib/finance/ledger-actions";
import { TableSearch, matchesQuery } from "@/components/phc/TableSearch";
import type { JournalParse } from "@/lib/finance/ledger-parse";
import type { TbParse } from "@/lib/finance/ledger-tb-parse";
import { formatNumber, useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

// Phase 7 (2026-12-22): Al-Awael stays the official ledger. Ahmed uploads its journal here; the server
// accepts it only when it reconciles. Nothing is ever written back to Al-Awael.
export const Route = createFileRoute("/_authenticated/ledger-sync")({
  head: () => ({ meta: [{ title: "Ledger sync — PHC" }, { name: "robots", content: "noindex" }] }),
  component: LedgerSyncPage,
});

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Al-Awael ledger sync", ar: "مزامنة دفتر الأوائل" },
  desc: { en: "Upload the journal exported from Al-Awael. It is accepted only if it balances and agrees with the trial balance; nothing is written back to Al-Awael.", ar: "ارفع يومية الأوائل المصدَّرة. تُقبل فقط إن توازنت وطابقت الميزان؛ ولا يُكتب شيء في الأوائل." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  readOnly: { en: "Only finance uploads. You can read the history.", ar: "الرفع للمالية فقط. يمكنك قراءة السجل." },
  pick: { en: "Journal file (.xlsx)", ar: "ملف اليومية (.xlsx)" },
  period: { en: "Period the file covers", ar: "الفترة التي يغطيها الملف" },
  from: { en: "From", ar: "من" },
  to: { en: "To", ar: "إلى" },
  summary: { en: "lines", ar: "سطر" },
  opening: { en: "opening", ar: "افتتاحي" },
  periodDebit: { en: "Period debit / credit", ar: "مدين / دائن الفترة" },
  send: { en: "Send for acceptance", ar: "أرسل للقبول" },
  sending: { en: "Checking…", ar: "جارٍ الفحص…" },
  accepted: { en: "Accepted", ar: "قُبل" },
  rejected: { en: "Refused", ar: "رُفض" },
  superseded: { en: "Replaced", ar: "استُبدل" },
  addAccounts: { en: "Add these accounts from the file", ar: "أضف هذه الحسابات من الملف" },
  addedAccounts: { en: "Accounts added. Send the file again.", ar: "أُضيفت الحسابات. أرسل الملف مرة أخرى." },
  runs: { en: "Previous uploads", ar: "الرفعات السابقة" },
  noRuns: { en: "Nothing uploaded yet.", ar: "لم يُرفع شيء بعد." },
  file: { en: "File", ar: "الملف" },
  status: { en: "Status", ar: "الحالة" },
  lines: { en: "Lines", ar: "السطور" },
  tb: { en: "Trial balance", ar: "الميزان" },
  checked: { en: "agreed", ar: "مطابق" },
  notChecked: { en: "not loaded", ar: "غير محمَّل" },
  diff: { en: "New / removed / changed", ar: "جديد / محذوف / معدَّل" },
  map: { en: "Management map", ar: "الربط الإداري للحسابات" },
  mapDesc: { en: "Each account needs a class so the statements can read it. Receivables and payables accounts also need the line item “receivables” or “payables”.", ar: "كل حساب يحتاج تصنيفاً حتى تقرأه القوائم. وحسابات الذمم تحتاج أيضاً البند «receivables» أو «payables»." },
  mapAll: { en: "Show mapped accounts too", ar: "أظهر المربوطة أيضاً" },
  account: { en: "Account", ar: "الحساب" },
  debit: { en: "Debit", ar: "مدين" },
  credit: { en: "Credit", ar: "دائن" },
  cls: { en: "Class", ar: "التصنيف" },
  lineItem: { en: "Line item", ar: "البند" },
  save: { en: "Save", ar: "حفظ" },
  clearCls: { en: "Clear class", ar: "امسح التصنيف" }, delAcc: { en: "Delete account", ar: "احذف الحساب" },
  delAccAsk: { en: "Delete this account? Only accounts with no postings can be deleted.", ar: "حذف هذا الحساب؟ لا يُحذف إلا حساب بلا حركة." },
  addAcc: { en: "Add account", ar: "أضف حساباً" }, accCode: { en: "Code", ar: "الرمز" }, accName: { en: "Name", ar: "الاسم" },
  allStatus: { en: "All", ar: "الكل" },
  noAccounts: { en: "No accounts yet. They are created from the first journal you upload.", ar: "لا حسابات بعد. تُنشأ من أول يومية ترفعها." },
  locks: { en: "Closed months", ar: "الأشهر المقفلة" },
  lockHint: { en: "A closed month cannot be replaced by an upload. Only the GM reopens it, with a reason.", ar: "الشهر المقفل لا يُستبدل برفع جديد. المدير العام وحده يعيد فتحه بسبب." },
  month: { en: "Month", ar: "الشهر" },
  lock: { en: "Close month", ar: "أقفل الشهر" },
  reopen: { en: "Reopen", ar: "أعد الفتح" },
  reason: { en: "Reason for reopening", ar: "سبب إعادة الفتح" },
  tbTitle: { en: "Trial balance and account tree", ar: "ميزان المراجعة وشجرة الحسابات" },
  tbDesc: { en: "Upload the trial balance exported from Al-Awael. It loads the account tree (with parents) and the closing balance of each account. A journal whose period ends on the same date is then checked against it.", ar: "ارفع ميزان المراجعة المصدَّر من الأوائل. يحمّل شجرة الحسابات (بآبائها) والرصيد الختامي لكل حساب، ثم تُطابَق به كل يومية تنتهي فترتها في التاريخ نفسه." },
  tbPick: { en: "Trial balance file (.xlsx)", ar: "ملف ميزان المراجعة (.xlsx)" },
  asOf: { en: "Balances as of", ar: "الأرصدة حتى تاريخ" },
  tbSummary: { en: "accounts", ar: "حساباً" },
  tbLeaves: { en: "with a balance line", ar: "منها نهائي" },
  tbLoad: { en: "Load tree and balances", ar: "حمّل الشجرة والأرصدة" },
  tbDone: { en: "Loaded", ar: "تم التحميل" },
  suggest: { en: "Suggest the management map from the tree", ar: "اقترح الربط الإداري من الشجرة" },
  suggestHint: { en: "Fills accounts that have no class yet (assets, liabilities, equity, revenue, direct cost, overhead; receivables and payables from their parents). Your existing choices are kept; review and edit below.", ar: "يملأ الحسابات التي بلا تصنيف (أصول، التزامات، حقوق ملكية، إيراد، تكلفة مباشرة، عمومي؛ والذمم من آبائها). اختياراتك الموجودة تبقى، وراجع وعدّل أدناه." },
  suggested: { en: "accounts mapped", ar: "حساباً رُبط" },
  closed: { en: "Closed", ar: "مقفل" },
  open: { en: "Reopened", ar: "أُعيد فتحه" },
} satisfies Record<string, Bi>;

type Run = { id: string; file_name: string; period_from: string; period_to: string; status: "accepted" | "rejected" | "superseded"; line_count: number; period_debit: number; period_credit: number; tb_checked: boolean; diff_new: number; diff_removed: number; diff_changed: number; created_at: string };
type Account = { code: string; name: string; parent_code?: string | null };
type MapRow = { account_code: string; mgmt_class: MgmtClass; line_item: string | null };
type Lock = { month: string; locked: boolean; reopen_reason: string | null };

function LedgerSyncPage() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const qc = useQueryClient();
  const allowed = canReadLedger(roles);
  const canWrite = canWriteLedger(roles);
  const fileRef = useRef<HTMLInputElement>(null);
  const [runQ, setRunQ] = useState("");
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<JournalParse | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<SyncResult | null>(null);
  const [showMapped, setShowMapped] = useState(false);
  const [tb, setTb] = useState<TbParse | null>(null);
  const [asOf, setAsOf] = useState("");
  const money = (n: number) => formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const runs = useQuery({ queryKey: ["ledger-runs"], enabled: allowed, queryFn: () => ledgerTable<Run>("ledger_sync_runs", (q) => q.select("*").order("created_at", { ascending: false }).limit(30)) });
  const accounts = useQuery({ queryKey: ["ledger-accounts"], enabled: allowed, queryFn: () => ledgerTable<Account>("ledger_accounts", (q) => q.select("code, name, parent_code").order("code").limit(3000)) });
  const map = useQuery({ queryKey: ["ledger-map"], enabled: allowed, queryFn: () => ledgerTable<MapRow>("mgmt_account_map", (q) => q.select("account_code, mgmt_class, line_item").limit(3000)) });
  const locks = useQuery({ queryKey: ["ledger-locks"], enabled: allowed, queryFn: () => ledgerTable<Lock>("ledger_period_locks", (q) => q.select("month, locked, reopen_reason").order("month", { ascending: false })) });

  async function choose(file: File | undefined) {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    try {
      const p = await readJournalFile(file);
      setParsed(p);
      const s = suggestPeriod(p.lines);
      setFrom(s?.from ?? "");
      setTo(s?.to ?? "");
    } catch (e) {
      setParsed(null);
      toast.error(dbMessage(e, lang));
    }
  }

  const send = useMutation({
    mutationFn: () => submitLedgerSync({ fileName, from, to, lines: parsed!.lines }),
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ["ledger-runs"] });
      if (r.accepted) toast.success(pick(TEXT.accepted, lang));
    },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });

  async function chooseTb(file: File | undefined) {
    if (!file) return;
    try {
      setTb(await readTrialBalanceFile(file));
    } catch (e) {
      setTb(null);
      toast.error(dbMessage(e, lang));
    }
  }
  const refreshTree = () => { void qc.invalidateQueries({ queryKey: ["ledger-accounts"] }); void qc.invalidateQueries({ queryKey: ["ledger-map"] }); };
  const loadTb = useMutation({
    mutationFn: () => loadTrialBalance(tb!, asOf),
    onSuccess: (r) => { toast.success(`${pick(TEXT.tbDone, lang)}: ${r.accounts} / ${r.balances}`); refreshTree(); },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });
  const suggest = useMutation({
    mutationFn: () => applySuggestedMap(tb!),
    onSuccess: (n) => { toast.success(`${n} ${pick(TEXT.suggested, lang)}`); refreshTree(); },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });

  const unknownCodes = useMemo(() => result?.reasons?.find((r) => r.rule === "unknown_accounts")?.codes ?? [], [result]);
  const addUnknown = useMutation({
    // The server names at most 50 unknown codes, so add every code of the file the tree lacks (existing accounts are never touched).
    mutationFn: () => {
      const known = new Set((accounts.data ?? []).map((x) => x.code));
      return addAccounts(accountsFromLines(parsed!.lines, [...new Set(parsed!.lines.map((l) => l.account_code))].filter((c) => !known.has(c))));
    },
    onSuccess: () => { toast.success(pick(TEXT.addedAccounts, lang)); setResult(null); void qc.invalidateQueries({ queryKey: ["ledger-accounts"] }); },
    onError: (e) => toast.error(dbMessage(e, lang)),
  });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (runs.isLoading) return <SkeletonTable />;
  if (runs.error) return <QueryFailure retry={() => void runs.refetch()} />;

  const mapped = new Map((map.data ?? []).map((m) => [m.account_code, m]));
  // Group accounts (someone's parent) carry no postings, so they never need a class.
  const parents = new Set((accounts.data ?? []).map((a) => a.parent_code).filter(Boolean));
  const mapRows = (accounts.data ?? []).filter((a) => !parents.has(a.code) && (showMapped || !mapped.has(a.code))).slice(0, 200);
  const statusLabel = (s: Run["status"]) => pick(TEXT[s], lang);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />

      <section className="space-y-3">
        {!canWrite ? <p className="text-sm text-muted-foreground">{pick(TEXT.readOnly, lang)}</p> : (
          <>
            <label className="block text-sm font-medium" htmlFor="ledger-file">{pick(TEXT.pick, lang)}</label>
            <Input id="ledger-file" ref={fileRef} type="file" accept=".xlsx,.xls" className="max-w-md" onChange={(e) => void choose(e.target.files?.[0])} />
            {parsed ? (
              <div className="space-y-3 rounded-lg border border-border/70 p-4">
                <p className="text-sm tabular-nums">
                  {formatNumber(parsed.lines.length, lang)} {pick(TEXT.summary, lang)} ({formatNumber(parsed.lines.filter((l) => l.is_opening).length, lang)} {pick(TEXT.opening, lang)}) ·{" "}
                  {pick(TEXT.periodDebit, lang)}: {money(parsed.period.debit)} / {money(parsed.period.credit)}
                </p>
                {parsed.errors.length ? (
                  <ul className="list-disc ps-5 text-sm text-destructive" role="alert">{parsed.errors.map((e) => <li key={e}>{e}</li>)}</ul>
                ) : (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="text-sm font-medium">{pick(TEXT.period, lang)}</div>
                    <label className="text-sm">{pick(TEXT.from, lang)} <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" /></label>
                    <label className="text-sm">{pick(TEXT.to, lang)} <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" /></label>
                    <Button disabled={!from || !to || send.isPending} onClick={() => send.mutate()}>{send.isPending ? pick(TEXT.sending, lang) : pick(TEXT.send, lang)}</Button>
                  </div>
                )}
                {result && !result.accepted ? (
                  <div role="alert" className="space-y-2 text-sm">
                    <StatusPill tone="attention">{pick(TEXT.rejected, lang)}</StatusPill>
                    <ul className="list-disc ps-5">{result.reasons?.map((r, i) => <li key={i}>{pick(describeReason(r), lang)}</li>)}</ul>
                    {unknownCodes.length ? <Button variant="outline" size="sm" disabled={addUnknown.isPending} onClick={() => addUnknown.mutate()}>{pick(TEXT.addAccounts, lang)}</Button> : null}
                  </div>
                ) : null}
                {result?.accepted ? (
                  <p className="text-sm"><StatusPill tone="positive">{pick(TEXT.accepted, lang)}</StatusPill>{" "}
                    {result.diff ? `${result.diff.new} / ${result.diff.removed} / ${result.diff.changed}` : null}</p>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </section>

      {canWrite ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{pick(TEXT.tbTitle, lang)}</h2>
          <p className="text-sm text-muted-foreground">{pick(TEXT.tbDesc, lang)}</p>
          <label className="block text-sm font-medium" htmlFor="ledger-tb-file">{pick(TEXT.tbPick, lang)}</label>
          <Input id="ledger-tb-file" type="file" accept=".xlsx,.xls" className="max-w-md" onChange={(e) => void chooseTb(e.target.files?.[0])} />
          {tb ? (
            <div className="space-y-3 rounded-lg border border-border/70 p-4">
              <p className="text-sm tabular-nums">
                {formatNumber(tb.accounts.length, lang)} {pick(TEXT.tbSummary, lang)} ({formatNumber(tb.balances.length, lang)} {pick(TEXT.tbLeaves, lang)}) ·{" "}
                {pick(TEXT.debit, lang)} / {pick(TEXT.credit, lang)}: {money(tb.balances.reduce((a, b) => a + b.debit, 0))} / {money(tb.balances.reduce((a, b) => a + b.credit, 0))}
              </p>
              {tb.errors.length ? (
                <ul className="list-disc ps-5 text-sm text-destructive" role="alert">{tb.errors.map((e) => <li key={e}>{e}</li>)}</ul>
              ) : (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-sm">{pick(TEXT.asOf, lang)} <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className="w-40" /></label>
                  <Button disabled={!asOf || loadTb.isPending} onClick={() => loadTb.mutate()}>{pick(TEXT.tbLoad, lang)}</Button>
                  <Button variant="outline" title={pick(TEXT.suggestHint, lang)} disabled={suggest.isPending} onClick={() => suggest.mutate()}>{pick(TEXT.suggest, lang)}</Button>
                </div>
              )}
              {!tb.errors.length ? <p className="text-xs text-muted-foreground">{pick(TEXT.suggestHint, lang)}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{pick(TEXT.runs, lang)}</h2>
        {(runs.data ?? []).length > 0 ? <TableSearch value={runQ} onChange={setRunQ} /> : null}
        {(runs.data ?? []).length === 0 ? <EmptyState title={pick(TEXT.noRuns, lang)} /> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>{pick(TEXT.file, lang)}</TableHead><TableHead>{pick(TEXT.period, lang)}</TableHead><TableHead>{pick(TEXT.status, lang)}</TableHead>
              <TableHead className="text-end">{pick(TEXT.lines, lang)}</TableHead><TableHead>{pick(TEXT.tb, lang)}</TableHead><TableHead>{pick(TEXT.diff, lang)}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {runs.data!.filter((r) => matchesQuery(runQ, r.file_name, statusLabel(r.status), r.period_from, r.period_to)).map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.file_name}<div className="text-xs text-muted-foreground">{r.created_at.slice(0, 16).replace("T", " ")}</div></TableCell>
                  <TableCell className="tabular-nums">{r.period_from} → {r.period_to}</TableCell>
                  <TableCell><StatusPill tone={r.status === "accepted" ? "positive" : r.status === "rejected" ? "attention" : "neutral"}>{statusLabel(r.status)}</StatusPill></TableCell>
                  <TableCell className="text-end tabular-nums">{formatNumber(r.line_count, lang)}</TableCell>
                  <TableCell>{r.status === "rejected" ? "—" : r.tb_checked ? pick(TEXT.checked, lang) : pick(TEXT.notChecked, lang)}</TableCell>
                  <TableCell className="tabular-nums">{r.diff_new} / {r.diff_removed} / {r.diff_changed}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <MapSection rows={mapRows} mapped={mapped} canWrite={canWrite} showMapped={showMapped} setShowMapped={setShowMapped} empty={(accounts.data ?? []).length === 0} />
      <LockSection locks={locks.data ?? []} canLock={canWrite} canReopen={canReopenLedger(roles)} />
    </div>
  );
}

function MapSection(p: { rows: Account[]; mapped: Map<string, MapRow>; canWrite: boolean; showMapped: boolean; setShowMapped: (v: boolean) => void; empty: boolean }) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<string, { cls: MgmtClass | ""; item: string }>>({});
  const save = useMutation({
    mutationFn: ({ code, cls, item }: { code: string; cls: MgmtClass; item: string }) => setMgmtMap(code, cls, item),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["ledger-map"] }),
    onError: (e) => toast.error(dbMessage(e, lang)),
  });
  const [find, setFind] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const changed = () => { void qc.invalidateQueries({ queryKey: ["ledger-map"] }); void qc.invalidateQueries({ queryKey: ["ledger-accounts"] }); };
  const clearCls = useMutation({ mutationFn: (code: string) => clearMgmtMap(code), onSuccess: (_d, code) => { setDraft((d) => { const { [code]: _x, ...rest } = d; return rest; }); changed(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  const delAcc = useMutation({ mutationFn: (code: string) => deleteAccount(code), onSuccess: changed, onError: (e) => toast.error(dbMessage(e, lang)) });
  const addAcc = useMutation({ mutationFn: () => addAccounts([{ code: newCode.trim(), name: newName.trim() }]), onSuccess: () => { setNewCode(""); setNewName(""); changed(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{pick(TEXT.map, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.mapDesc, lang)}</p>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.showMapped} onChange={(e) => p.setShowMapped(e.target.checked)} />{pick(TEXT.mapAll, lang)}</label>
      <TableSearch value={find} onChange={setFind} />
      {p.canWrite ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">{pick(TEXT.accCode, lang)} <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} className="w-32" /></label>
          <label className="text-sm">{pick(TEXT.accName, lang)} <Input value={newName} onChange={(e) => setNewName(e.target.value)} className="w-60" /></label>
          <Button variant="outline" disabled={!newCode.trim() || !newName.trim() || addAcc.isPending} onClick={() => addAcc.mutate()}>{pick(TEXT.addAcc, lang)}</Button>
        </div>
      ) : null}
      {p.empty ? <EmptyState title={pick(TEXT.noAccounts, lang)} /> : (
        <Table>
          <TableHeader><TableRow><TableHead>{pick(TEXT.account, lang)}</TableHead><TableHead>{pick(TEXT.cls, lang)}</TableHead><TableHead>{pick(TEXT.lineItem, lang)}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {p.rows.filter((a) => matchesQuery(find, a.code, a.name)).map((a) => {
              const cur = p.mapped.get(a.code);
              const d = draft[a.code] ?? { cls: cur?.mgmt_class ?? "", item: cur?.line_item ?? "" };
              return (
                <TableRow key={a.code}>
                  <TableCell><span className="tabular-nums">{a.code}</span> {a.name}</TableCell>
                  <TableCell>
                    <select aria-label={pick(TEXT.cls, lang)} disabled={!p.canWrite} value={d.cls} className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                      onChange={(e) => setDraft({ ...draft, [a.code]: { ...d, cls: e.target.value as MgmtClass | "" } })}>
                      <option value="" />
                      {MGMT_CLASSES.map((c) => <option key={c} value={c}>{pick(MGMT_CLASS_LABEL[c], lang)}</option>)}
                    </select>
                  </TableCell>
                  <TableCell><Input aria-label={pick(TEXT.lineItem, lang)} disabled={!p.canWrite} value={d.item} className="h-9 w-44" onChange={(e) => setDraft({ ...draft, [a.code]: { ...d, item: e.target.value } })} /></TableCell>
                  <TableCell>{p.canWrite ? <Button size="sm" variant="outline" disabled={!d.cls || save.isPending} onClick={() => save.mutate({ code: a.code, cls: d.cls as MgmtClass, item: d.item })}>{pick(TEXT.save, lang)}</Button> : null}
                    {p.canWrite && cur ? <Button size="sm" variant="ghost" disabled={clearCls.isPending} onClick={() => clearCls.mutate(a.code)}>{pick(TEXT.clearCls, lang)}</Button> : null}
                    {p.canWrite ? <Button size="sm" variant="ghost" disabled={delAcc.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.delAccAsk, lang))) delAcc.mutate(a.code); }}>{pick(TEXT.delAcc, lang)}</Button> : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

function LockSection(p: { locks: Lock[]; canLock: boolean; canReopen: boolean }) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [month, setMonth] = useState("");
  const [reason, setReason] = useState("");
  const done = () => void qc.invalidateQueries({ queryKey: ["ledger-locks"] });
  const lock = useMutation({ mutationFn: () => lockMonth(`${month}-01`), onSuccess: done, onError: (e) => toast.error(dbMessage(e, lang)) });
  const reopen = useMutation({ mutationFn: (m: string) => reopenMonth(m, reason), onSuccess: () => { setReason(""); done(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{pick(TEXT.locks, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.lockHint, lang)}</p>
      {p.canLock ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">{pick(TEXT.month, lang)} <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /></label>
          <Button variant="outline" disabled={!month || lock.isPending} onClick={() => lock.mutate()}>{pick(TEXT.lock, lang)}</Button>
        </div>
      ) : null}
      {p.canReopen ? <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={pick(TEXT.reason, lang)} aria-label={pick(TEXT.reason, lang)} className="max-w-md" /> : null}
      <ul className="space-y-1 text-sm">
        {p.locks.map((l) => (
          <li key={l.month} className="flex items-center gap-3">
            <span className="tabular-nums">{l.month.slice(0, 7)}</span>
            <StatusPill tone={l.locked ? "positive" : "attention"}>{l.locked ? pick(TEXT.closed, lang) : pick(TEXT.open, lang)}</StatusPill>
            {l.locked && p.canReopen ? <Button size="sm" variant="outline" disabled={reason.trim().length < 5 || reopen.isPending} onClick={() => reopen.mutate(l.month)}>{pick(TEXT.reopen, lang)}</Button> : null}
            {!l.locked && l.reopen_reason ? <span className="text-muted-foreground">{l.reopen_reason}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
