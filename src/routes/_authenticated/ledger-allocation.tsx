import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button, Card, Flex, Input, Segmented, Select, Space, Switch, Table as AntTable, Tag, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useFinanceUi } from "@/components/phc/finance/useFinanceUi";
import { AntdScope } from "@/components/phc/finance/AntdScope";
import { brand } from "@/components/phc/finance/theme";
import { EmptyState } from "@/components/phc/EmptyState";
import { PageHeader } from "@/components/phc/PageHeader";
import { QueryFailure } from "@/components/phc/QueryFailure";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { matchesQuery } from "@/components/phc/TableSearch";
import { LedgerTagSuggestions } from "@/components/phc/LedgerTagSuggestions";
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

const { Text } = Typography;
type Line = { line_key: string; entry_date: string; account_code: string; account_name: string; mgmt_class: string; debit: number; credit: number; memo: string; cost_center: string | null; project_code: string | null; needs_review: boolean; source: string | null };
type Rule = { id: string; match_text: string; cost_center: string; active: boolean };
type Link = { cost_center: string; contract_id: string };
type Contract = { id: string; contract_name: string };
type Mode = "untagged" | "review" | "all";

function LedgerAllocationPage() {
  return <AntdScope><AllocationInner /></AntdScope>;
}

function AllocationInner() {
  const { toast, confirmAction } = useFinanceUi();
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
    <>
      <Flex vertical gap={16} style={{ maxWidth: 1280, margin: "0 auto" }}>
        <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={pick(TEXT.title, lang)} description={pick(TEXT.desc, lang)} />

        {canWrite && mode === "untagged" ? <LedgerTagSuggestions lines={rows} onApplied={refresh} /> : null}

        <Card styles={{ body: { padding: 0 } }}>
          <Flex vertical gap={12} style={{ padding: 16 }}>
            <Flex wrap gap={12} align="center">
              <Segmented value={mode} onChange={(v) => { setMode(v as Mode); setPicked(new Set()); }} options={(["untagged", "review", "all"] as Mode[]).map((m) => ({ value: m, label: pick(TEXT[m], lang) }))} />
              <Input allowClear prefix={<SearchOutlined />} value={text} onChange={(e) => setText(e.target.value)} placeholder={pick(TEXT.search, lang)} aria-label={pick(TEXT.search, lang)} style={{ width: 260 }} />
            </Flex>
            {canWrite ? (
              <Flex wrap gap={8} align="end">
                <label style={{ fontSize: 14 }}>{pick(TEXT.ccCode, lang)}<br /><Input value={cc} onChange={(e) => setCc(e.target.value)} style={{ width: 150 }} /></label>
                <label style={{ fontSize: 14 }}>{pick(TEXT.project, lang)}<br /><Input value={project} onChange={(e) => setProject(e.target.value)} style={{ width: 210 }} /></label>
                <Button type="primary" disabled={!picked.size || !cc.trim()} loading={tag.isPending} onClick={() => tag.mutate()}>{pick(TEXT.tag, lang)} ({picked.size})</Button>
                {mode !== "untagged" ? <Button disabled={!picked.size} loading={clear.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.clearAsk, lang))) clear.mutate(); }}>{pick(TEXT.clearTag, lang)}</Button> : null}
                {mode !== "untagged" ? <Button disabled={!picked.size} loading={confirm.isPending} onClick={() => confirm.mutate()}>{pick(TEXT.confirm, lang)}</Button> : null}
              </Flex>
            ) : <Text type="secondary">{pick(TEXT.readOnly, lang)}</Text>}
          </Flex>
          {rows.length === 0 ? <div style={{ padding: "0 16px 16px" }}><EmptyState title={pick(TEXT.none, lang)} /></div> : (
            <AntTable
              size="middle" pagination={false} rowKey="line_key" dataSource={rows} scroll={{ x: 820 }}
              rowSelection={canWrite ? { selectedRowKeys: [...picked], onChange: (keys) => setPicked(new Set(keys.map(String))) } : undefined}
              columns={[
                { title: pick(TEXT.date, lang), dataIndex: "entry_date", width: 112, render: (v: string) => <span className="num">{v}</span> },
                { title: pick(TEXT.account, lang), key: "acc", width: 220, render: (_: unknown, l: Line) => <span><span className="num">{l.account_code}</span> {l.account_name}</span> },
                { title: pick(TEXT.memo, lang), dataIndex: "memo", ellipsis: true },
                { title: pick(TEXT.amount, lang), key: "amt", align: "end", width: 140, render: (_: unknown, l: Line) => <span className="num">{money(l.mgmt_class === "revenue" ? l.credit - l.debit : l.debit - l.credit)}</span> },
                { title: pick(TEXT.cc, lang), key: "cc", width: 200, render: (_: unknown, l: Line) => (
                  <Space size={4} wrap>
                    {l.cost_center ? <Tag color="gold" className="num">{l.cost_center}</Tag> : "—"}
                    {l.source === "rule" ? <Tag variant="filled">{pick(TEXT.byRule, lang)}</Tag> : null}
                    {l.needs_review ? <Tag color="warning">{pick(TEXT.review, lang)}</Tag> : null}
                  </Space>
                ) },
              ]}
            />
          )}
        </Card>

        <RulesSection rules={rules.data ?? []} canWrite={canWrite} onRun={() => run.mutate()} running={run.isPending} />
        <LinksSection links={links.data ?? []} contracts={contracts.data ?? []} canWrite={canWrite} />
      </Flex>
    </>
  );
}

