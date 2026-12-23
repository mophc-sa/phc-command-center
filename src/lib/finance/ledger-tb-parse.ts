// Al-Awael trial-balance export → account tree + closing balance per leaf account (finance plan 7-0). Pure.
// Layout (Arabic sheet): code, name, then six numbers: total debit, total credit, total balance debit / credit,
// closing balance debit / credit. Trailing empty cells are dropped by the export, so columns are read by header.
// Numbers may be text with the Arabic decimal mark (٫) and an Arabic exponent (أس). A parent row's totals equal the
// sum of its children's, and its code is not a prefix-based clue (1210173 sits under 112), so the tree is rebuilt by
// matching those sums, with one extra rule: a child's code is longer than its parent's.

export type TbAccount = { code: string; name: string; parent_code: string | null; is_leaf: boolean };
export type TbBalance = { code: string; debit: number; credit: number };
export type TbParse = {
  accounts: TbAccount[];
  balances: TbBalance[]; // leaf accounts only: a parent would count its children twice
  total: { debit: number; credit: number } | null;
  errors: string[];
};

const HEAD = { code: "رمز الحساب", name: "اسم الحساب", td: "مجموع مدين", tc: "مجموع دائن", bd: "رصيد مدين", bc: "رصيد دائن" } as const;
const TOL = 0.02;
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const text = (v: unknown) => (v == null ? "" : String(v).trim());

/** "1٬234٫5", "3٫35أس-08", 12.5 or "" → number; null when it is not a number. */
export function toNumber(v: unknown): number | null {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, "")
    .replace(/٫/g, ".")
    .replace(/أس/g, "e");
  if (s === "") return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

type Row = { code: string; name: string; td: number; tc: number; bd: number; bc: number };
type Node = { i: number; kids: number[]; end: number };

export function parseTrialBalanceRows(rows: unknown[][]): TbParse {
  const out: TbParse = { accounts: [], balances: [], total: null, errors: [] };
  const hi = rows.findIndex((r) => r.some((c) => text(c) === HEAD.code) && r.some((c) => text(c) === HEAD.td));
  if (hi < 0) {
    out.errors.push("لم أجد صف العناوين (رمز الحساب / مجموع مدين). تأكد أن الملف ميزان مراجعة الأوائل.");
    return out;
  }
  const col = { code: 0, name: 0, td: 0, tc: 0, bd: 0, bc: 0 };
  for (const k of Object.keys(HEAD) as (keyof typeof HEAD)[]) {
    // "رصيد مدين" is also the tail of "مجموع رصيد مدين": match whole cells only.
    col[k] = rows[hi].findIndex((c) => text(c) === HEAD[k]);
    if (col[k] < 0) out.errors.push(`عمود «${HEAD[k]}» غير موجود.`);
  }
  if (out.errors.length) return out;

  const list: Row[] = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i];
    const first = text(r[0]);
    if (/^ال[اإ]جمالي$/.test(first)) {
      // The grand-total row has no name cell, so its numbers sit one column to the left.
      const d = toNumber(r[1]);
      const c = toNumber(r[2]);
      if (d != null && c != null) out.total = { debit: r4(d), credit: r4(c) };
      break;
    }
    if (!first || first === "البيان") continue;
    const n = (k: "td" | "tc" | "bd" | "bc") => toNumber(r[col[k]]);
    const [td, tc, bd, bc] = [n("td"), n("tc"), n("bd"), n("bc")];
    if (td == null || tc == null || bd == null || bc == null) {
      out.errors.push(`صف ${i + 1} (${first}): قيمة غير رقمية.`);
      continue;
    }
    list.push({ code: first, name: text(r[col.name]), td, tc, bd, bc });
  }
  if (!list.length) {
    out.errors.push("لا توجد حسابات.");
    return out;
  }
  const dup = list.map((r) => r.code).filter((c, i, a) => a.indexOf(c) !== i);
  if (dup.length) out.errors.push(`رموز مكررة: ${[...new Set(dup)].slice(0, 8).join("، ")}`);

  // Rebuild the tree. node(i) is a parent iff the subtrees that follow it add up to its totals.
  const memo = new Map<number, Node>();
  const node = (i: number): Node => {
    const hit = memo.get(i);
    if (hit) return hit;
    const p = list[i];
    let res: Node = { i, kids: [], end: i + 1 };
    if (p.td > TOL || p.tc > TOL) {
      let j = i + 1, sd = 0, sc = 0;
      const kids: number[] = [];
      while (j < list.length && (sd < p.td - TOL || sc < p.tc - TOL) && list[j].code.length > p.code.length) {
        const k = node(j);
        sd += list[j].td;
        sc += list[j].tc;
        kids.push(j);
        j = k.end;
      }
      if (kids.length && Math.abs(sd - p.td) <= TOL && Math.abs(sc - p.tc) <= TOL) res = { i, kids, end: j };
    }
    memo.set(i, res);
    return res;
  };
  const parent = new Map<number, number>();
  for (let i = 0; i < list.length; ) {
    const nd = node(i);
    const stack = [nd];
    while (stack.length) {
      const x = stack.pop()!;
      for (const k of x.kids) { parent.set(k, x.i); stack.push(node(k)); }
    }
    i = nd.end;
  }

  out.accounts = list.map((r, i) => ({ code: r.code, name: r.name, parent_code: parent.has(i) ? list[parent.get(i)!].code : null, is_leaf: node(i).kids.length === 0 }));
  out.balances = list.filter((_, i) => node(i).kids.length === 0).map((r) => ({ code: r.code, debit: r4(r.bd), credit: r4(r.bc) }));

  const d = r4(out.balances.reduce((s, b) => s + b.debit, 0));
  const c = r4(out.balances.reduce((s, b) => s + b.credit, 0));
  if (Math.abs(d - c) > 0.05) out.errors.push(`أرصدة الحسابات النهائية غير متوازنة (مدين ${d}، دائن ${c}). ربما استُنتجت الشجرة خطأً أو الملف مقصوص.`);
  if (out.total) {
    const roots = list.filter((_, i) => !parent.has(i));
    const rd = r4(roots.reduce((s, r) => s + r.td, 0));
    const rc = r4(roots.reduce((s, r) => s + r.tc, 0));
    if (Math.abs(rd - out.total.debit) > 0.05 || Math.abs(rc - out.total.credit) > 0.05) {
      out.errors.push("مجموع الحسابات الرئيسية لا يطابق سطر «الإجمالي» في الملف: ربما صفوف ناقصة.");
    }
  } else {
    out.errors.push("سطر «الإجمالي» غير موجود: الملف مقصوص أو ليس ميزان الأوائل.");
  }
  return out;
}

