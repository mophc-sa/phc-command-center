# Price memory and intake gate — design

**Date:** 2026-12-12
**Status:** design, not started. Nothing built.
**Supersedes:** the two out-of-scope lines in `2026-11-03-pricing-loop-design.md:12-16`
("Commercial AI: historical estimates, similar signs, last price to this client" and
"Historical data load"), which deferred this work pending its own design. This is that design.
**Decision:** Mo, 2026-12-12 — build both tracks in parallel (see `docs/DECISIONS.md`).

## 1. The ask

Track A — complete the pricing loop, including an intake gate that checks an incoming
pricing request for completeness before anyone prices it.

Track B — ingest historically priced tenders into a price memory so a new request is
pre-filled from history and reaches the approver with little intervention.

## 2. What the corpus actually is (verified 2026-12-12, read-only)

OneDrive `PHC DATA/2025` and `PHC DATA/2026`.

| | 2025 | 2026 |
|---|---|---|
| Coded project folders | 152 | 101 |
| Serials issued | 25001–25185 | 26001–26102 |
| Register rows | 185 | 102 |
| Layout | irregular (`Marie/`, raw `OneDrive_1_*` export dumps) | regular (`<CODE>/Quotation/PHC Commercial <CODE>[-X].pdf`) |

**253 coded folders total.** Of the 9 projects Mo excluded, 6 appear at that top level,
so **247 in scope**; v1 takes **2026 only: 101 − 4 excluded = 97 submissions**.

Each year root holds `Project List.xlsx`, an official register:
`S.No | Project No | Project Name | Client | Status (JIH/Tender) | Person |
from Marie | To Robbie | From Robbie | to A Kallas | From A Kallas | Back To Marie | Remark`.

Facts that drive the design:

- **The unit of record is (tender code × contractor).** ~12% of 2026 projects carry sub-rows
  naming extra main contractors — `FA26034` has 4, `FA26088` has 5 — i.e. the same scope
  quoted to competing contractors. This is what the `-A` / `-C` PDF suffixes are.
  Two cases share a serial across owner prefixes (`FA26033`/`OM26033`, `AB26094`/`FA26094`),
  so **the full code is the key; the serial is not unique**.
- **The year folder is not a date** (`OM24189` sits under 2025). Take the year from the register.
- **The client supplies the pricing form, and it differs per client** — an RCRC/Diplomatic-Quarter
  "Cost Estimation Goods & Services Pricing Sheet", a KSIA "Schedule of Rates and Prices",
  a "Commercial PTC 01". The Appendix A–J structure is one client's (OSOOL) template, not a standard.
- **Lump sums are common and poisonous as unit evidence.** `Commercial Schedule AB26003 V3.xlsx`
  prices SAR 2,565,000 as UoM `LS`, qty 1, with the whole scope in one prose cell
  ("622 signs approximately… exact number depends on a site survey"). Other rows in the same
  sheet *are* unit-priced (1320 pcs @ 95; 1320 pcs @ 220). Scope also exceeds signage.
- **~15 hand-written `Remark` cells across 287 rows** collapse to exactly four causes, plus one
  reuse note ("this project was priced before by Robbie, similar") — the only recorded instance
  of price reuse in two years, and it depended on a person remembering.
- **The register's own discipline is degrading**: in 2026 the defect notes migrated into the
  Project Name column, and the workflow date chain is complete in **under 10%** of rows.
  So there is no usable cycle-time baseline in the archive; measure minutes forward instead.
- **Open and unanswered:** is supplier cost recoverable from these workbooks, or do they hold
  selling prices only? Nobody has opened one to check. Stage 0 answers it.

## 3. Constraints this must respect (verified in the repo)

- The engine is **cost-plus**. `pricing_file_build_price()`
  (`20261104150000_pricing_build_price.sql`) writes an estimation
  (`cost_total = materials + extras + logistics` + `installation_cost` + overhead) and an
  internal price at the selling-grid total; margin is **derived** from `estimation_cost_basis`.
  **Consequence:** a pre-filled *selling* price leaves margin derived from nothing and the
  margin-floor guard passes vacuously. A pre-filled *cost* goes through the correct path.
