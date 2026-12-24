import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { PricingState } from "@/lib/pricing";
import { NEXT_OWNER_LABEL, PRICING_TAB_LABEL, type PricingRights, type PricingTab } from "@/lib/pricing-access";
import { nextStep } from "@/lib/pricing-next-step";
import { pick, type Bi } from "@/lib/pricing-text";

const TEXT = {
  yours: { en: "Your turn", ar: "دورك الآن" },
  others: { en: "Waiting for", ar: "بانتظار" },
  open: { en: "Open tab", ar: "افتح تبويب" },
} satisfies Record<string, Bi>;

/** The one thing to do on this file now. Read-only: it only points at an existing tab. */
export function NextStepBar({ state, rights, express, current, onGo }: {
  state: PricingState; rights: PricingRights; express: boolean; current: PricingTab; onGo: (t: PricingTab) => void;
}) {
  const { lang } = useI18n();
  const n = nextStep(state, rights, express);
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm ${n.mine ? "border-primary/40 bg-primary/5" : "bg-muted/40"}`}
    >
      <div className="space-y-0.5">
        <p className="font-medium">
          {n.mine ? pick(TEXT.yours, lang) : `${pick(TEXT.others, lang)}: ${pick(NEXT_OWNER_LABEL[n.owner], lang)}`}
        </p>
        <p className="text-muted-foreground">{pick(n.action, lang)}</p>
      </div>
      {state !== "closed" && n.tab !== current ? (
        <Button size="sm" variant={n.mine ? "default" : "outline"} onClick={() => onGo(n.tab)}>
          {pick(TEXT.open, lang)} {pick(PRICING_TAB_LABEL[n.tab], lang)} <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      ) : null}
    </div>
  );
}
