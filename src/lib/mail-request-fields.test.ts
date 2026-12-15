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
});
