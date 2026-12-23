// What needs the finance/management reader today, from data the system already holds.
// It reads; it never creates tasks or notifications, so it cannot duplicate the scheduled jobs
// (collections escalation, supplier overdue, daily automations).

export type AttentionInput = {
  today: string; // yyyy-mm-dd, Riyadh day
  receivables: { days_late: number; outstanding: number; invoice_date: string; invoice_id: string }[];
  duesToInvoice: { due_on: string }[];
  certifiedInvoiceIds: ReadonlySet<string>;
  lastAcceptedPeriodEnd: string | null;
  unmappedAccounts: number;
  untaggedLines: number;
  budgetsAwaitingApproval: number; // only count when the reader can approve
};

export type AttentionItem = { key: string; urgent: boolean; to: string; count: number; amount?: number };

const dayDiff = (a: string, b: string) => Math.floor((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

export const STALE_MIRROR_DAYS = 40;
export const CERTIFICATION_WAIT_DAYS = 30;

/** Urgent items first, then routine ones (the caller groups those). Empty list = nothing needs the reader. */
export function financeAttention(i: AttentionInput): AttentionItem[] {
  const out: AttentionItem[] = [];
  const late = i.receivables.filter((r) => r.days_late > 0 && r.outstanding > 0);
  if (late.length) out.push({ key: "late", urgent: true, to: "/collections", count: late.length, amount: late.reduce((s, r) => s + r.outstanding, 0) });
  const overdueDues = i.duesToInvoice.filter((d) => d.due_on < i.today);
  if (overdueDues.length) out.push({ key: "dues", urgent: true, to: "/collections", count: overdueDues.length });
  if (i.budgetsAwaitingApproval > 0) out.push({ key: "budget", urgent: true, to: "/budget", count: i.budgetsAwaitingApproval });
  if (i.lastAcceptedPeriodEnd && dayDiff(i.today, i.lastAcceptedPeriodEnd) > STALE_MIRROR_DAYS) out.push({ key: "stale", urgent: true, to: "/ledger-sync", count: dayDiff(i.today, i.lastAcceptedPeriodEnd) });
  const waiting = i.receivables.filter((r) => r.outstanding > 0 && !i.certifiedInvoiceIds.has(r.invoice_id) && dayDiff(i.today, r.invoice_date) > CERTIFICATION_WAIT_DAYS);
  if (waiting.length) out.push({ key: "cert", urgent: false, to: "/collections", count: waiting.length, amount: waiting.reduce((s, r) => s + r.outstanding, 0) });
  if (i.unmappedAccounts > 0) out.push({ key: "unmapped", urgent: false, to: "/ledger-sync", count: i.unmappedAccounts });
  if (i.untaggedLines > 0) out.push({ key: "untagged", urgent: false, to: "/ledger-allocation", count: i.untaggedLines });
  return out;
}
