import { describe, expect, test } from "bun:test";
import { matchesQuery } from "./TableSearch";

describe("matchesQuery", () => {
  test("empty query matches everything", () => expect(matchesQuery("  ", "x")).toBe(true));
  test("matches any field, ignoring case", () => expect(matchesQuery("inv", null, "INV-7")).toBe(true));
  test("numbers are searchable", () => expect(matchesQuery("1210", 1210173)).toBe(true));
  test("no field contains it", () => expect(matchesQuery("zz", "a", 5, undefined)).toBe(false));
  test("Arabic text", () => expect(matchesQuery("المدينة", "بوابة المدينة")).toBe(true));
});
