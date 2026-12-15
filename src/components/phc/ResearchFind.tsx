import { ExternalLink } from "lucide-react";
import type { ResearchFind } from "@/lib/target-research";

/** What the searcher found for one lead: the headlines (links only), possible duplicates, timing. */
export function ResearchFindBlock({ find, ar }: { find: ResearchFind; ar: boolean }) {
  return (
    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
      {find.evidence.map((e) => (
        <a key={e.url} href={e.url} target="_blank" rel="noopener noreferrer nofollow"
          className="flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">{e.title || e.url}</span>
          {e.publisher || e.published_at ? (
            <span className="shrink-0">· {[e.publisher, e.published_at?.slice(0, 10)].filter(Boolean).join(" · ")}</span>
          ) : null}
        </a>
      ))}
      {find.duplicates.length ? (
        <div className="text-amber-light">
          {ar ? "قد يكون مكررًا لـ: " : "Possible duplicate of: "}
          {find.duplicates.map((d) => `${d.name} (${d.kind === "lead" ? (ar ? "عميل محتمل" : "lead") : (ar ? "صفقة" : "deal")})`).join(" · ")}
        </div>
      ) : null}
      {find.tooEarly ? (
        <div>{ar ? "مبكر: يعود في موعد اللافتات" : "Early: comes back when signage timing arrives"}</div>
      ) : null}
    </div>
  );
}
