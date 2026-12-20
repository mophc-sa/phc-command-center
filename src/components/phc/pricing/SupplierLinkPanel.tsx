import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/phc/Callout";
import { CopyText } from "@/components/phc/pricing/CopyText";
import { useI18n, localeFor } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { issueSupplierLink, revokeSupplierLink, type IssuedLink } from "@/lib/supplier-link-actions";
import { linkMessage, linkSubject, quoteLink } from "@/lib/supplier-link";
import { asError, dbMessage, pick, type Bi } from "@/lib/pricing-text";

// A pricer makes the supplier's emailed link (design 2026-12-20). The token and code are shown ONCE, here:
// only their hashes are stored. Issuing again ends the earlier link.
const TEXT = {
  title: { en: "Link and code by email (no account)", ar: "رابط ورمز بالبريد (بدون حساب)" },
  hint: { en: "The supplier opens the link, types the code and prices. Both are shown once; making a new link ends the old one.", ar: "يفتح المورد الرابط ويكتب الرمز ويسعّر. يظهران مرة واحدة؛ وإنشاء رابط جديد يُنهي القديم." },
  make: { en: "Make a link", ar: "إنشاء رابط" },
  remake: { en: "Make a new link", ar: "إنشاء رابط جديد" },
  revoke: { en: "Revoke the link", ar: "إلغاء الرابط" },
  revoked: { en: "Link revoked", ar: "أُلغي الرابط" },
  message: { en: "Message to the supplier", ar: "الرسالة للمورد" },
  validUntil: { en: "Valid until", ar: "صالح حتى" },
  mailto: { en: "Open in my email app", ar: "افتح في تطبيق البريد" },
  noEmail: { en: "This supplier has no email saved; copy the message instead.", ar: "لا يوجد بريد محفوظ لهذا المورد؛ انسخ الرسالة بدلاً من ذلك." },
} satisfies Record<string, Bi>;

export function SupplierLinkPanel({ invitationId, vendorId, projectCode, replyBy }: {
  invitationId: string; vendorId: string; projectCode: string; replyBy: string;
}) {
  const { lang } = useI18n();
  const [issued, setIssued] = useState<IssuedLink | null>(null);
  const [busy, setBusy] = useState(false);
  const email = useQuery({
    queryKey: ["vendor-email", vendorId],
    queryFn: async () => {
      const { data } = await supabase.from("vendors").select("contact_email").eq("id", vendorId).maybeSingle();
      return (data?.contact_email as string | null) ?? null;
    },
  });
  const to = email.data ?? "";
  const link = issued ? quoteLink(window.location.origin, issued.token) : "";
  const body = issued ? linkMessage(link, issued.code, replyBy, lang) : "";
  const subject = linkSubject(projectCode, lang);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(dbMessage(asError(e, lang), lang)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <p className="font-medium">{pick(TEXT.title, lang)}</p>
      <p className="text-xs text-muted-foreground">{pick(TEXT.hint, lang)}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => void run(async () => setIssued(await issueSupplierLink(invitationId)))}>
          {pick(issued ? TEXT.remake : TEXT.make, lang)}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
          await revokeSupplierLink(invitationId); setIssued(null); toast.success(pick(TEXT.revoked, lang));
        })}>{pick(TEXT.revoke, lang)}</Button>
      </div>
      {issued ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{pick(TEXT.validUntil, lang)} {new Date(issued.expires_at).toLocaleString(localeFor(lang))}</p>
          <CopyText label={pick(TEXT.message, lang)} text={body} />
          {to ? (
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex items-center rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
                href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>{pick(TEXT.mailto, lang)}</a>
            </div>
          ) : <Callout tone="warning" compact>{pick(TEXT.noEmail, lang)}</Callout>}
        </div>
      ) : null}
    </div>
  );
}
