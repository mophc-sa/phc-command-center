import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, Button, Card, Checkbox, Flex, Input, Select, Space, Table as AntTable, Tag, Typography } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { useFinanceUi } from "@/components/phc/finance/useFinanceUi";
import { brand } from "@/components/phc/finance/theme";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { useAuth } from "@/hooks/useSupabaseAuth";
import {
  accountsFromLines, addAccounts, applySuggestedMap, canReadLedger, clearMgmtMap, deleteAccount, canReopenLedger, canWriteLedger, describeReason, ledgerTable, lockMonth,
  loadTrialBalance, MGMT_CLASSES, MGMT_CLASS_LABEL, readJournalFile, readTrialBalanceFile, reopenMonth, setMgmtMap, submitLedgerSync, suggestPeriod,
  type MgmtClass, type SyncResult,
} from "@/lib/finance/ledger-actions";
import { matchesQuery } from "@/components/phc/TableSearch";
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
  filter: { en: "Filter this table", ar: "ابحث في الجدول" },
  closed: { en: "Closed", ar: "مقفل" },
  open: { en: "Reopened", ar: "أُعيد فتحه" },
} satisfies Record<string, Bi>;

const { Text } = Typography;
type Run = { id: string; file_name: string; period_from: string; period_to: string; status: "accepted" | "rejected" | "superseded"; line_count: number; period_debit: number; period_credit: number; tb_checked: boolean; diff_new: number; diff_removed: number; diff_changed: number; created_at: string };
type Account = { code: string; name: string; parent_code?: string | null };
type MapRow = { account_code: string; mgmt_class: MgmtClass; line_item: string | null };
type Lock = { month: string; locked: boolean; reopen_reason: string | null };

function LedgerSyncPage() {
  return <AntdScope><SyncInner /></AntdScope>;
}

const filterBox = (v: string, set: (x: string) => void, ph: string) => <Input allowClear prefix={<SearchOutlined />} value={v} onChange={(e) => set(e.target.value)} placeholder={ph} aria-label={ph} style={{ width: 260 }} />;

