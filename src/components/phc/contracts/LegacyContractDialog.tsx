import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_PAYMENTS, DEFAULT_PERIOD, PAYMENT_KIND_LABEL, pctTotal } from "@/lib/contract-terms";
import { recordLegacyContract } from "@/lib/contract-terms-actions";
import { uploadDocument } from "@/lib/document-actions";
import { dbMessage, pick, type Bi } from "@/lib/pricing-text";

// Contract signed before the system: finance records it and it is approved at once (no second person).
// Every rule (finance only, one per deal, payments = 100%, signed copy required) is in SQL.
const TEXT = {
  title: { en: "Record a contract signed before the system", ar: "تسجيل عقد موقّع قبل النظام" },
  desc: { en: "Finance records and approves it in one step. The signed copy is required and the action is audited.", ar: "تسجّله المالية وتعتمده في خطوة واحدة. النسخة الموقّعة إلزامية والإجراء مسجَّل في السجل." },
  value: { en: "Contract value (excl. VAT)", ar: "قيمة العقد (بدون ضريبة)" },
  signedOn: { en: "Signed on", ar: "تاريخ التوقيع" },
  reference: { en: "Contract / PO reference", ar: "رقم العقد / أمر الشراء" },
  file: { en: "Signed contract (PDF)", ar: "العقد الموقّع (PDF)" },
  payments: { en: "Payments (must total 100%)", ar: "الدفعات (المجموع 100%)" },
  total: { en: "Total", ar: "المجموع" },
  save: { en: "Record and approve", ar: "تسجيل واعتماد" },
  cancel: { en: "Cancel", ar: "إلغاء" },
  done: { en: "Contract recorded and approved", ar: "سُجّل العقد واعتُمد" },
  invalid: { en: "Fill value, signing date and the signed file; payments must total 100%.", ar: "أكمل القيمة وتاريخ التوقيع والملف الموقّع؛ ويجب أن يكون مجموع الدفعات 100%." },
} satisfies Record<string, Bi>;

const FIELD = "w-full rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring";

export function LegacyContractDialog({ opportunityId, open, onOpenChange, onDone }: {
  opportunityId: string; open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void;
}) {
  const { lang } = useI18n();
  const [value, setValue] = useState("");
  const [signedOn, setSignedOn] = useState("");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pcts, setPcts] = useState(DEFAULT_PAYMENTS.map((p) => String(p.pct)));
  const [busy, setBusy] = useState(false);
  const total = pctTotal(pcts.map((p) => ({ pct: Number(p) || 0 })));
  const valid = Number(value) > 0 && !!signedOn && !!file && total === 100;

  async function submit() {
    if (!valid || !file) return toast.error(pick(TEXT.invalid, lang));
    setBusy(true);
    try {
      const doc = await uploadDocument({ entity: { type: "opportunity", id: opportunityId }, file, docType: "contract" });
      await recordLegacyContract(opportunityId, {
        reference, signed_on: signedOn, value: Number(value), document_id: doc.id,
        drawings_days: DEFAULT_PERIOD.drawingsDays, supply_install_days: DEFAULT_PERIOD.supplyInstallDays,
        handover_days: DEFAULT_PERIOD.handoverDays, credit_days: DEFAULT_PERIOD.creditDays,
        payments: DEFAULT_PAYMENTS.map((p, i) => ({ kind: p.kind, pct: Number(pcts[i]) })),
      });
      toast.success(pick(TEXT.done, lang));
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(dbMessage(e, lang));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{pick(TEXT.title, lang)}</DialogTitle>
          <DialogDescription>{pick(TEXT.desc, lang)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <label className="block">{pick(TEXT.value, lang)}
            <input className={FIELD} type="number" min="0" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <label className="block">{pick(TEXT.signedOn, lang)}
            <input className={FIELD} type="date" value={signedOn} onChange={(e) => setSignedOn(e.target.value)} />
          </label>
          <label className="block">{pick(TEXT.reference, lang)}
            <input className={FIELD} value={reference} onChange={(e) => setReference(e.target.value)} />
          </label>
          <label className="block">{pick(TEXT.file, lang)}
            <input className={FIELD} type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <div>
            <p className="mb-1">{pick(TEXT.payments, lang)}</p>
            {DEFAULT_PAYMENTS.map((p, i) => (
              <div key={p.kind} className="mb-1 flex items-center gap-2">
                <span className="flex-1">{pick(PAYMENT_KIND_LABEL[p.kind], lang)}</span>
                <input className={`${FIELD} w-24 text-end tabular-nums`} type="number" min="0" max="100" step="0.001" value={pcts[i]}
                  onChange={(e) => setPcts(pcts.map((x, j) => (j === i ? e.target.value : x)))} />
              </div>
            ))}
            <p className={`text-end tabular-nums ${total === 100 ? "text-muted-foreground" : "text-destructive"}`}>{pick(TEXT.total, lang)}: {total}%</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{pick(TEXT.cancel, lang)}</Button>
          <Button disabled={busy || !valid} onClick={() => void submit()}>{pick(TEXT.save, lang)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