- **One approved price per quotation.** `20261110110000_pricing_quotation.sql:175-177` raises
  `check_violation` unless `subtotal_excl_vat = _price.proposed_price`.
  **Consequence:** N contractor variants of one scope are **N pricing files**, not N quotations
  on one file. The archive's (project × contractor) rows map to separate opportunities and
  pricing files, each with its own BOQ revision and internal price.
- **Kalas (GM) sets the price, Zayed (finance) reviews** —
  `20261103140000_pricing_gm_sets_zayed_reviews.sql`, recorded in `docs/DECISIONS.md`.
  `figure_set_by` requires approver ≠ figure-setter and is stamped from `auth.uid()`.
  **v1 does not touch this**: pre-fill is proposed *to Kalas*, who remains the figure-setter.
- **Agents propose, humans apply**, through the single `ai-orchestrator` Edge Function and the
  reviewable-agent-outputs gate. No new Edge Function.
- Historical rows never create `quotation_revisions` (`docs/DECISIONS.md`, 2026-08-24).
- Cost columns are revoked from sales roles; `can_read_commercial_cost()` / `is_pricer()` gate them.
- Merging to `main` never deploys (`docs/deployment-governance.md`).
- Any change to a user flow updates `docs/USER_GUIDE.md` in the **same PR** (`CLAUDE.md`).

## 4. The one thing that makes "both tracks" possible

**A single extraction pass over the corpus, shared by both tracks.** Run once:

- both `Project List.xlsx` files → a register keyed on (full code × contractor)
- a file manifest per folder: path, hash, document type, client-form type
- register-to-folder matching
- per-client form parsers — *the parser for a historical RCRC sheet is the parser for an incoming one*
- one human review queue

Duplicated if each track runs its own pass: the folder crawl, form mapping, and above all
**Kalas reviewing the same 25–35% twice**. He is the existing bottleneck; both tracks stall on him.

The intake gate itself needs **no prices and no extraction** — its rules are the four Remark
causes. It ships first and later consumes the pass's by-products (form registry, document classifier).

## 5. Why the archive seeds but cannot sustain

The acceptance bar for a pre-filled line is: ≥3 prior prices from **distinct tenders**, newest
under 6–9 months, spread ≤10%, matching dimensions and material.

As of 2026-12-12 that window admits roughly March–December 2026 only. The 2026 register's dates
run to 18.11.2026, so a few dozen submissions qualify at best, and contractor variants of one
tender count as **one** observation, not N. **Every 2025 line fails on recency today.**

So the archive is the cold start, not the product. Track B's steady state depends on track A
producing fresh, human-set, provenance-tagged lines. Expect stage 3 to fail on recency for most
lines — that is the honest result, and the fix is months of track A data, **not a looser bar**.

## 6. Schema

- `price_book_tenders` — full code (key), serial, owner prefix, client, year **from the register**
- `price_book_submissions` — tender × contractor; PDF suffix, form type, workbook total, PDF total,
  reconcile status, `is_lump_sum`
- `price_book_lines` — per tender scope: family, dimensions, material, UoM, quantity
- `price_book_line_prices` — line × submission

Spread for the acceptance bar is computed across **tender medians**. Variant spread (the same
scope quoted to different contractors) is stored separately as a contractor factor, never folded
into the evidence count.

Dedicated tables with `can_read_commercial_cost()` / `is_pricer()` RLS — **not `knowledge_chunks`**,
whose rows are readable by any approved-source reader. A test asserts the supplier role gets zero rows.

## 7. Irreducible guardrails — all of these before the first pre-filled line reaches a human

1. `price_source` (`supplier_quote | human | agent_prefill`) set by trigger from the session,
   never from the payload. The price-book evidence view **excludes `agent_prefill` and any
   unmodified acceptance of a pre-fill**. This is the single defence against the
   self-confirming underprice, where accepted auto-prices become their own evidence while
   supplier cost drifts up, margin looks healthy because it is computed against historical cost,
   and the win rate rises because PHC is cheap — which reads as success for months.
