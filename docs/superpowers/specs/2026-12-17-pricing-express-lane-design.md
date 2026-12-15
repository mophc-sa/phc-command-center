# Pricing express lane — design (2026-12-17)

Status: built on branch `claude/pricing-express-lane-497b92` (migration `20261217110000`), **not deployed**. Decision: Mo, 2026-12-17 (recorded in `docs/DECISIONS.md`). This is the "tender fast lane" that `docs/AI_HANDOFF.md` of 2026-12-17 left pending.

## What it is

Any **new** pricing file may be priced by the system from the 2025-2026 price book instead of a supplier round. One person reviews it on one screen and approves; the quotation is issued as today.

```
package_review ──[Price automatically, a pricer]──▶ selling_build (lane = express)
   │                                                   │  system quote on a system vendor, per-line source
   │                                                   │  Zayed types cost where the book has no evidence
   │                                                   ▼
   │                                    [Approve, finance who is a pricer]  ──▶ approved ──▶ quotation (BD, as today)
   └── BOQ changed after the build ◀── returns to package_review; [Leave lane] ◀── boq_frozen (normal path)
```

Unchanged: human review is mandatory; nothing is sent to a client or supplier automatically; the quotation is issued by the BD or sales manager; existing files and the normal path.

## How the price is built (`pricing_express_start`)

- Pricer + cost reader, from `package_review`, **new files only** (a file that already has a price, e.g. a client round, uses the normal path).
- Freezes the BOQ (the same RPC), sets `pricing_files.lane = 'express'`, moves the file to `selling_build` through a new `express` transition kind (not a pricer's move, not the GM's).
- Per line from `price_book_revision_bands`: unit cost = the band's **middle** (SAR). One `supplier_quotes` row with `source = 'agent_prefill'` on a seeded system vendor `PHC price book (system)` carries all system costs (a trigger pairs the vendor and the source both ways, so no supplier quote can sit on it and no system quote can sit on a real supplier).
- Selling price: the historical selling middle × quantity when the book has one (`selling_mid_sar`, written as the line's typed selling price), else `cost / (1 − default margin)` with the file's usual installation, logistics and overhead rules (the existing grid). Below the margin floor, the approver must write the justification.
- A line with **no evidence** gets no cost. The file cannot be approved until every line has a cost.
- `pricing_express_lines` records, per line, the price source (`agent_prefill` | `human` | NULL = no cost yet), the cost, the band the system saw (low/mid/high, tenders, newest year) and who typed it. The screen reads it.
- Audit: `pricing_file.express_built` (counts only; no costs).

## The central risk: separation of duties

The normal rule (`internal_price_transition_guard`): finance approves only a price whose proposer is the GM and whose `figure_set_by` is not the approver. In the express lane the person who triggers the build is Zayed, who is also the approver. If the build recorded him as `figure_set_by`, either he could not approve the price (the lane would be useless) or the seal would be weakened for everyone.

**Decision: the system is the figure-setter, under its own identity, and Zayed is never recorded as one for a figure he did not type.**

- New column `internal_prices.figure_set_agent` (`'express_pricer'` or NULL). For a system-set price `figure_set_by` stays **NULL**, `proposed_by` is NULL, `gm_decided_by` is NULL; `finance_reviewed_by` is the approver.
- The marker is stamped only by the guard, only under a transaction flag `pricing.express_price = <price id>` that only `pricing_express_approve` raises. A payload cannot write it (insert nulls it; updates outside the flag keep the old value).
- Any human change of the price's figure clears the marker and makes that human `figure_set_by`; the ordinary rule then applies, so **Zayed cannot approve a price he typed himself** (proved in pgTAP, including inside an express file).
- Approval of a system-set price needs: `finance_manager` **and** `is_pricer` **and** `OLD.figure_set_by IS NULL`. The GM and a finance user who is not a pricer cannot approve it.
- The approver's below-floor justification is stored as his words; it does not make him the author.

## Atomic approval (`pricing_express_approve`)

One transaction: re-check state, no line without cost, no open suggested extras → build the price (a flag lets a non-GM call `pricing_file_build_price` for this file only) → compare to the totals the approver saw (**refuses a price that moved**) → cap check → below-floor justification → stamp the agent → propose → approve. A failure anywhere leaves nothing behind. The file sits in `selling_build` while it is costed and reviewed; `price_review` is only a step inside this transaction. Audit `pricing_file.express_approved` carries counts: lines, lines from the book, lines typed by the approver, total, whether a floor justification was written.

## The cap (a setting, not a constant)

`logistics_rates` key `express_max_file_value_sar`, default **SAR 500,000**. Proposed by this build **without production data** (there are no BOQ lines on production); at the measured accuracy a quarter of a file this size is about SAR 125,000, which is the order of what one reviewer can still check line by line. Above it, the file must use the normal path. Only the GM changes it (the guard checks `can_approve_final_price`), so the approver cannot raise his own ceiling. **Mo should confirm or change the number before the first real use.**

## Protections

- **Learning loop:** `_price_book_capture_decision` skips lines whose express source is `agent_prefill` (as 2026-12-12 requires: an accepted auto-price must not become its own evidence). Only lines a person typed become decisions. Consequence: the scoreboard sees only the lines Zayed overrode or typed, so it is biased toward disagreement. A live override-rate view (lines left alone vs changed) is **not built**.
- **Notices:** an express file's moves into `price_review` / `selling_build` raise no "waiting for review" notice (the approver made that click); approved notices to the BD manager and the rep stay.
- **BOQ changes:** a trigger on `boq_revisions` (superseded or no longer current) unwinds the express build and returns the file to `package_review`; audited as `pricing_file.express_left`.
- **Leaving the lane:** `pricing_express_leave(file, reason)` (a pricer) removes the system quote and the system-typed selling prices and returns the file to `boq_frozen` for the normal supplier round.
- **Typing a cost:** `pricing_express_set_cost` marks the line `human`, records who and when; audit without the value.
- Not changed: the normal path, `pricing_my_rights()` (no new keys), supplier isolation (the sweep pins the state map at 18 rows, up from 15).

## Accuracy shown on screen

The review screen states: measured on 2026 lines against 2025 and earlier, only about **18%** land within ±15% of the band's middle and **52%** inside the band at all; the price is a proposal. The two numbers are constants in `ExpressReview.tsx` (measured 2026-12-17) and must be re-measured as the book grows.

## Residual risk (honest)

- Zayed is both the one who may type a missing cost and the approver. Mo's decision 3 allows it. Compensating controls: per-line source and typist, audit counts (how many lines were typed by the approver), the cap, the floor justification, and the scoreboard excluding system prefills. They make it visible; they do not prevent it.
- The system's own price is only as good as the book (see accuracy). A file full of "no evidence" lines becomes mostly Zayed's own numbers.
- Tested only against fixture price-book rows; production has no BOQ lines, so nothing here has met real data.

## Not covered

- Browser test of the new screens (typecheck, lint and unit/contract tests only).
- Production data and a real-file dry run.
- Deploying the migration (`db push` needs Mo's approval).
- Override-rate view; per-family cap; notifying the GM that an express price was approved (the GM is not in this lane by design).
