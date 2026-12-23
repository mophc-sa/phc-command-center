// Sample data only (shapes follow the real finance pages). Nothing here is a real figure.
export type Lang = "en" | "ar";
export const T = {
  en: {
    brand: "PHC Command Center", finance: "Finance", preview: "Preview · sample data", search: "Search…",
    home: "Finance home", upload: "Upload ledger", tag: "Tag to projects", statements: "Statements", budget: "Budget", contracts: "Contracts and tenders", collections: "Collections", profit: "Project profit",
    needs: "Needs you today", routine: "Routine, no rush", monthly: "Every month, in this order", done: "Done", todo: "To do",
    a_late: "late invoices", a_dues: "dues past their date and not yet invoiced", a_budget: "budget waiting for your approval", a_cert: "invoices waiting for client certification (over 30 days)", a_untagged: "lines have no cost centre", a_unmapped: "accounts have no class",
    s1: "Upload the journal from Al-Awael", s1n: "Last accepted period ends 2026-11-30", s2: "Give each account its class", s2n: "Every account has a class.", s3: "Tag revenue and cost to projects", s3n: "49 lines have no cost centre", s4: "Read the statements", s4n: "Income statement, financial position, ageing, project profit.", s5: "Company budget", s5n: "Prepare, submit, approve and compare with actuals.",
    outstanding: "Outstanding (incl. VAT)", late: "Late", notInvoiced: "Due, not invoiced (excl. VAT)", awaiting: "Awaiting client certification", certNotRecv: "Certified, not received", cut: "Cut by clients",
    deal: "Deal", invoice: "Invoice", due: "Due", submitted: "Submitted", certified: "Certified", received: "Received", status: "Status", awaitingClient: "Awaiting client",
    all: "All", fLate: "Late", fAwaiting: "Awaiting certification", fCertified: "Certified", filter: "Filter this table", export: "Export Excel",
    aiTitle: "AI suggestions", aiDesc: "Proposes a cost centre per line from the centres already in use. Nothing is applied until you tick it and confirm.", aiRun: "Suggest tags", aiApply: "Apply ticked", aiDismiss: "Dismiss", conf: "confidence",
    date: "Date", account: "Account", memo: "Narration", amount: "Amount", cc: "Cost centre", applyCc: "Tag selected", rules: "Wording rules", edit: "Edit", del: "Delete", add: "Add rule",
    income: "Income statement", position: "Financial position", trial: "Trial balance", ageing: "Receivables ageing", quality: "Data quality", cls: "Class", item: "Line item",
    tokens: "Design tokens", note: "Brand layer over Ant Design", days: "days late",
    open: "Open", lateTag: "Late", okTag: "On time",
  },
  ar: {
    brand: "مركز قيادة PHC", finance: "المالية", preview: "معاينة · بيانات تجريبية", search: "بحث…",
    home: "الرئيسية المالية", upload: "رفع دفتر الأوائل", tag: "ربط المشاريع", statements: "القوائم المالية", budget: "الموازنة", contracts: "العقود والمناقصات", collections: "التحصيل", profit: "ربح المشاريع",
    needs: "يحتاجك اليوم", routine: "روتيني، بلا استعجال", monthly: "كل شهر، بهذا الترتيب", done: "تم", todo: "مطلوب",
    a_late: "فواتير متأخرة", a_dues: "استحقاقات تجاوزت موعدها ولم تُفوتر", a_budget: "موازنة تنتظر اعتمادك", a_cert: "فواتير بانتظار اعتماد العميل (أكثر من 30 يوماً)", a_untagged: "سطر بلا مركز كلفة", a_unmapped: "حساب بلا تصنيف",
    s1: "ارفع اليومية من الأوائل", s1n: "آخر فترة مقبولة تنتهي في 2026-11-30", s2: "حدّد تصنيف كل حساب", s2n: "لكل حساب تصنيف.", s3: "اربط الإيراد والتكلفة بالمشاريع", s3n: "49 سطراً بلا مركز كلفة", s4: "اقرأ القوائم", s4n: "قائمة الدخل، المركز المالي، الأعمار، ربح المشاريع.", s5: "الموازنة", s5n: "إعداد واعتماد ومقارنة مع الفعلي.",
    outstanding: "المتبقي للتحصيل (شامل الضريبة)", late: "المتأخر", notInvoiced: "مستحق غير مفوتر (بدون ضريبة)", awaiting: "بانتظار اعتماد العميل", certNotRecv: "معتمد ولم يصل", cut: "المخصوم من العملاء",
    deal: "الصفقة", invoice: "الفاتورة", due: "الاستحقاق", submitted: "المقدَّم", certified: "المعتمد", received: "الواصل", status: "الحالة", awaitingClient: "بانتظار العميل",
    all: "الكل", fLate: "متأخرة", fAwaiting: "بانتظار الاعتماد", fCertified: "معتمدة", filter: "ابحث في الجدول", export: "تصدير Excel",
    aiTitle: "اقتراحات الذكاء الاصطناعي", aiDesc: "يقترح مركز كلفة لكل سطر من المراكز المستعملة. لا يُطبَّق شيء حتى تحدده وتؤكد.", aiRun: "اقترح الوسوم", aiApply: "طبّق المحدد", aiDismiss: "تجاهل", conf: "الثقة",
    date: "التاريخ", account: "الحساب", memo: "البيان", amount: "المبلغ", cc: "مركز الكلفة", applyCc: "وسم المحدد", rules: "قواعد الصياغة", edit: "عدّل", del: "احذف", add: "أضف قاعدة",
    income: "قائمة الدخل", position: "المركز المالي", trial: "ميزان المراجعة", ageing: "أعمار الذمم", quality: "جودة البيانات", cls: "التصنيف", item: "البند",
    tokens: "رموز التصميم", note: "طبقة العلامة فوق Ant Design", days: "يوم تأخير",
    open: "افتح", lateTag: "متأخرة", okTag: "في الموعد",
  },
} as const;

