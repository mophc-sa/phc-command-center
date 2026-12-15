// Opens a stored file inside the system: a spreadsheet as a read-only grid with
// its sheets as tabs, a PDF or an image in place. Anything else says so and
// offers the download. The file is fetched with a short-lived signed link.
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/lib/i18n";
import { resolveAttachmentUrl } from "@/lib/storage-actions";
import { readWorkbookBuffer } from "@/lib/boq-import";
import { clipSheet, viewKind } from "@/lib/file-viewer";

type Loaded =
  | { kind: "pdf" | "image"; url: string }
  | { kind: "sheet"; url: string; sheets: { name: string; rows: string[][]; cutRows: number; cutCols: number }[] }
  | { kind: "other"; url: string | null }
  | { kind: "error" };

export function FileViewerDialog({ open, onOpenChange, storagePath, name, mime }: {
  open: boolean; onOpenChange: (v: boolean) => void; storagePath: string | null; name: string; mime: string | null;
}) {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [data, setData] = useState<Loaded | null>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!open) { setData(null); setTab(0); return; }
    let live = true;
    (async () => {
      const url = await resolveAttachmentUrl(storagePath);
      if (!live) return;
      const kind = viewKind(name, mime);
      if (!url) return setData({ kind: "error" });
      if (kind === "pdf" || kind === "image") return setData({ kind, url });
      if (kind === "other") return setData({ kind, url });
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const sheets = (await readWorkbookBuffer(await res.arrayBuffer())).map((s) => ({ name: s.name, ...clipSheet(s.rows) }));
        if (live) setData({ kind: "sheet", url, sheets });
      } catch {
        if (live) setData({ kind: "other", url });
      }
    })();
    return () => { live = false; };
  }, [open, storagePath, name, mime]);

  const sheet = data?.kind === "sheet" ? data.sheets[tab] : null;
  const url = data && data.kind !== "error" ? data.url : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] max-w-6xl flex-col gap-3">
        <DialogHeader className="flex-row items-center justify-between gap-3">
          <DialogTitle className="truncate text-base">{name}</DialogTitle>
          {url ? (
            <Button asChild size="sm" variant="outline">
              <a href={url} target="_blank" rel="noopener noreferrer"><Download className="me-1 h-3.5 w-3.5" />{ar ? "تنزيل" : "Download"}</a>
            </Button>
          ) : null}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border">
          {!data ? <p className="p-4 text-sm text-muted-foreground">{ar ? "جارٍ الفتح…" : "Opening…"}</p>
            : data.kind === "error" ? <p className="p-4 text-sm text-destructive">{ar ? "تعذّر فتح الملف." : "The file could not be opened."}</p>
            : data.kind === "pdf" ? <iframe title={name} src={data.url} className="h-full w-full" />
            : data.kind === "image" ? <img src={data.url} alt={name} className="mx-auto max-h-full max-w-full object-contain" />
            : data.kind === "other" ? <p className="p-4 text-sm text-muted-foreground">{ar ? "هذا النوع لا يُعرض داخل النظام. نزّله لفتحه." : "This type is not shown in the system. Download it to open it."}</p>
            : sheet ? (
              <Table className="w-full border-collapse text-sm">
                <TableBody>
                  {sheet.rows.map((r, i) => (
                    <TableRow key={i} className={i === 0 ? "bg-muted font-medium" : i % 2 ? "bg-muted/30" : ""}>
                      <TableCell className="w-8 border border-border/60 px-1.5 py-0.5 text-center text-xs text-muted-foreground">{i + 1}</TableCell>
                      {r.map((c, j) => <TableCell key={j} className="border border-border/60 px-1.5 py-0.5 whitespace-nowrap">{c}</TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
        </div>
        {sheet ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {data?.kind === "sheet" && data.sheets.map((s, i) => (
              <button key={s.name} type="button" onClick={() => setTab(i)}
                className={`rounded px-2 py-1 ${i === tab ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{s.name}</button>
            ))}
            {sheet.cutRows > 0 || sheet.cutCols > 0 ? (
              <span className="text-muted-foreground">
                {ar ? `معروض جزء من الورقة: ${sheet.cutRows} صف و${sheet.cutCols} عمود غير معروضة.` : `Part of the sheet is shown: ${sheet.cutRows} rows and ${sheet.cutCols} columns are not.`}
              </span>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