function RulesSection(p: { rules: Rule[]; canWrite: boolean; onRun: () => void; running: boolean }) {
  const { toast, confirmAction } = useFinanceUi();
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
    <Card title={pick(TEXT.rules, lang)} extra={p.canWrite ? <Button type="primary" loading={p.running} onClick={p.onRun}>{pick(TEXT.runRules, lang)}</Button> : null}>
      <Flex vertical gap={12}>
        <Text type="secondary">{pick(TEXT.rulesDesc, lang)}</Text>
        {p.canWrite ? (
          <Flex wrap gap={8} align="end">
            <label style={{ fontSize: 14 }}>{pick(TEXT.matchText, lang)}<br /><Input value={match} onChange={(e) => setMatch(e.target.value)} style={{ width: 230 }} /></label>
            <label style={{ fontSize: 14 }}>{pick(TEXT.ccCode, lang)}<br /><Input value={cc} onChange={(e) => setCc(e.target.value)} style={{ width: 150 }} /></label>
            <Button disabled={match.trim().length < 3 || !cc.trim()} loading={add.isPending} onClick={() => add.mutate()}>{pick(TEXT.addRule, lang)}</Button>
          </Flex>
        ) : null}
        <Input allowClear prefix={<SearchOutlined />} value={find} onChange={(e) => setFind(e.target.value)} placeholder={pick(TEXT.filterRules, lang)} aria-label={pick(TEXT.filterRules, lang)} style={{ width: 260 }} />
        {p.rules.filter((r) => matchesQuery(find, r.match_text, r.cost_center)).map((r) => (
          <Flex key={r.id} wrap align="center" gap={12} style={{ padding: "8px 0", borderTop: `1px solid ${brand.page}` }}>
            {editId === r.id ? (
              <>
                <Input aria-label={pick(TEXT.matchText, lang)} value={eMatch} onChange={(e) => setEMatch(e.target.value)} style={{ width: 230 }} />
                <Input aria-label={pick(TEXT.ccCode, lang)} value={eCc} onChange={(e) => setECc(e.target.value)} style={{ width: 150 }} />
                <Button size="small" type="primary" disabled={eMatch.trim().length < 3 || !eCc.trim()} loading={upd.isPending} onClick={() => upd.mutate(r.id)}>{pick(TEXT.saveBtn, lang)}</Button>
                <Button size="small" onClick={() => setEditId(null)}>{pick(TEXT.cancel, lang)}</Button>
              </>
            ) : (
              <>
                <span style={{ flex: 1, minWidth: 200 }}>«{r.match_text}» → <Tag color="gold" className="num">{r.cost_center}</Tag></span>
                {p.canWrite ? <Switch checked={r.active} loading={toggle.isPending} checkedChildren={pick(TEXT.on, lang)} unCheckedChildren={pick(TEXT.off, lang)} onChange={() => toggle.mutate(r)} aria-label={r.match_text} /> : <Tag color={r.active ? "success" : "default"}>{r.active ? pick(TEXT.on, lang) : pick(TEXT.off, lang)}</Tag>}
                {p.canWrite ? <Button size="small" onClick={() => { setEditId(r.id); setEMatch(r.match_text); setECc(r.cost_center); }}>{pick(TEXT.edit, lang)}</Button> : null}
                {p.canWrite ? <Button size="small" danger loading={del.isPending} onClick={async () => { if (await confirmAction(pick(TEXT.delRuleAsk, lang))) del.mutate(r.id); }}>{pick(TEXT.del, lang)}</Button> : null}
              </>
            )}
          </Flex>
        ))}
      </Flex>
    </Card>
  );
}