export const receivables = [
  { key: 1, deal: "Riyadh Metro — wayfinding", inv: "INV-2041", due: "2026-11-01", total: 184_354, cert: null as number | null, recv: 100_000, out: 84_354, late: 52 },
  { key: 2, deal: "City Gate Mall — signage", inv: "INV-2047", due: "2026-11-20", total: 96_000, cert: 90_500, recv: 40_000, out: 56_000, late: 33 },
  { key: 3, deal: "Diriyah villas — interior", inv: "INV-2052", due: "2026-12-10", total: 52_900, cert: null, recv: 0, out: 52_900, late: 13 },
  { key: 4, deal: "KAFD tower — lobby", inv: "INV-2058", due: "2027-01-05", total: 210_000, cert: 210_000, recv: 90_000, out: 120_000, late: 0 },
  { key: 5, deal: "Hospital wing — wayfinding", inv: "INV-2060", due: "2027-01-18", total: 38_250, cert: null, recv: 0, out: 38_250, late: 0 },
];
export const lines = [
  { key: "a", date: "2026-11-04", acc: "4101 Sales — signage", memo: "بوابة المدينة دفعة أولى", amount: 62_000, sug: "CC-MED", conf: 0.94 },
  { key: "b", date: "2026-11-06", acc: "5102 Materials", memo: "Aluminium sheets — Diriyah site", amount: 14_800, sug: "CC-DIR", conf: 0.88 },
  { key: "c", date: "2026-11-09", acc: "5105 Installation labour", memo: "مقاول تركيب مترو الرياض", amount: 21_300, sug: "CC-MTR", conf: 0.81 },
  { key: "d", date: "2026-11-12", acc: "4101 Sales — signage", memo: "Invoice 2058 lobby", amount: 105_000, sug: "CC-KAF", conf: 0.62 },
  { key: "e", date: "2026-11-15", acc: "5102 Materials", memo: "Misc consumables", amount: 3_150, sug: null as string | null, conf: 0 },
];
export const incomeRows = [
  { key: 1, cls: "Revenue", item: "Sales", amount: 625_536.5, bold: false },
  { key: 2, cls: "Direct cost", item: "Materials", amount: -24_100.2, bold: false },
  { key: 3, cls: "Direct cost", item: "Installation", amount: -13_973.24, bold: false },
  { key: 4, cls: "Gross profit", item: "", amount: 587_463.06, bold: true },
  { key: 5, cls: "Overhead", item: "Admin", amount: -208_362.23, bold: false },
  { key: 6, cls: "Net result", item: "", amount: 379_100.83, bold: true },
];
