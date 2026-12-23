// Ledger mirror (finance plan Phase 7): reading the Al-Awael file and calling the ledger_* functions.
// The tables are not in the generated Supabase types yet; same untyped accessor the import centre uses.
import { supabase } from "@/integrations/supabase/client";
import { type AppRole, isExecutive, isFinanceManager } from "@/lib/roles";
import type { Bi } from "@/lib/pricing-text";
import { parseJournalRows, type JournalLine, type JournalParse } from "./ledger-parse";
import { parseTrialBalanceRows, suggestMap, type TbParse } from "./ledger-tb-parse";

const db = supabase as any;

/** Mirrors can_read_ledger / can_write_ledger / can_reopen_ledger_period in the migration. */
export const canReadLedger = (roles: readonly AppRole[]) => isFinanceManager(roles) || isExecutive(roles);
export const canWriteLedger = (roles: readonly AppRole[]) => isFinanceManager(roles);
export const canReopenLedger = (roles: readonly AppRole[]) => isExecutive(roles);

export const MGMT_CLASSES = ["revenue", "direct_cost", "overhead", "finance", "zakat", "asset", "liability", "equity"] as const;
export type MgmtClass = (typeof MGMT_CLASSES)[number];

export const MGMT_CLASS_LABEL: Record<MgmtClass | "unmapped" | "current_result", Bi> = {
  revenue: { en: "Revenue", ar: "إيراد" },
  direct_cost: { en: "Direct cost", ar: "تكلفة مباشرة" },
  overhead: { en: "Overhead", ar: "مصاريف عمومية" },
  finance: { en: "Finance", ar: "تمويل" },
  zakat: { en: "Zakat", ar: "زكاة" },
  asset: { en: "Asset", ar: "أصل" },
  liability: { en: "Liability", ar: "التزام" },
  equity: { en: "Equity", ar: "حقوق ملكية" },
  unmapped: { en: "Not mapped", ar: "غير مربوط" },
  current_result: { en: "Current result", ar: "نتيجة الفترة" },
};

/** First day of the earliest month to last day of the latest month among the dated lines. */
export function suggestPeriod(lines: readonly JournalLine[]): { from: string; to: string } | null {
  const dates = lines.map((l) => l.entry_date).filter((d): d is string => !!d).sort();
  if (!dates.length) return null;
  const [y1, m1] = dates[0].split("-").map(Number);
  const [y2, m2] = dates[dates.length - 1].split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { from: `${y1}-${pad(m1)}-01`, to: `${y2}-${pad(m2)}-${pad(new Date(Date.UTC(y2, m2, 0)).getUTCDate())}` };
}

export type SyncReason = { rule: string; codes?: string[]; months?: string[]; entries?: string[]; debit?: number; credit?: number };
export type SyncResult = {
  accepted: boolean;
  run_id: string;
  lines?: number;
  tb_checked?: boolean;
  diff?: { new: number; removed: number; changed: number };
  reasons?: SyncReason[];
};

const list = (a?: string[]) => (a?.length ? ` ${a.slice(0, 12).join("، ")}${a.length > 12 ? "…" : ""}` : "");
const listEn = (a?: string[]) => (a?.length ? ` ${a.slice(0, 12).join(", ")}${a.length > 12 ? "…" : ""}` : "");

