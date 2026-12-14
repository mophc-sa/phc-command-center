import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/phc/Panel";
import { StatusPill } from "@/components/phc/StatusPill";
import { useI18n, formatNumber } from "@/lib/i18n";
import { pick, type Bi } from "@/lib/pricing-text";
import { listVariantLines } from "@/lib/pricing-actions";

const TEXT = {
  title: { en: "Same lines in other contractors' files", ar: "البنود نفسها في ملفات المقاولين الآخرين" },
  sub: {
    en: "This project is also quoted to another contractor. These lines match theirs (same sign type, description and size): one supplier ask, one price for the same item.",
    ar: "هذا المشروع مسعَّر لمقاول آخر أيضًا. هذه البنود تطابق بنوده (نفس النوع والوصف والمقاس): طلب واحد من المورد وسعر واحد للبند نفسه.",
  },
  line: { en: "Our line", ar: "بندنا" },
  other: { en: "Their file", ar: "ملفهم" },
  ours: { en: "Our supplier unit", ar: "سعر موردنا للوحدة" },
  theirs: { en: "Their supplier unit", ar: "سعر موردهم للوحدة" },
  sell: { en: "Their selling unit", ar: "سعر بيعهم للوحدة" },
  differs: { en: "Different", ar: "مختلف" },
  notSar: { en: "Not in SAR", ar: "ليس بالريال" },
} satisfies Record<string, Bi>;

type GridLine = { boq_line_id: string; line_number: number | null; sign_type: string; quantity: number; materials: number | null; currency_mismatch: boolean };

export function VariantLinesPanel({ fileId, lines }: { fileId: string; lines: GridLine[] }) {
  const { lang } = useI18n();
  const q = useQuery({ queryKey: ["pricing-variant-lines", fileId], queryFn: () => listVariantLines(fileId) });
  const rows = q.data ?? [];
  // Silent when there is nothing: most files have no other contractor.
  if (rows.length === 0) return null;
  const byId = new Map(lines.map((l) => [l.boq_line_id, l]));
  const money = (n: number | null) => (n == null ? "—" : formatNumber(n, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  return (
    <Panel title={pick(TEXT.title, lang)} subtitle={pick(TEXT.sub, lang)}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{pick(TEXT.line, lang)}</TableHead>
            <TableHead>{pick(TEXT.other, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.ours, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.theirs, lang)}</TableHead>
            <TableHead className="text-end">{pick(TEXT.sell, lang)}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const mine = byId.get(r.boq_line_id);
            const ours = mine && mine.quantity > 0 && !mine.currency_mismatch && mine.materials != null ? Math.round((mine.materials / mine.quantity) * 100) / 100 : null;
            const differs = ours != null && r.supplier_unit_sar != null && ours !== r.supplier_unit_sar;
            return (
              <TableRow key={`${r.boq_line_id}-${r.other_file_id}-${r.other_line_number}`}>
                <TableCell>{mine ? `${mine.line_number ?? ""} ${mine.sign_type}`.trim() : "—"}</TableCell>
                <TableCell>
                  <Link to="/pricing/$id" params={{ id: r.other_file_id }} className="underline-offset-2 hover:underline">
                    {r.other_project ?? "—"}
                  </Link>
                  {r.other_line_number != null ? <span className="text-muted-foreground"> · {r.other_line_number}</span> : null}
                </TableCell>
                <TableCell className="text-end tabular-nums">{money(ours)}</TableCell>
                <TableCell className="text-end tabular-nums">
                  {r.currency_mismatch ? <StatusPill tone="muted">{pick(TEXT.notSar, lang)}</StatusPill> : money(r.supplier_unit_sar)}
                  {differs ? <div><StatusPill tone="attention">{pick(TEXT.differs, lang)}</StatusPill></div> : null}
                </TableCell>
                <TableCell className="text-end tabular-nums">{money(r.selling_unit_sar)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}
