import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ResearchFindBlock } from "./ResearchFind";
import { REJECT_CODES, isResearchLead, rejectReason, researchOf } from "@/lib/target-research";

const lead = (research: unknown, source = "research:news") => ({ source, extra_data: { research } });

describe("target research finds", () => {
  it("only research leads have a find", () => {
    expect(researchOf({ source: "import", extra_data: {} })).toBeNull();
    expect(isResearchLead({ source: "research:google" })).toBe(true);
    expect(isResearchLead({ source: null })).toBe(false);
  });

  it("keeps http(s) evidence only and caps the lists", () => {
    const f = researchOf(lead({
      evidence: [
        { title: "Award", url: "https://news.example/a", publisher: "zawya.com", published_at: "2026-12-14T08:00:00Z" },
        { title: "Bad", url: "javascript:alert(1)" },
      ],
      possible_duplicates: [{ kind: "lead", id: "x", name: "Tower A", similarity: 0.7 }, { kind: "person", id: "y" }],
      suggested_company_id: "c1", reason_code: "too_early",
    }))!;
    expect(f.evidence.map((e) => e.url)).toEqual(["https://news.example/a"]);
    expect(f.duplicates.map((d) => d.name)).toEqual(["Tower A"]);
    expect([f.suggestedCompanyId, f.tooEarly]).toEqual(["c1", true]);
  });

  it("shows the headline link, publisher and date, the duplicate warning and the timing note", () => {
    const html = renderToStaticMarkup(<ResearchFindBlock ar={false} find={researchOf(lead({
      evidence: [{ title: "Award", url: "https://news.example/a", publisher: "zawya.com", published_at: "2026-12-14T08:00:00Z" }],
      possible_duplicates: [{ kind: "opportunity", id: "o", name: "Tower A", similarity: 0.6 }], reason_code: "too_early",
    }))!} />);
    expect(html).toContain('href="https://news.example/a"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain("zawya.com · 2026-12-14");
    expect(html).toContain("Possible duplicate of: Tower A (deal)");
    expect(html).toContain("comes back when signage timing arrives");
  });

  it("stores a rejection as code: note, so source quality can be counted", () => {
    expect(rejectReason("duplicate", "  same as Tower A ")).toBe("duplicate: same as Tower A");
    expect(REJECT_CODES.map((c) => c.value)).toContain("not_signage");
  });
});