function SyncInner() {
  const { toast } = useFinanceUi();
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

  const runRows = (runs.data ?? []).filter((r) => matchesQuery(runQ, r.file_name, statusLabel(r.status), r.period_from, r.period_to));
  const RUN_TAG = { accepted: "success", rejected: "warning", superseded: "default" } as const;
  const dateField = (label: string, v: string, set: (x: string) => void) => <label style={{ fontSize: 14 }}>{label}<br /><Input type="date" value={v} onChange={(e) => set(e.target.value)} style={{ width: 160 }} /></label>;

  return (
    <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />

      <Card title={pick(TEXT.pick, lang)}>
        {!canWrite ? <Text type="secondary">{pick(TEXT.readOnly, lang)}</Text> : (
          <Flex vertical gap={12}>
            <Input id="ledger-file" ref={fileRef as never} type="file" accept=".xlsx,.xls" style={{ maxWidth: 420 }} aria-label={pick(TEXT.pick, lang)} onChange={(e) => void choose(e.target.files?.[0])} />
            {parsed ? (
              <Card size="small" style={{ background: brand.surface }}>
                <Flex vertical gap={12}>
                  <span className="num">
                    {formatNumber(parsed.lines.length, lang)} {pick(TEXT.summary, lang)} ({formatNumber(parsed.lines.filter((l) => l.is_opening).length, lang)} {pick(TEXT.opening, lang)}) · {pick(TEXT.periodDebit, lang)}: {money(parsed.period.debit)} / {money(parsed.period.credit)}
                  </span>
                  {parsed.errors.length ? (
                    <Alert type="error" showIcon message={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{parsed.errors.map((e) => <li key={e}>{e}</li>)}</ul>} />
                  ) : (
                    <Flex wrap gap={12} align="end">
                      <Text strong>{pick(TEXT.period, lang)}</Text>
                      {dateField(pick(TEXT.from, lang), from, setFrom)}
                      {dateField(pick(TEXT.to, lang), to, setTo)}
                      <Button type="primary" disabled={!from || !to} loading={send.isPending} onClick={() => send.mutate()}>{send.isPending ? pick(TEXT.sending, lang) : pick(TEXT.send, lang)}</Button>
                    </Flex>
                  )}
                  {result && !result.accepted ? (
                    <Alert type="warning" showIcon message={pick(TEXT.rejected, lang)}
                      description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{result.reasons?.map((r, i) => <li key={i}>{pick(describeReason(r), lang)}</li>)}</ul>}
                      action={unknownCodes.length ? <Button size="small" icon={<PlusOutlined />} loading={addUnknown.isPending} onClick={() => addUnknown.mutate()}>{pick(TEXT.addAccounts, lang)}</Button> : undefined} />
                  ) : null}
                  {result?.accepted ? <Alert type="success" showIcon message={`${pick(TEXT.accepted, lang)}${result.diff ? ` · ${result.diff.new} / ${result.diff.removed} / ${result.diff.changed}` : ""}`} /> : null}
                </Flex>
              </Card>
            ) : null}
          </Flex>
        )}
      </Card>

      {canWrite ? (
        <Card title={pick(TEXT.tbTitle, lang)}>
          <Flex vertical gap={12}>
            <Text type="secondary">{pick(TEXT.tbDesc, lang)}</Text>
            <Input id="ledger-tb-file" type="file" accept=".xlsx,.xls" style={{ maxWidth: 420 }} aria-label={pick(TEXT.tbPick, lang)} onChange={(e) => void chooseTb(e.target.files?.[0])} />
            {tb ? (
              <Card size="small" style={{ background: brand.surface }}>
                <Flex vertical gap={12}>
                  <span className="num">
                    {formatNumber(tb.accounts.length, lang)} {pick(TEXT.tbSummary, lang)} ({formatNumber(tb.balances.length, lang)} {pick(TEXT.tbLeaves, lang)}) · {pick(TEXT.debit, lang)} / {pick(TEXT.credit, lang)}: {money(tb.balances.reduce((x, y) => x + y.debit, 0))} / {money(tb.balances.reduce((x, y) => x + y.credit, 0))}
                  </span>
                  {tb.errors.length ? (
                    <Alert type="error" showIcon message={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{tb.errors.map((e) => <li key={e}>{e}</li>)}</ul>} />
                  ) : (
                    <>
                      <Flex wrap gap={12} align="end">
                        {dateField(pick(TEXT.asOf, lang), asOf, setAsOf)}
                        <Button type="primary" disabled={!asOf} loading={loadTb.isPending} onClick={() => loadTb.mutate()}>{pick(TEXT.tbLoad, lang)}</Button>
                        <Button loading={suggest.isPending} onClick={() => suggest.mutate()}>{pick(TEXT.suggest, lang)}</Button>
                      </Flex>
                      <Text type="secondary" style={{ fontSize: 12 }}>{pick(TEXT.suggestHint, lang)}</Text>
                    </>
                  )}
                </Flex>
              </Card>
            ) : null}
          </Flex>
        </Card>
      ) : null}

      <Card title={pick(TEXT.runs, lang)} styles={{ body: { padding: 0 } }}>
        {(runs.data ?? []).length === 0 ? <div style={{ padding: 16 }}><EmptyState title={pick(TEXT.noRuns, lang)} /></div> : (
          <>
            <div style={{ padding: 16 }}>{filterBox(runQ, setRunQ, pick(TEXT.filter, lang))}</div>
            <AntTable
              size="middle" pagination={false} rowKey="id" dataSource={runRows} scroll={{ x: 760 }}
              columns={[
                { title: pick(TEXT.file, lang), key: "f", render: (_: unknown, r: Run) => <span>{r.file_name}<br /><Text type="secondary" style={{ fontSize: 12 }}>{r.created_at.slice(0, 16).replace("T", " ")}</Text></span> },
                { title: pick(TEXT.period, lang), key: "p", width: 220, render: (_: unknown, r: Run) => <span className="num">{r.period_from} → {r.period_to}</span> },
                { title: pick(TEXT.status, lang), key: "s", width: 120, render: (_: unknown, r: Run) => <Tag color={RUN_TAG[r.status]}>{statusLabel(r.status)}</Tag> },
                { title: pick(TEXT.lines, lang), dataIndex: "line_count", align: "end" as const, width: 90, render: (v: number) => <span className="num">{formatNumber(v, lang)}</span> },
                { title: pick(TEXT.tb, lang), key: "t", width: 120, render: (_: unknown, r: Run) => (r.status === "rejected" ? "—" : r.tb_checked ? pick(TEXT.checked, lang) : pick(TEXT.notChecked, lang)) },
                { title: pick(TEXT.diff, lang), key: "d", width: 150, render: (_: unknown, r: Run) => <span className="num">{r.diff_new} / {r.diff_removed} / {r.diff_changed}</span> },
              ]}
            />
          </>
        )}
      </Card>

      <MapSection rows={mapRows} mapped={mapped} canWrite={canWrite} showMapped={showMapped} setShowMapped={setShowMapped} empty={(accounts.data ?? []).length === 0} />
      <LockSection locks={locks.data ?? []} canLock={canWrite} canReopen={canReopenLedger(roles)} />
    </Flex>
  );
}