2. Pre-fill goes through `ai-orchestrator` and the reviewable-outputs gate as a proposal.
3. **Forced** supplier sampling: selected server-side, invisible to the reviewer, wired before
   the first line is shown. **30% for the first quarter** — at ~8 tenders/month × ~40 lines ×
   ~35% pre-filled, a 10% sample is ~11 lines/month and a p90 on 11 points is noise.
4. Staleness is a hard block: no evidence inside the window ⇒ no pre-fill, and an automatic
   route to the supplier. Lines that need a price go to the **supplier**, not to the approver.
5. No corpus text goes to the embeddings API (`text-embedding-3-small`) — the NDA question on
   client packs is unresolved, and the matching is deterministic SQL anyway.
6. The screen shows **evidence** — count, age of newest, min–max spread, same client, dimension
   match — ordered by **value at risk**. No confidence score.
7. Historical rows never create `quotation_revisions`.
8. A per-client off switch.

## 8. Cut from v1

| Cut | What breaks if kept |
|---|---|
| 2025 line extraction (keep its register only) | Weeks on `Marie/` dumps for lines that fail recency anyway |
| Lump-sum rows as unit-price evidence | SAR 2.565M over "approximately 622 signs" poisons unit prices; store at submission level, route to Kalas |
| Non-signage scope (LED fittings, dismantling) | Goes to the supplier; no reuse value |
| Client forms beyond the top 3 by volume | One parser per client for single-digit tenders |
| Drawing take-off / "understands the request" | Unbounded scope |
| Embeddings over client packs | Unresolved NDA question |
| Agent as figure-setter | Reverses a recorded decision; v1 pre-fills **to Kalas** and leaves `figure_set_by` untouched |
| Cycle-time baseline from the archive | Under 10% of date chains are complete |

Without these cuts, ~30% of ~10,000 lines (≈3,000 reviews, order of 50 hours) lands on Kalas.

## 9. Stages and kill criteria

| # | When | Work | Kill criterion |
|---|---|---|---|
| 0 | Days 1–2 | **Cost check**: open 10 workbooks (5 per year, different clients) — hidden sheets, cost columns, sibling supplier-quote PDFs; cost may sit beside the workbook, not in it. **Variant-spread measurement**: the ~12 multi-contractor 2026 projects (~25–35 pairs), PDF totals first then lines. One checklist from Marie/Kalas: what must arrive for a request to be priceable | None — it branches §10 and resets the targets |
| 1 | Weeks 1–2 | **Track A**: intake gate — defect enum (`no_boq`, `no_drawings`, `internal_gap`, `declined_commercial`), owner + due date + escalation on no reply, three-way output (found / not found / could not verify), the recorded `no_boq` fallback ("price per unit of each type"), structured contractor rows, `price_source` live from day 1, `docs/USER_GUIDE.md` in the same PR. In parallel: 2026 manifest + register ingest | Gate overridden on >50% of flags over 4 weeks ⇒ make it advisory |
| 2 | Weeks 2–5 | **Single extraction pass** over 2026, top-3 forms, reconcile line sum == workbook total == PDF total within 1%; lump sums tagged and excluded from lines | <40% of submissions reconcile, or <2,000 usable lines, or review exceeds 20 Kalas-hours |
| 3 | Week 6 | **Offline backtest**, no UI: pre-fill each 2026 tender from earlier ones only; beat "last price to this client" and "family median"; split by time, not at random | Coverage <25% of value, or median deviation above (measured floor + 5) |
| 4 | 15 tenders | **Hidden shadow**: pre-fill computed and compared with Kalas's own figure; he never sees it | Same thresholds |
| 5 | After 4 | **Visible pre-fill to Kalas**, 30% forced supplier sampling | Shadow median >10%, or <20% of minutes saved |
| 6 | Not scheduled | Agent as figure-setter under its own identity, with value caps | Requires Mo's signed `docs/DECISIONS.md` line; otherwise never starts |

Success metrics, replacing "little intervention": straight-through **value** (goal ≥50%,
kill <25%), active human **minutes** (goal −50%, kill <20% saved), **shadow deviation**
(median ≤5%, p90 ≤15%, kill >10%). Straight-through without shadow deviation is a vanity metric.

