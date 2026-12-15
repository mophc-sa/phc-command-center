import { describe, expect, test } from "bun:test";
import * as XLSX from "xlsx";
import {
  mergeProjects,
  parseAmount,
  parsePercent,
  projectsFrom,
  singleContractor,
  stageFrom,
  verified,
} from "./parse";

// Synthetic rows shaped like the sheets: five lines above the header, header in row 6.
const HEADER = ["", "اسم المشروع", "اسم المقاول", "المالك", "KEY PERSON", "رقم الموبايل", "بروفايل لينكدإن",
  "رقم الشركة", "الويب سايت", "صور للمشروع", "نسبة إنجاز المشروع على الواقع", "الموقع", "قيمة العقد (ريال)",
  "حالة المشروع", "الإجراء التالي", "تاريخ التحقق", "مصدر المشروع والمقاول"];

function workbook(rows: (string | null)[][], companies: (string | null)[][] = []) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[], ["x", "t"], [], [], ["", "note"], HEADER, ...rows]), "المشاريع");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[], [], [], [], [],
    ["", "الشركة", "رقم الشركة", "الويب سايت"], ...companies]), "دليل الشركات");
  return wb;
}

describe("cell rules", () => {
  test("unverified values are not facts", () => {
    expect(verified("غير متحقق")).toBeNull();
    expect(verified("غير متحقق: اطلب مسؤول مشتريات الحزمة")).toBeNull();
    expect(verified(" +966 11 000 0000 ")).toBe("+966 11 000 0000");
  });
  test("amounts with Arabic separators and digits", () => {
    expect(parseAmount("3٬200٬000٬000")).toBe(3200000000);
    expect(parseAmount("٥٠٠,٠٠٠")).toBe(500000);
    expect(parseAmount("قيمة الحزمة كاملة")).toBeNull();
  });
  test("completion only when a number is published", () => {
    expect(parsePercent("65%")).toBe(65);
    expect(parsePercent("٧٠٪")).toBe(70);
    expect(parsePercent("غير منشورة")).toBeNull();
    expect(parsePercent("120")).toBeNull();
  });
  test("stage from status prose", () => {
    expect(stageFrom("إنشاء الهيكل. صب أول بلاطة")).toBe("structure");
    expect(stageFrom("أُعيدت الترسية للاستكمال")).toBe("awarded");
    expect(stageFrom("الافتتاح المتوقع 2027")).toBeNull();
    expect(stageFrom("تم الافتتاح")).toBe("completed");
  });
  test("a joint venture is not one company", () => {
    expect(singleContractor("تحالف السيف ESEC + مدماك MIDMAC")).toBeNull();
    expect(singleContractor("Builder A، Builder B")).toBeNull();
    expect(singleContractor("غير متحقق")).toBeNull();
    expect(singleContractor("Test Contracting Co")).toBe("Test Contracting Co");
  });
});

describe("projectsFrom", () => {
  test("maps a row by header name and keeps sources", () => {
    const [p] = projectsFrom(workbook([
      ["", "Tower One", "Test Contracting Co", "Owner Dev", "Person A", "غير متحقق", "https://www.linkedin.com/in/x",
        "+966 11 111 1111", "https://test.example/", "https://news.example/a https://news.example/b", "غير منشورة",
        "Riyadh", "1٬000٬000", "إنشاء الهيكل", "Ask for BOQ", "2026-12-14", "https://src.example/p"],
    ]), "s1");
    expect(p.project).toBe("Tower One");
    expect(p.single_contractor).toBe(true);
    expect(p.mobile).toBeNull();
    expect(p.company_phone).toBe("+966 11 111 1111");
    expect(p.stage).toBe("structure");
    expect(p.extra.contract_value).toBe(1000000);
    expect(p.extra.completion).toBeNull();
    expect(p.extra.photo_urls).toEqual(["https://news.example/a", "https://news.example/b"]);
    expect(p.source_url).toBe("https://src.example/p");
    expect(p.notes).toContain("الإجراء التالي: Ask for BOQ");
  });
  test("company directory fills a missing phone and website", () => {
    const [p] = projectsFrom(workbook(
      [["", "Mall Two", "Test Contracting Co", null, null, null, null, "غير متحقق", null, null, "70%", null, null, null, null, null, null]],
      [["", "Test Contracting Co", "+966 12 222 2222", "https://test.example/"]],
    ), "s1");
    expect(p.company_phone).toBe("+966 12 222 2222");
    expect(p.website).toBe("https://test.example/");
    expect(p.extra.completion).toEqual({ value: 70, as_of: null, source: null });
    expect(p.stage).toBeNull();
  });
});

test("the same project in two sheets becomes one, later sheet fills blanks only", () => {
  const a = projectsFrom(workbook([["", "Opera House", "JV A + B", null, null, null, null, null, null, null, null, "Site 1", null, null, null, null, null]]), "s1");
  const b = projectsFrom(workbook([["", "opera  house", "Other", "Owner X", null, null, null, null, null, null, null, "Site 2", null, null, null, null, null]]), "s2");
  const [m, ...rest] = mergeProjects([a, b]);
  expect(rest).toHaveLength(0);
  expect(m.location).toBe("Site 1");
  expect(m.contractor_text).toBe("JV A + B");
  expect(m.extra.owner_name).toBe("Owner X");
});
