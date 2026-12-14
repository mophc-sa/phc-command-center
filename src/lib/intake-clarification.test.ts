import { describe, expect, it } from "bun:test";
import { clarificationEmail, clarificationItems } from "./intake-clarification";

const full = {
  request_type: "tender_contractor" as const, project_name: "Riyadh Mall", company_name: "ACC", contact_name: "Sara",
  deadline: "2027-01-10", location_city: "Riyadh", scope: "Wayfinding", assigned_owner_id: "u1",
  has_boq: true, has_drawings: true, has_specs: true,
};

describe("clarification email", () => {
  it("uses the reviewer's own items, with their detail, first", () => {
    expect(clarificationItems({ ...full, has_boq: false, info_required_items: ["  Structural drawings only ", ""] }, "en"))
      .toEqual(["Structural drawings only"]);
  });

  it("falls back to what the gate finds missing, client-answerable only", () => {
    const items = clarificationItems({ ...full, has_boq: false, has_specs: null, assigned_owner_id: null, request_type: "unknown" }, "en");
    expect(items).toEqual(["The BOQ (bill of quantities)", "The specifications"]);
  });

  it("names the project, the reference and the due date", () => {
    const en = clarificationEmail({ ...full, client_rfq_reference: "RFQ-77", has_drawings: false, info_due_date: "2026-12-20" }, "en");
    expect(en).toContain("Riyadh Mall — RFQ-77");
    expect(en).toContain("Dear Sara,");
    expect(en).toContain("- The signage drawings and location plan");
    expect(en).toContain("by 2026-12-20");
  });

  it("writes Arabic without a due date", () => {
    const ar = clarificationEmail({ ...full, has_boq: false, contact_name: null }, "ar");
    expect(ar).toContain("السادة الكرام");
    expect(ar).toContain("- جدول الكميات (BOQ)");
    expect(ar).toContain("في أقرب وقت");
  });
});
