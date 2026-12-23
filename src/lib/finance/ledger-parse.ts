// Al-Awael journal export → normalised lines (finance plan Phase 7-1, T4). Pure: no I/O, no DB.
// The server recomputes every total; the totals here only let the screen warn before upload.

export type JournalLine = {
  line_key: string;
  entry_date: string | null; // ISO yyyy-mm-dd; null on opening-balance rows
  entry_no: number | null;
  doc: string;
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
  memo: string;
  is_opening: boolean;
};

export type JournalParse = {
  lines: JournalLine[];
  period: { debit: number; credit: number };
  opening: { debit: number; credit: number };
  /** Totals the file itself prints at the tail ("مجموع الفترة" / "المجموع النهائي"), when present. */
  reported: { period?: [number, number]; final?: [number, number] };
  period_from: string | null;
  period_to: string | null;
  errors: string[];
};

const HEADERS = {
  date: "التاريخ",
  debit: "المدين",
  credit: "الدائن",
  memo: "البيان",
  entry_no: "رقم القيد",
  doc: "المستند",
  code: "رمز الحساب",
  name: "اسم الحساب",
} as const;

const OPENING_MEMO = "الرصيد السابق";
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const text = (v: unknown) => (v == null ? "" : String(v).trim());

function num(v: unknown): number | null {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

/** Excel serial (1900 system), ISO string or Date → yyyy-mm-dd; null when it is none of those. */
export function toIsoDate(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  if (typeof v === "number") {
    if (v < 20000 || v > 80000) return null; // outside 1954–2118: not a date serial
    return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v).trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function parseJournalRows(rows: unknown[][]): JournalParse {
  const out: JournalParse = {
    lines: [],
    period: { debit: 0, credit: 0 },
    opening: { debit: 0, credit: 0 },
    reported: {},
    period_from: null,
    period_to: null,
    errors: [],
  };
  const hi = rows.findIndex((r) => r.some((c) => text(c) === HEADERS.code) && r.some((c) => text(c) === HEADERS.debit));
  if (hi < 0) {
    out.errors.push("لم أجد صف العناوين (رمز الحساب / المدين). تأكد أن الملف يومية الأوائل.");
    return out;
  }
  const col = {} as Record<keyof typeof HEADERS, number>;
  for (const k of Object.keys(HEADERS) as (keyof typeof HEADERS)[]) {
    col[k] = rows[hi].findIndex((c) => text(c) === HEADERS[k]);
    if (col[k] < 0) out.errors.push(`عمود «${HEADERS[k]}» غير موجود.`);
  }
  if (out.errors.length) return out;

  const seen = new Map<string, number>();
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i];
    const first = text(r[0]);
    // Tail: totals block. Anything after it is not data.
    if (first.includes("مجموع")) {
      const d = num(r[col.debit]);
      const c = num(r[col.credit]);
      if (d != null && c != null) {
        if (first.includes("الفترة")) out.reported.period = [r4(d), r4(c)];
        else if (first.includes("النهائي")) out.reported.final = [r4(d), r4(c)];
      }
      continue;
    }
    const code = text(r[col.code]);
    if (!code) continue; // blank or repeated sub-header rows
    const debit = num(r[col.debit]);
    const credit = num(r[col.credit]);
    if (debit == null || credit == null) {
      out.errors.push(`صف ${i + 1}: مبلغ غير رقمي.`);
      continue;
    }
    if (debit < 0 || credit < 0 || (debit > 0 && credit > 0)) {
      out.errors.push(`صف ${i + 1}: المدين والدائن يجب أن يكونا غير سالبين وفي جهة واحدة.`);
      continue;
    }
    const memo = text(r[col.memo]);
    const entryNo = text(r[col.entry_no]) === "" ? null : Number(r[col.entry_no]);
    const date = toIsoDate(r[col.date]);
    const isOpening = memo === OPENING_MEMO || (entryNo == null && date == null);
    if (!isOpening && (entryNo == null || !Number.isInteger(entryNo))) {
      out.errors.push(`صف ${i + 1}: رقم القيد مفقود في سطر غير افتتاحي.`);
      continue;
    }
    const doc = text(r[col.doc]);
    // Same entry may hold two identical lines: the ordinal keeps their keys distinct and stable.
    const base = `${isOpening ? "OPEN" : entryNo}|${doc}|${code}|${r4(debit)}|${r4(credit)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    out.lines.push({
      line_key: `${base}|${n}`,
      entry_date: date,
      entry_no: isOpening ? null : entryNo,
      doc,
      account_code: code,
      account_name: text(r[col.name]),
      debit: r4(debit),
      credit: r4(credit),
      memo,
      is_opening: isOpening,
    });
  }

  for (const l of out.lines) {
    const t = l.is_opening ? out.opening : out.period;
    t.debit = r4(t.debit + l.debit);
    t.credit = r4(t.credit + l.credit);
    if (!l.is_opening && l.entry_date) {
      if (!out.period_from || l.entry_date < out.period_from) out.period_from = l.entry_date;
      if (!out.period_to || l.entry_date > out.period_to) out.period_to = l.entry_date;
    }
  }
  const tol = 0.01;
  const { period, final } = out.reported;
  if (period && (Math.abs(period[0] - out.period.debit) > tol || Math.abs(period[1] - out.period.credit) > tol)) {
    out.errors.push("إجمالي الفترة في الملف لا يطابق مجموع السطور المقروءة: ربما سطور ناقصة أو ملف مقصوص.");
  }
  if (final) {
    const d = out.period.debit + out.opening.debit;
    const c = out.period.credit + out.opening.credit;
    if (Math.abs(final[0] - d) > tol || Math.abs(final[1] - c) > tol) {
      out.errors.push("المجموع النهائي في الملف لا يطابق (الفترة + الرصيد السابق).");
    }
  }
  if (!out.lines.length) out.errors.push("لا توجد سطور بيانات.");
  return out;
}
