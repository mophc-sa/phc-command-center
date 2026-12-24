import { describe, expect, it } from "bun:test";
import { PRICING_STATES } from "@/lib/pricing";
import { NO_RIGHTS, visibleTabs, type PricingRights } from "@/lib/pricing-access";
import { nextStep } from "@/lib/pricing-next-step";

const pricer: PricingRights = { ...NO_RIGHTS, is_pricer: true, can_read_cost: true };
const gm: PricingRights = { ...NO_RIGHTS, is_gm: true, can_read_cost: true };
const bd: PricingRights = { ...NO_RIGHTS, can_issue_quotation: true };

describe("nextStep", () => {
  it("every state has an action in both languages and a real tab", () => {
    for (const s of PRICING_STATES) {
      const n = nextStep(s, pricer);
      expect(n.action.en.length).toBeGreaterThan(5);
      expect(n.action.ar.length).toBeGreaterThan(5);
      expect(visibleTabs(pricer)).toContain(n.tab);
    }
  });
  it("marks the step as mine only for the role that owes it", () => {
    expect(nextStep("received", pricer).mine).toBe(true);
    expect(nextStep("received", gm).mine).toBe(false);
    expect(nextStep("supplier_priced", gm).mine).toBe(true);
    expect(nextStep("supplier_priced", pricer).mine).toBe(false);
    expect(nextStep("approved", bd).mine).toBe(true);
    expect(nextStep("at_supplier", pricer).mine).toBe(false);
    expect(nextStep("closed", pricer).mine).toBe(false);
  });
  it("the automatic lane sends the pricer to Approval instead of the GM's selling tab", () => {
    const n = nextStep("selling_build", pricer, true);
    expect(n.tab).toBe("approval");
    expect(n.owner).toBe("pricer");
    expect(nextStep("selling_build", gm, false).tab).toBe("selling");
  });
});