## 10. Does not apply — superseded by stage 0(a), see §13

This section planned for "selling prices only". Stage 0(a) found supplier cost in the archive, so
the reduced selling-price-reference form is **not** what gets built. Kept for the record only.

## 11. Open questions

1. ~~Is supplier cost in the archive?~~ **Answered: yes, as ex-works material cost.** §13.
2. ~~PHC's own spread on identical scope, from contractor variants?~~ **Measurement void** (the
   variants share one rate card) and **replaced and answered** in §14: within a spec PHC is
   near-exact; across projects the error comes from matching, not from spread. The binding number
   is now the share of archive lines that record a dimension in text — unmeasured, stage 2's
   headline output. "Shadow median ≤5%" is reachable *only* on lines matched by name+dimension.
3. Will estimators price **inside** the system from now on? If not, extraction is a permanent
   cost: each year adds ~100 folders.
4. Does Mo sign the agent-as-figure-setter decision, and at what value cap? (blocks stage 6 only)
5. ~~Is the ex-works USD column universal, or only on projects sourced from one Chinese supplier?~~
   **Answered in §14: both.** ~190 workbooks across both years carry the column, and 100 of 100
   sampled `Production/` invoices are COSUN. The column is universal because the supplier is, so
   the book's cost side is a single-supplier history and must be partitioned by supplier.
6. What share of archive lines records a dimension in text? That share is the price book's real
   size and the ceiling on straight-through value. (stage 2 must report it — §14)

## 12. Not verified

No workbook or OneDrive file was opened for extraction feasibility; the four gate checks were not
tested against a real client pack; forms were not counted by volume; the spread floor and the
50-hour review figure are estimates. `Marie/` and `Projects/` were not opened — ~33 of the 2025
serials have no top-level folder and may be inside them.

## 13. Stage 0 results (2026-12-12, read-only)