// The management class a leaf gets by default, from the account tree PHC's Al-Awael uses (verified on its 2025
// trial balance). A starting point Ahmed edits, never applied silently: zakat, finance and depreciation accounts
// do not exist in that tree, so nothing is suggested for them.
export type SuggestedClass = "revenue" | "direct_cost" | "overhead" | "asset" | "liability" | "equity";
export function suggestMgmt(code: string, ancestors: readonly string[]): { cls: SuggestedClass; item: string } | null {
  const path = [...ancestors, code];
  const root = code[0];
  if (root === "6") return { cls: "revenue", item: path.includes("62") ? "other_income" : "sales" };
  if (root === "5") return path.includes("50") ? { cls: "direct_cost", item: "operating" } : { cls: "overhead", item: path.includes("51") ? "marketing" : "admin" };
  if (root === "2") {
    if (path.includes("21")) return { cls: "equity", item: "equity" };
    if (["221", "222", "224"].some((p) => path.includes(p))) return { cls: "liability", item: "payables" };
    return { cls: "liability", item: path.includes("229") ? "tax_authority" : "other_liabilities" };
  }
  if (root === "1") return { cls: "asset", item: path.includes("112") ? "receivables" : path.includes("110") ? "cash" : "other_assets" };
  return null;
}

export function suggestMap(accounts: readonly TbAccount[]): { code: string; cls: SuggestedClass; item: string }[] {
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const out: { code: string; cls: SuggestedClass; item: string }[] = [];
  for (const a of accounts) {
    if (!a.is_leaf) continue;
    const anc: string[] = [];
    for (let p = a.parent_code; p; p = byCode.get(p)?.parent_code ?? null) anc.unshift(p);
    const s = suggestMgmt(a.code, anc);
    if (s) out.push({ code: a.code, ...s });
  }
  return out;
}
