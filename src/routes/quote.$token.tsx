import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/phc/PageHeader";
import { EmptyState } from "@/components/phc/EmptyState";
import { SkeletonTable } from "@/components/phc/Skeleton";
import { InvitationForm, type InvitationActions } from "@/components/phc/supplier/InvitationForm";
import { useI18n, type Lang } from "@/lib/i18n";
import type { PortalInvitation } from "@/lib/supplier-portal";
import { pick, type Bi } from "@/lib/pricing-text";
import { copyRows } from "@/lib/supplier-link";
import { clearLinkSession, downloadLinkFile, getLinkSession, readLink, submitLink, verifyLink } from "@/lib/supplier-link-actions";

// The page a supplier opens from the emailed link (design 2026-12-20): no account, no staff shell.
// Step 1 the 6-digit code from the same email; step 2 the request, the same form as the portal.
export const Route = createFileRoute("/quote/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Pricing request — PHC" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
  component: QuotePage,
});

const TEXT = {
  portal: { en: "PHC pricing request", ar: "طلب تسعير من PHC" },
  codeTitle: { en: "Enter the code from your email", ar: "أدخل الرمز من بريدك" },
  codeHint: { en: "The 6-digit code came in the same email as this link.", ar: "الرمز المكوّن من 6 أرقام وصل في نفس البريد الذي فيه هذا الرابط." },
  open: { en: "Open the request", ar: "افتح الطلب" },
  wrong: { en: "That code is not right. Check the email and try again.", ar: "الرمز غير صحيح. راجع البريد وأعد المحاولة." },
  locked: { en: "Too many wrong codes. Ask PHC to send you a new link.", ar: "محاولات خاطئة كثيرة. اطلب من PHC رابطاً جديداً." },
  expired: { en: "Your session ended or the link is no longer valid. Enter the code again, or ask PHC for a new link.", ar: "انتهت الجلسة أو لم يعد الرابط صالحاً. أدخل الرمز من جديد أو اطلب من PHC رابطاً جديداً." },
  eyebrow: { en: "Pricing request", ar: "طلب تسعير" },
  unavailable: { en: "This request is not available", ar: "هذا الطلب غير متاح" },
  copy: { en: "Your copy", ar: "نسختكم" },
  excel: { en: "Download Excel", ar: "تنزيل Excel" },
  pdf: { en: "Save as PDF", ar: "حفظ PDF" },
} satisfies Record<string, Bi>;

function QuotePage() {
  const { token } = Route.useParams();
  const { lang, setLang, dir } = useI18n();
  const qc = useQueryClient();
  const [session, setSession] = useState<string | null>(() => getLinkSession(token));
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<"wrong" | "locked" | "expired" | null>(null);
  const [busy, setBusy] = useState(false);

  const inv = useQuery({
    queryKey: ["supplier-link", token, session],
    queryFn: async () => {
      try {
        return await readLink(session!);
      } catch (e) {
        // A dead session is a prompt for the code, not an error screen.
        clearLinkSession(token);
        setSession(null);
        setProblem("expired");
        throw e;
      }
    },
    enabled: !!session,
    retry: false,
  });

  async function enter() {
    if (!/^[0-9]{6}$/.test(code) || busy) return setProblem("wrong");
    setBusy(true);
    try {
      const r = await verifyLink(token, code);
      if (r.ok) { setProblem(null); setSession(getLinkSession(token)); } else setProblem(r.reason === "locked" ? "locked" : "wrong");
    } catch {
      setProblem("wrong");
    } finally {
      setBusy(false);
    }
  }

  const actions: InvitationActions | undefined = session ? {
    submit: (lines, terms, l) => submitLink(session, lines, terms, l),
    download: (fileId) => downloadLinkFile(session, fileId),
    afterSubmit: () => qc.invalidateQueries({ queryKey: ["supplier-link", token] }),
  } : undefined;

  return (
    <div dir={dir} className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <span className="flex items-center gap-3">
          <img src="/phc-logo.png" alt="PHC" className="h-7 w-auto object-contain brightness-0 dark:brightness-100" />
          <span className="text-sm font-medium text-muted-foreground">{pick(TEXT.portal, lang)}</span>
        </span>
        <button onClick={() => setLang(lang === "en" ? "ar" : "en")}
          className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
          {lang === "en" ? "AR" : "EN"}
        </button>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-4 sm:p-6">
        {!session ? (
          <form className="mx-auto max-w-sm space-y-3 pt-8" onSubmit={(e) => { e.preventDefault(); void enter(); }}>
            <h1 className="text-lg font-semibold">{pick(TEXT.codeTitle, lang)}</h1>
            <p className="text-sm text-muted-foreground">{pick(TEXT.codeHint, lang)}</p>
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label={pick(TEXT.codeTitle, lang)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-center text-2xl tracking-widest tabular-nums focus:outline-none focus:ring-1 focus:ring-ring" />
            {problem ? <p role="alert" className="text-sm text-destructive">{pick(TEXT[problem], lang)}</p> : null}
            <Button type="submit" className="w-full" disabled={busy || code.length !== 6 || problem === "locked"}>{pick(TEXT.open, lang)}</Button>
          </form>
        ) : inv.isLoading ? (
          <SkeletonTable rows={5} />
        ) : inv.data ? (
          <>
            <PageHeader eyebrow={pick(TEXT.eyebrow, lang)} title={<span dir="ltr">{inv.data.project_code}</span>} />
            <InvitationForm key={inv.data.invitation_id + inv.data.status} invitation={inv.data} actions={actions} />
            {inv.data.status === "submitted" ? (
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <span className="text-sm text-muted-foreground">{pick(TEXT.copy, lang)}</span>
                <Button variant="outline" onClick={() => void downloadExcel(inv.data!, lang)}>{pick(TEXT.excel, lang)}</Button>
                <Button variant="outline" onClick={() => window.print()}>{pick(TEXT.pdf, lang)}</Button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState variant="error" title={pick(TEXT.unavailable, lang)} />
        )}
      </main>
    </div>
  );
}

/** The supplier's own Excel copy of what it sent (the PDF is the browser's Save as PDF of this page). */
async function downloadExcel(inv: PortalInvitation, lang: Lang) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(copyRows(inv, lang)), "Quote");
  XLSX.writeFile(wb, `${inv.project_code}-quote.xlsx`);
}
