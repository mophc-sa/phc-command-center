import { useState } from "react";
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
import { TableSearch, matchesQuery } from "@/components/phc/TableSearch";
import { LedgerTagSuggestions } from "@/components/phc/LedgerTagSuggestions";
import { StatusPill } from "@/components/phc/StatusPill";
import { useAuth } from "@/hooks/useSupabaseAuth";
import {
  addRule, applyRules, canReadLedger, canWriteLedger, clearDims, confirmDims, deleteRule, ledgerTable, linkCostCenter, setDims, setRuleActive, updateRule,
} from "@/lib/finance/ledger-actions";
import { formatNumber, useI18n } from "@/lib/i18n";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

// Phase 7-2: every revenue and direct-cost line gets a cost centre (= the project), by Ahmed or by a rule he approved.
export const Route = createFileRoute("/_authenticated/ledger-allocation")({
  head: () => ({ meta: [{ title: "Allocation — PHC" }, { name: "robots", content: "noindex" }] }),
  component: LedgerAllocationPage,
});

const TEXT = {
  eyebrow: { en: "Finance", ar: "المالية" },
  title: { en: "Cost-centre allocation", ar: "توزيع مراكز الكلفة" },
  desc: { en: "Revenue and direct-cost lines from the ledger, tagged with the project's cost centre. Untagged lines stay visible in the project report so no margin is overstated.", ar: "سطور الإيراد والتكلفة المباشرة من الدفتر، يوسمها أحمد بمركز كلفة المشروع. السطور غير الموسومة تبقى ظاهرة في تقرير المشروع حتى لا يُضخَّم أي هامش." },
  noAccess: { en: "This page is for finance and management.", ar: "هذه الصفحة للمالية والإدارة." },
  untagged: { en: "Untagged", ar: "غير موسومة" },
  review: { en: "To review", ar: "للمراجعة" },
  all: { en: "All", ar: "الكل" },
  search: { en: "Search the narration", ar: "ابحث في البيان" },
  none: { en: "No lines here. Classify accounts as revenue or direct cost on the sync page first.", ar: "لا سطور هنا. صنّف الحسابات إيراداً أو تكلفة مباشرة من صفحة المزامنة أولاً." },
  date: { en: "Date", ar: "التاريخ" },
  account: { en: "Account", ar: "الحساب" },
  memo: { en: "Narration", ar: "البيان" },
  amount: { en: "Amount", ar: "المبلغ" },
  cc: { en: "Cost centre", ar: "مركز الكلفة" },
  ccCode: { en: "Cost-centre code", ar: "رمز مركز الكلفة" },
  project: { en: "Project (optional)", ar: "المشروع (اختياري)" },
  tag: { en: "Tag selected", ar: "وسم المحدد" },
  clearTag: { en: "Clear tag", ar: "امسح الوسم" }, edit: { en: "Edit", ar: "عدّل" }, del: { en: "Delete", ar: "احذف" },
  saveBtn: { en: "Save", ar: "حفظ" }, cancel: { en: "Cancel", ar: "إلغاء" }, unlink: { en: "Unlink", ar: "فك الربط" },
  delRuleAsk: { en: "Delete this rule? Tags it already made stay.", ar: "حذف هذه القاعدة؟ الوسوم التي أنشأتها تبقى." },
  clearAsk: { en: "Remove the tag from the selected lines?", ar: "إزالة الوسم عن السطور المحددة؟" },
  filterRules: { en: "Filter", ar: "ابحث" },
  confirm: { en: "Confirm selected", ar: "اعتمد المحدد" },
  byRule: { en: "by rule", ar: "بقاعدة" },
  rules: { en: "Wording rules", ar: "قواعد الصياغة" },
  rulesDesc: { en: "If the narration contains the words, the line goes to that cost centre. A line two rules send to different places is left for you.", ar: "إن ورد النص في البيان ذهب السطر إلى مركز الكلفة. السطر الذي تُحيله قاعدتان إلى مركزين يُترك لك." },
  matchText: { en: "Words in the narration", ar: "كلمات في البيان" },
  addRule: { en: "Add rule", ar: "أضف قاعدة" },
  runRules: { en: "Apply rules to untagged lines", ar: "طبّق القواعد على غير الموسومة" },
  applied: { en: "lines tagged", ar: "سطر وُسم" },
  on: { en: "On", ar: "تعمل" },
  off: { en: "Off", ar: "موقوفة" },
  links: { en: "Cost centre ↔ contract", ar: "ربط مركز الكلفة بالعقد" },
  linksDesc: { en: "Ties a cost centre to a contract so the project report names it.", ar: "يربط مركز الكلفة بعقد حتى يسميه تقرير المشروع." },
  contract: { en: "Contract", ar: "العقد" },
  link: { en: "Link", ar: "اربط" },
  readOnly: { en: "Only finance tags lines.", ar: "الوسم للمالية فقط." },
} satisfies Record<string, Bi>;