export function describeReason(r: SyncReason): Bi {
  switch (r.rule) {
    case "period_unbalanced": return { en: `The period does not balance (debit ${r.debit}, credit ${r.credit}).`, ar: `الفترة غير متوازنة (مدين ${r.debit}، دائن ${r.credit}).` };
    case "opening_unbalanced": return { en: `The opening balances do not balance (debit ${r.debit}, credit ${r.credit}).`, ar: `الأرصدة الافتتاحية غير متوازنة (مدين ${r.debit}، دائن ${r.credit}).` };
    case "entry_unbalanced": return { en: `Entries that do not balance by themselves:${listEn(r.entries)}`, ar: `قيود غير متوازنة بذاتها:${list(r.entries)}` };
    case "unknown_accounts": return { en: `Accounts not in the account tree:${listEn(r.codes)}`, ar: `حسابات غير موجودة في الشجرة:${list(r.codes)}` };
    case "period_locked": return { en: `Closed months, reopen them first:${listEn(r.months)}`, ar: `أشهر مقفلة، أعد فتحها أولاً:${list(r.months)}` };
    case "period_overlap": return { en: "The period partly overlaps an accepted file. Use a period that contains it, or the same one.", ar: "الفترة تتداخل جزئياً مع ملف مقبول. استخدم فترة تحتويه أو نفس الفترة." };
    case "tb_mismatch": return { en: `Opening + period does not equal the trial balance for:${listEn(r.codes)}`, ar: `الافتتاحي + الفترة لا يساوي الميزان في:${list(r.codes)}` };
    default: return { en: r.rule, ar: r.rule };
  }
}

export async function readJournalFile(file: File): Promise<JournalParse> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return { ...parseJournalRows([]), errors: ["الملف لا يحتوي ورقة بيانات."] };
  return parseJournalRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null }));
}

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function submitLedgerSync(p: { fileName: string; from: string; to: string; lines: readonly JournalLine[] }): Promise<SyncResult> {
  const payload = p.lines.map(({ account_name: _name, ...l }) => l); // names go through addAccountsFromLines, not the sync
  return must(await db.rpc("ledger_sync_submit", { _file_name: p.fileName, _period_from: p.from, _period_to: p.to, _lines: payload })) as SyncResult;
}

/** Account codes and names as the journal prints them, for the codes the server said it does not know. */
export function accountsFromLines(lines: readonly JournalLine[], codes: readonly string[]) {
  const want = new Set(codes);
  const seen = new Map<string, string>();
  for (const l of lines) if (want.has(l.account_code) && !seen.has(l.account_code)) seen.set(l.account_code, l.account_name || l.account_code);
  return [...seen].map(([code, name]) => ({ code, name }));
}

export async function readTrialBalanceFile(file: File): Promise<TbParse> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return { ...parseTrialBalanceRows([]), errors: ["الملف لا يحتوي ورقة بيانات."] };
  return parseTrialBalanceRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null }));
}

/** The account tree first (parents included), then the closing balances of the leaf accounts as of `asOf`. */
export async function loadTrialBalance(tb: TbParse, asOf: string): Promise<{ accounts: number; balances: number }> {
  const accounts = await addAccounts(tb.accounts.map((a) => ({ code: a.code, name: a.name, parent_code: a.parent_code })));
  const r = must(await db.rpc("ledger_tb_load", { _period_end: asOf, _rows: tb.balances })) as { accepted: boolean; reason?: string; rows?: number };
  if (!r.accepted) throw new Error(`Trial balance refused: ${r.reason} | الميزان مرفوض: ${r.reason}`);
  return { accounts, balances: r.rows ?? tb.balances.length };
}

/** Fills the management map from the tree for accounts that have none; existing choices are kept. */
export async function applySuggestedMap(tb: TbParse): Promise<number> {
  const rows = suggestMap(tb.accounts).map((s) => ({ code: s.code, class: s.cls, line_item: s.item }));
  return must(await db.rpc("mgmt_account_map_set_many", { _rows: rows })) as number;
}

