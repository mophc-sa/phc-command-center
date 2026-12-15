import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TargetDailyGate, TargetDailyList } from "./TargetDailyPanel";
import { byPriority, defaultNextDate, gate, holdLabel, linkedinSearchUrl, reasonChips, safeUrl, type DailyPick, type DailyRun, type LeadPriority } from "@/lib/target-daily";

const pick = (over: Partial<DailyPick> = {}): DailyPick => ({
  pick_id: "p1", pick_date: "2026-12-15", rank: 1, score: 82,
  reason: { timing: 35, relationship: 15, value: 12, buyer: 10, tier: 10, won_before: true, confidence: "high" },
  outcome: null, closed_at: null, rolled_over: false,
  lead_id: "l1", project_name: "Test Tower", location: "Riyadh", main_contractor_guess: null,
  lead_extra: { photo_urls: ["https://photos.example/1", "javascript:alert(1)"], completion: { value: 60, as_of: "2026-12-14" } },
  research_notes: null, source_url: null,
  company_id: "c1", company_name: "Test Builder", company_phone: "+966 11 000 0000", company_website: "https://builder.example",
  contact_name: null, contact_title: null, contact_phone: null, contact_linkedin: null, built_today: true,
  ...over,
});
const noop = async () => {};

describe("Daily 10 helpers", () => {
  it("explains a score largest part first and drops zero parts", () => {
    expect(reasonChips({ timing: 20, relationship: 0, value: 12, buyer: 10, tier: 0 }, false))
      .toEqual(["Timing 20", "Size 12", "Buyer known"]);
    expect(reasonChips({ timing: 35, relationship: 15, won_before: true }, false)[1]).toBe("Past client");
  });
  it("defaults the next date by outcome; not relevant is left to the server", () => {
    expect(defaultNextDate("no_answer", "2026-12-15")).toBe("2026-12-17");
    expect(defaultNextDate("not_relevant", "2026-12-15")).toBe("");
  });
  it("LinkedIn is a search link, never a fetched profile", () => {
    expect(linkedinSearchUrl("A & B Co", "x")).toBe(
      "https://www.linkedin.com/search/results/people/?keywords=A%20%26%20B%20Co%20procurement");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
  });
  it("the gate needs 7 days at 60% and 3 meetings", () => {
    const day = (d: number, closed: number, meetings = 0): DailyRun =>
      ({ owner_id: "o", owner_name: "Rep", run_date: `2026-12-${10 + d}`, list_size: 10, rolled: 0, closed_that_day: closed, meetings });
    const passing = [...Array(7)].map((_, i) => day(i, 6, i < 3 ? 1 : 0)).concat([day(7, 2), day(8, 1), day(9, 0)]);
    expect(gate(passing)[0]).toMatchObject({ days: 10, goodDays: 7, meetings: 3, pass: true });
    expect(gate(passing.map((r) => ({ ...r, meetings: 0 })))[0].pass).toBe(false);
  });
});

describe("Discovery's one score", () => {
  const p = (lead_id: string, score: number): LeadPriority =>
    ({ lead_id, score, parts: null, confidence: "medium", eligible: true, hold_reason: null });
  it("sorts by priority, unscored last and newest first among them", () => {
    const rows = [
      { id: "a", created_at: "2026-12-01" }, { id: "b", created_at: "2026-12-02" },
      { id: "c", created_at: "2026-12-03" }, { id: "d", created_at: "2026-12-04" },
    ];
    const m = new Map([["a", p("a", 30)], ["b", p("b", 82)]]);
    expect(byPriority(rows, m).map((r) => r.id)).toEqual(["b", "a", "d", "c"]);
  });
  it("names why a lead is held out", () => {
    expect(holdLabel("completed", false)).toBe("Completed — not picked");
    expect(holdLabel(null, true)).toBeNull();
  });
});

describe("TargetDailyList", () => {
  it("shows rank, score with its reasons, and the phone as a call link", () => {
    const html = renderToStaticMarkup(<TargetDailyList lang="en" picks={[pick()]} onClose={noop} />);
    expect(html).toContain("Test Tower");
    expect(html).toContain("Priority 82");
    expect(html).toContain("Past client");
    expect(html).toContain('href="tel:+966110000000"');
    expect(html).toContain("0 of 1 closed today");
  });
  it("marks carried-over and thin-data picks, and a closed pick shows its outcome", () => {
    const html = renderToStaticMarkup(
      <TargetDailyList lang="en" onClose={noop} picks={[
        pick({ rolled_over: true, reason: { timing: 0, confidence: "low" }, company_phone: null }),
        pick({ pick_id: "p2", closed_at: "2026-12-15T08:00:00Z", outcome: "meeting_booked" }),
      ]} />,
    );
    expect(html).toContain("Carried over");
    expect(html).toContain("thin data");
    expect(html).toContain("No verified number");
    expect(html).toContain("Meeting booked");
    expect(html).toContain("1 of 2 closed today");
  });
  it("says when no list was built", () => {
    expect(renderToStaticMarkup(<TargetDailyList lang="ar" picks={[]} onClose={noop} />)).toContain("لا قائمة اليوم بعد");
  });
});

describe("TargetDailyGate", () => {
  it("shows a rep still being measured", () => {
    const html = renderToStaticMarkup(<TargetDailyGate lang="en" runs={[
      { owner_id: "o", owner_name: "Rep A", run_date: "2026-12-15", list_size: 10, rolled: 0, closed_that_day: 7, meetings: 1 },
    ]} />);
    expect(html).toContain("Rep A");
    expect(html).toContain("Measuring");
    expect(html).toContain("7 / 10");
  });
});
