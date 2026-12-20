import { describe, expect, it } from "bun:test";
import { copyRows, linkMessage, quoteLink } from "@/lib/supplier-link";
import type { PortalInvitation } from "@/lib/supplier-portal";

describe("supplier link helpers", () => {
  it("builds the /quote URL without a double slash", () => {
    expect(quoteLink("https://agent.phc-sa.com/", "ab")).toBe("https://agent.phc-sa.com/quote/ab");
  });
  it("the message carries the link, the code and the date", () => {
    const m = linkMessage("https://x/quote/t", "123456", "2026-12-30", "en");
    expect(m).toContain("https://x/quote/t");
    expect(m).toContain("123456");
    expect(m).toContain("2026-12-30");
  });
  it("the supplier's copy has the terms, a header and one row per line", () => {
    const inv = {
      project_code: "PR-26-0001", terms: { lead_time_days: 30, payment_terms: "30% advance", valid_until: "2027-01-31" },
      lines: [{ line_number: 1, sign_type: "Pylon", quantity: 2, unit: "ea", unit_cost: 700.5, unit_cost_with_screen: null, spec_difference: null }],
    } as unknown as PortalInvitation;
    const rows = copyRows(inv, "en");
    expect(rows[0]).toEqual(["Request", "PR-26-0001"]);
    expect(rows[5]![1]).toBe("Item");
    expect(rows[6]).toEqual([1, "Pylon", 2, "ea", 700.5, null, null]);
    expect(rows).toHaveLength(7);
  });
});