type Line = { line_key: string; entry_date: string; account_code: string; account_name: string; mgmt_class: string; debit: number; credit: number; memo: string; cost_center: string | null; project_code: string | null; needs_review: boolean; source: string | null };
type Rule = { id: string; match_text: string; cost_center: string; active: boolean };
type Link = { cost_center: string; contract_id: string };
type Contract = { id: string; contract_name: string };
type Mode = "untagged" | "review" | "all";

function LedgerAllocationPage() {
  const { lang } = useI18n();
  const { roles } = useAuth();
  const qc = useQueryClient();
  const allowed = canReadLedger(roles);
  const canWrite = canWriteLedger(roles);
  const [mode, setMode] = useState<Mode>("untagged");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [cc, setCc] = useState("");
  const [project, setProject] = useState("");
  const money = (n: number) => formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const refresh = () => { setPicked(new Set()); void qc.invalidateQueries({ queryKey: ["ledger-alloc"] }); void qc.invalidateQueries({ queryKey: ["ledger-rules"] }); };
  const fail = (e: unknown) => toast.error(dbMessage(e, lang));

  const lines = useQuery({
    queryKey: ["ledger-alloc", mode, text], enabled: allowed,
    queryFn: () => ledgerTable<Line>("ledger_allocatable", (q) => {
      let b = q.select("*").order("entry_date", { ascending: false }).limit(300);
      if (mode === "untagged") b = b.is("cost_center", null);
      if (mode === "review") b = b.or("needs_review.eq.true,source.eq.rule");
      if (text.trim()) b = b.ilike("memo", `%${text.trim().replace(/[%_,()]/g, " ")}%`);
      return b;
    }),
  });
  const rules = useQuery({ queryKey: ["ledger-rules"], enabled: allowed, queryFn: () => ledgerTable<Rule>("ledger_alloc_rules", (q) => q.select("*").order("created_at", { ascending: false })) });
  const links = useQuery({ queryKey: ["ledger-links"], enabled: allowed, queryFn: () => ledgerTable<Link>("ledger_cost_center_links", (q) => q.select("cost_center, contract_id")) });
  const contracts = useQuery({ queryKey: ["ledger-contracts"], enabled: allowed, queryFn: () => ledgerTable<Contract>("contracts", (q) => q.select("id, contract_name").order("contract_name").limit(500)) });

  const tag = useMutation({ mutationFn: () => setDims([...picked], cc.trim(), project.trim()), onSuccess: (n) => { toast.success(`${n} ${pick(TEXT.applied, lang)}`); refresh(); }, onError: fail });
  const confirm = useMutation({ mutationFn: () => confirmDims([...picked]), onSuccess: refresh, onError: fail });
  const clear = useMutation({ mutationFn: () => clearDims([...picked]), onSuccess: (n) => { toast.success(`${n} ${pick(TEXT.clearTag, lang)}`); refresh(); }, onError: fail });
  const run = useMutation({ mutationFn: applyRules, onSuccess: (n) => { toast.success(`${n} ${pick(TEXT.applied, lang)}`); refresh(); }, onError: fail });

  if (!allowed) return <EmptyState title={pick(TEXT.noAccess, lang)} />;
  if (lines.isLoading) return <SkeletonTable />;
  if (lines.error) return <QueryFailure retry={() => void lines.refetch()} />;
  const rows = lines.data ?? [];
  const toggle = (k: string) => { const n = new Set(picked); if (n.has(k)) n.delete(k); else n.add(k); setPicked(n); };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />

      {canWrite && mode === "untagged" ? <LedgerTagSuggestions lines={rows} onApplied={refresh} /> : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["untagged", "review", "all"] as Mode[]).map((m) => (
            <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} aria-pressed={mode === m} onClick={() => { setMode(m); setPicked(new Set()); }}>{pick(TEXT[m === "untagged" ? "untagged" : m === "review" ? "review" : "all"], lang)}</Button>
          ))}
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={pick(TEXT.search, lang)} aria-label={pick(TEXT.search, lang)} className="max-w-xs" />
        </div>
        {canWrite ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">{pick(TEXT.ccCode, lang)} <Input value={cc} onChange={(e) => setCc(e.target.value)} className="w-36" /></label>
            <label className="text-sm">{pick(TEXT.project, lang)} <Input value={project} onChange={(e) => setProject(e.target.value)} className="w-52" /></label>
            <Button disabled={!picked.size || !cc.trim() || tag.isPending} onClick={() => tag.mutate()}>{pick(TEXT.tag, lang)} ({picked.size})</Button>
            {mode !== "untagged" ? <Button variant="outline" disabled={!picked.size || clear.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.clearAsk, lang))) clear.mutate(); }}>{pick(TEXT.clearTag, lang)}</Button> : null}
            {mode !== "untagged" ? <Button variant="outline" disabled={!picked.size || confirm.isPending} onClick={() => confirm.mutate()}>{pick(TEXT.confirm, lang)}</Button> : null}
          </div>
        ) : <p className="text-sm text-muted-foreground">{pick(TEXT.readOnly, lang)}</p>}
        {rows.length === 0 ? <EmptyState title={pick(TEXT.none, lang)} /> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead className="w-8" /><TableHead>{pick(TEXT.date, lang)}</TableHead><TableHead>{pick(TEXT.account, lang)}</TableHead>
              <TableHead>{pick(TEXT.memo, lang)}</TableHead><TableHead className="text-end">{pick(TEXT.amount, lang)}</TableHead><TableHead>{pick(TEXT.cc, lang)}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {rows.map((l) => (
                <TableRow key={l.line_key}>
                  <TableCell>{canWrite ? <input type="checkbox" aria-label={l.memo} checked={picked.has(l.line_key)} onChange={() => toggle(l.line_key)} /> : null}</TableCell>
                  <TableCell className="tabular-nums">{l.entry_date}</TableCell>
                  <TableCell><span className="tabular-nums">{l.account_code}</span> {l.account_name}</TableCell>
                  <TableCell className="max-w-md truncate" title={l.memo}>{l.memo}</TableCell>
                  <TableCell className="text-end tabular-nums">{money(l.mgmt_class === "revenue" ? l.credit - l.debit : l.debit - l.credit)}</TableCell>
                  <TableCell>
                    {l.cost_center ?? "—"}
                    {l.source === "rule" ? <StatusPill tone="muted">{pick(TEXT.byRule, lang)}</StatusPill> : null}
                    {l.needs_review ? <StatusPill tone="attention">{pick(TEXT.review, lang)}</StatusPill> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <RulesSection rules={rules.data ?? []} canWrite={canWrite} onRun={() => run.mutate()} running={run.isPending} />
      <LinksSection links={links.data ?? []} contracts={contracts.data ?? []} canWrite={canWrite} />
    </div>
  );
}

function RulesSection(p: { rules: Rule[]; canWrite: boolean; onRun: () => void; running: boolean }) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [match, setMatch] = useState("");
  const [cc, setCc] = useState("");
  const done = () => void qc.invalidateQueries({ queryKey: ["ledger-rules"] });
  const add = useMutation({ mutationFn: () => addRule(match, cc.trim()), onSuccess: () => { setMatch(""); setCc(""); done(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  const [find, setFind] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [eMatch, setEMatch] = useState("");
  const [eCc, setECc] = useState("");
  const upd = useMutation({ mutationFn: (id: string) => updateRule(id, eMatch, eCc.trim()), onSuccess: () => { setEditId(null); done(); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  const del = useMutation({ mutationFn: (id: string) => deleteRule(id), onSuccess: done, onError: (e) => toast.error(dbMessage(e, lang)) });
  const toggle = useMutation({ mutationFn: (r: Rule) => setRuleActive(r.id, !r.active), onSuccess: done, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{pick(TEXT.rules, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.rulesDesc, lang)}</p>
      {p.canWrite ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">{pick(TEXT.matchText, lang)} <Input value={match} onChange={(e) => setMatch(e.target.value)} className="w-56" /></label>
          <label className="text-sm">{pick(TEXT.ccCode, lang)} <Input value={cc} onChange={(e) => setCc(e.target.value)} className="w-36" /></label>
          <Button variant="outline" disabled={match.trim().length < 3 || !cc.trim() || add.isPending} onClick={() => add.mutate()}>{pick(TEXT.addRule, lang)}</Button>
          <Button disabled={p.running} onClick={p.onRun}>{pick(TEXT.runRules, lang)}</Button>
        </div>
      ) : null}
      <TableSearch value={find} onChange={setFind} />
      <ul className="space-y-1 text-sm">
        {p.rules.filter((r) => matchesQuery(find, r.match_text, r.cost_center)).map((r) => editId === r.id ? (
          <li key={r.id} className="flex flex-wrap items-center gap-2">
            <Input aria-label={pick(TEXT.matchText, lang)} value={eMatch} onChange={(e) => setEMatch(e.target.value)} className="w-56" />
            <Input aria-label={pick(TEXT.ccCode, lang)} value={eCc} onChange={(e) => setECc(e.target.value)} className="w-36" />
            <Button size="sm" disabled={eMatch.trim().length < 3 || !eCc.trim() || upd.isPending} onClick={() => upd.mutate(r.id)}>{pick(TEXT.saveBtn, lang)}</Button>
            <Button size="sm" variant="outline" onClick={() => setEditId(null)}>{pick(TEXT.cancel, lang)}</Button>
          </li>
        ) : (
          <li key={r.id} className="flex items-center gap-3">
            <span>«{r.match_text}» → <span className="tabular-nums">{r.cost_center}</span></span>
            <StatusPill tone={r.active ? "positive" : "muted"}>{r.active ? pick(TEXT.on, lang) : pick(TEXT.off, lang)}</StatusPill>
            {p.canWrite ? <Button size="sm" variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate(r)}>{r.active ? pick(TEXT.off, lang) : pick(TEXT.on, lang)}</Button> : null}
            {p.canWrite ? <Button size="sm" variant="outline" onClick={() => { setEditId(r.id); setEMatch(r.match_text); setECc(r.cost_center); }}>{pick(TEXT.edit, lang)}</Button> : null}
            {p.canWrite ? <Button size="sm" variant="outline" disabled={del.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.delRuleAsk, lang))) del.mutate(r.id); }}>{pick(TEXT.del, lang)}</Button> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LinksSection(p: { links: Link[]; contracts: Contract[]; canWrite: boolean }) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [cc, setCc] = useState("");
  const [contractId, setContractId] = useState("");
  const name = (id: string) => p.contracts.find((c) => c.id === id)?.contract_name ?? id;
  const [find, setFind] = useState("");
  const unlink = useMutation({ mutationFn: (c: string) => linkCostCenter(c, null), onSuccess: () => void qc.invalidateQueries({ queryKey: ["ledger-links"] }), onError: (e) => toast.error(dbMessage(e, lang)) });
  const save = useMutation({ mutationFn: () => linkCostCenter(cc.trim(), contractId || null), onSuccess: () => { setCc(""); void qc.invalidateQueries({ queryKey: ["ledger-links"] }); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{pick(TEXT.links, lang)}</h2>
      <p className="text-sm text-muted-foreground">{pick(TEXT.linksDesc, lang)}</p>
      {p.canWrite ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">{pick(TEXT.ccCode, lang)} <Input value={cc} onChange={(e) => setCc(e.target.value)} className="w-36" /></label>
          <label className="text-sm">{pick(TEXT.contract, lang)}{" "}
            <select value={contractId} onChange={(e) => setContractId(e.target.value)} className="h-9 w-64 rounded-md border border-input bg-background px-2 text-sm">
              <option value="" />
              {p.contracts.map((c) => <option key={c.id} value={c.id}>{c.contract_name}</option>)}
            </select>
          </label>
          <Button variant="outline" disabled={!cc.trim() || save.isPending} onClick={() => save.mutate()}>{pick(TEXT.link, lang)}</Button>
        </div>
      ) : null}
      <TableSearch value={find} onChange={setFind} />
      <ul className="space-y-1 text-sm">
        {p.links.filter((l) => matchesQuery(find, l.cost_center, name(l.contract_id))).map((l) => (
          <li key={l.cost_center} className="flex items-center gap-3">
            <span><span className="tabular-nums">{l.cost_center}</span> → {name(l.contract_id)}</span>
            {p.canWrite ? <Button size="sm" variant="outline" onClick={() => { setCc(l.cost_center); setContractId(l.contract_id); }}>{pick(TEXT.edit, lang)}</Button> : null}
            {p.canWrite ? <Button size="sm" variant="outline" disabled={unlink.isPending} onClick={() => unlink.mutate(l.cost_center)}>{pick(TEXT.unlink, lang)}</Button> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
