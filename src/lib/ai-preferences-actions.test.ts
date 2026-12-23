import { expect, test } from "bun:test";
import { feedbackHints } from "./ai-preferences-actions";

const row = (agent_key: string, accepted: number, rejected: number) => ({ agent_key, total: accepted + rejected + 2, accepted, rejected });

test("no hint below five decided outputs", () => expect(feedbackHints([row("a", 1, 3)])).toEqual([]));
test("often rejected and well accepted are told apart; the middle gets nothing", () => {
  const h = feedbackHints([row("a", 2, 4), row("b", 9, 1), row("c", 3, 3)]);
  expect(h.map((x) => `${x.agent}:${x.kind}`)).toEqual(["a:often_rejected", "b:well_accepted"]);
  expect(Math.round(h[0].rate * 100)).toBe(67);
});