function MapSection(p: { rows: Account[]; mapped: Map<string, MapRow>; canWrite: boolean; showMapped: boolean; setShowMapped: (v: boolean) => void; empty: boolean }) {
  const { toast, confirmAction } = useFinanceUi();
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
  const rows = p.rows.filter((a) => matchesQuery(find, a.code, a.name));
  return (
    <Card title={pick(TEXT.map, lang)} styles={{ body: { padding: 0 } }}>
      <Flex vertical gap={12} style={{ padding: 16 }}>
        <Text type="secondary">{pick(TEXT.mapDesc, lang)}</Text>
        <Checkbox checked={p.showMapped} onChange={(e) => p.setShowMapped(e.target.checked)}>{pick(TEXT.mapAll, lang)}</Checkbox>
        {filterBox(find, setFind, pick(TEXT.filter, lang))}
        {p.canWrite ? (
          <Flex wrap gap={8} align="end">
            <label style={{ fontSize: 14 }}>{pick(TEXT.accCode, lang)}<br /><Input value={newCode} onChange={(e) => setNewCode(e.target.value)} style={{ width: 130 }} /></label>
            <label style={{ fontSize: 14 }}>{pick(TEXT.accName, lang)}<br /><Input value={newName} onChange={(e) => setNewName(e.target.value)} style={{ width: 240 }} /></label>
            <Button icon={<PlusOutlined />} disabled={!newCode.trim() || !newName.trim()} loading={addAcc.isPending} onClick={() => addAcc.mutate()}>{pick(TEXT.addAcc, lang)}</Button>
          </Flex>
        ) : null}
      </Flex>
      {p.empty ? <div style={{ padding: "0 16px 16px" }}><EmptyState title={pick(TEXT.noAccounts, lang)} /></div> : (
        <AntTable
          size="middle" pagination={false} rowKey="code" dataSource={rows} scroll={{ x: 820 }}
          columns={[
            { title: pick(TEXT.account, lang), key: "a", render: (_: unknown, a: Account) => <span><span className="num">{a.code}</span> {a.name}</span> },
            { title: pick(TEXT.cls, lang), key: "c", width: 190, render: (_: unknown, a: Account) => {
              const cur = p.mapped.get(a.code); const d = draft[a.code] ?? { cls: cur?.mgmt_class ?? "", item: cur?.line_item ?? "" };
              return <Select aria-label={pick(TEXT.cls, lang)} disabled={!p.canWrite} allowClear value={d.cls || undefined} style={{ width: 170 }} onChange={(v) => setDraft({ ...draft, [a.code]: { ...d, cls: (v ?? "") as MgmtClass | "" } })} options={MGMT_CLASSES.map((c) => ({ value: c, label: pick(MGMT_CLASS_LABEL[c], lang) }))} />;
            } },
            { title: pick(TEXT.lineItem, lang), key: "i", width: 200, render: (_: unknown, a: Account) => {
              const cur = p.mapped.get(a.code); const d = draft[a.code] ?? { cls: cur?.mgmt_class ?? "", item: cur?.line_item ?? "" };
              return <Input aria-label={pick(TEXT.lineItem, lang)} disabled={!p.canWrite} value={d.item} onChange={(e) => setDraft({ ...draft, [a.code]: { ...d, item: e.target.value } })} />;
            } },
            { title: "", key: "x", width: 300, render: (_: unknown, a: Account) => {
              if (!p.canWrite) return null;
              const cur = p.mapped.get(a.code); const d = draft[a.code] ?? { cls: cur?.mgmt_class ?? "", item: cur?.line_item ?? "" };
              return (
                <Space size={4} wrap>
                  <Button size="small" type="primary" disabled={!d.cls} loading={save.isPending} onClick={() => save.mutate({ code: a.code, cls: d.cls as MgmtClass, item: d.item })}>{pick(TEXT.save, lang)}</Button>
                  {cur ? <Button size="small" type="text" loading={clearCls.isPending} onClick={() => clearCls.mutate(a.code)}>{pick(TEXT.clearCls, lang)}</Button> : null}
                  <Button size="small" type="text" danger loading={delAcc.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.delAccAsk, lang))) delAcc.mutate(a.code); }}>{pick(TEXT.delAcc, lang)}</Button>
                </Space>
              );
            } },
          ]}
        />
      )}
    </Card>
  );
}

