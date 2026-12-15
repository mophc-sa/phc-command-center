import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { canApproveExpress, canStartExpress, canWorkExpress, NO_RIGHTS } from "@/lib/pricing-access";
import { canEditLogisticsKey } from "@/lib/pricing-settings";

// The express lane's separation of duties lives in SQL (pgTAP proves it). These
// pins stop a later edit of the migration, or of a screen, from quietly widening it.
const SQL = readFileSync(new URL("../../supabase/migrations/20261217110000_pricing_express_lane.sql", import.meta.url), "utf8").replace(/--[^\n]*/g, "");

describe("express lane migration", () => {
  it("only the express approval function raises the stamp flag", () => {
    const raisers = [...SQL.matchAll(/set_config\('pricing\.express_price', pid::text, true\)/g)];
    expect(raisers.length).toBe(1);
    const fnStart = SQL.indexOf("FUNCTION public.pricing_express_approve(");
    expect(SQL.indexOf("set_config('pricing.express_price', pid::text, true)")).toBeGreaterThan(fnStart);
  });
  it("an agent-set figure is approved only by finance who is a pricer, and only while no person touched it", () => {
    expect(SQL).toContain("(_agent AND OLD.figure_set_by IS NULL AND coalesce(public.is_pricer(_uid), FALSE))");
    expect(SQL).toContain("OLD.figure_set_by IS DISTINCT FROM _uid");
  });
  it("the stamp is never writable on insert", () => {
    expect(SQL).toContain("NEW.figure_set_agent := NULL;");
  });
  it("the system vendor and agent_prefill are paired both ways", () => {
    expect(SQL).toContain("(NEW.vendor_id = '00000000-0000-4000-8000-00000e2ee551'::uuid) IS DISTINCT FROM (NEW.source = 'agent_prefill')");
  });
  it("the limit is a setting only the GM changes, not a constant", () => {
    expect(SQL).toContain("'express_max_file_value_sar'");
    expect(SQL).toContain("Only the GM changes the express lane limit");
    expect(SQL).toMatch(/SELECT value INTO cap FROM public\.logistics_rates WHERE key = 'express_max_file_value_sar'/);
  });
  it("the express transitions are their own kind, not a pricer's or the GM's", () => {
    expect(SQL).toMatch(/\('boq_frozen',\s+'selling_build',\s+'express'\)/);
    expect(SQL).toMatch(/\('selling_build',\s+'boq_frozen',\s+'express'\)/);
  });
});

describe("express lane rights", () => {
  const pricer = { ...NO_RIGHTS, is_pricer: true, can_read_cost: true };
  const finance = { ...pricer, is_finance: true };
  it("a pricer starts it from package review only", () => {
    expect(canStartExpress("package_review", pricer)).toBe(true);
    expect(canStartExpress("boq_frozen", pricer)).toBe(false);
    expect(canStartExpress("package_review", NO_RIGHTS)).toBe(false);
  });
  it("only finance who is also a pricer approves; the GM and a plain pricer do not", () => {
    expect(canApproveExpress(finance)).toBe(true);
    expect(canApproveExpress(pricer)).toBe(false);
    expect(canApproveExpress({ ...NO_RIGHTS, is_gm: true, can_read_cost: true })).toBe(false);
  });
  it("a pricer types costs and leaves the lane", () => {
    expect(canWorkExpress(pricer)).toBe(true);
    expect(canWorkExpress(NO_RIGHTS)).toBe(false);
  });
  it("the limit is the GM's to edit", () => {
    expect(canEditLogisticsKey("express_max_file_value_sar", { ...NO_RIGHTS, is_gm: true })).toBe(true);
    expect(canEditLogisticsKey("express_max_file_value_sar", finance)).toBe(false);
  });
});
