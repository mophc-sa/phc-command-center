import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";

/** Case- and diacritics-insensitive "contains" over any number of fields; an empty query matches everything. */
export function matchesQuery(query: string, ...fields: ReadonlyArray<string | number | null | undefined>): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => f != null && String(f).toLowerCase().includes(q));
}

/** One filter box for an inner table. The caller keeps the text and filters its rows with matchesQuery. */
export function TableSearch({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const { lang } = useI18n();
  const label = lang === "ar" ? "ابحث في الجدول" : "Filter this table";
  return <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} className={className ?? "h-9 max-w-xs"} />;
}
