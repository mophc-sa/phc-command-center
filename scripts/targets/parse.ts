// Reads the target workbooks (Google Sheets → File → Download → .xlsx) into rows
// the import SQL understands. Headers are found by name, not position: the two
// sheets order their columns differently. "غير متحقق" means "not verified": such a
// value is never stored as a fact.
import * as XLSX from "xlsx";

export type ProjectRow = {
  project: string;
  contractor_text: string | null;
  contractor: string | null;
  single_contractor: boolean;
  key_person: string | null;
  key_person_role: string | null;
  mobile: string | null;
  linkedin: string | null;
  company_phone: string | null;
  website: string | null;
  location: string | null;
  stage: string | null;
  source_url: string | null;
  notes: string | null;
  extra: Record<string, unknown>;
};

const UNVERIFIED = /غير\s*متحقق|غير\s*منشور|غير\s*معروف/;
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function clean(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\s+/g, " ").trim();
  return s === "" ? null : s;
}

/** A value that is present and not marked unverified. */
export function verified(v: unknown): string | null {
  const s = clean(v);
  return s && !UNVERIFIED.test(s) ? s : null;
}

export function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

/** "3٬200٬000٬000" → 3200000000; ranges or prose → null. */
export function parseAmount(v: unknown): number | null {
  const s = clean(v);
  if (!s) return null;
  const t = toLatinDigits(s).replace(/[٬,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

/** "65%" or "65" → 65; anything else (e.g. "غير منشورة") → null. */
export function parsePercent(v: unknown): number | null {
  const s = clean(v);
  if (!s || UNVERIFIED.test(s)) return null;
  const m = toLatinDigits(s).match(/^(\d{1,3}(?:\.\d+)?)\s*[%٪]?$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 100 ? n : null;
}

/** First http(s) URL in a cell. */
export function firstUrl(v: unknown): string | null {
  const m = clean(v)?.match(/https?:\/\/\S+/);
  return m ? m[0] : null;
}

/** Project status prose → project_stage enum value, or null when unclear. */
export function stageFrom(status: unknown): string | null {
  const s = clean(status)?.toLowerCase();
  if (!s) return null;
  const rules: [RegExp, string][] = [
    // past tense only: "الافتتاح المتوقع 2027" is a plan, not a finished project
    [/مكتمل|اكتمل|تم الافتتاح|تم التسليم|\bcompleted\b|\bopened\b/, "completed"],
    [/تسليم|handover/, "near_handover"],
    [/تشطيب|mep|finishing|fit[- ]?out/, "mep_finishing"],
    [/هيكل|structure|superstructure|صب/, "structure"],
    [/حفر|excavat|enabling|أساسات/, "excavation"],
    [/تصميم|design/, "design_development"],
    [/طرح|مناقصة|tender|bid/, "tender"],
    [/ترسية|awarded|award/, "awarded"],
    [/تنفيذ|إنشاء|construction|قيد/, "under_construction"],
  ];
  for (const [re, stage] of rules) if (re.test(s)) return stage;
  return null;
}

/** A contractor cell naming one company, not a joint venture or an unknown. */
export function singleContractor(v: unknown): string | null {
  const s = verified(v);
  if (!s) return null;
  if (/[+،,/&]|تحالف|ائتلاف|\bjv\b|joint venture|عدة|مرشح/i.test(s)) return null;
  return s;
}

type Table = Record<string, string | null>[];

/** Rows under the header row that contains `anchor`, keyed by header text. */
export function tableUnder(sheet: XLSX.WorkSheet, anchor: string): Table {
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null, raw: false });
  const h = grid.findIndex((r) => r.some((c) => clean(c) === anchor));
  if (h < 0) return [];
  const headers = grid[h].map((c) => clean(c));
  return grid
    .slice(h + 1)
    .map((r) => Object.fromEntries(headers.map((k, i) => [k ?? `col${i}`, clean(r[i])])))
    .filter((row) => Object.values(row).some((v) => v !== null));
}

const pick = (row: Record<string, string | null>, ...names: string[]) => {
  for (const n of names) if (row[n] != null) return row[n];
  return null;
};

export function projectsFrom(wb: XLSX.WorkBook, label: string): ProjectRow[] {
  const ws = wb.Sheets["المشاريع"];
  if (!ws) throw new Error(`${label}: no sheet named المشاريع`);
  const companies = wb.Sheets["دليل الشركات"] ? tableUnder(wb.Sheets["دليل الشركات"], "الشركة") : [];
  const byCompany = new Map(companies.map((c) => [c["الشركة"]?.toLowerCase(), c]));

  return tableUnder(ws, "اسم المشروع")
    .filter((r) => r["اسم المشروع"])
    .map((r): ProjectRow => {
      const contractorText = clean(r["اسم المقاول"]);
      const single = singleContractor(contractorText);
      const dir = single ? byCompany.get(single.toLowerCase()) : undefined;
      const status = pick(r, "حالة المشروع");
      const completion = parsePercent(pick(r, "نسبة إنجاز المشروع على الواقع"));
      const sources = {
        project: firstUrl(pick(r, "مصدر المشروع والمقاول")),
        status: firstUrl(pick(r, "مصدر الإنجاز أو الحالة")),
        company_contact: firstUrl(pick(r, "مصدر تواصل الشركة")),
        person: firstUrl(pick(r, "مصدر الشخص")),
      };
      const verifiedOn = pick(r, "تاريخ التحقق");
      const noteLines = [
        ["الإجراء التالي", pick(r, "الإجراء التالي")],
        ["البيانات الناقصة", pick(r, "البيانات المهمة الناقصة")],
        ["دور الشخص", pick(r, "دور الشخص وحدود ارتباطه")],
        ["ملاحظات", pick(r, "ملاحظات وتصحيحات", "ملاحظات المشروع")],
      ].filter(([, v]) => v) as [string, string][];
      return {
        project: r["اسم المشروع"]!,
        contractor_text: contractorText,
        contractor: single,
        single_contractor: single !== null,
        key_person: verified(r["KEY PERSON"]),
        key_person_role: clean(pick(r, "دور الشخص وحدود ارتباطه"))?.slice(0, 120) ?? null,
        mobile: verified(r["رقم الموبايل"]),
        linkedin: firstUrl(r["بروفايل لينكدإن"]),
        company_phone: verified(r["رقم الشركة"]) ?? verified(dir?.["رقم الشركة"]),
        website: firstUrl(r["الويب سايت"]) ?? firstUrl(dir?.["الويب سايت"]),
        location: verified(r["الموقع"]),
        stage: completion !== null ? null : stageFrom(status),
        source_url: sources.project,
        notes: noteLines.map(([k, v]) => `${k}: ${v}`).join("\n") || null,
        extra: {
          owner_name: verified(r["المالك"]),
          consultant: verified(pick(r, "المصمم أو الاستشاري")),
          package_scope: verified(pick(r, "نطاق الحزمة")),
          contract_value: parseAmount(pick(r, "قيمة العقد (ريال)")),
          contract_value_note: clean(pick(r, "نطاق قيمة العقد")),
          project_status: clean(status),
          completion: completion !== null
            ? { value: completion, as_of: verifiedOn, source: sources.status }
            : null,
          completion_or_opening: clean(pick(r, "موعد الإنجاز أو الافتتاح")),
          company_email: verified(pick(r, "البريد الإلكتروني للشركة")) ?? verified(dir?.["البريد العام أو المشتريات"]),
          signage_package_status: clean(pick(r, "حالة حزمة اللوحات")),
          signage_contractor: verified(pick(r, "مقاول اللوحات المعيّن")),
          expected_rfq: verified(pick(r, "موعد RFQ المتوقع")),
          photo_urls: (clean(pick(r, "صور للمشروع"))?.match(/https?:\/\/\S+/g) ?? []),
          photo_note: clean(pick(r, "نوع الصور وحدود دلالتها")),
          previous_contractor: verified(pick(r, "المقاول السابق")),
          verified_on: verifiedOn,
          source_updated_on: clean(pick(r, "تاريخ تحديث المصدر", "تاريخ آخر تحديث منشور")),
          sources,
          sheet: label,
        },
      };
    });
}

const norm = (s: string) => s.toLowerCase().replace(/[\s:،,.\-–]+/g, " ").trim();

/** Same project in several workbooks: the first keeps its values, later ones fill blanks. */
export function mergeProjects(lists: ProjectRow[][]): ProjectRow[] {
  const out = new Map<string, ProjectRow>();
  for (const row of lists.flat()) {
    const key = norm(row.project);
    const prev = out.get(key);
    if (!prev) {
      out.set(key, row);
      continue;
    }
    const filled = { ...prev } as Record<string, unknown>;
    for (const [k, v] of Object.entries(row)) if (filled[k] == null && v != null) filled[k] = v;
    filled.extra = { ...row.extra, ...Object.fromEntries(Object.entries(prev.extra).filter(([, v]) => v != null)) };
    out.set(key, filled as ProjectRow);
  }
  return [...out.values()];
}