export async function addAccounts(rows: { code: string; name: string; parent_code?: string | null }[]): Promise<number> {
  return must(await db.rpc("ledger_accounts_upsert", { _rows: rows })) as number;
}
export async function setMgmtMap(code: string, cls: MgmtClass, lineItem: string) {
  must(await db.rpc("mgmt_account_map_set", { _account_code: code, _class: cls, _line_item: lineItem }));
}
export async function lockMonth(month: string) { must(await db.rpc("ledger_period_lock", { _month: month })); }
export async function reopenMonth(month: string, reason: string) { must(await db.rpc("ledger_period_reopen", { _month: month, _reason: reason })); }
export async function setDims(keys: string[], costCenter: string, project: string) {
  return must(await db.rpc("ledger_dim_set", { _line_keys: keys, _cost_center: costCenter, _project_code: project, _party: null })) as number;
}
export async function confirmDims(keys: string[]) { return must(await db.rpc("ledger_dim_confirm", { _line_keys: keys })) as number; }
export async function addRule(match: string, costCenter: string) { must(await db.rpc("ledger_rule_add", { _match_text: match, _cost_center: costCenter })); }
export async function setRuleActive(id: string, active: boolean) { must(await db.rpc("ledger_rule_set_active", { _id: id, _active: active })); }
export async function updateRule(id: string, match: string, costCenter: string) { must(await db.rpc("ledger_rule_update", { _id: id, _match_text: match, _cost_center: costCenter })); }
export async function deleteRule(id: string) { must(await db.rpc("ledger_rule_delete", { _id: id })); }
export async function clearDims(keys: string[]) { return must(await db.rpc("ledger_dim_clear", { _line_keys: keys })) as number; }
export async function clearMgmtMap(code: string) { must(await db.rpc("mgmt_account_map_clear", { _code: code })); }
export async function deleteAccount(code: string) { must(await db.rpc("ledger_account_delete", { _code: code })); }
export async function deleteBudgetVersion(id: string) { must(await db.rpc("budget_version_delete", { _id: id })); }
export async function applyRules() { return must(await db.rpc("ledger_rules_apply")) as number; }
export async function linkCostCenter(cc: string, contractId: string | null) { must(await db.rpc("ledger_cc_link_set", { _cost_center: cc, _contract_id: contractId })); }

export const ledgerRpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T[]> => must(await db.rpc(fn, args)) as T[];
export const ledgerTable = async <T,>(
  table: string,
  build: (q: any) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> => {
  const r = await build(db.from(table));
  if (r.error) throw new Error(r.error.message);
  return r.data ?? [];
};

// ---- Budget (Phase 5-1 / 7-4) ----
export const BUDGET_CATEGORIES = ["revenue", "direct_cost", "overhead", "finance", "capex"] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];
export type BudgetLine = { category: BudgetCategory; line_item: string; month: string; amount: number };
export type GridRow = { category: BudgetCategory; line_item: string; months: number[] }; // 12 entries, January first

const pad = (n: number) => String(n).padStart(2, "0");

/** Rows with at least one non-zero month → the lines the server stores. Zero cells are not stored. */
export function gridToLines(rows: readonly GridRow[], year: number): BudgetLine[] {
  const out: BudgetLine[] = [];
  for (const r of rows) {
    const item = r.line_item.trim();
    if (!item) continue;
    r.months.forEach((amount, i) => {
      if (amount > 0) out.push({ category: r.category, line_item: item, month: `${year}-${pad(i + 1)}-01`, amount });
    });
  }
  return out;
}

export function linesToGrid(lines: readonly BudgetLine[]): GridRow[] {
  const rows = new Map<string, GridRow>();
  for (const l of lines) {
    const key = `${l.category}|${l.line_item}`;
    const row = rows.get(key) ?? { category: l.category, line_item: l.line_item, months: Array<number>(12).fill(0) };
    row.months[Number(l.month.slice(5, 7)) - 1] = Number(l.amount);
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => BUDGET_CATEGORIES.indexOf(a.category) - BUDGET_CATEGORIES.indexOf(b.category) || a.line_item.localeCompare(b.line_item));
}

export async function createBudget(year: number, kind: "original" | "revised", reason: string): Promise<string> {
  return must(await db.rpc("budget_version_create", { _year: year, _kind: kind, _reason: reason })) as string;
}
export async function saveBudgetLines(version: string, lines: BudgetLine[]) { return must(await db.rpc("budget_lines_save", { _version: version, _lines: lines })) as number; }
export async function submitBudget(version: string) { must(await db.rpc("budget_submit", { _version: version })); }
export async function approveBudget(version: string) { must(await db.rpc("budget_approve", { _version: version })); }
export async function returnBudget(version: string, reason: string) { must(await db.rpc("budget_return", { _version: version, _reason: reason })); }
