import { useI18n } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";

// Button names below are the real labels in the tabs; keep them in step when a label changes.
const QA: ReadonlyArray<{ q: Bi; a: Bi }> = [
  {
    q: { en: "How do I price a new request?", ar: "كيف أسعّر طلباً جديداً؟" },
    a: {
      en: "Start package review (header) → Package tab: add the BOQ → tick the three checks → Freeze and send to the supplier → Supplier tab: choose the supplier and files → Send to the supplier. When prices are in, the GM sets the selling price and finance approves.",
      ar: "ابدأ دراسة الباكيج (أعلى الصفحة) ← تبويب الباكيج: أضف الكميات ← علّم البنود الثلاثة ← جمّد وأرسل للمورد ← تبويب المورد: اختر المورد والملفات ← أرسل للمورد. عند وصول الأسعار يضع المدير العام سعر البيع وتعتمد المالية.",
    },
  },
  {
    q: { en: "How do I price from old data, automatically?", ar: "كيف أسعّر من الداتا القديمة تلقائياً؟" },
    a: {
      en: "On the Package tab press Price automatically. Lines with evidence in the 2025-2026 price book are priced without a supplier round; lines without evidence need a cost typed in. It is for new files up to the limit the GM sets in Pricing settings (SAR 300,000 when written); you then review one screen in Approval.",
      ar: "في تبويب الباكيج اضغط سعّر تلقائياً. البنود التي لها دليل في سجل أسعار 2025-2026 تُسعَّر دون دورة مورد، والبنود بلا دليل تحتاج إدخال تكلفتها. يصلح للملفات الجديدة حتى الحد الذي يضعه المدير العام في إعدادات التسعير (300,000 ريال عند الكتابة)، وتراجعه في شاشة واحدة في الاعتماد.",
    },
  },
  {
    q: { en: "How do I add, edit or delete BOQ lines?", ar: "كيف أضيف أو أعدّل أو أحذف بنوداً؟" },
    a: {
      en: "Package tab, before the freeze: Add row, Import from Excel, or paste a block from Excel. Click a cell and type to edit. Delete row removes a line. After the freeze a change opens a new revision. To drop the whole file use Close file (top of the page) and give a reason.",
      ar: "تبويب الباكيج قبل التجميد: إضافة صف، أو استيراد من Excel، أو لصق كتلة من Excel. اضغط الخلية واكتب للتعديل. حذف الصف يزيل بنداً. بعد التجميد أي تغيير يفتح إصداراً جديداً. لإنهاء الملف كله استخدم أغلق الملف (أعلى الصفحة) مع ذكر السبب.",
    },
  },
  {
    q: { en: "How do I ask sales for a missing item?", ar: "كيف أطلب نقصاً من المبيعات؟" },
    a: {
      en: "Package tab: Ask sales for missing items, one item per line. The rep sees the list and the due date. When they reply, press Record the rep's answer and the file returns to package review.",
      ar: "تبويب الباكيج: اطلب النواقص من المبيعات، بنداً ناقصاً في كل سطر. يرى المندوب القائمة والموعد. عند ردّه اضغط سجّل رد المندوب فيعود الملف لدراسة الباكيج.",
    },
  },
  {
    q: { en: "How do I review a price with the supplier?", ar: "كيف أراجع السعر مع المورد؟" },
    a: {
      en: "From Cost review or Approval choose Return lines to the supplier: tick only the lines in doubt, give an internal reason and an optional message. Only those lines reopen in the supplier's portal; the other prices stay.",
      ar: "من مراجعة التكلفة أو الاعتماد اختر إرجاع بنود للمورد: علّم البنود المشكوك فيها فقط، واكتب سبباً داخلياً ورسالة اختيارية. تُفتح في بوابة المورد هذه البنود فقط وتبقى بقية الأسعار.",
    },
  },
];

const TITLE: Bi = { en: "How do I…? (short guide)", ar: "كيف أفعل…؟ (دليل مختصر)" };

export function HowToGuide() {
  const { lang } = useI18n();
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">{pick(TITLE, lang)}</summary>
      <dl className="mt-3 space-y-3">
        {QA.map((x) => (
          <div key={x.q.en}>
            <dt className="font-medium">{pick(x.q, lang)}</dt>
            <dd className="text-muted-foreground">{pick(x.a, lang)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