Sampled: `OM26096` (Dammam Airports KFIA, client's own pricing sheet) and `FA26034`
(KAFD A.07, six main contractors, PHC's own BOQ). Three workbooks and one quotation read.

### (a) Is supplier cost in the archive? — Yes, as ex-works material cost

`FA26034 - BOQ-RV.01.xlsx` carries 15 columns. Columns I–J are `RATE (SAR)` / `AMOUNT (SAR)`,
PHC's selling price. Columns M–O are `RATE (USD$)` / **`AMOUNT (USD$, Ex-work Price)`** and the
supplier's own remarks. The sibling `FA26034 - BOQ-RV.01-to sales.xlsx` is the same sheet with
M–O deleted (11 columns), internal notes removed, and the identical SAR total. **PHC already
practises the cost/selling boundary the repo enforces with `can_read_commercial_cost()`.** A
`Production/` subfolder holds a supplier invoice (`COSUN INVOICE FOR FA26034`), so cost also
lands beside the workbook as the design suspected.

Consequence: §10 is dead. The correct path through `pricing_file_build_price()` exists — inject
the historical ex-works figure as the **materials** component and let the engine add logistics,
installation and overhead, so margin stays derived and the margin-floor guard stays live.

The limit, and it is the important one: ex-works is **materials only**. It is not `cost_total`.
Freight, customs, installation and overhead are absent from the archive and must come from the
project's own cost inputs (`CostInputsPanel`, `InstallationRatesCard`). The price book seeds one
term of the cost, not the cost.

Aggregate SAR-selling ÷ (USD ex-works × 3.75), like-for-like scope:

| Project | SAR selling | USD ex-works | Multiple |
|---|---|---|---|
| `FA26034` | 1,074,890 | 102,226 | **2.80** |
| `OM26096` | 15,386,250 (excl. demolition + BIM, which have no USD) | 1,530,717 | **2.68** |

Two projects, two clients, 2.68 and 2.80. Tempting and dangerous: **per line the multiple ranges
from ~2.4 to ~24** (`OM26096` pole-mounted tactile map: SAR 160,000 against US$1,789). The
aggregate multiple must never be applied to a line, and never used as a margin — it contains
freight, duty, installation and overhead.

### (b) Variant spread — the measurement is void

`FA26034` quoted to FIRST GROUP and to ACC (ref `FA26034-B`): totals SAR 1,074,890 and
1,079,690, a 0.45% gap. **Every unit rate is identical.** The whole difference comes from
quantities (`ID05 - Internal Lift Lobby` 12 vs 348; `Handicaped Sign` 18 vs 7) — different
drawing revisions, one rate card.

So the ~12 multi-contractor projects give **zero** independent price observations, confirming
Fable's round-4 correction in its strongest form: N variants are 1 observation. The price book
must dedupe on (sign type × spec × rate), not on (code × contractor); the separate-pricing-file
decision in `docs/DECISIONS.md` stands on the quotation-subtotal constraint and is unaffected.

The accuracy floor is therefore still unmeasured, and Stage 0(b) is replaced by: **take the 20
most repeated sign types and compare their rate across different projects and dates.** One
anecdote so far — "Room Identification Sign" is SAR 300 in both `FA26034` and `OM26096`, at
different specs. Within a project PHC is perfectly consistent; across projects is the open
question, and it is the one that matters.

### Also found

- Multi-contractor layout: one subfolder per contractor, each with `Quotation/`, plus a shared
  `Production/`. The quotation ref carries the suffix (`FA26034-B` = ACC), confirming the key.
- Per-line scope exclusions are already written down with a reason (`wall painting - out of our
  scope`, `out of our scope`) — direct input to the intake gate, and lines that must never enter
  the price book as a zero price.
- Internal notes sit in client-adjacent files (`ناسيها روبي` in the BOQ). Extraction must drop
  the remarks column, not carry it.
- One archive file is corrupt and unreadable (`FileCorruptTryRepair`). Extraction needs a
  quarantine path, not a retry.
- The legal entity on the quotation is not the PHC brand name; quotations are signed by the GM
  and the Sales Manager, matching the figure-setter model in the repo.

### Still open in stage 0 — superseded by §14

All three items here were closed or answered in §14, except the Marie/Kalas checklist. Kept for
the record only.

## 14. Stage 0 closed (2026-12-12, read-only) — 2025 samples and the cross-project comparison

Added: `FA25135` (REFAD Mixed-Use, Khobar — UNEC, 2025, 1,365 units), `OM25124` (Roshn Sedra
6/7/8/9 — RTCC, 2025, 791 units), `AH26074` (Ministry of Housing Al Jouf, 2026, 152 units), plus
two archive-wide content searches. Five projects, four clients, both years.

### q5 answered — the column is archive-wide because one supplier is archive-wide

A content search for `Ex-work Price` returns **~190 workbooks**, across 2025 and 2026, across
clients, including the raw `2025/Marie/OneDrive_1_4-27-2025/` dumps (`NI25034`, `AH25048`,
`AB25041`, …). The cost column is not a two-project accident.

But a search of `Production/` folders for invoices returns **100 of 100 COSUN** (one spelled
`COUSN`), of ~152 total. The column is universal **because the supplier is**. The cost side of
the price book would be a single-supplier price history — so it measures COSUN's quoted ex-works
over time, not a market. If PHC adds or switches a manufacturer, every cost prior in the book
goes stale at once and nothing in the archive detects it. `price_source` must therefore record
the **supplier**, not only "archive", and the book needs a per-supplier partition from day 1.
This is cheap now and very expensive later.

The USD figure is a build-up computed at the CNY→USD rate of the costing day:
`FA26034` → `=ROUND((67.5*2*20+1.8*500*1.5)/6.4+30,)`, `OM25124` → `=ROUND((80*0.7*16+2.1*350)/6.8+20,)`.
Same formula family, divisor **6.4 vs 6.8**. Cost rows are not comparable across dates unless the
divisor (or the costing date) is stored with them.

### The multiple is not stable — correcting §13

| Project | Year | SAR selling | USD ex-works | Multiple |
|---|---|---|---|---|
| `AH26074` | 2026 | 334,400 | 40,908 | **2.18** |
| `OM26096` | 2026 | 15,386,250 | 1,530,717 | **2.68** |
| `FA26034` | 2026 | 1,074,890 | 102,226 | **2.80** |
| `OM25124` | 2025 | 4,923,550 | 463,163 | **2.84** |
| `FA25135` | 2025 | 3,873,600 | 303,420 | **3.40** |

2.18 to 3.40 — a 56% spread. §13 called 2.68/2.80 "suspiciously consistent"; with five projects
it is not consistent, and there is no standard PHC markup. `AH26074` also shows why: both its
lines sell at a flat SAR 2,200 while they cost US$269 and US$279 — the selling rate is rounded,
the cost is not, so margin falls out per line. The engine's derived margin is the correct model;
a stored markup would be a fiction.

### (b) measured — the accuracy floor is a matching problem, not a spread problem

`OM25124` prices the same sign type twice in one sheet, and `FA25135` repeats types across five
bills. Together they give the rule:

- **Same name + same dimensions → same rate, exactly.** `DR02`/`DR2.1` Street ID (1.22×3.80)
  both SAR 6,000; `DR03`/`DR3.1` both 4,500; `IN01`/`IN1.1` both 11,000. `FA25135`: `M06` Level
  ID = 350 in five separate bills, `M07` Directory = 4,000 in five, and every traffic marking
  (Stop, No Entry, Turn Right/Left, disabled) = 1,450 flat.
- **Same name + different dimensions → the rate moves hard.** `ID02` Cluster Gateway
  (0.65×2.80) 8,000 vs `ID2.1` Cluster Gateway (0.82×3.00) **11,500 = +44%**. `DR01` vs `DR1.1`
  Vehicular Directional: identical W×H, depth 0.21 vs 0.15 → 7,500 vs 6,000 = **−20%**.
- **Same name + same dimensions + different rate → look at the cost, not the pricer.** `RG01`
  2,500 vs `RG1.1` 3,000 (+20%) at identical 0.41×2.10×0.09 — and their ex-works differ too
  (US$229 vs US$260). The difference is the costing date's FX, not a pricing judgement.
- **Across projects, name alone is worthless.** "Room identification" is SAR 300 in `FA26034`,
  `OM26096` and `FA25135` (`M11`) — three projects, three clients, two years, identical. But
  "Vehicular directional" is 6,000–7,500 in `OM25124` against **13,000** in `FA25135` (`E02`) —
  2.1×, and `FA25135` records no dimensions at all, so the archive cannot explain the gap.

So the floor is not "PHC is inconsistent" — within a spec PHC is near-perfectly consistent. The
floor is **how often the archive records the spec**. Fable's acceptance bar ("matching
dimensions/material") is not a refinement to the matcher; it is the entire mechanism, and a
pre-fill that matches on name alone can be 2× wrong.

### The real ceiling on coverage, newly found

Two of four internal workbooks sampled cannot meet a name+dimension bar at all:

- `AH26074 - BOQ.xlsx` identifies its lines by an **embedded image** — the column is
  `Sign View & Description` and its text is empty. No text pipeline can match these lines.
- `FA25135 - BOQ.xlsx` carries no dimension columns; only `Item / Description / Qty / Unit /
  Rate / Total`.

Stage 2's extraction pass must report, as its headline number, the share of archive lines that
carry a **dimension in text**. That share — not line count — is the honest size of the price
book, and it bounds the straight-through target in §9 before a line of matching code is written.

### Also found

- `FA25135` carries `missing drawings - our rate depended on standared` on five lines: a **sixth**
  defect cause, and different in kind from the five in the register. It is not a blocker — the
  line was priced on a stated assumption. The intake gate therefore needs a third outcome,
  **price with a recorded assumption**, beside proceed and request-the-missing-item. Those lines
  must also be flagged in the price book, since their rate is an assumption, not an observation.
- The `-to sales` convention is archive-wide: ~25 `-to sales` / `for sales` workbooks across both
  years and a dozen clients. The cost/selling split is standing practice, not a one-off.
- `AH26074`'s header reads `Manufacturing only – Ex-Works (EXW) from our warehouse` — the scope
  boundary is written on the document, which is a usable extraction signal.

### Stage 0 is closed

Claude's two measurements are done. What remains is **(c)**: one checklist from Marie and Kalas —
"what must arrive for a request to be priceable?", one line per item. That is theirs to write.