function LockSection(p: { locks: Lock[]; canLock: boolean; canReopen: boolean }) {
  const { toast } = useFinanceUi();
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [month, setMonth] = useState("");
  const [reason, setReason] = useState("");
  const done = () => void qc.invalidateQueries({ queryKey: ["ledger-locks"] });
  const lock = useMutation({ mutationFn: () => lockMonth(`${month}-01`), onSuccess: done, onError: (e) => toast.error(dbMessage(e, lang)) });
  const reopen = useMutation({ mutationFn: (m: string) => reopenMonth(m, reason), onSuccess: () => { setReason(""); done(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <Card title={pick(TEXT.locks, lang)}>
      <Flex vertical gap={12}>
        <Text type="secondary">{pick(TEXT.lockHint, lang)}</Text>
        {p.canLock ? (
          <Flex wrap gap={12} align="end">
            <label style={{ fontSize: 14 }}>{pick(TEXT.month, lang)}<br /><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ width: 180 }} /></label>
            <Button disabled={!month} loading={lock.isPending} onClick={() => lock.mutate()}>{pick(TEXT.lock, lang)}</Button>
          </Flex>
        ) : null}
        {p.canReopen ? <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={pick(TEXT.reason, lang)} aria-label={pick(TEXT.reason, lang)} style={{ maxWidth: 420 }} /> : null}
        {p.locks.map((l) => (
          <Flex key={l.month} wrap align="center" gap={12} style={{ padding: "8px 0", borderTop: `1px solid ${brand.page}` }}>
            <span className="num" style={{ minWidth: 80 }}>{l.month.slice(0, 7)}</span>
            <Tag color={l.locked ? "success" : "warning"}>{l.locked ? pick(TEXT.closed, lang) : pick(TEXT.open, lang)}</Tag>
            {l.locked && p.canReopen ? <Button size="small" disabled={reason.trim().length < 5} loading={reopen.isPending} onClick={() => reopen.mutate(l.month)}>{pick(TEXT.reopen, lang)}</Button> : null}
            {!l.locked && l.reopen_reason ? <Text type="secondary">{l.reopen_reason}</Text> : null}
          </Flex>
        ))}
      </Flex>
    </Card>
  );
}
