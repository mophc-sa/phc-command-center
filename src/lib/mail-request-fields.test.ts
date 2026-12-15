import { describe, expect, it } from "bun:test";
import { intakeSuggestionsFromEmail } from "./mail-request-fields";

const base = {
  mailId: "m1", aiRead: true, category: "rfq", subject: "RFQ - Tower signage", fromName: "Colleague",
  fromEmail: "colleague@phc-sa.com", receivedAt: "2026-12-15T21:30:00Z", webLink: "https://outlook.office.com/mail/id/x",
  documents: [], skipped: [], links: [],
};

describe("intakeSuggestionsFromEmail", () => {
  it("maps the AI's request onto the form's own keys", () => {
    const s = intakeSuggestionsFromEmail({
      ...base,
      fields: { company: "Test Contracting", contact_name: "A. Person", phone: "0500000000", email: null,
        project_name: "Test Tower", client_rfq_ref: "RFQ-12", deadline: "2026-12-30", scope: "Wayfinding package", location: "Riyadh" },
      documents: [{ id: "d1", name: "Signage BOQ rev2.xlsx" }, { id: "d2", name: "Layout drawings.pdf" }],
      links: ["https://wetransfer.com/downloads/abc"],
    }, "Client links may expire:");
    expect(s).toEqual({
      sourceType: "email_placeholder",
      companyName: "Test Contracting", contactName: "A. Person", phone: "0500000000",
      projectName: "Test Tower", clientRfqReference: "RFQ-12", deadline: "2026-12-30",
      // 21:30 UTC is the next day in Riyadh.
      dateReceived: "2026-12-16",
      evidenceUrl: "https://outlook.office.com/mail/id/x",
      hasBoq: "true", hasDrawings: "true",
      notes: "Wayfinding package\n\nRiyadh\n\nClient links may expire:\nhttps://wetransfer.com/downloads/abc",
    });
  });

  it("never suggests a PHC colleague's address, a bad date, or an empty value", () => {
    const s = intakeSuggestionsFromEmail({ ...base, fields: { deadline: "end of month", company: "  " } }, "w");
    expect(s.email).toBeUndefined();
    expect(s.deadline).toBeUndefined();
    expect(s.companyName).toBeUndefined();
    expect(s.projectName).toBe("RFQ - Tower signage"); // the subject when the AI names no project
  });

  it("still suggests what it can when the AI could not read it", () => {
    const s = intakeSuggestionsFromEmail({ ...base, aiRead: false, fields: null, fromEmail: "buyer@client.example" }, "w");
    expect(s.email).toBe("buyer@client.example");
    expect(s.sourceType).toBe("email_placeholder");
  });
  it("fills the rest of the form: parties, lists, requirements and what was sent", () => {
    const s = intakeSuggestionsFromEmail({
      ...base,
      fields: { company: "Test Contracting", contact_title: "Procurement Manager", request_type: "tender_contractor",
        rfq_from: "main_contractor", client_owner: "Test Developer", main_contractor: "Test Contracting",
        consultant: "Test Consultants", scope_type: "supply_and_installation", project_stage: "structure",
        location_city: "other", location: "Al Ula", scope: "120 signs", requirements: "Submit with a site visit",
        has_boq: true, has_drawings: false, has_specs: null, request_type_bad: "x" },
    }, "w");
    expect(s).toMatchObject({
      contactTitle: "Procurement Manager", requestType: "tender_contractor", rfqFrom: "main_contractor",
      clientOwner: "Test Developer", mainContractor: "Test Contracting", consultant: "Test Consultants",
      scopeType: "supply_and_installation", projectStage: "structure", locationCity: "other", locationOther: "Al Ula",
      hasBoq: "true", notes: "120 signs\n\nSubmit with a site visit",
    });
    expect(s.hasDrawings).toBeUndefined();
    expect(s.hasSpecs).toBeUndefined();
  });

  it("drops list values the form does not have", () => {
    const s = intakeSuggestionsFromEmail({ ...base, fields: { request_type: "unknown", scope_type: "painting", location_city: "Riyadh", project_stage: "x" } }, "w");
    expect(s.requestType).toBeUndefined();
    expect(s.scopeType).toBeUndefined();
    expect(s.locationCity).toBeUndefined();
    expect(s.projectStage).toBeUndefined();
  });
});

