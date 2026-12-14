# RFQ pricer — an assistant that learns (design, 2026-12-14; nothing built)

**Decision:** DECISIONS 2026-12-14. Mo asked for the system to price new tender RFQs with its own AI from the 2025–2026 history. The measurements say history alone cannot price lines to the accuracy he wants, so this builds the most automated flow that stays honest, and lets each sign type earn auto-prefill.

## Measurements behind it (2026-12-14, `price-memory-extract/`, local)
- 74,481 rows; 25.5% carry a size in text; no name+size pair recurs in 3+ tenders; 107 of 243 priced projects have no sized row.
- Family + face-area model, deduplicated, trained on ≤2025, tested on 2026: **21% of lines within ±15%**, 42% within ±30% (Fable, independently: 23%; USD ex-works 17%). Adding description words did not help (16–23%). In-sample ≈ out-of-sample, so the features lack signal rather than leaking.
- Price is set **per tender**: project offset ×1.66 (SD over 67 projects), residual within a project ×1.90. 819 of 4,159 repeated items changed rate between files of one project, 422 by >15%.
- Only ~3,100 of ~7,650 rated sized rows are unique after removing revision and contractor-variant copies.

## Flow
```
RFQ arrives (lead-tender-inbox)                                   exists
  ├─ AI extracts the BOQ into boq_lines                           exists  run_boq_extraction
  ├─ AI checks completeness: size, material, drawings             exists  intake gate (#447)
  │     └─ drafts the clarification; a human sends                new
  ├─ AI groups identical lines across contractor variants         new
  ├─ AI drafts the supplier quote request; a human sends          new     (portal exists)
  ├─ per line: 3–5 comparable historical lines + band + confidence  new   SQL, cited by row id
  ├─ flag: supplier or selling rate outside the band              new
  ├─ Kalas sets the figure, Zayed approves                        exists  seal unchanged
  └─ learning loop: per line store supplier cost, Kalas's rate, delta vs band,
        later win/loss  →  monthly scoreboard  →  per-sign-type promotion/demotion   new
```

## Build order (smallest first; each step shippable)
0. **Prerequisite:** merge #446 → #447 → #448, then one approved `db push` (approval-gated; never automatic).
1. `price_book_lines` + `price_book_line_prices`: the archive, deduplicated, **USD ex-works only**, supplier-partitioned, one row per (project, item, rate); excluded projects refused by the existing trigger; RLS = `can_read_commercial_cost() OR is_pricer()`. An FX decision is needed before any USD figure can feed a SAR-only engine message (`20261104150000_pricing_build_price.sql:104`).
2. A SQL view/function returning comparables for a `boq_lines` row with row ids.
3. `rfq_pricer` registered in `ai-orchestrator` (one registry entry, staged output, chunked — context cap 20 records, a BOQ has hundreds). Proposes only; every cited comparable is re-verified server-side.
4. Pricing-file UI: a "historical comparables" column, an "outside band" flag, capture of Kalas's and the supplier's per-line figures. Update `docs/USER_GUIDE.md` in the same PR.
5. Monthly scoreboard: extraction accuracy vs human corrections; share of lines complete at intake; band hit rate; within-±15% share per sign-type bucket; hours RFQ→price.

## Promotion rule (per sign type)
≥80% of lines within ±15% of the **first internal rate**, on ≥100 held-out lines from ≥10 tenders never seen in fitting, median signed bias within ±5%; demoted automatically on drift. Below 20% coverage, do not build auto-prefill. Today: 0%.

## Unmodified accepted pre-fills are never evidence (DECISIONS 2026-12-12). Failure modes to test
Anchoring Kalas on a wrong band · stale 2025 rates · single-supplier (COSUN) assumption · contractor variants double-counted · excluded project leaking in as evidence · an invented comparable · cost visible to non-cost roles · self-confirming pre-fills · USD figure fed to a SAR engine without a dated FX decision.

## Open
- Hypothesis (untested): a supplier quote on a few representative lines removes the ×1.66 tender effect for the rest.
- Win/loss per submission is not yet joined; quote date is missing for 53% of sized rows; no tender-level features (client, contractor, target total) yet.