function LinksSection(p: { links: Link[]; contracts: Contract[]; canWrite: boolean }) {
  const { toast } = useFinanceUi();
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [cc, setCc] = useState("");
  const [contractId, setContractId] = useState("");
  const name = (id: string) => p.contracts.find((c) => c.id === id)?.contract_name ?? id;
  const [find, setFind] = useState("");
  const unlink = useMutation({ mutationFn: (c: string) => linkCostCenter(c, null), onSuccess: () => void qc.invalidateQueries({ queryKey: ["ledger-links"] }), onError: (e) => toast.error(dbMessage(e, lang)) });
  const save = useMutation({ mutationFn: () => linkCostCenter(cc.trim(), contractId || null), onSuccess: () => { setCc(""); void qc.invalidateQueries({ queryKey: ["ledger-links"] }); }, onError: (e) => toast.error(dbMessage(e, lang)) });
  return (
    <Card title={pick(TEXT.links, lang)}>
      <Flex vertical gap={12}>
        <Text type="secondary">{pick(TEXT.linksDesc, lang)}</Text>
        {p.canWrite ? (
          <Flex wrap gap={8} align="end">
            <label style={{ fontSize: 14 }}>{pick(TEXT.ccCode, lang)}<br /><Input value={cc} onChange={(e) => setCc(e.target.value)} style={{ width: 150 }} /></label>
            <label style={{ fontSize: 14 }}>{pick(TEXT.contract, lang)}<br />
              <Select allowClear showSearch optionFilterProp="label" value={contractId || undefined} onChange={(v) => setContractId(v ?? "")} style={{ width: 280 }} options={p.contracts.map((c) => ({ value: c.id, label: c.contract_name }))} />
            </label>
            <Button disabled={!cc.trim()} loading={save.isPending} onClick={() => save.mutate()}>{pick(TEXT.link, lang)}</Button>
          </Flex>
        ) : null}
        <Input allowClear prefix={<SearchOutlined />} value={find} onChange={(e) => setFind(e.target.value)} placeholder={pick(TEXT.filterRules, lang)} aria-label={pick(TEXT.filterRules, lang)} style={{ width: 260 }} />
        {p.links.filter((l) => matchesQuery(find, l.cost_center, name(l.contract_id))).map((l) => (
          <Flex key={l.cost_center} wrap align="center" gap={12} style={{ padding: "8px 0", borderTop: `1px solid ${brand.page}` }}>
            <span style={{ flex: 1, minWidth: 200 }}><Tag color="gold" className="num">{l.cost_center}</Tag> → {name(l.contract_id)}</span>
            {p.canWrite ? <Button size="small" onClick={() => { setCc(l.cost_center); setContractId(l.contract_id); }}>{pick(TEXT.edit, lang)}</Button> : null}
            {p.canWrite ? <Button size="small" danger loading={unlink.isPending} onClick={() => unlink.mutate(l.cost_center)}>{pick(TEXT.unlink, lang)}</Button> : null}
          </Flex>
        ))}
      </Flex>
    </Card>
  );
}
