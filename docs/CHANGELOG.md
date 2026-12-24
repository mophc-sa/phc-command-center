# CHANGELOG — PHC Command Center

## 2026-12-24 — Ant Design across the app, phases 1-4a (#496-#500 merged; #501 draft; frontend only, not deployed)
Shell, home, command center, sales lists, the opportunity and account pages, pricing controls and dialogs, the shared action dialog and record menu use Ant Design with the PHC theme. In dialogs a single Escape now closes the form right after picking from a list.

## 2026-12-24 — Release: finance ledger mirror and Ant Design redesign (production)
Migrations `20261223100000`..`160000`, `ai-orchestrator`, and the frontend (Worker `21dbb323-8da9-4898-a2ad-63e01bfd90f9`). See AI_HANDOFF for rollback and what is untested.

## 2026-12-24 — Pricing file "what now?" bar and short how-to guide (Draft PR #495, frontend only, not deployed)
Next-step bar (whose turn, one action, button to the tab) and a collapsed "How do I…?" guide on the pricing file. No DB or approval-rule change.

## 2026-12-23 — Finance Ant Design redesign (branch feat/finance-antd-redesign, frontend only, not deployed)
All finance menu pages use Ant Design with the PHC brand theme (`AntdScope`), charts (funnel, ageing donut, waterfall, signed bars, budget vs actual) and a shared toast/confirm bridge (`useFinanceUi`). No migration. User guide not yet updated.

## 2026-12-23 — AI preferences and feedback (same branch, migration `20261223150000_ai_user_preferences.sql`, not deployed)
`ai_user_preferences` (own rows, max 10, 3-300 chars), RPCs `ai_pref_add`, `ai_pref_delete`, `ai_feedback_stats` (own outputs, 90 days) and `ai_output_decide_own` (requester decides only `ledger_tag_suggester` outputs, once). `ai-orchestrator` appends the caller's preferences to their own request after the context (`_shared/ai-preferences.ts`; a note cannot close the block; not applied to service calls). Settings gets "How your AI assistant works with you": add/delete preferences and hints from the person's own accept/reject history. 19 pgTAP assertions, 5 bun tests, Deno check clean. Not run against a real model or in the browser.

## 2026-12-23 — Finance "Needs you today" (same branch, frontend only, no migration, not deployed)
`/finance` opens with what needs the reader: late invoices, dues past their date and not invoiced, a budget waiting for the approver (not the preparer), a ledger more than 40 days behind — urgent, one row each; then routine items (invoices waiting for client certification over 30 days, accounts without class, untagged lines) grouped in one line. Read-only over existing data: no new cron job, task or notification. Pure rules in `src/lib/finance/attention.ts` (5 tests).

## 2026-12-23 — AI working standard for every agent (same branch, no migration, not deployed)
`WORKING_STANDARD` added to the shared system prompt (`PROMPT_VERSION` v8): lead with what matters, fact/forecast/suggestion apart, no guessing or invented sources, say plainly when unfinished, do not just agree, compare options and recommend. Test covers every registered agent. `docs/ai-agent-charter.md` maps each of Mo's rules to done / partly / not built.

## 2026-12-23 — Finance AI agent `ledger_tag_suggester` (same branch, no migration, not deployed)
Proposes a cost centre per untagged ledger line from the centres already in use; finance_manager only; panel on `/ledger-allocation`; a person ticks and confirms (no auto-apply, no amounts in the output). Registered in schemas, guardrails, prompts, registry. 3 Deno tests + bun suite green; never run against a real model.

## 2026-12-23 — Inner tables: filter, edit, delete; Collections shows certification (same branch, migration `20261223140000_ledger_edit_delete.sql`, not deployed)
Filter box (`TableSearch`) on uploads, account map, statements (and their Excel export), rules, links, budget comparison, collections. Finance can edit/delete wording rules, clear tags, clear a class, add/delete an account (only if it has no postings), unlink a cost centre, delete a budget row or a draft budget. `/collections` now shows submitted / certified / received / outstanding with an "awaiting certification" filter and three certification tiles. pgTAP 54 / 29 green; bun 3753 pass; tsc and build clean. Not tried in the browser.

## 2026-12-23 — Invoice certification, D5 light model (same branch, migration `20261223130000_invoice_certification.sql`, not deployed)
`contract_invoices` gains certified amount/date/note/by; `contract_invoice_certify` (finance); view `contract_certification_summary`; the contract card shows submitted → certified → received, the cut and certified-not-received. 6 new pgTAP assertions in `contract_billing.test.sql` (34 total, green).

## 2026-12-23 — Ledger mirror, finance plan 7-0 to 7-3 (branch `feat/finance-ledger-mirror`, two migrations, three pages, not deployed)


**Budget (5-1 + 7-4), same branch:** `20261223120000_budget.sql` (`budget_versions`, `budget_lines`; draft → submitted → approved, the preparer cannot approve, one approved original per year, revisions need a reason, `budget_vs_actual` against the mirror by category and line item), page `/budget`. 25 pgTAP assertions. Not built: the three revenue layers, bank guarantees, Excel template, rolling forecast. Phase 2 stays pending per D5 (option C): `docs/finance-d5-contract-questions.md` is the form that decides it.
New: `20261223100000_ledger_mirror.sql` (accounts, management map, sync runs, journal lines, trial balance, tags, period locks; read-only tables, writes only through `ledger_*` functions) and `src/lib/finance/ledger-parse.ts` (Al-Awael journal parser). A sync is accepted only if the period balances, every entry balances, every account is in the tree, no closed month is touched, no partial overlap with an accepted run, and opening + period equals the loaded trial balance. Then `20261223110000_ledger_mirror_reports.sql`: wording rules and tags (7-2), trial balance, income statement, financial position (gross), receivables/payables ageing, project profit (untagged lines kept as their own row), data-quality checks (7-3). Pages `/ledger-sync`, `/ledger-allocation`, `/ledger-reports` (finance + executives). Tests: 33 + 40 pgTAP assertions (local phc DB, rolled-back transaction), 24 bun tests for the ledger code. The real January 2025 journal (371 lines, 92 accounts) passes through the real functions and is accepted; totals match the file's own, the trial balance nets to zero, and the data-quality check finds its 6 `RESOURCE ERROR` lines. Trial balance: `ledger-tb-parse.ts` reads the real 2025 Al-Awael trial balance (Arabic decimals, trailing empties dropped) and rebuilds the account tree from its sums (153 accounts, 127 leaves, roots 1/2/5/6, leaf balances 15,794,298.05 each side, equal to the file's grand total); `mgmt_account_map_set_many` fills the management map from it without overwriting. With that tree loaded the real January journal is refused for 32 accounts the year-end trial balance omits (zero balance), and accepted once they are added. Not covered: 7-4 (budget link, no budget tables exist yet), Phases 0-6.

## 2026-12-20 — Response speed: prefetch on hover, no network lookup per action (branch `perf/response-speed`, frontend only, no migration, not deployed, Draft PR)

**Measured first** (from the office network): one Supabase round trip (Tokyo) = 0.37–0.45s; a cached 780-byte chunk from the app = ~0.34s; the database is not the cost (largest table ~1,700 rows, `profiles` 17 rows). Three changes: (1) `defaultPreload: "intent"` in `router.tsx` — the comment there already claimed hover-prefetch but the option was never set, so every click downloaded the page's code first; (2) `getLocalUser()` (`src/lib/auth-user.ts`) replaces `supabase.auth.getUser()` in the 22 action modules under `src/lib` — each action paid a ~0.4s auth-server lookup before its own call; route guards keep the server lookup; (3) the `_authenticated` guard fetches `profiles` and `user_roles` together (one round trip fewer on every cold start). **Tried and dropped:** caching the guard result — a probe showed TanStack Router does not re-run a retained parent layout's `beforeLoad` on sibling navigation, so there was nothing to save. **Tests:** bun 3,720; typecheck; lint 0 errors; build; two new guards in `query-performance.contract.test.ts`. **Not verified:** before/after timings in a signed-in browser. **Not changed (needs a decision):** the database region — see the PR.

## 2026-12-20 — Supplier emailed link, slice 3: issue, message, copies (branch `feat/supplier-link-send`, stacked on `feat/supplier-link-page`, no migration, not deployed, Draft PR)

On an open supplier request a pricer sees **Link and code by email (no account)**: *Make a link* shows the link, the 6-digit code and the expiry once, with a ready bilingual message to copy or open in the email app (`mailto:` to the supplier's saved contact email); *Revoke* ends it. After the supplier sends, its page offers **Download Excel** (its own prices and terms) and **Save as PDF** (the browser's print of the page). **Decision:** the system does not send this email itself: the repo's contract test allows `send_email` only from the compose modal (an explicit click in the composer), so the pricer sends the message from their own mailbox. **Tests:** bun 3,710 incl. 3 new for the link helpers and the unchanged email-send contract; typecheck; lint 0 errors; build. The code-entry page renders in a browser with no account and no redirect. **Not verified:** issue and revoke against a live database from the UI; the full read, price and submit flow in a browser; the Excel file opened in Excel; the PDF print layout. **Not done:** an automatic email copy to the supplier (needs a mail provider decision), and an Excel export of the supplier's answer for PHC (PHC's copy is the supplier quote lines already in the pricing file).

## 2026-12-20 — Supplier emailed link, slice 2: Edge Function and page (branch `feat/supplier-link-page`, stacked on `feat/supplier-link-db`, migration `20261220130000`, not deployed, Draft PR)

Edge Function `supplier-link` (`verify_jwt = false`; actions verify, read, submit, file) over `_shared/supplier-link.ts`; page `/quote/<token>`: the code from the email, then the same request form as the portal (`InvitationForm` gained an optional `actions` prop; the account portal path is unchanged). Files stream through the function under their neutral name with the same exact-version check as the portal (`supplier_link_file_location`, audited with no user). The function never returns the invitation id and masks any database error that is not one of our bilingual rule messages. **Tests:** Deno `supplier-link` 6/6 (+ `supplier-portal` 9 unchanged), bun 3,707, typecheck, lint 0 errors; the contract test that reads the portal read body now follows it to `_supplier_invitation_read`. **Not verified:** the page in a browser; the function deployed; the file stream against real storage; there is NO button yet to issue the link or email it (slice 3), so nobody can reach the page.

## 2026-12-20 — Supplier emailed link, slice 1: database (branch `feat/supplier-link-db`, migrations `20261220110000`, `20261220120000`, not deployed, Draft PR)

Design: `docs/superpowers/specs/2026-12-20-supplier-emailed-link-design.md` (Mo approved 2026-12-20). A pricer issues one link per open request: a 64-character token and a 6-digit code, returned once, stored as hashes. `supplier_link_verify` (5 wrong codes lock the link) gives an 8-hour session scoped to that request; `supplier_link_read` and `supplier_link_submit` reuse the portal's rules with no user and no account. Verify, read and submit are `service_role` only (for the Edge Function, slice 2); issue and revoke are for pricers. The bodies of `supplier_portal_submit` and `supplier_portal_invitation` moved verbatim into `_supplier_submit_core` / `_supplier_invitation_read`; the public functions are thin wrappers with the same signature and grants. **Tests:** pgTAP `supplier_link` 23/23; existing `supplier_portal_submit` 63/63, `supplier_invitations` 68/68, `supplier_returns_overdue` 39/39, `pricing_supplier_entry` 43/43 unchanged; sweep caller-check and API-list pass and the sweep gained one assertion. **Not verified:** `supplier_portal_read` and `supplier_accounts` fully (the replay harness lacks storage/auth permissions; the part that ran passes); no Edge Function, page or email yet (slices 2 and 3); file downloads through the link are not built.

## 2026-12-20 — Contracts and tenders: buttons (branch `feat/finance-deals-actions`, stacked on `feat/finance-deals`, frontend only, not deployed, Draft PR)

**Export Excel** (rows on screen, `financeSheetRows`), **AI analysis** (runs the existing `risk_finance` agent on the deal, then opens the deal where `DealRiskPanel` shows the result for review; nothing applied; no new agent, prompt or quota), **Record contract** (finance managers, contract or verbal rows with no terms: opens the deal; the contract card records it, and its *Record a pre-system contract* button needs PR #483). Delete is deliberately not on this page. **Tests:** bun 3,712 (+1), typecheck, lint 0 errors. **Not verified:** the buttons in a browser; the AI agent on production data; the Excel file opened in Excel. AI analysis on Tender Monitor rows is not offered (the agent is per deal).

## 2026-12-20 — Legacy contract entry (branch `feat/legacy-contract-entry`, migration `20261220100000`, not deployed, Draft PR against main)

Production has 0 contracts because `contract_terms_save` needs a sent quotation, so deals signed before the system could not reach finance. New `contract_legacy_record(opportunity, terms)`: finance manager only, one per deal, signed copy required, payments total 100%; creates the contract as `origin='legacy'`, approved by the same finance user (Mo's decision 2026-12-20), notifies the GM, audits `contract_terms.legacy_recorded` with `self_approved`. `contracts.origin` is protected by the terms guard. UI: **Record a pre-system contract** on the deal's contract card (finance only). **Tests:** pgTAP `contract_legacy` 13/13; the 5 existing contract suites unchanged (117 assertions) on a replayed database. **Not verified:** the dialog in a browser; the full `supplier_isolation_sweep` (harness limit; only its SECURITY DEFINER caller-check ran); no opening balance for invoices issued before the system.

## 2026-12-20 — Finance sees every contract and tender (branch `feat/finance-deals`, no migration, not deployed)

The finance screens read approved contract terms only, and production has none, so finance saw nothing although the deals were in the system. New page `/finance-deals` (Pricing & Finance; same roles as Collections) lists every live deal by status plus Tender Monitor records with no deal, using the board's own stage and value rules (`toRec`), so a project quoted to several contractors counts once. Project profit's empty state explains why it is empty and links to the page. Logic in `src/lib/finance-deals.ts` (4 tests). `contract_profit` and all finance RPCs are unchanged.

## 2026-12-18 — AI tender-file reader (branch `feat/tender-file-reader`, migration `20261218100000`, not deployed)

Reads a pricing file's package attachments and PROPOSES BOQ lines and per-line facts (quantity, unit, sign type, screen, finish, drawing reference / Missing Drawing, a suggested comply with a note); the pricer accepts, edits or rejects each one. Design: `docs/superpowers/specs/2026-12-18-tender-file-reader-design.md`. **Browser** (`tender-read-extract.ts`, `tender-read-actions.ts`): fetches the files, SheetJS for sheets and `unpdf` for PDF text, classifies files by rules (never by the model), reads a clean BOQ sheet with the existing `mapRows` (no model call), chunks the rest (≤9,000 characters), stages it with `tender_read_start`. **Agent** `tender_reader` in the one `ai-orchestrator` (no new function): role gate + `tender_read_chunk_access`, entity `tender_read_chunks`, schema without any money field, own quota kind `tender_read` (300/user/day, 600 global), `refineOutput` drops any line whose quote is not in the staged text and nulls a quantity not in its own quote; `PROMPT_VERSION` v7. **Database:** `tender_reader_settings` (mode off/shadow/live, GM only), `tender_read_runs`, `tender_read_chunks`, `boq_line_proposals`; `tender_read_finalize` re-verifies every quote by normalised containment and cross-checks drawing references against attached drawings (name or title block); `tender_proposals_apply` (live only, one transaction) is the only path to a BOQ line and goes through `pricing_boq_import` / `pricing_boq_line_update`. **Tests:** pgTAP `tender_file_reader` 59/59; `supplier_isolation_sweep` +2 (every tender function refused to a supplier; the pre-existing `pricing_file_transitions` 15-vs-18 mismatch is the local database lacking `20261217110000`); bun 3,707 pass; Deno 178 (4 new in `ai-tender-reader`); `bun scripts/eval-tender-reader.ts` on 8 invented packages (see AI_HANDOFF for the numbers). **Not verified:** the panel in a browser; any real model answer; any real tender file; `unpdf` against a real PDF in the browser build.

## 2026-12-17 — Released: tender express lane (#475) and finance fixes (#478) (production)

Both are live. Migrations applied in order with `supabase db push --linked` (dry run showed exactly these five): `20261217110000_pricing_express_lane`, `20261217120000_pricers_log_activity`, `20261217130000_boq_sheet_columns`, `20261217140000_finance_edits_margin`, `20261217150000_pricers_upload_documents`. No edge function deploys. Frontend: canary `ead61cfd-0fa8-4d4b-8b27-9db0b97a283e` (deploy run 50053723023, Production Readiness run 50058411581 success), production `911ccac4-0d7b-4a84-8d18-95ea4cf7e07e` (deploy run 50059752655; previous production `61b9018b-4c2e-47c6-b806-d699c59d4f28`). Source commit `60f6c3c` on `main`; main CI, Security and Isolated Readiness succeeded on it. Also released earlier today: #477 (vite 8.4.2, clears GHSA-p4f5-76q4-ffq7 so Security passes again).
**Verified on production after the push:** express cap `express_max_file_value_sar` = 300000 (Mo, 2026-12-17); four `pricing_express_*` functions present; `Activities insertable by sales team and pricers` and `Documents insertable by uploader` policies present; `pricing_express_approve` executable by `authenticated`, not by `anon`; `https://agent.phc-sa.com` returns 200.
**Rollback:** frontend `wrangler rollback 61b9018b-4c2e-47c6-b806-d699c59d4f28`. The migrations only add tables, columns, functions and widen two policies; the previous frontend runs against them unchanged. Do not drop anything without Mo's approval.
**Not verified:** no browser test of the express screens, the BOQ sheet columns dialog, multi-sheet import, "Freeze and send to supplier" or the contract files panel; production has 0 BOQ lines, so the automatic price has not run on real data; `bun run gen:types` not run (generated types do not know the new columns).

## 2026-12-17 — Finance fixes from Ahmed Zaid's notes (branch `feat/finance-p1-small-fixes`, migrations `20261217120000`–`20261217150000`, not deployed)

Six small fixes in one PR (after merging #475: in an express-lane file only the GM sets margins, DB-enforced in `pricing_file_set_line` / `pricing_file_set_inputs` and hidden in the UI; pgTAP `pricing_selling_grid` is 96). (1) **Log activity bug:** the `activities` INSERT policy admitted `is_sales_contributor` only, so estimation and finance got an RLS error; now also `is_pricer` and only on a record `can_read_activity` accepts (pgTAP `pricers_log_activity`, 7). (2) **Excel import** takes every ticked sheet in one go (`mapSheets`, per-sheet header and mapping, errors named by sheet; 3 tests). (3) **Freeze and send to the supplier** from package review (freeze, then the Supplier tab opens on the send panel; no transition skipped) and **Select all files**. (4) **BOQ sheet columns:** real columns `comply`, `comply_note`, `drawing_ref`, `drawing_missing`; `finish` joins the edit whitelist; free columns in `boq_lines.extra` (jsonb) with definitions in `boqs.extra_columns`, add/rename/delete RPCs (package review, audited), copied forward by `pricing_boq_import` and `pricing_file_client_round`; supplier portal functions name their columns, so none leaks (pgTAP `pricing_boq_sheet_columns`, 32, includes a portal-payload check). (5) **Finance sets margins** (line and file default, selling build, never below the floor; a GM-typed price and build/propose stay the GM's); `pricing_selling_grid` 92 and `pricing_settings_inputs` 68 updated. (6) **Contract files:** `DocumentsPanel` on the approved contract card. **Found while wiring it:** the `documents` INSERT policy and the `attachments` storage upload policy did not list `estimation_manager` or `finance_manager`, so a pricer could read files but not add one anywhere (not only on the contract card); migration `20261217150000` adds those two roles (pgTAP `pricers_upload_documents`, 9). bun 3634 pass, tsc clean, eslint 0 errors. Not checked: any of the screens in a browser; the mail_* and `pricing_file_due_and_notice` suites need migrations the local database does not have yet.

## 2026-12-17 — Released: BOQ sheet, in-system file viewer, internal estimate column (production)

PR #474 (merge `76876a9`). Migration `20261217100000` applied (`pricing_boq_line_update`: authenticated can execute, anon cannot). No function deploys. Frontend: canary `0eae3fdb-bf8c-404a-bf6b-7560735aef39` (run 49561183186); Production Readiness run 49561666327 success; production run 49562883454 success, version `61b9018b-4c2e-47c6-b806-d699c59d4f28`, previous `d4950026-6cf4-4354-8777-34dd4f8d6010`. agent.phc-sa.com returns 200. Rollback: `wrangler rollback d4950026-6cf4-4354-8777-34dd4f8d6010` (the migration only adds a function). Not checked: the sheet and viewer in a browser; production `boq_lines` = 0, so the estimate columns are empty until a BOQ exists.

## 2026-12-17 — Pricing express lane: automatic price from the price book (branch `claude/pricing-express-lane-497b92`, migration `20261217110000`, not deployed)

A new pricing file can be priced by the system from `price_book_revision_bands` (cost middle per unit; historical selling middle, else cost / (1 − default margin)) and approved by Zayed alone on one screen. Design: `docs/superpowers/specs/2026-12-17-pricing-express-lane-design.md`. Migration: `pricing_files.lane`, `internal_prices.figure_set_agent` (the system as figure-setter, `figure_set_by` stays NULL), table `pricing_express_lines` (per-line source, band snapshot, typist), system vendor + trigger (only `agent_prefill` quotes on it), three `express` transitions (map 15 → 18 rows), setting `express_max_file_value_sar` (SAR 300,000, GM-only), RPCs `pricing_express_start` / `_set_cost` / `_leave` / `_approve` (atomic build → propose → approve, refuses a moved price), unwind on BOQ change, decision capture skips system-priced lines, no review notices for express files, audit `express_built` / `express_cost_typed` / `express_approved` / `express_left`. UI: **Price automatically** on the Package tab, `ExpressReview` in the Approval tab (per-line cost band, tenders, source, selling, no-evidence state, accuracy note 18% / 52%, floor justification, leave lane). `_pricing_notify_event` re-based on the 20261111100000 version (quote-check branch kept). Tests: pgTAP `pricing_express_lane` 71/71; `supplier_isolation_sweep` pinned map count 15 → 18 (edited, legitimate); every other `pricing_*` / `price_book_*` suite re-run with the migration, 0 failures; `src/lib/pricing-express.contract.test.ts` (10). **Not verified:** no browser test of the new screens, no production data (0 BOQ lines), only fixture price-book rows. Builds on #474 (BOQ sheet), already in main.

## 2026-12-17 — BOQ as a sheet, files open in the system, internal estimate column (branch `feat/pricing-sheet`, migration `20261217100000`, not deployed)

`pricing_boq_line_update(file, line, patch)` edits one BOQ line in place (estimation/finance, package review, refused when the revision is frozen or a supplier quote prices the line; whitelisted columns, audited; pgTAP 14/14). `BoqSheet` (Package tab) is the editable grid: cell editing, keyboard moves, paste from Excel (`src/lib/boq-sheet.ts`, 10 tests), add/delete row, plus the internal **system estimate** columns from `price_book_revision_bands` for pricers (never a supplier price). `FileViewerDialog` opens xlsx/csv (SheetJS, 500×40 cap), PDF and images from a document row's eye icon (`src/lib/file-viewer.ts`, 3 tests). bun 3616; Deno 174; tsc and eslint clean. **Not built:** the tender fast lane (auto price from the 2025–2026 archive, Zayed's review only) — decision recorded, design pending because it touches the figure_set_by seal, the propose gate and the state machine.

## 2026-12-16 — Released: AI suggestions from each person's inbox (production)

PR #472 (merge `3867937`) and docs #471. Migration `20261216130000` applied (4 functions, `inbox_scan` 150/150 verified). Functions: ai-orchestrator v57→v58, sales-os-api v88→v89, outlook-sync v13→v14. Unauthenticated smoke 403 / 401 / 401. Frontend: canary `563ac563-22b9-44f3-a154-016099ba4761` (readiness run 49553597335 green) → production `d4950026-6cf4-4354-8777-34dd4f8d6010` (run 49554627717; previous `c5dc1578-5b07-4eb2-8830-4a32a702c60f`); agent.phc-sa.com 200. Rollback: `wrangler rollback c5dc1578…`; the migration is additive (`mail_connections.inbox_suggestions`, `info_mail.ai_fields`, via `scan`). Not tried against a real mailbox. Also confirmed read-only on production: price-book comparables and band functions are live since 2026-12-14 (9,029 book lines) but `boq_lines` = 0 and `price_book_decisions` = 0, so the panels are empty.

## 2026-12-16 — AI suggestions from each person's inbox (Part 3; branch `feat/mail-inbox-suggestions`, migration `20261216130000`, not deployed)

`outlook-sync`'s new scan pass (`scan-pass.ts`) reads each connected inbox (last 3 days, subject keyword prefilter, private mail skipped, ≤2 AI reads per mailbox per run), has agent `mail_inbox_scan` (service-only, own `inbox_scan` bucket 150/day) read the whole conversation and stores a suggestion (`info_mail.via='scan'`, `ai_fields`) only for rfq / quotation_request at ≥0.6 confidence; everything else is closed without text. My Workspace shows **Suggested from your inbox** (`InboxSuggestionsPanel`): **Create request** calls `sales-os-api outlook_open_suggestion` (re-reads the thread, copies files) and opens New Intake prefilled (`initialEmail`); **Dismiss**; a per-person switch (`mail_scan_get/set`) that clears suggestions when turned off. Nothing enters the pipeline until the person saves the form. pgTAP `mail_inbox_suggestions` 15/15 (+ the four neighbouring suites unchanged); Deno 174; bun 3600; tsc clean. Not tried against a real mailbox. Deploy: migration, `ai-orchestrator`, `sales-os-api`, `outlook-sync`, frontend.

## 2026-12-16 — Read email: the whole conversation, the whole form (branch `feat/mail-read-whole-thread`, migration `20261216120000`, not deployed)

## 2026-12-16 — Released: Read email reads the whole conversation and fills the whole form (production)

Mo's first live read (a link to a client reminder) filled almost nothing and brought no files: only the linked message was read. Now `gatherThread` (`_shared/mail-request-core.ts`, Graph `readMyThread`) reads the whole conversation oldest first — first message whole, later ones by `uniqueBody`, private ones dropped — for both the pasted link and the Outlook-category pass; `copyAttachments` takes files from every message (10 in all, each file once). `mail_request_read` has its own schema (`MailRequestReadOutputSchema`) covering the rest of the form, an 8 000-character text budget, and always returns the request; the form mapper and `info_mail_create_intake` (category path) fill the new fields, dropping values outside the lists. pgTAP 7/7 new; Deno 170; bun 3600. Deploy: migration, `ai-orchestrator`, `sales-os-api`, `outlook-sync`, frontend.
**Release record:** #470 merged `515ffa1`. Migration `20261216120000` (dry run listed only it). ai-orchestrator v56→v57, sales-os-api v87→v88, outlook-sync v12→v13 (source `d9ac94c`, verify_jwt unchanged; unauthenticated calls 403/401/401). Frontend: canary 49542183286 → readiness 49542560337 (first attempt failed on a 503 and a registry 429 in the runner; re-run green) → production 49544344674; Cloudflare version `c5dc1578-5b07-4eb2-8830-4a32a702c60f`, agent.phc-sa.com 200. Rollback: frontend `9a357966-2e7a-40a2-bde2-354b7c2cb5cd`; functions to the previous versions. Not verified: a signed-in read of a real thread after the release.


## 2026-12-16 — Released: New Intake reads email + Outlook category PHC Pricing (production)

- **Backend part 1 (#466, merged `0cd29e7`):** migration `20261216100000`; ai-orchestrator v54→v55, sales-os-api v84→v85, outlook-sync v10→v11 (source `3094855`).
- **Backend part 2 (#467, merged `7dc580c`):** migration `20261216110000` (dry run listed only it; verified: `mail_category_apply` present, not executable by `authenticated`, via check includes `category`); ai-orchestrator v55→v56, sales-os-api v85→v86, outlook-sync v11→v12 (source `0b32223`, verify_jwt unchanged). Smoke without auth: 403 / 401 / 401.
- **Frontend (`ee037c1`):** canary run 49531688615 → readiness 49534211761 (green) → production 49535144036. Cloudflare version `9a357966-2e7a-40a2-bde2-354b7c2cb5cd`; agent.phc-sa.com 200. Part 2 has no frontend change.
- **Fix #469 (merged `7a5ebee`):** Outlook links from `outlook.cloud.microsoft` were refused; sales-os-api v86→v87 (source `b9f76a4`).
- **Rollback:** frontend `wrangler rollback a8084cfb-d36c-4bed-95c6-590f718991f8`; functions to the previous versions above.
- **Not verified:** the UI by a signed-in user, and the Graph category filter against a real mailbox — Marie's first tagged email is the test.

## 2026-12-16 — Outlook category *PHC Pricing* → request in the review queue (branch `feat/mail-category-pricing`, not deployed)

Marie's stage 2, part 2. Mark an email **PHC Pricing** in Outlook: every five minutes `outlook-sync` (new `category-pass.ts`, before the client-mail delta) lists each connected mailbox's tagged mail of the last 30 days (`listMyCategorized`, Mail.Read), stores up to two new ones a run as `info_mail` `via = 'category'` with `mailbox_owner`, copies their files (shared `_shared/mail-request-core.ts`, also used by `outlook_read_request`), has `mail_request_read` read them as the service, and `mail_category_apply` (service only) creates the request once — the tagger's, pending review, type JIH, BOQ ticked from file names, files linked. `info_mail_create_intake` now owns `mailbox_owner` mail to that person and writes `email_placeholder` for non-info@ mail. Migration `20261216110000`. pgTAP 14/14 new; mail_request_read, info_mailbox, supplier sweep green; Deno 165 pass.

## 2026-12-16 — New Intake reads one email (merged `0cd29e7`; backend deployed, frontend release of `ee037c1` in progress)

Marie's stage 2, part 1. Paste an Outlook on the web link (or the email's text) into the new *From an email* box on New Intake and press **Read email**: `sales-os-api` `outlook_read_request` reads that one message from the caller's own connected mailbox, copies up to 10 file attachments (25 MB each) into the document registry, and the new `mail_request_read` agent (orchestrator, run as the caller, own rows only) fills the form in blue; **Confirm all** confirms every blue field. On save the email becomes the request's source (`mail_request_attach`) and its files link to the request and, when routed, the deal. Links in the email are listed in the notes with an expiry warning, never fetched. Migration `20261216100000`: `info_mail.via` (`info`/`link`) and `mailbox_owner`; routers' blanket read and every info@ path stay on `via = 'info'`. Also: **Intake** is back in the sales-team sidebar for Sales Manager, BD and sales ops — Marie could not see the review queue. pgTAP 8/8 new, supplier sweep 24/24, info_mailbox 49/49; bun 3598 pass; Deno 162 pass.

## 2026-12-15 — Released: Daily 10, researcher, save & send to pricing (production)

The three 2026-12-15 entries below that say "not deployed" are history; all three are live on `lrfdtoexyeghrzynapyn` and agent.phc-sa.com.

- **#463 save & send to pricing:** migration `20261215120000` pushed (3 triggers present, 8 of 9 open files got `due_at`); merged `9884211`; Cloudflare version `c4552aba-9d7e-4c93-aecf-7ccf1044e999`.
- **#461 Daily 10 + #462 researcher:** fixed the supplier-isolation sweep (boundary policies on 7 tables, `has_app_access` checks in `target_priority`/`target_pick_close`, `normalize_project_key` revoked from clients) and lint; merged `3f3637d`, `d66b8f2`. Migrations `20261215100000` and `20261215110000` pushed with `--include-all` after a dry run listed exactly those two. Verified: 69 research queries, 2 Daily 10 owners, 4 cron jobs, 7 boundary policies.
- **Functions (deployed by name):** `ai-orchestrator` v52 → v53; `research-collect` v1 (new, `verify_jwt` false; POST without the key → 403). `APIFY_TOKEN` set by Mo (checked by name only). `research_settings.active = true` (cap $150/month, 5 leads/day); first fetch 00:30 UTC.
- **Target import `targets-2026-12`:** 75 projects from the two sheets (rehearsed in an aborted transaction first), all owned; 224 November follow-ups cancelled. Output kept in gitignored `scripts/targets/out/`.
- **Frontend:** canary run 49519307257 → readiness 49521492441 (green) → production run 49522358200; Cloudflare version `a8084cfb-d36c-4bed-95c6-590f718991f8` from `d66b8f2`; site returns 200.
- **Rollback:** frontend `wrangler rollback c4552aba-9d7e-4c93-aecf-7ccf1044e999`; `ai-orchestrator` back to v52; researcher off with `update research_settings set active = false`.
- **Open:** Mo runs `bun run gen:types`; check the first research fetch tomorrow; Marie's stage 2 (forward to info@) after a week of use.

## 2026-12-15 — Target researcher and one score on Project Radar (branch `feat/target-research`, not deployed)

Every working night `research-collect` searches Google News (free) and Google through Apify for Saudi contract awards, stores each new headline once (one story from ten publishers is one item), and has the `target_research` agent name the project and the companies, never people. A find appears on Project Radar as *Research*, with its headline links, a possible-duplicate warning and an *Early* note; **Accept** needs the stage and the contractor, **Reject** takes a reason code. Spend is reserved before every Apify run and every AI call and stops at $150 a month; at most 5 finds a day; research is off until Mo switches it on. Project Radar now shows one score, the Daily 10 priority, and sorts by it. Needs migration `20261215110000`, the `research-collect` and `ai-orchestrator` deploys and `APIFY_TOKEN`.

## 2026-12-15 — Save & send to pricing (branch `feat/intake-one-click`, not deployed)

From Marie's feedback: entering an RFQ took about 5 minutes against under a minute by email, she could not find the request afterwards, and Zayed was never told. A BD or Sales Manager's New Intake now saves and approves in one step and lands on the deal. It asks for type and deadline instead of contact and phone, and for the pricing assumption when no BOQ is ticked. Migration `20261215120000`: a pricing file takes the RFQ's deadline as `due_at` (kept in step, open files backfilled), and opening a file sends Estimation a bell with the due date. pgTAP 7/7 new; pricing_files, file_links and quotation suites still pass; bun 3573 pass.

## 2026-12-15 — Daily 10 target accounts (branch `feat/target-daily-10`, not deployed)

Marie and Faisal get their ten best target accounts at the top of My Workspace every working morning (pg_cron, 05:00 Riyadh, Sun–Thu). Each row shows the priority score and its reasons, and opens a read-only card with every field and its source; one tap records the outcome, a note and the next date and logs the call. Unclosed picks carry over; an account called in the last 14 days is skipped. Sales Management → Follow-up & priorities shows each rep's last 14 days against the two-week test and a *Build today's lists* button. `scripts/targets/import.ts` turns the two target sheets (downloaded as .xlsx) into one SQL transaction run as a person; it also moves Abdelrahman's November targets to Marie and Faisal and cancels the November follow-ups never done. Needs migration `20261215100000`.

## 2026-12-14 — Historical comparables, AI review and the scoreboard are live; so are same lines in other contractors' files

The price book (COSUN 2025–2026 archive, 9,029 lines from 232 tenders) is in production. Pricers and cost readers see historical comparables on Cost review, can run *Review with AI* (names are removed before anything reaches the AI provider), and Pricing settings shows the scoreboard, which fills as prices are approved.

## 2026-12-14 — Same lines in other contractors' files (branch `feat/contractor-variant-lines`, not deployed)

A project quoted to several contractors is one deal per contractor. On a pricing file's Cost review tab, the lines identical to a line in another contractor's file for the same project now show that file's supplier and selling price per unit, flagged when the supplier price differs. `pricing_file_variant_lines(_file_id)`, cost readers only (through the selling grid). Needs migration `20261214140000`.

## 2026-12-14 — Price-book scoreboard (branch `feat/price-book-scoreboard`, not deployed)

When finance approves a pricing file's price, each line's supplier unit cost, the GM's unit selling price and the historical range shown at that moment are kept (`price_book_decisions`). A failure there (for example no exchange rate) never blocks the approval. Pricing settings gains *How good is the band?*: per month and sign family, the share of supplier prices inside the range and within ±15% of its middle, the median bias, selling inside the range, files won and lost, and hours to price; plus the promotion rule per family (100 lines, 10 deals, 80% within ±15%, bias within ±5%). Needs migration `20261214130000`.

## 2026-12-14 — Historical comparables on Cost review (branch `feat/rfq-pricer-ui`, not deployed)

On a pricing file's Cost review tab, people who can see cost get a panel under the supplier prices: per line, the low–middle–high supplier cost per unit from similar past lines (SAR), how many tenders back it and the newest year, a flag when the supplier price or the selling price falls outside the range, and the past lines themselves. *Review with AI* runs the pricing assistant five lines at a time and shows its verdict, whether a supplier quote is needed, and the cost implied by the lines it cited. Needs migration `20261214120000` (on top of the two price-book migrations) and the archive load; until then every line shows *No evidence*.

## 2026-12-14 — AI pricing assistant agent (branch `feat/rfq-pricer-agent`, not deployed)

Nothing visible yet. A new AI agent reads five BOQ lines at a time with their historical comparables and says, per line, which past lines really match, where the line sits in their range, and whether it needs a supplier quote. It never states a price: the figure is computed from the past lines it cites, and every citation is checked against what it was shown for that line.

## 2026-12-14 — Historical comparables for an RFQ line (branch `feat/price-book-comparables`, migration `20261214110000`, not deployed)

Nothing visible yet. For a BOQ line, the database can now return up to five similar lines from past tenders (one per tender, same family and mounting, similar face area, at most two years old), each cited by row, and a low/middle/high band in USD and SAR. Tested on 2026 lines against 2025 history: 18% land within ±15% of the middle, so it is evidence for the pricer, not a price.

## 2026-12-14 — Price book tables for the RFQ pricer (branch `feat/price-book-lines`, migration `20261214100000`, not deployed)

Nothing visible yet. The archive's supplier costs (USD ex-works) get their own tables, with the 3.75 SAR exchange rate stored as a dated decision. A cleaning script turns the 74,481 extracted rows into 9,029 deduplicated lines from 232 tenders; it ran on a local database only. Readable by pricers and cost readers; a supplier sees nothing.

## 2026-12-14 — Clarification email draft (branch `feat/intake-clarification-draft`)

A request sent back as *Need Information* shows, under its details, a ready clarification email for the client: the reviewer's items (or the gate's missing items when none were typed), the project and RFQ reference, the due date, in English or Arabic. The requester copies and sends it. No database change.

## 2026-12-14 — Intake review chips and the Need Information dialog are live

Frontend deployed from `main` `04f7a94`: the intake review reasons (#447) now show in the approvals inbox. Generated database types refreshed (PR #452). Decided: supplier costs in US dollars convert to riyals at the fixed 3.75 rate, with the quote date kept.

## 2026-12-14 — The 2025–2026 pricing archive has been read in full (no code shipped; `price-memory-extract/`, gitignored)

Nothing visible and nothing in the database. 22 read-only agents hand-read the whole 2025 and 2026 archive (nine excluded projects skipped): 74,481 rows. Result: only 25.5% of rows carry a size in text, no name+size pair recurs in three tenders at the strict key, and 107 of 243 priced projects have no sized row at all — so history-based auto-fill will cover a small slice, and the intake gate is the better-supported capability. 61 projects and 1,768 files still need a second pass; figures are not final. Details and open items in `docs/AI_HANDOFF.md`.

## 2026-12-12 — The 2026 register is in the system (branch `feat/price-book-register-2026`, migration `20261212120000`, not deployed)

Nothing visible yet. The official register (`PHC DATA/2026/Project List.xlsx`) is now two tables: 100 tender codes and the 120 (code × main contractor) rows beneath them, with each one's workflow dates. Keyed on the **full code**, because the serial is not unique (`FA26033`/`OM26033`, `AB26094`/`FA26094`) and the year folder is not a year. The nine projects Mo excluded are held in `price_book_excluded` and a trigger refuses their codes, so a later import cannot bring them back. Readable by pricers and cost readers only — a supplier sees zero rows. No prices and no file manifest yet. pgTAP: `price_book_register_2026.test.sql` (13).

## 2026-12-12 — Intake review: countable reasons, an unverified state, pricing with an assumption (branch `feat/intake-gate-completions`, migration `20261212110000`, not deployed)

Marie: the review queue's document chips now have a third, **dashed** state — nobody has checked yet — so an untriaged request stops reading as a client failure (`has_boq`/`has_drawings`/`has_specs` are nullable, NULL = not verified; nothing sets them automatically). **Need Information** opens with the missing items already ticked, and those ticks are stored (`info_causes text[]`, same 13-key vocabulary as `missingIntakeFields()`), so we can finally count *why* requests stall. **Approving with no BOQ** asks what the price will rest on and keeps it (`pricing_assumption`); the database refuses the approval without it — PHC prices without a BOQ and always has (`FA25135` carries "missing drawings - our rate depended on standared" on five lines). And a request no longer goes quiet: rule 14 in `run_sales_automations` raises an overdue flag and a bell on the person we asked once `info_due_date` passes with no reply, keyed by the date so it never repeats. On the Approvals page the assumption field is offered, not enforced — approve a BOQ-less intake from Intake. pgTAP: `intake_gate_causes_and_escalation.test.sql` (12).

## 2026-12-12 — Price provenance: `agent_prefill`, gated and immutable (branch `feat/price-source-provenance`, PR #446, migration `20261212100000`, not deployed)

Nothing visible yet. `supplier_quotes.source` gains a fourth value, `agent_prefill`, for the price-memory agent that stage 5 will add; it is admitted only behind a transaction-local flag whose helper is revoked from `authenticated`, and `source` is now immutable after insert in both directions — so an agent's figure can never be relabelled as a human's evidence. pgTAP: `price_source_agent_prefill.test.sql` (9).

## 2026-12-06 — ⌘K finds deals by sales code (branch `fix/search-sales-code`)

Marie: searching `AH25164-FA` returned nothing because the palette matched opportunities on `project_name` only. It now also matches `project_code` (one `or` filter, value double-quoted by `orIlike` so commas or brackets in a query cannot break it) and shows the code under the deal name.

## 2026-12-02 — Received Contracts: Year Awarded and "Project Completed" (branch `feat/contracts-year-completed`, migration `20261202130000`)

Marie: Notes gain **Project Completed** (`project_completed`). New **Year Awarded** column (2020 to next year), sortable, saved per change like status and note (`set_contract_tracking` field `year`, column `opportunities.contract_year_awarded`, 2020–2100).

## 2026-12-02 — A recorded quotation value marks the deal Submitted (branch `feat/quote-marks-submitted`, migration `20261202120000`)

Marie: Al Basateen had its Rev 0 price recorded and still read Pricing. A deal at qualified, RFQ or pricing moves to **Submitted** (`jih`) as soon as it has a quotation value — on the deal or a priced row in Pricing history — with a stage-history row ("Quotation value recorded"). Later stages never move back. Trigger `trg_opportunities_submitted_on_quote` runs after the commercial-stage guard; `trg_quotations_mark_deal_submitted` touches the deal when a priced revision is added. Backfill: 3 deals. pgTAP: `quote_marks_submitted.test.sql`.

## 2026-12-02 — BD dashboard (branch `feat/bd-dashboard`, migration `20261202110000`)

Marie: a BD manager's **Dashboard** is now *Business Development · My Dashboard* (`BdDashboard`, shown on `/my-dashboard` for `bd_manager`). Cards: Verbally Awarded, All JIH, All Tenders — pre-award stages (`PRE_AWARD_STAGES`) by track (`dealTrack`: live RFQ classification, then master-list route, then tender conversion). Their links use a new `track` filter on the Opportunities list, so a card and its list agree. Awarded Projects 2026 = won value this year (`forecastVsTarget`) against `BD_ANNUAL_TARGET` SAR 40,000,000, one decimal. **Received Contracts** (contract received / signed / won): sortable, filterable, with **Contract Status** (open / close) and **Notes** (six values) saved per change through `set_contract_tracking` (pipeline operators, audited; columns `opportunities.contract_status`, `contract_note`). New page `/activities`: latest 100 activities. Refresh: on open, on focus, every 60 s while visible, paused while a dropdown is open or saving. pgTAP: `contract_tracking.test.sql`.

## 2026-12-02 — Milestone checklist: "Verbally awarded" moves the stage (branch `feat/milestone-verbal-award`, migration `20261202100000`)

Marie: the checklist said quotation sent, final negotiation and contract received while the deal sat at Pricing — the checklist never moved the stage. A new **Verbally awarded** item (`opportunity_milestone` gains `verbally_awarded`) moves a deal that is before verbal award to that stage through `override_sales_stage` (commercial managers; same stage history and audit, reason "Verbally awarded ticked in the milestone checklist"). Anyone else gets a message instead of a half-done tick. Unticking does not move the stage back.

## 2026-12-02 — Dependency audit clean without the cross-spawn exception (branch `chore/cross-spawn-7-1`)

cross-spawn moves to ^7.1.0 (7.1.2) through `overrides`, and the temporary `--ignore=GHSA-ghv9-86vm-4v8m` is gone. A new high advisory on ws (<8.23.0, via TanStack devtools) is fixed the same way with ws ^8.23.0 (8.23.1). No app behaviour changes.

## 2026-12-01 — Merge duplicate accounts; clicking a tender opens its deal (branch `feat/merge-accounts-tender-page`, migration `20261201130000`)

Marie: **Merge into another account** (account page, sales managers and system admin) picks the account to keep by name, with its deal and contact counts, and runs `merge_company(_from, _into)`: every foreign key pointing at companies (19 columns, found from the catalogue, not a hard-coded list) moves to the kept account, the duplicate is archived, and `audit_log` holds its before-image and the counts moved. The id-typed **Mark duplicate** is hidden for accounts and deals (each has a by-name tool now). Tender Monitor: clicking a tender with a deal opens the deal page; with none it starts **Follow up as a deal** and lands on the new deal's page; an info icon on the card opens the summary.

## 2026-12-01 — Contractor tenders are deals; a tender can be followed as a deal (branch `feat/tender-to-deal`)

Marie: tenders we already quote (BAFO, revisions) landed on the Tender Monitor, whose page is a summary — no notes, pricing history or stages. **Approve for pricing** now turns "Tender — contractors bidding" into a deal on the Tender track (`convertInboxToRfq`, RFQ classification `tender`); only "Tender — government / owner, pre-award" goes to the Tender Monitor. A tender already on the monitor has **Follow up as a deal (full page)** in its details: pick the contractor quoted (one per deal), where it stands (BAFO by default, for managers; RFQ received otherwise), an optional contact and the due date; the deal is created on the Tender track, linked both ways (`source_tender_id`, `converted_opportunity_id`), and opened. Clicking a linked tender's name opens its deal. `createRfqWithOpportunity` no longer creates an empty contact when neither a name nor a number is given.
## 2026-12-01 — Project update: "Received new files for re-pricing" (branch `feat/update-kind-repricing`, migration `20261201120000`)

Mo: Post update offers **Received new files for re-pricing** between Offer sent and Revised offer sent (`repricing_files_received`; the CHECK and `UPDATE_KINDS` move together).
## 2026-12-01 — Project codes without dashes, and an Edit code button (branch `feat/codes-no-dash`, migration `20261201110000`)

Mo: codes are one word — `OM260796`, not `OM-26-0796` — so they search and type cleanly. The intake, RFQ and deal generators write `<rep><YY><NNNN>`; existing generated codes lose their dashes (10 intakes, 9 RFQs, 809 deals; a code already taken keeps its old form). An RFQ converted from an intake now inherits the intake's code whatever its shape — it required the dashed form, so a typed code (`AB25089`) never reached the RFQ or the deal. Email capture reads both forms and matches the undashed one. Deal header: **Edit code** for sales managers and system admins (the roles `can_edit_rfq_number` allows); it changes the RFQ number, which the deal follows, or the deal's own code when it has no RFQ. Includes #431 (typed code becomes the code; Client type and Owner entity removed from New Intake).

## 2026-12-01 — New Intake: two fewer fields; the typed project code is the code (branch `feat/intake-code-from-reference`, migration `20261201100000`)

Mo: **Client type** (repeated RFQ From) and **Owner / government entity** (repeated Client / Owner) are gone from New Intake. **Project code (internal RFQ reference)**: a full code typed there (two or three letters and five digits, optional suffix, e.g. `AB25089`, `OM26091-A`) becomes the intake's project number — and through it the RFQ number and the deal's code. A code already in use gets `-2`, `-3`…; a partial value ("FA") or a blank keeps the generated `<rep>-YY-NNNN`. pgTAP: `intake_code_from_reference.test.sql`.

## 2026-11-29 — Edit status and delete a duplicate deal (branch `feat/edit-status-duplicate`, needs `sales-os-api` deploy)

Mo: Omar and Marie (commercial managers) get two buttons on the deal header. **Edit status** sets any stage directly — won and lost included, and back from them — with a required reason (`override_sales_stage`: no transition map, but the same stage history, dates and audit as any move). **Delete as duplicate** archives the deal against the original picked by name (`archive_duplicate_opportunity`: stage archived, `exclusion_reason = duplicate_opportunity`, `extra_data.duplicate_of`, open follow-ups cancelled, reversible) and opens the original. The old "Mark duplicate" asked for the other deal's id. On a project page, each deal's name reads as a link to the deal.

## 2026-11-23 — Correct a won deal's stage (branch `fix/correct-won-stage`, needs `sales-os-api` deploy)

Marie: a deal at Signed (won) offered no way to change its stage — won was terminal, so a deal imported or moved there by mistake was stuck. Won can now go back to contract signed, contract received, verbal award or submitted with a required reason (**Correct stage** on the deal page). A commercial manager applies it directly; anyone else (BD, sales ops, sales) sends a `WON_CORRECTION` approval request. The legacy stage follows, history is kept.

## 2026-11-23 — New Intake: two manual sources (branch `fix/intake-manual-sources`)

Source Type offers **Manual (JIH)** (`manual_rfq`) and **Manual (Tender)** (`manual_tender`) instead of Manual Lead / Manual Tender / Manual RFQ. `manual_lead` stays valid for the one row that carries it. The source is a label only; JIH vs Tender routing still follows Request Type.

## 2026-11-23 — Pricing history, connected communication history, project on signing (branch `feat/review-81-82-history-project`, migration `20261123100000`)

Review 81/82 items 15, 20 and 26. **Pricing history** on the deal's Quotations tab: Rev 0 (original) to the final price, each revision's type (original / revised quantity-scope / discount), the change from the one before (amount and %), and notes; **Add revision** writes a `quotations` row (version order, `extra_data.revision_type`) and, for Finance / BD manager, makes it the deal's value. **Communication history** is one connected line: emails, calls, meetings and notes (activities) join stage moves, approvals and documents, grouped under the stage each happened in (`groupByStage`); the separate contact-only panel is gone. **Project on signing**: `create_project_from_won_opportunity` now fires when the sales stage becomes contract signed or won (it waited for the legacy `stage` = won, which signing never sets); backfill links the 22 won deals without a project (one to its same-name project, 21 new).

## 2026-11-23 — Architecture map

- `docs/architecture.html` + `docs/architecture.json`: one page describing the
  system's shape, edge functions, database domains, roles and release pipeline.

## 2026-11-22 — Edit a tender's details (branch `feat/tender-edit`)

A tender entered with only a name had no way to get the rest. The details window has **Edit / complete details** for the tender's owner and pipeline operators (the same people RLS lets update): name, class, type, source, main contractor, project and signage values, expected award, next follow-up. The stage still moves only through its own buttons; every edit is in `audit_log` (`tender.updated`, before and after).

## 2026-11-22 — Risk assessment item by item (branch `feat/risk-per-item`, needs `ai-orchestrator` deploy)

Review 81/82 item 8. `risk_finance` returns, per risk, the reason, a solution and the next action (optional fields, older outputs still read). `DealRiskPanel` lists every risk in one box with **Accept** / **Reject** beside it; a rejection is kept on the deal (`extra_data.risk_decisions`) and re-runs the assessment with `rejected_factors`, which the prompt leaves out and re-scores without. The run / Refresh button lives in the section; the old action-row button and whole-output review bar for risk are gone. Open to every user who can read the deal (`checkDealReaderAccess`).
## 2026-11-22 — Tenders visible to BD / sales ops, and a details view (branch `fix/tenders-visible-details`)

Marie (BD + sales ops) gets the sales team's flat sidebar, which had no Tenders link: she could add a tender and never see it again. The sidebar now shows **Tenders** for BD, sales ops and the sales manager. On the Tender Monitor a tender's name opens its details (stage, class, type, source, contractors, values, dates, link to the converted opportunity, history and risk); before, a card showed only its action icons.

## 2026-11-22 — Emails inside the deal (branch `feat/deal-emails`, needs `outlook-sync` + `sales-os-api` deploy)

Review 81/82 item 1. Why Westfield showed "No email": Omar's mailbox is not connected (only Abdelrahman, Faisal and Mohammed are), and the four CENOMI company rows defeat the "company's only open deal" rule. Capture now also binds by the deal's own code and the master list sales code (`AH26085`), by the sender being a stakeholder of exactly one live deal, and by a subject naming one deal (words distinctive to that deal only); mail from a deal's stakeholder is kept even when its company has no domain. Deal page: the last five emails in full, **Show all**, **Reply** (subject and text quoted); compose takes up to 5 attachments, 3 MB in all, sent through the person's own Outlook (`email/<uid>/` uploads only).

## 2026-11-22 — Lighter accent and alternating rows (branch `feat/lighter-accent-zebra`, frontend only)

Mo: the accent is the lighter PHC orange `#BC8546` everywhere, with dark text on it (5.69:1; white would be 3.18). `text-primary` uses the deeper shade of the same hue so orange text stays readable (6.15:1). Every table body row and every divided-list row alternates with a slightly darker `--zebra` shade, system-wide, from one CSS rule.
## 2026-11-22 — Review check follow-ups (branch `fix/review-dedupe-pic`, migration `20261122110000`)

Import duplicates (item 5): the import pipeline's existing-record check compared companies only, so every upload that carried people added them again; it now also checks existing contacts by email and phone, and `normalizeEmail` reduces a dirty cell ("E-mail : a@b.com", ":a@b.com;", "a@b.com>") to the address. Data (no code): the 45 duplicate contacts from the 13/16 Nov imports archived into their 43 originals, links in activities, RFQs, interactions, commitments and email threads moved over, before-images in `audit_log` (`contact.merged_duplicate`). People in charge (item 6): `opportunities.people_in_charge uuid[]`; adding a person never removes another, each is removed on its own, the sales rep is never touched (the meeting's "wiped" person was the previous person in charge in the single slot).

## 2026-11-22 — Stage bar tooltip on every step (branch `fix/stage-date-tooltip`)

Hovering (or tabbing to) any step of the sales path shows a tooltip: the date it was reached, "Current since" on the current one, "Not reached yet" ahead of it, or "No date recorded". Replaces the native title, which only appeared when a date existed. Qualified uses the deal's creation date and Signed falls back to the award date.
Review check (2026-11-22): the email/mobile check now also runs on the Contacts page, the deal's Add contact and Client details (it was only on the account page); "Cadence" and "Tier" read **Priority** everywhere (follow-ups page, filters); the follow-up channel **Other** has a proper label.

## 2026-11-22 — Review meeting 81/82, dashboards, contacts, site progress (branch `feat/review-81-82-dashboard`, frontend only)

Items 4, 9, 22–24. Command Center and My dashboard: four cards — target, **Sales** (verbal + signed as one figure, the two parts as lines under it; decided by Mo), achievement with a ring, active opportunities in riyals with the count and RFQs under. The coloured card edges are gone; a corner arrow replaces "Open". Contacts: email and mobile checked before saving (`contact-validation.ts`), the sales manager edits or removes (archives) a contact, the name opens WhatsApp or email. Projects: completion comes from ticking six site steps (`SITE_PROGRESS_STEPS`, provisional weights until Omar's final list); the manual percentage is gone.
## 2026-11-22 — Review meeting 81/82, deal page (branch `feat/review-81-82-deal-page`, migration `20261122100000`)

Items 2, 3, 6, 7, 10–14, 16–19, 21, 25 of the review list. Technical / commercial notes as signed threads in `opportunity_discussions.kind`, RLS `can_read_note_kind` (technical hidden from sales, commercial from estimation). `client_target_price`, `file_location` on opportunities. Review requests: To (`assigned_approver`, last one suggested) and CC (`requested_payload.cc`, notified by `notify_approval_events`). "Assign owner" renamed **Change sales rep** (its Arabic read like Set person in charge, so the rep was replaced by mistake). Header: code line, then name. Scope card → copyable File location; Opportunity details lose the duplicated number, contractor and owner; Next action shown once. Stage dates on hover. Follow-up channel Other, Priority A/B/C. Equal-width action buttons; the amber ("cumin") accents become PHC orange; page white, boxes off-white, borders 0.14.

## 2026-11-19 — Opportunities list hides archived records (branch `fix/opps-list-hide-archived`)

The list read every row, archived included (909 instead of 251 live), so the duplicates and the rows outside the master list still showed there. It now excludes `stage = archived`, as the dashboards do.

## 2026-11-19 — PHC orange accents to images 21–28 (branch `feat/phc-orange-accents`, frontend only)

Theme `--primary` is PHC orange (was near-black), so every primary action, the current stage chevron and the highlights across the system turn orange. New `--primary-soft` (peach) and `--primary-on-tint`: the selected sidebar item is a peach tile with an orange label, every table header is peach (the printed quotation stays plain), finished chevrons are peach, the hold / signed banners are peach and the lost banner is red, each with a filled icon circle. The contractor package table shows the stage as a coloured pill (Submitted green, Negotiation violet, Verbal award amber, Signed solid green). Data on 2026-11-19 (no code): production mirrors the November master list, everything not in it archived (data sync run `3924065a`); PO received dates taken from the award date.

## 2026-11-19 — AI draft notes in the meeting record (branch `feat/meeting-notes-draft`, needs `ai-orchestrator` deploy)

New agent `meeting_notes_draft` (schema, prompt, guardrails, registry, Deno test). `MeetingRecordDialog` rebuilt in image 27's two-column layout: notes and attendees on one side, decisions and actions on the other; **AI draft notes** fills them from the rough notes for review; Save logs the meeting and turns each action into a follow-up.

## 2026-11-18 — Open PR clean-up (branch `chore/integrate-open-prs`)

GitHub Actions pins (#387 + #386 together, CodeQL init/analyze must match; #368 setup-cli 3.2.0; #348 upload-artifact 7.0.2). `@lovable.dev/mcp-js` 2.0.4 (#310): 2.0 no longer generates the `/.mcp/list-tools` and `/.mcp/invoke-tool/$tool` routes, removed. `@lovable.dev/vite-tanstack-config` 2.19.1 (#254); TypeScript stays 5 because typescript-eslint does not support 7 (Dependabot ignores `typescript >=7`). Security hardening from #346: `persist-credentials: false` on checkouts, Dependabot 7-day cooldown, bun 3-day release age, `hono`/`qs`/`ip-address` overrides. `@modelcontextprotocol/server` pinned to ^2.4.0 (mcp-js 2.0.4 pulled 2.0.0 with three high advisories). Release record from #347.

## 2026-11-18 — Sales team interface to images 21–28 (branch `feat/sales-stages-v2`, migration `20261118130000`, not deployed)

Real stages `qualified` and `pricing` (enum, both transition maps, checklists, KPIs, 9-step colour ramp). Seven-step chevron path (Qualified → RFQ → Pricing → Submitted → Negotiation → Verbal award → Signed). Sales team (salesperson, sales manager, sales ops) gets one flat sidebar: Dashboard, My Day, Opportunities, Quotations, Customers, Reports, Settings; Dashboard is `/command-center` for the sales manager and the new personal `/my-dashboard` for a salesperson. Deal page: title + contractor/owner/latest quote, Set contractor hold / Close as lost-cancelled / Update stage, hold / closed / signed banners, tabs Summary · Activity · Quotations · Handover, Scope / Next action / Recent activity cards, Opportunity details, `PackagePanel` (unique vs total quoted across contractors), `HandoverReadiness` (contract, payment schedule, retention, PM). `DealStageDialogs`: Update stage (new stage, effective date, reason, stage fields, next action + follow-up), hold, close (outcome, reason, competitor, decision date → `lost_at`; open follow-ups cancelled), reopen from lost with a reason (server: `lost` → live stages, legacy `stage` restored). RFQ panel: received, deadline (Unknown), contact, scope, completeness, Start pricing. My Day tabs (Tasks / Calendar / Meetings / Approvals) and Record meeting (notes, attendees, decisions, actions → follow-ups). Settings tabs Import / Access / Audit log. New opportunity can link to an existing package (`extra_data.value_counted_on`).

## 2026-11-18 — Layout to Omar's mockups, part 2 (branch `feat/layout-part2`, frontend only)

Images 01 (`/home` route + nav item), 03 (opportunities table: project/customer/stage dot/next action/value, sticky header, `STAGE_DOT` on the `--stage-*` ramp), 08 (`QuickOpportunityDialog`; `createOpportunityForCompany` takes owner, source, next action/date), 09 (current-revision summary in `QuotationRevisions`), 11 (account page header card, linked project, tabs, add contact), 12 (`TeamPerformance` in Sales Management team tab, uses `targetRows`), 15 (`AuditLogPanel` as a Settings tab for leadership).

## 2026-11-18 — Layout to Omar's mockups, part 1 (branch `feat/layout-deal-page`, frontend only)

Mo: the features shipped but the screens did not follow Omar's images; rearrange layout, keep the theme. Part 1: sidebar order (image 02; Quotations into Sales, Customers group, Command Center at the top, Settings group pinned to the bottom), deal page header + Update stage dropdown (uses exported `fieldsForStage` + `advanceSalesStage`), `StagePath`, hold banner, Next action / Key details cards (images 07/05), Command Center six-figure row + Verbal awards to close + Overdue follow-ups (`CloseList`, image 04; `KpiRow` columns 6), My Day `FollowUpCard` with in-place close-out (image 10). Nav contract tests updated to the new order.

## 2026-11-18 — Master list import page, wave 4b of Omar's CRM review (branch `feat/master-list-import`, migration `20261118120000`, not deployed)

- `src/lib/master-list-import.ts` (+ 9 tests): `parseMasterList` (header by *Project Code*, Riyadh dates, blank rows dropped), `parseContact`, `targetStage` (A/E → stage, unknown → null), `planImport`: tenders by number + value (rows without a number join the tender with the same project + value), deal matching in passes across the file (number+value → archived copy/restore → unique exact code → name for number-less codes), one record per contractor paired by code with existing second-contractor records, conflicts for won→open and for a new value under an existing number. Dry run on the November file against production: 249 unchanged, 2 conflicts (KSP 5,736,750; Westfield Riyadh) — exactly Mo's two manual decisions.
- Migration: `master_list_import(_file_name, _as_of, _items)` (SECURITY DEFINER; commercial managers, bd_manager, sales_ops, system_admin): one data_sync run; create / update / restore with before-after in `data_sync_changes`; skips a deal whose stage or value someone changed after the file's last update; writes the file row, tier, action_required, next action, contact and remark note. `data_sync_runs` readable by bd_manager/sales_ops/system_admin. pgTAP `master_list_import` (7).
- UI: `MasterListImport` on /data-sync (upload, counts, per-row apply, reasons, import). Nav: `canImportMasterList`.

## 2026-11-18 — Weekly change report + duplicate warning, wave 4a of Omar's CRM review (branch `feat/weekly-report-dedupe`, frontend only)

- `src/lib/weekly-report.ts` (+ tests): Sunday–Saturday weeks, change kinds, counts (each deal once, latest change). `WeeklyChangeReport` on /reports for sales manager / executives / system admin: audit_log `opportunity.fields_changed` with `after_value.sales_stage`, new deals, `quotation_revisions.submitted_at`, pending approvals, next week's scheduled follow-ups by owner. No migration (audit_log is readable by `is_platform_admin`, which includes sales_manager).
- `src/lib/similar-names.ts` (+ test): `normalizeCompanyName` + `similarity` from the import pipeline; company and contact create dialogs (accounts, contacts) use the autocomplete field with a similar-name hint.

## 2026-11-18 — Deal page tabs + quotation revisions, wave 3 of Omar's CRM review (branch `feat/deal-page-tabs`, migration `20261118110000`, not deployed)

- Deal page: `DEAL_TABS` (summary = alert/assignment/decision, activity = follow_up, quotes = evidence, contract = outcome) replace the timeline filter bar; sticky strip with code, owner, stage (+ kept stage), latest quote, next step · due. Submission panel, DealPricingCard and BafoPanel moved to `evidence`; discussion to `follow_up`. `TimelineFilterBar` removed.
- Migration `20261118110000`: `quotation_revisions.change_reason`; `pricing_mark_quotation_sent(_revision_id, _change_reason default null)` saves the reason and sets `opportunities.quotation_value` to the sent revision's `subtotal_excl_vat`; `protect_opportunity_money` lets that write through via `phc.quote_value`. pgTAP `pricing_quotation` +1 assertion.
- UI: QuotationRevisions shows *Current* and *Change reason*; the send dialog asks for the reason when an earlier revision exists.
- `sstage_jih` → *Pricing / quote submitted* (the stage holds both); a quote-submitted entry gate was written and dropped: deals enter jih by RFQ conversion, not through the stage dialog, so it would never run.
- **Release order:** db push, then frontend.

## 2026-11-18 — Sales daily screens, wave 2 of Omar's CRM review (branch `feat/sales-daily-screens`, frontend only)

- Sidebar: `isSalesOnly` (salesperson with no management/finance/admin role) shows only items marked `sales: true` in `AppShell` NAV_GROUPS (My Day, Calendar, Notifications, Intake, Opportunities, Tenders, Quotations, Accounts, Contacts, Sales Management, Reports, Settings). Routes unchanged; SQL decides access.
- My Day (salesperson view): follow-ups in tabs Overdue / Today / Next 7 days (`fuTabOf`; no date = no tab), next step under each project, list up to 300.
- Follow-up close-out (`closeOutFollowUp` in `opportunity-actions`): result (`FOLLOW_UP_RESULTS`) + what happened + next step + date (required); completes the follow-up, schedules the next one, sets the deal's `next_action` / `next_action_due` / `last_activity_at`. Used by both My Day variants.
- Opportunities list: project contractor, next action, code and latest-update text from 12px to 14px.

## 2026-11-18 — Sales definitions, wave 1 of Omar's CRM review (branch `feat/sales-definitions`, migration `20261118100000`, not deployed)

Decisions (Mo, 2026-11-18): achievement = **signed sales** (contract or PO recorded), missing ones flagged; **company target fixed at 40M**, reps separate; order = definitions first, then daily screens.
- `sales-kpis`: `signedValue` / `signedDate` (contract_signed_date ?? contract_received_date; stages contract_received/contract_signed/won); `targetKpis` (and so `forecastVsTarget`, `commercialBookKpis`) read signed sales; caveat `cav_won_no_contract`. `companyTargetSum` + `targetForPeriod` prefer the company row (`sales_targets.user_id IS NULL`). Command Center, Opportunities strip, Sales Operations, Sales Management and the board use it; tiles relabelled *Signed sales*. Board KPI *Signed sales year to date* lists won deals without a document.
- Migration: `opportunities.hold_from_stage` + trigger `keep_stage_on_hold` (set on entering on_hold, cleared on leaving; 9 held deals backfilled: history → Nov file *Discount* = jih_bafo → jih); `sales_targets.user_id` nullable with one company row per period, 2026 = 40M, 2022–2025 company rows moved off Omar; `contracts.signed_on` copies to `opportunities.contract_signed_date` (trigger) so the contract panel is where a contract is recorded.
- UI: `sstage_jih` → *Quote submitted / عرض مقدَّم*; hold reason *Contractor hold*; rfq-jih cards and the deal page show *stage kept*; resume offers the kept stage first (`nextSalesStages(from, holdFrom)`).
- **Release order:** `supabase db push` (Mo) → then the frontend deploy. Before the push the rfq-jih list and board would request a missing column.
- Expected effect: achievement drops from 17.57M to 0 until contracts/POs are recorded for the 2026 wins.

## 2026-11-17 — Wall board: closing focus from the November 2026 master list (branch `feat/board-closing-focus`) + contractor quotations split (production data, run `5b1148e5`)

Brief from Mo (10 points). Decisions (Mo, 2026-11-17): contractor quotations of one project are **one record per contractor, value counted once** (replaces the number+value merge for these); won YTD is shown **with its date basis labelled** (no contract/award date exists; won_at came from the master list); ownership = AB/FA plus existing explicit mappings (NI→Faisal, OM→Omar, Mo's decisions).
Data: 18 groups in the November file were one project quoted to several contractors; 33 secondary records (21 restored from the 2026-11-16 archive, 10 created, 2 created in error then archived, 1 restored in error then reverted) carry `quotation_value NULL`, `extra_data.contractor_quote_value`, `value_counted_on` (primary id), `quote_group`; primaries carry `quote_group_role='primary'`. Totals unchanged.
Code: `src/lib/board-closing.ts` (+ tests) — records from `extra_data.master_list_2026_11`; verbal awards (E confirmed, A to reconcile), closing list, JIH/Tender active vs held, RFQ intake by received date with coverage, target YTD by award date with basis, column-A queues, rep summaries, 2025 JIH red flags. `board.tsx`: new KPI row, column-A attention, closing list, pipeline by classification + RFQ months, rep cards, red flags (replaces AI pulse and 30/60/90 forecast), drill-down dialog on every total; `jih` label renamed. Board contract tests updated to the new layout.
Reconciliation at build (2026-11-17): 250 records carry a November row (219 tenders + 33 contractor quotes − 2 folded); verbal awards 7 confirmed · 11.72M + 1 to reconcile (AH26099, 0.79M; 22 column-A VERB-AWARDED rows: 19 now Won, 2 Verbally Awarded, 1 open); JIH active 150 · 124.73M, held 6 · 80.86M; Tender active 205 · 182.01M, held 3 · 9.79M; 23 open unclassified (5.59M); won YTD 7 · 17.57M = 43.9% of 40M, Q1 5.45 / Q2 0.94 / Q3 4.08 / Q4 7.10, all dated from the master list; RFQs last 30 days 12 (no values yet), received date missing on 134 of 688 (80.5% covered); queues: closing 3 · 2.93M, follow-up 26 · 43.51M, B 2 · 1.73M, hold 9 · 90.66M, overdue 31; Abdelrahman verbal 1 · 2.45M, open JIH 23 · 19.82M, won YTD 3 · 5.02M; Faisal verbal 4 · 3.15M, open JIH 49 · 45.60M, won YTD 0; red flags 29 (23 confirmed by received date, 6 period requires verification).

## 2026-11-17 — November 2026 master list applied (production data, run `8d2bfabe`) + deal page shows its columns (branch `feat/master-list-nov-2026`)

File *PHC_Quotation_Masterlist_Updated November 2026.xlsx* (one sheet `MASTERLIST_Nov2026`, 252 rows, new layout: priority, updated amount, next action date, RFQ contact, main client, remarks, PO/SCA, agreement). Matched by Mo's rule, number in the code + value (0.1%): 252 rows = 219 tenders. 212 deals updated, 5 created, 4 restored (archived by the 2026-11-12 exact-code dedupe as "duplicates" of a deal with a different value: AN24042/AD BOQ2, AN23100 District 7, OM24130-1-RV.01 Unified Centers, OM200105 Laysen directional), 43 stakeholders, 1 contact, 180 remark notes. Status and value reconcile 100%; no two live deals share number + value. Mapping: Submitted–Discount → jih_bafo, Verbally Awarded → verbally_awarded, priority ON-HOLD → on_hold, DEAD PROJECT → lost, priority → tier (A/B/C), NEED FOLLOW-UP → action_required, "Next:" → next_action, next action date → next_action_due; the whole row in `extra_data.master_list_2026_11`, plus `main_client`, `po_status`, `agreement_status`. Stage moves dated 2026-08-24/09-07 were the archive import, so the file wins over them. Setting the legacy `stage` to won created projects for 5 won deals that had none (OM26075, AH26085, OM23011-R8, OM200105, BA24127). Not changed, for Mo: OM23077-RV02 *King Salman Park project* 5,736,750 Won (the system has OM23077 *KSP – RTCC* 5,500,000 Won and OM23077-RV02 *KSP Signage CP 6.10* 5,472,969 Won); AH26085 is won in the system, verbally awarded in the file (kept won). Undo: `select public.data_sync_undo('8d2bfabe-a3ae-45f2-895a-e1b15daefeea')`; restores and detail columns are in `data_sync_changes` (before) of the run.
Frontend: `MasterListRecord` shows the November section above the September one.
Target review (Mo, 2026-11-17, manual run in `data_sync_runs` source `manual_correction`, before/after in `data_sync_changes`): BA24127 SEVEN Taif → Abdelrahman; AH26085 Westfield Riyadh stays won, value 4,150,000, owner Omar; AH25028-REV.05 Q78 won_at 2025-01-01 (Mo gave the year only), person_in_charge_note "Ahmed Kallas — GM (AH)" (no system account, no value in any file); Mo's test monthly target (2026-07, 120,000) deleted. Marie keeps her 10M target for now. 2026 won: Omar 12.55M, Abdelrahman 5.02M, total 17.57M of 40M (43.9%).

## 2026-11-17 — Command Center = company report; sales detail → Sales Management (branch `feat/company-command-center`)

Mo: the Command Center is for the whole company (summary report, modern dashboard); sales belongs to the sales manager at /sales-management. Decisions (Mo, 2026-11-17): management only (executive, sales manager, finance manager, system admin; `canSeeCommandCenter` in roles.ts, nav `showIf`, route guard; viewer now lands on My Workspace); three sections — sales summary, projects & finance, clients & team; the former Command Center body moves unchanged to `src/components/phc/SalesOperations.tsx`, shown as the new **Follow-up & priorities** tab of Sales Management (team-tab roles). Contract tests that read command-center.tsx for moved behaviour now read SalesOperations.tsx. Also fixed earlier today: SectionNav crash on /pricing/settings (#394), quotations of archived deals not counted (#393), both deployed at 72e0023.

## 2026-11-16 — One value per tender: duplicate deals archived (production data) + quotations of archived deals no longer counted

Mo's rule: a tender is identified by the **number in its sales code** (e.g. `23013`, any prefix or suffix) and its **value**; copies with the same number and the same value (within 0.1%, typos) count once. Names are NOT a duplicate signal: many companies share a name across different projects. Kept copy: file-linked first, then won > open > lost, then latest received. 53 deals archived (`stage='archived'`, `exclusion_reason='duplicate_opportunity'`, `extra_data.duplicate_of`), runs `4d58cd6a` (38, same prefix), `274ef2a8` (14, across prefixes), `14c6001c` (1, AN23080-B/BAOM23080). Undo each with `select public.data_sync_undo('<run id>')`. A name-based pass (run `7dae0c21`, 34 deals) and a company-name merge (runs `597754ef`, `456a9841`, 84 companies) were applied and then fully reverted on Mo's instruction; those runs are marked `undone`. Note: `data_sync_undo` fails when a change's `before.extra_data` is JSON null (`_data_sync_restore_extra` calls jsonb_each on it); 7dae0c21 was reverted by hand.
Result (non-archived): JIH 294 · 380.37M, lost 264 · 503.59M, won 43 · 53.28M, RFQ received 42 · 6.92M.
Frontend (branch `fix/quotes-of-archived-deals`): `src/lib/live-quotes.ts` — quotations whose deal is archived are dropped from targets, reports, command center, calendar, my workspace and the quotations list (29 historical quotations sat on archived duplicate deals and counted as "sent").
**Open:** the master-list sync does not apply the number+value rule; a future file sync can re-create these copies.

## 2026-11-16 — Master list re-baseline, run `ba70a8a1` (production data) + deal-page "Master quotation list record"

Mo/GM: numbers did not match the file. Latest *PHC Quotation List - SEPT 2026.xlsx* (modified 2026-11-16, 730 rows) applied via data_sync: 577 updated, 3 created, 17 weekly notes. **Defect found and fixed:** ~69 rows carry a prefix-only sales code (`FA`, `OM`, `BA`, `AB`, `AH`, `AD`, `NI`); the 2026-11-12 run treated each prefix as one code and archived 39 distinct projects as "duplicates" (and never created others). Repaired by project-name match: 39 restored, 51 updated, 17 created. Every file row now maps to one deal; status and amount reconcile 100% (DEAD follow-up on SUBMITTED/WAITING → lost, rule of 2026-11-12). All 22 columns stored in `extra_data.master_list` on 663 deals; +87 stakeholders, +65 contacts, +46 log activities (deduped). Closed on Mo's instruction: 74 pending AI reviews (superseded), 6 data-sync review rows, 57 review/verification flags (dismissed; follow-up flags kept). Undo: `select public.data_sync_undo('ba70a8a1-fc31-4752-9421-fb02dbeb289e')` (restores stage changes; extra_data detail writes are in audit_log). **Lesson:** the sync's code normaliser must treat letter-only codes as "no code".
Frontend (branch `feat/master-list-record`): `MasterListRecord` panel on the deal page lists all 22 file columns.


## 2026-11-16 — Automation alerts in Arabic (branch `fix/flag-text-i18n`)

- `run_sales_automations` stores flag reasons and actions as fixed English sentences, so the Arabic UI showed "Pending quotation_approval approval", "Follow-up due today" and similar. `src/lib/flag-text.ts` (`localizeFlagText`) maps each known sentence, with its date or approval type, to the reader's language at display time; unknown text is shown as written. Used in Action Center (title, why, context), Today panel, My Workspace "Action required", and Calendar. Frontend only. A test fails if a new English literal is added to `run_sales_automations` without a translation.


## 2026-11-16 — AI provenance and dedupe, Riyadh days in SQL, field audit, data sync respects edits (branch `fix/ai-audit-riyadh`, Draft PR, not deployed)

- **Riyadh days** (`20261116150000`): the views `opportunity_next_action`, `overdue_commitments` and `sla_breaches`, and the functions `notify_due_follow_ups`, `notify_overdue_items` and `run_sales_automations`, use `riyadh_date(now())` instead of `CURRENT_DATE`. `commercial_review_queue` and `team_performance` are unchanged because they measure elapsed time. Contract and pricing functions are left as they are (listed in the migration).
- **AI outputs** (`20261116150100`): `model`, `provider`, `prompt_version` and `source_refs` are recorded on each output. The backfill supersedes every pending row except the newest per (agent, entity, requester); production had 609 pending, 74 keys. A unique index allows one pending row per key, and `store_ai_agent_output()` is the orchestrator's write path. `create_ai_recommendation` refreshes the open recommendation (evidence, missing data, time) instead of adding a duplicate; the advice text stays immutable. Open duplicate groups are not re-created. The Command Center brief sends `clientRequestId = sales_report_insights:<Riyadh day>:<lang>`.
- **No invention:** `win_likelihood` is nullable (prompt `phc-ai.v6`). The orchestrator removes and records (`source_refs.dropped_source_ids`) cited ids the agent was not shown. `inbox_items.ai_extracted_fields` stores what `info_mail_create_intake` took from the AI, and the review queue labels those fields.
- **Verification + audit** (`20261116150200`): opportunities and companies get `source`, `source_date`, `last_verified_at`, `verification_status` and `verified_by`. A field-level audit trigger on opportunities, companies and contacts writes `<entity>.fields_changed` rows with actor_type user, system or data_sync.
- **Data sync** (`20261116150300`): plan records `detail.before`. Apply sends a row to review when an overwriting field moved since the plan, or when audit_log shows a non-sync edit on or after the file's last update. Undo restores only fields that still hold the sync's value.
- Tests: new pgTAP `ai_audit_riyadh` (24), +1 in `info_mailbox`; full pgTAP 57 files / 1548 PASS on a clean local reset; `bun run verify` green (3471); deno 138.

## 2026-11-16 — Work Queue identity, priority and today's list (branch `fix/actions-identity`, Draft PR, not deployed)

Frontend only, no migration. Action Center, My Workspace "What needs you today", Follow-ups, Calendar and Needs Attention.
- **Priority vs urgency vs data gaps:** risk flags, approvals and intake items no longer get a forced priority "A" (approvals/intake stay blocking). Deal tier (`opportunities.tier`) is its own pill, separate from the action's priority/cadence and the due date. Needs Attention excludes `data_quality` points from the score and shows a separate "Data gaps (n)" pill; each reason shows its category.
- **Record identity:** rows/groups are named `project_code · project_name · client` or the company name; never a task title or note. Unlinked tasks read "Unlinked task" and don't link to `/opportunities/`. Company follow-ups link to `/accounts/$id` (Action Center and Calendar). Follow-up title = first line of the note without `[tag]`, max 80 chars.
- **Today's list:** tasks/follow-ups fetched overdue + next 7 days, ordered, cancelled excluded. `todaysWork` returns `{items,total,stale}`; top 8 + "+N more"; overdue > 30 days shown apart as stale. Ranking: blocking → overdue (most recent first) → due today → deal tier.
- **i18n/mobile:** "Why" line on every row via i18n keys (no `humanize` of raw codes, no hard-coded "Follow-up due"). NeedsAttentionPanel no longer leaks `src_*` keys. Action buttons drop below the text on phones with labels and 40px targets. Follow-ups default to Mine for non-managers.

## 2026-11-16 — One Riyadh "today" + KPI unification (branch `fix/kpi-riyadh`, Draft PR, not deployed)

- **Riyadh day:** new pure `src/lib/riyadh-day.ts` (`riyadhDay`, `addDays`; re-exported from `daily-tasks.ts`). Every business "today" outside the four files owned by parallel work (TodayPanel, follow-ups, action-center, calendar — TODO allowlist in `riyadh-today.contract.test.ts`) now uses it, including browser-local helpers (`targets`, `pricing-queue.localDateString`, `dashboard-helpers.daysUntil`, `DailyEmailBrief.isFromToday`) and board month/year boundaries.
- **KPIs on `sales-kpis`:** `targetForPeriod` (Sales Management no longer sums all 90M of target rows); targets-metrics places won/lost by `won_at`/`lost_at`, reports unvalued counts, forecast = `weightedPipeline` (0.2 default removed), conversion null when nothing closed; `computeAwardedTotal` uses canonical `isWon`; board win rate = engine `winRate` YTD; board-intel weighted delegates to the engine. `weightedPipeline` returns `not_calculated` + `cav_weighted_partial` when scored value < 50% of open value.
- **Missing ≠ zero:** `team-dashboard.openPipelineValue` is `number | null`; `computeTeam` keeps `wonUnvalued`/`openUnvalued`; `sumRecorded`/`totalOrDash`/`unvaluedLabel` in `kpi-definitions.ts` replace `?? 0` sums in reports, QuotationsPanel, RfqJihPanel, my-workspace.
- **Definitions:** `kpi-definitions.ts` (bilingual, keyed by `Kpi.key`) feeds KpiTile's tooltip and new `definition`/`period` props on KpiCard and TargetKpiBox.
- No migration, no edge function. Frontend only.

## 2026-11-15 — Target-client import `targets-2026-11` (production data, no code)

Source: Google Sheet "نسخة من Data — سجل المخرجات والأبحاث" (243 research records). 130 were excluded: 66 name-only portfolio entries outside KSA, 24 completed or open, 13 in-file duplicates, 4 already active deals (a research note was added to each), and 23 others. **109 leads** (A32/B48/C29 by score) at **56 companies** (27 new; 26 existing companies with no owner now owned by the rep). Each company has one rep: Faisal 28 companies/56 leads, Abdelrahman 28/53. Existing deal history kept the company with its rep; the rest were balanced by priority weight. **224 company follow-ups** run Sun–Thu from 2026-11-15 to 2026-12-10, 3 companies per rep per day, highest score first. Each company has 4 steps (Day 0 email, Day 2 call + LinkedIn, Day 5 follow-up email, Day 14 close), and each step carries the ready AR/EN text in `notes`. 51 contacts. Only 10 of 56 companies have an email in the source; the rest start with finding the buyer. Emails are sent by the rep from Outlook; the system does not send them.
**Undo:**
```sql
DELETE FROM follow_ups WHERE extra_data->>'tag'='targets-2026-11';
DELETE FROM contacts WHERE source='targets-2026-11';
DELETE FROM activities WHERE summary LIKE '[targets-2026-11]%';
UPDATE leads SET archived_at=now(), archive_reason='undo targets-2026-11' WHERE source='targets-2026-11';
UPDATE companies SET account_owner_id=NULL, extra_data=extra_data-'targets_owner_set' WHERE extra_data->>'targets_owner_set'='targets-2026-11';
UPDATE companies SET archived_at=now(), archive_reason='undo targets-2026-11' WHERE source='targets-2026-11';
```


## 2026-11-14 — Accessibility follow-up: labels, confirmations, focus, touch (branch `fix/a11y-labels-confirm`, Draft PR, not deployed)

- Confirmations: the 12 native `window.confirm` boxes are replaced by an in-app dialog (`confirmAction` / `<ConfirmHost />` mounted at the root). It follows RTL, has Arabic buttons and doesn't show the hostname. The question text is unchanged. New contract test: `confirm-dialog`.
- Labels: aria-labels on every field the review found unlabeled: 7 on the opportunity page, 70 on `/contacts/repair` (field and contact name), the `/knowledge` search, and the `/vendors`, `/reference-library` and `/agent-activity` filters.
- Focus: every `focus-visible:ring-1` is now `ring-2` (25 files).
- Touch: on touch screens (`pointer: coarse`), page controls get a 40px minimum hit height and checkboxes 20px. Desktop is unchanged.

## 2026-11-14 — Review fixes (branch `fix/review-2026-11-14`, Draft PR, not deployed)

- BOQ: the BOQ tab on `/quotations`, creating a BOQ, changing its status and adding an item all failed with 403. Each one selected or returned every column, including the cost columns that `authenticated` may not read. They now list only the allowed columns (`BOQ_READ_COLUMNS` and `BOQ_ITEM_READ_COLUMNS` in `sales-actions.ts`). New contract test: `boq-read-columns`.
- `/agent-activity`: the page description and the radar hint were hard-coded in English and now come from i18n.
- RTL: the `/projects` pagination arrows and the `/my-workspace` chevrons now flip in RTL. The pagination buttons got aria-labels.

## 2026-11-13 — Master list full detail applied to production

- Contacts, emails, mobiles, negotiation history, client relations, target contractors, references and ProTenders leads from the master workbook are now in the system (run `4c9cc8c9`). See AI_HANDOFF for counts and how to reverse.

## 2026-11-13 — Wall board readability (#381)

- `/board` lays out left-to-right (its language), no truncated KPI titles/footnotes, Annual target tiles merged, new Win rate this year tile, empty stages folded, probability column conditional, forecast empty state explained, pulse as bullets. Canary + readiness passed; production deploy pending.

## 2026-11-12 — Master list sync applied to production; two rules added

- Run `62029641` (*PHC Quotation List - SEPT 2026*, as of 2026-11-03) applied: 551 deals updated, 49 created, 96 duplicates archived, 17 weekly notes; Mo's instruction "follow the file": the 12 system-newer and 2 won-vs-open rows took the file's stage, rows without a code were created. Follow-ups: 120 submitted quotations moved from RFQ received to JIH, 86 open deals of legacy owners (BA, AD, AN, AH, MB) assigned to the sales manager, 11 `_x000D_` duplicates archived, 4 win dates before submission corrected, 17 open quotations with a DEAD follow-up closed as lost. Every change is in `data_sync_changes` and the run can be undone.
- Migration `20261113110000`: the code normaliser drops Excel's `_x000D_`; a DEAD follow-up plans an open quotation as lost.

## 2026-11-12 — Master list sync (not deployed)

- Design `docs/superpowers/specs/2026-11-12-data-sync-design.md`. Comparing *PHC Quotation List - SEPT 2026* (722 quotations to 2026-11-03) with production: 658 already deals, 146 sales codes on more than one deal, 27 new; the archive-activation plan would have doubled the duplicates, so the mechanism is a sync by sales code.
- Migration `20261113100000`: `data_sync_runs`, `data_sync_rows`, `data_sync_changes` (commercial managers read; the server writes); `data_sync_plan` / `data_sync_apply` / `data_sync_undo` (service role only; the opportunity guards let server writes through), view `data_sync_review`; `notify_opportunity_events` skips per-deal notices while a sync runs (`phc.data_sync`), and each owner gets one summary.
- UI: `/data-sync` (runs and the review list), sidebar link for sales leadership.
- Tests: `data_sync` (pgTAP, 22).

## 2026-11-12 — Project costs and profit (Commercial & Finance part 2, B5; not deployed)

- Design `docs/superpowers/specs/2026-11-12-contract-costs-design.md`.
- Migration `20261112140000`: `finance_settings` (`late_financing_pct_month` = 1) and `finance_setting_set`; `contract_cost_items` (from pricing on finance's approval of the terms, variations on reload, or by hand) and `contract_cost_entries` (actual invoice, planned payment, payment; void), cost readers only; `contract_costs_load`, `contract_cost_item_add`, `contract_cost_entry_record`/`_void`; view `contract_profit` (owner-run, gated on cost readers): sold, executed, planned and expected cost, gross profit, financing cost of late collection, net profit, collection, money out.
- UI: *Costs and profit* on the approved contract card (cost readers); `/project-profit` with the rate setting for finance; sidebar link.
- Tests: `contract_costs` (pgTAP, 15, on the PR 2 worked example); `contract-billing` (bun) extended.

## 2026-11-12 — Variation orders and executed quantities (Commercial & Finance part 2, B4; not deployed)

- Design `docs/superpowers/specs/2026-11-12-contract-variations-design.md`.
- Migration `20261112130000`: `pricing_files.variation_contract_id`, `variation_number`, `variation_accepted_at`; one open **main** file per deal (index `pricing_files_one_open_main_per_deal`, `_pricing_file_open` follows it); `pricing_issue_quotation` finds the header by the file (a variation gets `<code>-VO<n>`); `contract_payments.kind` gains `variation`, `variation_file_id`, `amount_before_executed`; `contract_lines.variation_file_id`, `executed_quantity`. RPCs `contract_variation_open`, `contract_variation_accept`, `contract_executed_record`; view `contract_execution_summary`; `contract_billing_summary.left_to_invoice` follows the payments; `pricing_queue` gains `variation_number`, `variation_contract_id`.
- UI: *Variations and executed quantities* on the approved contract card (each variation's pricing card, *Client accepted*, *Executed quantities*); the pricing queue and file header show VO-n.
- Tests: `contract_variations` (pgTAP, 19); `pricing_files` pins the new index predicate.

## 2026-11-12 — Invoices, receipts, claims and lateness (Commercial & Finance part 2, B3; not deployed)

- Design `docs/superpowers/specs/2026-11-12-contract-billing-design.md`.
- Migration `20261112120000`: `contract_invoices` (the accounting system's number and date; amount = the dues it covers; VAT generated; due `credit_days` after the invoice), `contract_invoice_dues`, `contract_receipts`, `contract_claims`, `contract_escalations`; RPCs `contract_invoice_record`/`_void`, `contract_receipt_record`/`_void` (finance), `contract_claim_record` (deal owner, pipeline operator, finance); views `contract_receivables` (received, outstanding, days late, tier) and `contract_billing_summary` (the two gauges, late, dues not invoiced); `contract_collections_escalate` with pg_cron `contract-collections-escalate` (05:30 UTC = 08:30 Riyadh): rep at day 1, sales manager at 30, GM at 60, finance for dues past their date not invoiced. An approval whose due is invoiced cannot be voided.
- UI: *Billing and collection* on the approved contract card; `/collections` page and its sidebar link.
- Tests: `contract_billing` (pgTAP, 28); `contract-billing` (bun).

## 2026-11-12 — Execution approvals and dues (Commercial & Finance part 2, B2; not deployed)

- Design `docs/superpowers/specs/2026-11-12-contract-approvals-design.md`.
- Migration `20261112110000`: `contract_approvals` (payment, date, share of work, drawings submitted date, reference, file, void), `contract_dues` (one per approval and for the advance on approval of the terms; share of the payment with the remainder on the one that completes it; `due_on = event_on + credit_days`), `contracts.consultant_delay_days`, view `contract_payment_schedule` (expected date shifted by the consultant delay for MIR and WIR; share and amount due; next due date). `contract_approval_record` (deal owner or pipeline operator, approved terms), `contract_approval_void` (finance, with a reason). Notice `contract_due` to finance.
- UI: the approved contract card shows the schedule, *Record an approval*, the approvals and *Void*.
- Tests: `contract_approvals` (pgTAP, 24); `contract-terms` (bun) extended.

## 2026-11-12 — Contract terms and payment schedule (Commercial & Finance part 2, B1; not deployed)

- Design `docs/superpowers/specs/2026-11-12-contract-terms-design.md` (Phase B in five parts; B1 first).
- Migration `20261112100000`: `contracts` gains the terms (quotation revision, `terms_status`, value difference reason, signing date, execution and credit periods, who saved, submitted and reviewed, return reason, document). `contract_payments` (kind, %, amount computed with the remainder on the last, expected date from the period; `event_on`/`due_on` for B2) and `contract_lines` (the quotation's lines). `contract_terms_save` (deal owner or pipeline operator), `contract_terms_submit`, `contract_terms_review` (finance, never the author). Guards keep the terms and both child tables to these RPCs; approved terms are frozen; one open terms record per deal. Notifications `contract_review` (finance), `contract_returned` / `contract_approved` (the rep).
- UI: *Contract terms and payments* card on the deal page (form pre-filled from the quotation, payment table with live amounts and expected dates, difference against the quotation, send, approve/return); *Review contract* on `/approvals`.
- Tests: `contract_terms` (pgTAP, 31); `contract-terms` (bun); approvals tests extended; the actions contract test covers `contract-terms-actions.ts`.

## 2026-11-12 — Supplier quote check (Commercial & Finance part 1, PR 5; not deployed)

- Mo, 2026-11-12: the review compares the frozen BOQ with the supplier's quote as data; it does not read drawings. Its checks are fixed rules, so they are SQL, not a model (no provider, no function deploy).
- Migration `20261111100000`: `_pricing_quote_issues` (internal) and `pricing_quote_check` (pricers and cost readers who can read the deal): per BOQ line, `no_price`, `screen_price_missing`, `quantity_differs`, `spec_differs`, with both quantities and the supplier's note; no price column. `_pricing_notify_event` gains `supplier_priced`: notice `pricing_quote_check` to estimation and finance with the counts.
- UI: *Quote check* at the top of Cost review (supplier priced and price review), with *Return these lines to the supplier*: the return dialog opens with the lines to fix ticked and a bilingual message (line numbers and sign types; a long list falls back to line numbers per issue within the portal's 1000 characters). `ReturnLinesDialog` takes an optional preset.
- Tests: `pricing_quote_check` (pgTAP); `quote-check` (bun).
- Release: `supabase db push` (one migration) after PR 4's, no function deploy.

## 2026-11-09 — Zayed's review, the quotation, sales status, client rounds (Commercial & Finance part 1, PR 4; not deployed)

- Migrations `20261110100000`–`20261110120000`:
  - `pricing_file_review` (finance approves the GM's price or returns it with a reason; the price guard still decides who may; the file follows its price). `can_issue_quotation` (BD and sales manager). `pricing_my_rights` gains `is_finance` and `can_issue_quotation`.
  - Notifications from one trigger on `pricing_file_events`: `pricing_price_review` (finance), `pricing_price_returned` (GM), `pricing_price_approved` (BD manager and the rep), `pricing_needs_info` (the rep). No cost, margin or return reason in any text.
  - `quotation_revisions.pricing_file_id`; `quotation_revision_lines` (selling line totals, frozen, readable with the quotation); `pricing_issue_quotation` (new revision at the approved price, line snapshot, supersedes the client's current one, approved by the issue itself, file to *quoted*); `pricing_mark_quotation_sent`. `quotation_revision_guard`: only the issue RPC (a transaction-local flag) may write or approve a revision that claims a pricing file; outside pricing files the GM gate is unchanged.
  - `pricing_file_client_round`: a fresh unfrozen copy of the BOQ supersedes the quoted one and the file returns to package review (new rpc-only transition `quoted → package_review`).
- UI: pricing file tabs *Approval* and *Quotations*; *Pricing* card on the deal page (state, days waiting, missing items with *Answer*, *Issue quotation*, revisions, *Mark as sent*); `/quotation-print/$revisionId` (letterhead, lines, VAT, terms; browser print to PDF); *Review selling price* on `/approvals`.
- Tests: `pricing_review`, `pricing_quotation`, `pricing_client_round` (pgTAP); `pricing_file_links` and the supplier sweep updated for the new rights keys and the 15th transition; `pricing-access`, `quotation-doc`, `approvals-center`, `approval-labels` (bun).
- Release: `supabase db push` (three migrations), no function deploy, then canary, Production Readiness and production.

## 2026-11-08 — Supplier portal (Commercial & Finance part 1, PR 3; not deployed)

- **PENDING MO SIGN-OFF:** until email activation exists, a pricer (or system_admin) creates a supplier account and copies a one-time set-password link to the supplier by hand. The pricer can therefore intercept that link, or create the account on an address they control, and act as the supplier: a portal submission is not proof that the supplier sent it. Mitigations: account creation and every issued link are audited with who did it; no new link for a supplier who has enrolled MFA unless the issuer is system_admin; the address must be one the supplier gave in writing and the pricer confirms with the supplier that it set the password itself. Lasting fix: activation by a GoTrue recovery email sent to the supplier's own address once an email provider is approved.
- **Residual risk (PR text):** client names inside line descriptions, specs or drawings' title blocks reach the supplier; this relies on the pricer (amber warning on send).
- **MO TO CONFIRM:** production exposed API schemas are `public` + `graphql_public` only (Supabase dashboard), and `scripts/supplier-preflight.sql` (new, read-only catalog checks: row security, session boundary, owner-run views, unchecked SECURITY DEFINER functions) returns zero rows on production before the first supplier account.
- Migrations `20261108100000`–`20261108150000`:
  - `app_role` gains `supplier`; `profiles.vendor_id`, set only by `supplier_account_activate` (or the service role), is what makes an account a supplier. The supplier role holds no other role and cannot be removed while the account is linked (suspend it instead); an ex-supplier cannot be given staff roles.
  - `has_app_access` is false for supplier accounts, so the session boundary and every role predicate close the schema to them. `is_active_user` and `has_any_role` are false about a supplier for staff too: no task, notification or picker reaches one. `my_day`, `meeting_review_queue` and `my_fireflies_connection` check `has_app_access`; `current_margin_floor` and `estimation_cost_basis` are closed to anon, and `estimation_cost_basis` answers only cost readers outside the margin trigger. The restrictive `audit_session_boundary` policy is now on every public table (PR 1's pricing tables and others made after 2026-09-28 lacked it). `vendor_duplicate_candidates` and `automation_health` run as invoker. `current_margin_floor` returns nothing to a supplier. `next_sales_code` is revoked from clients and the historical helpers are gated.
  - `auth.users` accepts a non-PHC address only for an account the supplier-account action is creating: an open `supplier_account_invites` row for the address at INSERT, and its id in `app_metadata` at commit (deferred trigger `auth.phc_supplier_invite_check`; GoTrue writes `app_metadata` after the INSERT). A supplier account keeps its address.
  - `supplier_account_prepare`, `supplier_account_activate` (service role), `supplier_account_email`, `pricing_supplier_accounts`.
  - `supplier_invitations` (+ lines, files with the exact storage version, submissions); `pricing_send_to_supplier` (cancels another supplier's earlier quote and clears 7B selections on the pricer's confirmation; refuses a file over 25 MB or whose storage size is unknown, as the download would), `pricing_cancel_invitation` (any open request, also one whose file moved on or closed, so a stale request never blocks the next send), `pricing_extend_invitation`.
  - Portal functions `supplier_portal_invitations`, `supplier_portal_invitation`, `supplier_portal_file`, `supplier_portal_submit` (a new `supplier_quotes` revision; `supplier_quotes.source` and `source_document_id`), `supplier_portal_confirmation`. The portal shows the supplier's own prices and terms only from quotes linked to this request's submissions (its own, or PHC's entry on its behalf for this request), never a pre-freeze 7B quote PHC typed for the same vendor.
  - `pricing_enter_supplier_quote` gains `_document_id` (the supplier's own file), follows the open request and supersedes a portal quote instead of overwriting it, carrying the supplier's lead time, payment terms and validity forward unless the pricer gives new ones.
  - `pricing_return_lines_to_supplier`; `pricing_notify_overdue_suppliers` with pg_cron `pricing-supplier-overdue` (05:15 UTC = 08:15 Riyadh).
  - Notifications `pricing_supplier_submitted` (GM, estimation, finance) and `pricing_supplier_overdue` (estimation, finance); both open the pricing file.
- `sales-os-api`: module `supplier-portal` (`supplier_account_create`, `supplier_account_password_link`, `supplier_file_download`); a per-action gate lets a supplier call `supplier_file_download` only (it streams the file's bytes under the neutral name; no signed URL or storage path reaches the supplier; after reading the bytes it re-reads the object's version and time through the service-only `_supplier_portal_object_state` and refuses bytes replaced since the check). Database errors: a supplier only ever gets the fixed bilingual message, never Postgres' text; staff get the SQL's own bilingual rule text for 42501/23514/P0001 and a fixed bilingual message for any other code. `_shared/supabase.ts` `resolveCaller` refuses supplier accounts unless a function opts in; OAuth consent and the MCP tools refuse suppliers; the `next` redirect on sign-in and MFA pages goes through `safeNextPath` (`src/lib/safe-next-path.ts`): it refuses control characters and `\` (so `/%09/evil.example` and `/\evil` cannot leave the site) and keeps only a path that resolves to the app's own origin.
- UI: Supplier tab (send with an amber "no client names" warning, request panel, portal accounts, entry on behalf with the supplier's file), Cost review returns chosen lines; `/supplier`, `/supplier/$invitationId`.
- Release order: `supabase db push` first (additive; the live functions keep working), then deploy `ai-orchestrator`, `import-pipeline`, `sales-os-api` and `meetings-inbound` (the new `resolveCaller` and `meetings-inbound` read `profiles.vendor_id`: deployed before the migration they fail with 42703, a 403 for every staff call), then canary, Production Readiness and production. No supplier account before all of these are live.
- Tests: six pgTAP files (incl. a catalog-driven sweep over every table, view, client-callable SECURITY DEFINER function and owner-run view, with a signature allowlist), `supplier-portal` bun and contract tests, `supplier-portal.deno-test.ts`; `roles.capabilities.test.ts`, `pricing-actions.contract.test.ts`, the router and modularization tests extended.

## 2026-11-04 — Pricing loop screens (Commercial & Finance part 1, PR 2; not deployed)

- Migrations `20261104100000`–`20261104160000`:
  - `pricing_my_rights`; `pricing_queue` view.
  - `pricing_file_attach_revision`, and `_pricing_file_link_price` with the PR 2 contract checks (revision in deal, estimation in revision, price in estimation, price at most `internal_price_proposed`).
  - `open_pricing_file` checks the RFQ is the deal's. An RFQ moved to another deal re-points the old file.
  - The estimation behind an in-file price under review or approved is frozen.
  - `pricing_boq_import` (JSON lines with structured attributes, into a draft revision), `pricing_boq_line_delete`, `pricing_file_freeze_boq` (7A freeze + move + suggestions).
  - `logistics_rates` gains `install_fallback_pct` (10) and `default_margin_pct` (25) and an in-force date. The catalog gains `suggest_if_cinema` and an in-force date.
  - `pricing_set_installation_rate`, `pricing_set_margin_floor`, `pricing_file_inputs` + `pricing_file_set_inputs`. `can_set_pricing_margins` (GM or finance) governs the global default margin and the margin floor. `INSERT`/`UPDATE` on `margin_policies` are revoked from `authenticated`: the floor changes only through `pricing_set_margin_floor`.
  - `has_app_access` now fails closed (`coalesce(..., false)`); no change for production users.
  - Extras belong to a BOQ revision (round). Suggest and the propose check lock the file. Cinema suggestion. `pricing_add_extra`.
  - `pricing_file_lines` + `pricing_file_set_line` (cost choices: pricer or GM; margin and typed price: GM; either needs cost access).
  - Cost-gated views `pricing_selling_grid` and `pricing_selling_totals` (margin on price; total cost = Phase 8 `estimation_cost_basis` on the built estimation).
  - `pricing_file_build_price` and `pricing_file_propose` (GM). In a pricing file a price reaches review only through propose (trigger `internal_prices_a_propose_gate`); propose rebuilds and checks the expected total and total cost. The justification is written only by the GM at propose.
  - Final review (2026-11-08): a pricing file never supersedes a revision it did not attach. A file with no revision gets a BOQ of its own (revision 1), starting from the deal's current lines when appending and from the imported lines alone when replacing; the deal's Phase 7A revision stays current and untouched. `pricing_file_set_line` and `pricing_file_set_inputs` need cost access (a GM delegate may be sales staff); `pricing_file_set_line` returns only the choice columns, and `pricing_decide_extra` (PR 1, redefined) returns the rate only to a cost reader. No cost, margin, rate or input values in the `audit_log` rows these functions write. In a built file the price's figure changes only through build and propose (the propose gate also refuses direct edits of `proposed_price`, `estimation_id` and `below_floor_justification`).
  - `20261104160000`: the Phase 7B supplier-quote guards admit an on-behalf entry on a frozen revision only inside `pricing_enter_supplier_quote` while the file is at the supplier (transaction-local flag `phc.pricing_supplier_entry`); `pricing_enter_supplier_quote` overwrites prices in place.
- Tests changed outside the new files: `supabase/tests/pricing_calc.test.sql` (a new round suggests again) and `pricing_rates.test.sql` (logistics keys) from PR 1; `daily_task_completion.test.sql` (the sales manager session now carries `aal2`, because of the fail-closed `has_app_access`).
- UI:
  - Sidebar group "التسعير والمالية / Pricing & Finance": `/pricing`, `/quotations` (back in the sidebar), `/pricing/settings`.
  - `/pricing/$id` with Package (Excel import with column mapping via SheetJS 0.20.3, loaded on demand), Supplier (entry on behalf), Cost review and Selling price tabs.
- `src/lib`: `pricing-text`, `pricing-access`, `pricing-grid` (mirror + contract test), `boq-import`; `pricing-actions` extended.

## 2026-11-03 — Pricing loop foundation (Commercial & Finance part 1, PR 1; not deployed)

- Migrations `20261103100000`–`20261103150000`: `pricing_files` + `pricing_file_events` (one open file per deal, auto-opened when an RFQ is saved on a deal or linked to one; race-safe; existing RFQs are not backfilled, a pricer opens their files with `open_pricing_file`), the enforced path (`pricing_file_move`, needs-info RPCs), `installation_rates` by `install_type` with weight/height/cut/scaffold modifiers, `pricing_extras_catalog` + `pricing_file_extras` with auto-suggestions that must be decided, `logistics_rates` (seeded from the meeting, unclear figures marked), structured `boq_lines` attributes, `supplier_quote_lines.unit_cost_with_screen` (cost-revoked). Kalas (GM) sets and proposes the price (`internal_price_proposed → gm_pending`, floor guard runs) and Zayed (finance) reviews and approves it (`gm_pending → gm_approved` only for a price the GM proposed, never his own and never a figure he typed, `internal_prices.figure_set_by`; the price is frozen under review); the file follows its price. Notes on moves out of cost stages go to `pricing_file_events.cost_note`, read through the cost-gated `pricing_file_cost_notes`; the return reason is not copied into the file's events. `can_read_commercial_cost` gains `sales_manager`.
- `src/lib/pricing.ts` mirror + contract test; `src/lib/pricing-actions.ts`.

## 2026-10-22 — Meetings phase 1 (not deployed)

Spec `docs/superpowers/specs/2026-10-22-meetings-phase1-scope.md` (Mo approved the four recommendations).
- Migration `20261028100000`: `fireflies_connections` (per-person Fireflies API key in Vault, service role
  only; `my_fireflies_connection()` for Settings, never the key); `meetings.connected_user_id`,
  `meetings.suggested_opportunity_id`; `meeting_action_items.expires_at` (14 days; items already pending get
  `now() + 7 days`, the clean-up window); `opportunity_updates.meeting_id` + kind `meeting_summary`;
  notifications `entity_type` gains `'meeting'` (and `'company'`, as a superset of the samples migration).
- Review rights: `is_meeting_attendee` (email match or own Fireflies), `is_meeting_organizer`,
  `can_decide_meeting_item` (manager → all; attendee → items suggested to them; organiser → also the
  unassigned ones). `decide_meeting_action_item` now uses it; a non-manager non-organiser can only take the
  item themselves and link deals they can read; due date defaults to `add_business_days(today, 3)` (Sun–Thu);
  approving onto a deal writes the summary to its update log once (`log_meeting_to_deal`).
- `ingest_meeting` takes `connected_user_id`, suggests a deal (`suggest_meeting_opportunity`: longest project
  name ≥ 5 chars or RFQ number in title/summary/keywords; a tie is no suggestion) and notifies the people
  who can decide (`notify_meeting_reviewers`; managers when nobody matched). `confirm_meeting_opportunity`.
- `meeting_review_queue()` for Work Queue/My Day; `meeting_review_rights(meeting)` for the page;
  `run_meetings_daily()` = `expire_meeting_action_items()` (dismiss with reason, notify the organiser) +
  `notify_meeting_review_digest()` (working days). pg_cron `meetings-daily` 04:10 UTC and `meetings-sync`
  every 30 min (key `meetings_sync_key` generated into Vault).
- `meetings-inbound`: a POST with `x-phc-meetings-sync-key` runs the scheduled pull over every active
  connection (`_shared/fireflies-pull.ts`, 45 s budget; a refused key → `needs_reconnect`). Webhook unchanged.
- `sales-os-api`: `fireflies_connect` (key must open the caller's own Fireflies account; first two weeks
  pulled at once), `fireflies_disconnect`, `meeting_confirm_deal`; `meetings_sync` also pulls the caller's
  own account and is open to connected non-reviewers.
- UI: Settings → Fireflies card; `/meetings` numbers (meetings this week, % approved, average time to decide,
  pending > 7 days) and a Needs-review filter; meeting page driven by server rights, Deal line with
  suggestion/confirm, default due date, expiry date, Approve all ready, Dismiss the rest;
  `MeetingReviewCallout` in Work Queue and My tasks today; bell routes `meeting` notifications.
- Tests: pgTAP `meetings_phase1` (45), Deno `fireflies-pull` (8), bun `meetings-metrics` + contract tests.

## 2026-10-22 — Samples, drawings and client reminders (manager feedback group 5) (not deployed)

- Migration `20261027100000`: `deal_submittals` + append-only `deal_submittal_steps` (samples and
  drawings, step order enforced by `submittal_next_steps()` and a BEFORE INSERT trigger, revisions,
  who/when/notes/file per step; RLS = the deal's readers, recording by sales contributors,
  approve/decline by `is_commercial_manager` only; notifications to sales manager + GM on a sample
  request, to the requester on the decision, to the deal owner on the client's answer).
  `follow_ups.recurrence` (none/monthly/yearly), `recurrence_anchor`, `company_id`, `recurs_from`;
  `opportunity_id` nullable with a deal-or-client CHECK; `schedule_next_follow_up` creates the next
  reminder on completion; `notify_due_follow_ups()` (follow-up due today → owner) called from
  `run_sales_automations`, whose rules 6–7 now keep to deal follow-ups; `notifications.entity_type`
  gains `company`. pgTAP `samples_drawings_reminders` (30).
- Deal page: **Samples and drawings** panel; Schedule follow-up gains **Repeat**. New page
  `/submittals` (Production group, ⌘K). Client page: **Client reminders**. Follow-ups page and My
  Workspace show the client for client reminders; a `company` notification opens the client.

## 2026-10-22 — Drafts in every form, short links, section navigation (manager feedback group 6) (not deployed)

- **Drafts by default.** `ActionDialog` keeps a draft for every form (`autoDraftId`: page path + title +
  field keys + new `recordId` prop; `draftId={false}` opts out). The key is fixed when the dialog opens.
  `recordId` added to every per-row dialog; contract test `action-dialog-drafts` fails if a new one
  forgets it. Email and WhatsApp compose windows and the deal Discussion box keep drafts too
  (`useFormDraft`, `DraftRestoredNote`). Deal Technical Notes save after a 1.5 s pause as well as on blur.
- **Short links** `/p/<code>` (`src/routes/_authenticated/p.$code.tsx`, `src/lib/short-link.ts`): RFQ
  number → deal, read as the signed-in user; no access or no such code = one not-found screen. **Copy
  link** on the deal header. The calendar feed links events by short link when the deal has a code
  (`withShortLinks`; UIDs unchanged) — needs a `calendar-feed` deploy.
- **Section navigation** (`SectionNav` in AppShell, `src/lib/section-nav.ts`): ⌥↑/⌥↓ between the
  outermost `<section>`s of the main column; index pill on md+ for pages with 4+ sections; ignored in
  inputs, dialogs and menus; instant under reduced motion.
- No migration. Release: frontend + `calendar-feed` function.

## 2026-10-22 — Site stage from intake to home page; a code for every deal (not deployed)

- Migration `20261026100000`: `project_stage` gains `excavation`, `structure`, `mep_finishing`
  (before `near_handover`); `inbox_items.project_stage` and `opportunity_updates.project_stage`; an update
  with a stage sets the deal's stage, and a *Progress update* needs a % or a stage.
  `opportunities.project_code` (unique): drawn from the RFQ sequence with the owner's sales code when a
  deal with no numbered RFQ is created or given an owner; an RFQ raised for a deal takes its code; the
  deal follows its RFQ's number; hand edits only by `can_edit_rfq_number` (audited). `next_project_number`
  falls back to the deal's code before `PRJ-`. Existing deals backfilled, one `audit_log` row each.
  pgTAP `construction_phase_and_deal_code` (20).
- Intake form: **Site stage** select next to Project completion %, carried to the deal on approval.
  Deal page: **Project updates** shows the site stage and the update dialog sets it; the qualification
  panel shows it labelled; the header shows the deal's code when there is no RFQ number. Home
  **Projects in progress**: site stage above the construction bar. Opportunities table shows and sorts by
  the deal's code. Projects pages: new stages labelled, "Under construction" counts every phase.

## 2026-10-23 — The info@ mailbox (group 3, part B; branch `feat/info-mailbox`; not deployed)

- Migrations `20261025090000_inbox_source_info_mailbox.sql` (the `info_mailbox` intake source) and
  `20261025100000_info_mailbox.sql` (the `info_mail` table, routing functions, `info_mailbox_state`, the
  5-minute job).
- `outlook-sync` info@ pass: reads only info@ (app-only, Exchange RBAC for Applications, no Entra Mail
  permission), binds replies to their deal, sends each new message to `ai-orchestrator` agent
  `info_mail_triage` (first service caller; Vault key, runs as the info@ profile, `serviceCallable` only).
  Request: becomes an inbox item (location, client RFQ number, value, scope) for the account owner or the
  sales managers. Anything else keeps sender, subject, label and one line; its text is not stored.
- Triage never overrides a router's decision. An AI outage pauses sorting without spending a message's
  three tries (`info_mailbox_state.last_error` = `triage paused: <code>`). Below 70% confidence waits for a person.
- Client replies reach the active people on the deal or item, else the sales managers.
- UI: router panel "info@ mail — to route" at the top of Lead & Tender Inbox (sales manager, BD, sales ops,
  executives): forward (confirm; claims the message first so two clicks cannot send twice), This is an RFQ
  (fetches the full text from Outlook again), dismiss. "Email to info@" chip on intake. "Source email" panel
  on the deal page. "Mention" in the send window (in-system notice only; CC unchanged).
- Final review: mail from before go-live is listed "Not sorted — route by hand" without AI; newsletters/bulk
  mail go to a "Newsletters & spam" line with Dismiss all; Dismiss asks to confirm; newest 200 shown; AI
  backs off on outages (30 min doubling to 120) and is newest-first; a handled-less-than-5-minutes row is
  claimed (the forward handler takes a stale claim); Mention lists only people who can open the deal and the
  toast reads "n of m notified"; Agent Activity hides `info_mail_triage`.
- Docs: `docs/info-mailbox-setup.md` (pre-checks, release order, first run), USER_GUIDE (Step 1, Step 3, deal page, send window, section 10).
- Not deployed. Needs deploys of `ai-orchestrator`, `outlook-sync` and `sales-os-api` first, then `db push`
  (two migrations), Mo's Exchange setup, then `supabase secrets set INFO_MAILBOX=info@phc-sa.com`. Not tried
  against the real mailbox.

## 2026-11-02 — Dependency advisories patched (not deployed)

- **GHSA-mrhx-c7xc-m3w5** (Zod, high): `zod` ^4.4.3 → ^4.6.7, with an override so nested copies move too. **GHSA-27r3-jxmh-p828** (body-parser, high):
  override to ^2.4.0. Both failed the Security workflow's Dependency audit.

## 2026-10-22 — Back button and full intake notes (manager feedback group 6, not deployed)

- `BackButton` in the shell top bar on every signed-in page except home: `router.history.back()` when the
  app has an earlier entry (`history.canGoBack()`), otherwise home.
- Bell drawer: intake notifications show the whole note (`whitespace-pre-line`) instead of `line-clamp-2`.

## 2026-10-21 — Project tracking, manager feedback and money guards released

- Released `f5a7af1` (Worker `19a718a5`): PR 351 project tracking, PR 349 manager
  feedback, PR 352 money-column guards, PR 350 TanStack security patch.
- `sales-os-api` v76; the three pending migrations were already applied.
- Spec written for project ownership (`feat/project-owner`), not yet implemented.

## 2026-10-20 — Today's actions on the Command Center (group 3, part A; not deployed)

- `src/lib/manager-actions.ts` (+ tests): Call (at risk / stalled / closing soon, quiet ≥ 14 days, ranked by attention score;
  contact = decision maker with a phone, else anyone with a phone), Team (overdue, or due and none done), Approve
  (`isManagerDecision`, oldest first), meeting day label.
- `sales-os-api` action `outlook_calendar_upcoming`: the caller's own calendarView, now → end of tomorrow (Riyadh),
  cancelled/private dropped, read-only (`calendarWindow`, `toCalendarEvents`, `calendarView`).
- `ManagerActions` strip at the top of `/command-center`; replaces the "Decisions awaiting approval" strip and its query.
  The stakeholder read now includes `phone, contact_order`.
- `src/lib/approvals-loader.ts`: one BAFO loader shared by the Approve card (pending only) and /approvals (unchanged behaviour; the page still works when the BAFO read fails).
- No migration. Release: deploy `sales-os-api`, then the UI.

Not yet tried in a browser with a signed-in manager.

## 2026-10-19 — Deal values guarded in the database (not deployed)

- Migration `20261023100000`: `protect_opportunity_money()` + BEFORE UPDATE trigger on `opportunities`.
  A signed-in caller without `can_edit_total_value` (finance_manager, bd_manager) who changes
  `quotation_value`, `estimated_value_min`, `estimated_value_max` or `contract_value` gets a bilingual
  42501. Unchanged values pass; service-role writes (sales-os-api stage advance, import) pass; INSERT
  is not guarded. Closes the UI-only gap noted in the project-tracking release. pgTAP
  `opportunity_money_guard` (11).

## 2026-10-19 — Project tracking (manager feedback group 4) (not deployed)

- Migration `20261022100000`: `opportunity_updates` (dated update log per deal; an update with a %
  sets `completion_pct`; RLS = the deal's readers, posting by sales contributors who can see the deal,
  same-day delete by the author or any pipeline operator), `inbox_items.contact_title`,
  `stakeholders.title`, `set_probability_on_close` (won = 100, lost = 0, closed deals backfilled and
  audited), `can_edit_rfq_number` = sales_manager + system_admin, `next_project_number` (a project is
  issued its deal's RFQ number after a verified BOQ; PRJ- fallback). pgTAP `project_tracking` (14).
- Deal page: **Project updates** panel with construction % bar; header shows the canonical stage and the
  code links to the Production project file; key facts show Estimated, Quotation and Awarded separately;
  Client details and Relationships show and edit the contact's job title; the owner can edit inputs.
- Home (`/command-center`): **Projects in progress** panel. Opportunities table: contractor line, Stage,
  Construction and Last update columns. My Workspace and Needs attention show the contractor.
- Intake: Job title field; **autofill in blue with Confirm** from the company's last request
  (`ActionDialog` `suggest`).

## 2026-10-19 — Manager feedback, group 1 and 2: notifications, 2026 won count, approvals, annual targets (not deployed)

- **Notification click** (`notification-target.ts`, `NotificationCenter.tsx`): the click uses
  `metadata.opportunity_id` when the trigger put it there, follows a converted intake item to its deal,
  sends meeting tasks to `/meetings/$id`, and passes `focus` as a search param rather than inside `to`.
  Migration `20261020100000`: `notify_overdue_items` types each notification by the flag's
  `linked_record_type` (an RFQ or tender flag was typed `opportunity`, so the click opened a not-found
  deal), adds `metadata.opportunity_id` for deal flags, and corrects the already-delivered rows.
- **"48 instead of 3" on the 2026 won tile** (`sales-kpis.ts`): Won/Lost/Win-rate/Loss-rate drilldowns
  now carry the KPI's period and owner (`from`/`to`/`owner`). Target, Achievement and Gap count and open
  the won deals instead of reading "0 records"; a set target stays visible with no deals won yet. The
  opportunities overview strip measures achievement over the target's own period (year or month)
  instead of lifetime.
- **Approvals** (`approval-labels.ts`, `approvals.tsx`): the page opens on **Manager decisions**
  (BAFO, discount, under-300k exception, tender→JIH, verbal award / contract / won); routine requests
  move to **Other requests**. Plain Arabic/English names for every type and role on the approvals page,
  Action Center, today panel, workspace and deal page. Deal header buttons renamed to what they do:
  "Request management review" and "Approve to quote".
- **Annual targets**: Targets → Set target offers a full year (2026, 2027) before the months; the page
  prefers a rep's annual row over a monthly one; `normalizePeriodStart('annual')` → `YYYY-01-01`.
## 2026-10-19 — TanStack Start XSS advisory patched (not deployed)

- **GHSA-qx66-fv34-fjm8** (critical, reflected XSS in server-function responses) failed the Security
  workflow's Dependency audit on every PR. Upgraded `@tanstack/react-start` 1.168.26 → 1.169.3 (pulls
  `@tanstack/start-server-core` 1.169.44, patched from 1.169.39), with `@tanstack/react-router` 1.170.45
  and `@tanstack/router-plugin` 1.168.47 to match. No override needed. The new router types
  `errorComponent`'s `error` as `unknown`, so `__root.tsx` now takes `ErrorComponentProps`.

## 2026-10-07 — Stage playbook (phase 2): checklist per stage, buyer type, account prequalification (released `4aeee4c`)

- `supabase/functions/_shared/stage-checklist.ts` (re-exported to the UI): per-canonical-stage "evidence
  of done" items; auto items from data (buyer type, stakeholder roles, prequalification, BOQ items,
  quotation, expected contract date, contract value, loss reason), manual items from
  `opportunity_checklist` via `set_checklist_item` (sales contributor who can read the deal; direct writes
  revoked; readable via `can_read_boq`). Migration `20261007100000`: `opportunities.buyer_type`,
  `companies.prequalification_status/_note/_updated_at`, the table, the RPC, and a `checklist` branch in
  `approve_ai_daily_task`.
- Deal page: **Stage checklist** panel with buyer-type select. Account page: prequalification in details
  and the edit dialog. Daily assistant: `checklist` suggestion (priority 55) listing the missing items.
- Stage moves are not blocked by the checklist (design decision; the gates stay the hard rules).

## 2026-10-07 — Security audit: client PII removed from the repository (not deployed)

- A static security audit (gstack `/cso`, run `1791359279225-bd724fb34588f1a3`, daily scope, partial
  coverage) found one supported issue: the March-2026 CRM import payloads
  (`scripts/crm-import/phc_cleaned_batch_mar2026.json`, `phc_import_mar2026.sql`) carried ~40 real client
  phone numbers and emails in source control, outside the database's RLS and audit boundaries. The scripts
  never read them from the repo (they use a local temp path). Both files are untracked, the pattern is
  gitignored, and a contract test keeps data files out of `scripts/crm-import`. They remain in git history;
  rewriting it is a separate decision.
- Reviewed and found sound in the same audit: CI permissions (read-only, no `pull_request_target`), CORS
  allowlist, Worker security headers, the authentication of every `verify_jwt=false` function, and the
  grants on the recent SECURITY DEFINER RPCs. Leads left for later: CSP `script-src 'unsafe-inline'`;
  `error-ingest`'s best-effort rate limit resets on cold start.

## 2026-10-07 — Meetings: "Fetch from Fireflies" (not deployed)

- Found on 2026-10-07: Fireflies delivered the webhook for two 2026-10-06 meetings and got 403 (signing
  secret in Fireflies differed from `FIREFLIES_WEBHOOK_SECRET`); the secret was reset by the user. The
  Sep 28 meeting had been ingested by hand, so the webhook had never worked end to end.
- New reviewer-only action `meetings_sync` (sales-os-api, `handlers/meetings-sync.ts`) and a button on
  Meetings: lists the last 14 days (max 25) of the Fireflies account, keeps summarised ones, stores them
  through `ingest_meeting` (duplicates are no-ops), audit `meetings.synced`. A safety net for missed webhooks.

## 2026-10-06 — Board: Team performance shows the sales team as cards (released `9d3ff89`)

- At the user's request Team performance lists only salespeople with no management role
  (`board_sales_reps()`, migration `20261006110000`; the wall account cannot read roles), one roomy card
  each: initials, first name, today's completion ring and done/total, then won MTD · pipeline · overdue.

## 2026-10-06 — Daily task completion (released `9d3ff89`)

- Reps add, close and cancel tasks (`create_task`, `set_task_status`); managers assign tasks (notification
  `task_assigned`). A day's list = tasks + follow-ups + commitments due by the Riyadh day (overdue carried)
  plus what was finished that day (`day_items`). `my_day` returns the caller's list; `daily_completion`
  returns per-rep counts for managers and the display account only. Task status is now `open|done|cancelled`
  (the next-action view used `completed`); follow-ups gained `completed_at`. Migration `20261006100000`.
- My Workspace: "My tasks today" and, for managers, "Team today". Board: a "Today" column in Team performance.

## 2026-10-04 — Attendees see their meetings (released `59fb1d3`)

- **Meetings** is now in everyone's menu. Reviewers see every meeting as before; anyone else sees, read
  only, the meetings they attended — organizer or invitee by sign-in email, or owner of an approved task
  from it (`can_read_meeting`, migration `20261005100000`). Approve/dismiss stays with reviewers.

## 2026-10-04 — Deal page email drafted from the latest update (released `bab3f4e`)

- On a deal page, opening **Send email** runs `smart_followup_draft` with `recent_updates: true`:
  the deal's last activities, stage changes, latest quotation and open commitments
  (`loadDealRecentUpdates`). The subject and body are filled with the draft; a line says what it
  was based on; **Use the standard template** restores the template, which is also the fallback.
- On deals the agent is readable by the deal's people (`can_read_boq`), like the correspondence
  summary, not only the owner. Prompt `phc-ai.v5`.
- Sending is unchanged: only the Send click sends (contract test).

## 2026-10-04 — Today's email moved into My daily assistant (released `1a1e2e7`)

- At the user's request the brief is now the first section of **My daily assistant** instead of its
  own card at the top of My Workspace, in the assistant's card style (bordered card per email, deal
  name as the title, priority badge, two lines, an "Open deal" button). No behaviour change.
- The assistant's own buttons (Review proposed task, Prepare meeting, Approve and create task, Retry)
  now use the shared `Button` component instead of hand-styled `<button>`s, so the panel is one style.

## 2026-09-30 — Today's email on My Workspace (phase 4, released `4a48b2a`)

- New orchestrator agent `daily_email_brief` (sentinel entity `my_email`, id = the caller): up to 10 of
  the person's client emails since their last brief, ranked (open-deal email first), two lines each.
  Made on the first My Workspace visit of the day with the person's own session; the card first checks
  (no AI) that there is new email, so nothing new means no call at all. Private to the person.
  Released as `4a48b2a` (Worker `02b76702`); `ai-orchestrator` v43. brace-expansion override → 5.0.12.

## 2026-09-30 — Correspondence panel and AI summary on the deal page (phase 3, released `f731de7`)

- New orchestrator agent `deal_correspondence_summary` (no new function): last ≤15 emails on the deal,
  cited points (client asked / PHC owes / next step), third-person paraphrase so the output guardrail
  never sees "I sent". Run on demand from the new **Correspondence** panel, which lists the deal's
  email and flags newer mail since the summary. Migration `20261004100000` lets everyone who can read
  the deal read its summary (other agents unchanged).

## 2026-09-29 — Client email captured from Outlook and bound to deals (phase 2, released `8012af0`)

- `outlook-sync` (pg_cron every 5 min, key in Vault) reads each connected mailbox's Inbox and
  Sent Items via Graph delta; keeps only mail with a known contact or company domain; binds by
  conversation → project code → single open deal; unbound mail is linked from the account page
  (`bind_email_to_deal` → `bind_email_conversation`). Migration `20261003100000_outlook_capture.sql`.
- New clients: a contact's company email fills the company's `website_domain` (not free-mail, not
  already held), and a new contact email / company domain restarts every mailbox's 30-day round
  (`20261003110000_outlook_capture_new_clients.sql`). 43 company domains were filled from existing
  contacts' emails with the user's approval (audited as `company.website_domain_derived`).

## 2026-09-29 — Connect Outlook and send from your own mailbox (phase 1, released)

- Settings → Outlook connects a salesperson's own company mailbox (delegated Microsoft Graph,
  PKCE, refresh token in Supabase Vault). `send_email` then sends through Graph so the email is
  in the Sent folder; anyone not connected still sends through Postmark. Expired connections
  are refused with "reconnect", never rerouted.
- New `outlook-connector` function (sign-in callback), actions `outlook_connect_start`,
  `outlook_disconnect`, migration `20261002100000_outlook_connect.sql`. Released to production
  `6a4fb60` (Worker `89261543`); `sales-os-api` v71. Sends via `/me/sendMail` (Mail.Send only).

## 2026-09-29 — Meetings from Fireflies (released)

- New `meetings-inbound` Edge Function receives the signed Fireflies webhook, fetches the
  transcript, and stores the meeting and its action items (`meetings`, `meeting_action_items`).
- New **Meetings** page: reviewers name the owner of each item and approve it into a task
  (`decide_meeting_action_item`) or dismiss it with a reason. Owner is notified.
- Migration `20261001100000_fireflies_meetings.sql` applied; `meetings-inbound` v1 and
  `sales-os-api` v67 deployed; UI released to production `b48c942` (Worker `c0399944`).

## 2026-09-21 — Arabic sidebar back on the right (PR 319)

- Hotfix for the interface release: the Arabic sidebar was drawn on the left, over
  the page. Released as `274fca6` (Worker `8bcb1288`), verified live.

## 2026-09-21 — Interface audit released (PRs 315–317)

- Legible text and disabled states, Arabic-safe dates and numbers, named filters.
- One table primitive for all 17 lists, one KPI row shape, visible focus rings.
- Arabic mirroring, keyboard drag-and-drop on the project board, 12px text floor.
- 18 contract rules guard the result. Released to production `9a547d6` (Worker `8c20a1a3`).

## 2026-09-15 — Project Code follows the entering rep (released)

- PR 314: intakes are numbered with the entering rep's code (`AB-26-0015`), and the
  RFQ converted from an intake keeps that code. Migration applied; the three open
  intakes were renumbered with audit. Released to production `421697f` (Worker `48a856d0`).

## 2026-09-13 — Postmark live in test mode; send-log fix

- Postmark Server, Cloudflare DKIM/Return-Path and Supabase secrets configured;
  Send works to `@phc-sa.com` while the Postmark account awaits approval.
- PR 306: setup guide corrected — DNS is at Cloudflare; Return-Path host `pm-bounces`.
- PR 308: a sent email is logged on the deal even when a page passes a bad link
  (stakeholder id as contact); `sales-os-api` v61.

## 2026-09-13 — Outlook integration released

- Production `0aaefce` (Worker `de30c5e9`): send email from the system, client
  replies on the deal, and a private Outlook calendar link (PRs 302–304), with the
  earlier undeployed PRs 295–300 and 255.
- Supabase: four migrations; `sales-os-api` v58, new `mail-inbound` v1 and
  `calendar-feed` v1. Email features stay off until Postmark is configured.

## 2026-09-13 — Outlook integration design; audit and dependency fixes

- PR 301 (open): Outlook integration design and decision — Graph blocked on a
  GoDaddy-held Global Admin; records a live SPF/DKIM deliverability defect.
- PR 302 (open): send email from inside the system via Postmark, from your own address.
- PR 303 (open, on 302): client replies attach to the deal and count as contact.
- PR 304 (open, on 303): private Outlook calendar subscription of your own work.
- All three need Postmark/DNS/secrets setup and an approved deploy before use.
- PR 300: `js-yaml` 4.3.2 — `Dependency audit` was failing on main and blocking
  every PR (GHSA-2883-xcg3-v3hh).
- PR 298: recorded PR 284 in the handoff and changelog.
- PR 255: `@lovable.dev/mcp-js` 0.20.1 → 0.28.0, verified locally (2698 tests).
- PR 254 left open: TypeScript 7 is unsupported by typescript-eslint, lint fails.

## 2026-09-08 — Board production follow-up (PR 293)

PR 293 is deployed at `181573202587e5c43b68413c3a9981a3dd268d65`.
Worker `896d9bda-22de-46f1-a9ac-b99a8141c9d9` serves 100%, verified in the
Cloudflare dashboard; workers.dev and preview URLs are disabled. Canary
34196920338, canary readiness 34197018411 and production 34197484881 passed.
Local verify passed (2682 tests); all required PR checks passed. No data or role changes.

The authenticated production session verified matching pipeline and team totals.
Actual commercial figures are retained in private release evidence. Last-success timestamps advanced without reload at 09:40:08,
09:41:11 and 09:42:15 Riyadh. The follow-up shortens the pipeline footnote and
widens the team panel to fit Unassigned while preserving numeric header widths.
Final authenticated visual verification passed at 10:32:40 Riyadh: Unassigned
text fits (93.9px text / 111.0px available), and the pipeline footnote occupies
one line (273.8px text / 318.5px available). Totals still match. Post-production
readiness 34197658875 passed on attempt 2; attempt 1 stopped on an isolated
runner port collision before app tests. No release gates bypassed.


## 2026-09-08 — Board production release (PR 291)

Deployed `d885f47` via production run 34194643810 after passing canary/readiness.
Complete all-year pipeline, paused/unassigned totals, correct source timestamps
and movement filters, visible missing/partial inputs and last-success refresh
status are live. 2682 unit/contract checks and 76 isolated browser/role/MFA checks
passed. Authenticated metric and automatic-refresh checks subsequently passed; see PR 293 above.


## 2026-09-08 — Board consistency and refresh

Branch `fix/board-live-consistency`, base `3c15ce7`. Board reads are paginated, error-propagating and scoped to the signed-in user. All-year open pipeline includes paused/unassigned work; team and stage totals reconcile. Historical promotions no longer appear as new business, loss dates and completed follow-ups use their correct fields, and stale-activity wording matches 10 days. Canonical outcomes govern YTD comparison; weighted figures validate inputs and include all open stages. Last successful update is visible; automatic 60-second polling, focus and reconnect refresh remain independent of realtime (production publication has no tables). No database, role or commercial-record changes. Local `bun run verify` passed: typecheck, lint, 2682 tests and production build. Browser polling/error-recovery test added to isolated readiness; CI and deployment verification pending.


## 2026-09-06 — Wall board visual pass (PR 284)

Merged at `ec89d12` and deployed; production run 34037150795 passed. Verified from
the live bundle: the dark panel and its supporting code are absent from JS and CSS,
`bandClass` and both stripe rules are present, grid rows `0.9/0.85/1.78/1.02`, list
of twenty. Eleven commits, no migration.

Alternating row grounds, the dark attention panel removed, icons without badges at
five sizes, Top opportunities striped at twenty rows without the rank badge, Team
performance converted to striped scrolling rows showing every rep, lists row raised
304→361px, sales wire 1.05→1.35vw.

Rendered before shipping from a temporary unauthenticated copy of the route, which
found three defects no test caught — most notably every movement-tile label clipped
to sixteen pixels. See `docs/AI_HANDOFF.md` for the method and the two tooling
mistakes worth not repeating.

## 2026-09-07 — All-data production reconciliation verified

PR 289 is merged and deployed: `7d1b9c4cfa24ac39cccfed70ac2fea87940de9af`,
Worker `34d4f0af-eae3-4ff4-b0fa-554926251d8b` at 100%, sales-os-api v49,
migration `20260928150000`. Production run 34128900769 and post-production
readiness 34129067951 passed; canary/readiness 34128152747/34128332893 passed.
Preview URLs were disabled again. A fresh public-data backup preceded execution.

The actual signed-in commercial user reconciled 125 promoted opportunities and
archived 126 exact legacy copies. Production verifies 126 receipts by the actual
user, all before-images/legacy notes preserved, zero remaining matches between
these promotions and live legacy copies, zero open legacy flags or independent
references, and unchanged owners, companies, stages, values and quotes for all 125.
821 opportunity rows remain preserved: 695 non-archived and 126 archived. Archive
source count 679 and digest 29e67ec47426bf7676112331b156ec80 are unchanged.
The 80 new promotion records were NOT 80 net-new business deals: they overlapped
legacy imports, as did 45 earlier promotions. The correction removes SAR 214,623,668
of duplicated legacy values without changing canonical amounts.

All 679 source rows were checked:634 have exactly one live CRM match, 43 cannot be
linked automatically under complete-identity rules, and 2 map to the same unresolved
legacy pair (AH23162/ALECFITOUT, no owner/company mapping). This pair is flagged in
open duplicate group 26d86997-a66b-4fff-b8da-51a923d069d7 for commercial review.
Do not invent owners, companies, values or reopen won/lost work. The remaining 554
without historical quotation promotion are not necessarily absent from CRM.

UI verified completion and repeat-preview idempotency, Fairmont legacy follow-up
notes and both-direction record links, JIH display and active-only assignment choices.
Validation: 2674 Bun, 17 Deno, 971 full local DB checks + 2 additional behavior cases; all required
CI/security/database/role checks passed. No further application deployment is required
for this documentation-only update.


## 2026-09-07 — Legacy reconciliation (implementation; production pending)

PR 288 is deployed at 04e706c; production readiness 34126413617 passed.
Cross-checking all 679 archive rows found 125 promoted opportunities overlapping
126 legacy import copies (including 80 newly promoted records). Do not describe
554 unpromoted rows as absent from CRM: most already exist. Branch
`fix/historical-legacy-reconciliation` adds exact identity checks, caller/MFA-gated
reconciliation, preserved before-images/legacy notes, archived-copy links and atomic
future promotion protection. No correction of production duplicates has run yet.
Finish tests, merge and guarded deployment, then execute the pinned 126-copy scope
with the user's real session and verify unchanged archive/owners/amounts.



## 2026-09-07 — تفعيل جميع السنوات ونتيجة الإنتاج

PR 287 دُمج ونُشر: `ba3dd43f083d063c32d620d23c31457b8e079fd4`، Worker `c6288e11-e6c1-406b-a10d-1d4d826d398b` بمرور 100%، `sales-os-api` v48 و`import-pipeline` v37، وترحيل `20260928140000`. جاهزية الإنتاج نجحت في run 34123345922؛ Preview URLs أُعيدت مغلقة. أخذت نسخة public-data قبل الترحيل.

تم تفعيل 80 فرصة و80 عرض سعر تاريخي بواسطة جلسة `moalagab@phc-sa.com` بعد أن أصبح دوره المخوّل متاحًا؛ الوكيل لم يمنح الدور. صفر رفض، SAR 150,723,240 دون ضريبة، المالك والقيمة والروابط متطابقة. الإجمالي 125 سجلًا مفعّلًا من 679؛ بصمة المصدر قبل/بعد متساوية. الدفعة الجديدة: 69 من 2025، 3 من 2024، 8 من 2023. بقي 554 سجلًا خارج مسار التفعيل بسبب الحالة أو النواقص أو التعارضات. لا تُفعّلها بتخمينات أو تغيير حالات الفوز والخسارة.

اختبار الواجهة: عرض جميع 679، مرشح undecided =103، unparsed code =110. إعادة فحص دفعة الاستيراد التجريبية أزالت اقتراحات التكرار المتراكمة (4→2) وحافظت على skip، والمراجعة النهائية نجحت، وملخص الفشل 0 written/1 failed بقي ظاهرًا بعد التحميل. لا كتابة CRM جديدة من اختبارات الاستيراد في هذه المرحلة.

متابعة العرض في `fix/activated-opportunity-display`: إظهار تصنيف الأرشيف في تفاصيل الفرصة، وحصر خيارات الإسناد الجديدة بالنشطين مع إبقاء أسماء المالكين السابقين. جاهزية هذا الإصلاح الإضافي تُقاس بصورة مستقلة قبل نشره.

> الأحدث في الأعلى. مبني على [Keep a Changelog](https://keepachangelog.com).
> ملاحظة: السجل التاريخي الكامل في Git؛ هذا الملف يلتقط المعالم من الآن فصاعدًا.

## [Unreleased]

### 2026-09-07 — إصلاح نتائج الفحص الشامل F01–F16

- حالة الحساب وMFA مفروضان عند حدود SQL وEdge مع إبقاء قراءات التسجيل/التحقق الذاتي.
- منع التفعيل الذاتي، الموافقات المعتمدة عند الإنشاء، وتغيير شروط BAFO بعد مراجعتها.
- تحويل Lead وتثبيت الاستيراد ذريّان؛ سجلات أصل فريدة، نتائج قابلة للإعادة، وصور قبل/بعد للتراجع مع كشف التعارض.
- تفويض ملكية الدفعات والملفات، قراءة كاملة بالصفحات، CSV متعدد الأسطر، وSheetJS 0.20.3 مثبت بفحص فعلي.
- مؤشرات الإدارة ترفض البيانات الناقصة، وتصحيح فلتر MCP ومصفوفة الأدوار المشتركة.
- فحص أربع خدمات في CI، جاهزية بأدوار كاملة وMFA دون تخطي، وبوابة نشر مرتبطة بإثبات canary والجاهزية لنفس SHA.
- إصلاح كاش اعتمادات Deno المحلي وأداة اختبارات SQL التي كانت تتجاهل توقف ملف بعد بعض assertions.
- الترحيلات الثلاث والخدمات والواجهة **لم تُنشر بعد**؛ خطة الإطلاق: `docs/audit-remediation-release.md`.


### 2026-09-06 — قرص جاهزية التنبؤ يفتح سجلّاته (#283)

**مفتوح.** واجهةٌ فقط، لا مهاجرة.

القرص يسمّي المشكلة منذ أن شُحن — «581 فرصة بلا احتمالية» — **ولا يوصل إليها**، بينما كل بطاقة
رقمٍ بجواره تفتح سجلّاتها. صار شريحةً قابلة للفتح: **من الجملة إلى الفرصة في نقرتين**.

**واللافتة هي الزرّ لا القوس** — شريطٌ عرضه 16 بكسل هدفٌ رديء بالفأرة ومستحيلٌ بالإبهام، واللافتة
موجودةٌ أصلًا كجدول الرسم الوصولي.

**والقياس قبل البناء غيّر شكل العمل:** ستّة أعمدة فارغة عبر 741 فرصة، **ولكلٍّ منها كاتبٌ موصول**
(`opportunities.$id.tsx:1050` للاحتمالية، `:1023` لتاريخ الإغلاق، `crm-actions` لـ`next_action`)،
و`quotation_value` مملوء في 641. **فلا كود معطوب، ولم يُصلَح شيء** — الناقص كان المشي من الجملة
إلى العمل، وهو كلّ ما أُضيف. وهذا يصحّح ما كان في AI_HANDOFF من أن الدالّة «لا شيء يستدعيها».

**والترتيب جزءٌ من الجواب:** صفقةٌ بلا قيمة وبلا احتمالية تُبلَّغ كناقصة القيمة — إدخال احتمالية
على صفقةٍ لا قيمة لها يُبقيها خارج التوقّع، فمن يعالجها بالترتيب لا يعمل مرّتين. **والصفر احتمالية.**

### 2026-09-06 — كود المبيعات، وتوكيل الفرص اليتيمة، والاسم بجوار الرقم (#282)

**مدموج ومنشور.** مهاجرة `20260927100000` مطبَّقة ومقيسة على الإنتاج: 17/17 كودًا، صفر مكرّر، صفر مخالف للصيغة، والأربعة القائمة بلا تغيير.

**الكود قُرئ من الأربعة القائمة لا اختُرع:** `AH · FA · MA · MO` كلّها أول حرفين من الاسم الأول،
لا الأحرف الأولى من الاسمين — والتخمين كان سيُعيد تسمية ثلاثةٍ من أربعة، **وكودٌ يتغيّر ليس معرّفًا**.
والمسودّة الأولى أعطت `MO2` فرفضها قيدٌ سابق (`^[A-Z]{2,3}$`)، فصار التصادم ينمي حرفًا: `MOA`.

**وزرّ مديرة تطوير المبيعات كان يُرسم والخادم يردّ 403.** RLS يسمح، والزرّ ظاهر، والنافذة ترسل —
والفحص `canAssignOwner` مديرو تجارة فقط و`bd_manager` في `bdSalesOps`. **فكانت ترى زرًّا يفشل.**
والمنح الجديد أضيق من الزرّ: فرصةٌ **بلا مالك** يوكّلها أي مشغّل مسار؛ وذات المالك تبقى للمديرين —
**نقل صفقةٍ من مندوبٍ باسمه قرارٌ عن أشخاص، والتقاط يتيمٍ ترتيبُ بيت** (160 من 741 يتيمة).

**وتوكيل مدير المبيعات لأحد مندوبيه كان يعمل أصلًا** — قِيس ولم يُفترض، ولم يُغيَّر شيءٌ لأجله.

### 2026-09-06 — التقويم يقرأ كل تاريخ مسجَّل: ستّة عشر لا ثلاثة (#281)

**منشور `b53224d`.** المصادر الثلاثة تغطّي 19 صفًّا؛ و37 مؤرَّخًا لا يُرسم في أي مكان.
**والأثر بعد ترشيح المُغلَق: 17 ← 32 حدثًا** — صحّحتُ رقمي الأول (+37) إلى **+15**.

**وستّة من أسماء الأعمدة كانت خطأً في ذاكرتي** والمترجم لا يمسكها لأن الاستعلام يُبنى نصًّا:
`projects.name` لا `project_name` · `quote_number` · `related_opportunity_id` · `tender_name` و
`tender_stage` (ولا عمود status) · `linked_record_type`+`linked_record_id`.

### 2026-09-06 — الزناد كان يرفض المدير وحده (#278) · `fast-uri` (#279)

**منشوران.** `auth.uid()` الفارغ لا يعني مُناديًا مجهولًا بل مُناديًا داخل القاعدة —
و`anon` لا يملك `UPDATE` على `profiles` أصلًا. **فحصٌ لا يرفض إلا صاحب الحق ليس حاجزًا.**

### 2026-09-02 — اللوحة الجدارية: الصفّ السفلي كما بالصورة، وأيقونات مكوَّنة، وقرصٌ وأرضية داكنة (#275)

**مدموج في `ef46336`. النشر واقفٌ عند بوّابة الاعتماد.** واجهةٌ خالصة — ستة ملفات، لا مهاجرة.

**الصفّ السفلي طُوبق بالصورة المرجع بعد أن ادّعيتُ مطابقةً لم تكن.** قلتُ إن اللوحات الثلاث تطابق المرجع بنيويًّا، ولم تكن: خمس بطاقات مقابل ثلاث، وفقرة سرديّة مقابل رقاقات، وأرقام عارية مقابل رقاقات. صحّحتُ القول ثم الشيء.

**والبطاقة الرابعة في «المتغيّر منذ أمس» كانت خطأ قراءة لا خطأ كود:** كانت `advanced` (انتقالات المراحل) تحت **أيقونة إيقاف**، والمرجع يقول «صفقات متعثّرة». استُبدلت بعدّاد `stalled` من قائمة الانتباه.

**الأيقونات صارت مكوّنات لا رموزًا تعبيريّة.** الرمز التعبيري يحمل ألوان منصّته، فبطاقةٌ «كهرمانية» فيها رمزٌ أحمر، **والشارة الملوّنة خلفها تُصارع ما يقرّره الخطّ**. وأيقونة Lucide تأخذ `currentColor` — وهو كامل الغرض من الشارة. عشرون أيقونة، واحدة لكل رقم، مطابقة لأشكال المرجع.

**وجعلُ الخاصّية نوعًا مكوَّنًا (`LucideIcon`) هو ما جعل المدقّق يجد كل موضع لم أُبدّله** بدل ترك نصٍّ شاردٍ يُرسم حروفًا.

**وحجمٌ واحد لكل دور.** كان `0.8vw` و`0.85vw` مستعملَين معًا: **لا أحد يرى هذا الفرق، وكل قارئ يشعر به** — وهو الانحراف الذي يجعل الشبكة تبدو موضوعةً باليد. والاختبار **يثبّت المجموعة بالضبط**، لا «ثلاثة على الأكثر»، لأن الحدّ الأعلى كان سيسمح بعودته.

**وقرصٌ بدل الشريط في «نسبة تحقيق الهدف».** النسبة زاويةٌ قبل أن تكون طولًا — والقوس يقول «نحو الثلث» قبل أن يقرأ أحد الأرقام. قوسٌ واحد مرسوم مرّتين (مسار، ثم المسار نفسه مُقطَّعًا بـ`strokeDasharray`)، بلا مكتبة. **ومحدود عند 1:** قوسٌ يلتفّ متجاوزًا بدايته يُقرأ خبرًا سيّئًا، والرقم بجواره يقول 140% حين تكون 140% صحيحة.

**وشريط «يتطلّب الانتباه» صار داكنًا — ونصفُ ذلك حساب لا ذوق.** الأرضية من الصورة التي أرسلها المستخدم، **مبنيّةً تدرّجَين لا صورةً**: شاشةٌ تعمل أسابيع لا ينبغي أن تعتمد على تنزيلٍ قد يفشل في منتصف الشهر. وقيس الحبر على `#0f1a26`: `text-foreground` = **1.04:1** (غير مرئيّ إطلاقًا) و`text-muted-foreground` = **3.63** (يسقط لنصّ المتن)، والأبيض 17.56 و`white/70` 8.61. **فاللوحة وبطاقاتها وأرقامها وشاراتها وفواصلها تنقلب معًا** — الخلفية وحبرها قرارٌ واحد لا اثنان. والطبقتان البيضاوان عند 6% و4% للسبب نفسه: أفتح من ذلك تسقط الأرقام دون 4.5:1 على أرضيّتها.

**والشعار:** «Clarity, built into place.»

**والصندوق العلوي يتحرّك تلقائيًّا** — `AutoScroll`: مِرْآبٌ رأسيّ بنسختين وقفزة نصف المسار، فلا فاصل؛ والسرعة مشتقّة من الفائض لا مثبّتة، ولا تعمل أصلًا حين لا يفيض المحتوى. ويحترم `prefers-reduced-motion`.

**2618 اختبارًا خضراء.**


### 2026-09-01 — اللوحة الجدارية: بناء على مراجعة المنتج، ثم ألوان، ثم شريط أخبار

**غير مدموج بعد — على القرص فقط.**

**`board-intel.ts` · ما يحقّ للوحة أن تدّعيه.** المراجعة طلبت توقّعًا مرجّحًا وتغطية واحتمالًا وأفقًا 30/60/90. **ولا صفّ إنتاجي واحد يحمل أيًّا من مدخلاتها**: `human_win_probability` صفر من 739، و`next_action` صفر، و`next_action_due` صفر. فالوحدة تُميّز أربع حالات — `ok` و`no_data` و`not_configured` و`not_applicable` — وترفض الإجابة بتسمية الناقص. «SAR 0 مرجّح» يُقرأ «لا شيء مرشّح للإغلاق»، والحقيقة «لم يقل أحد ما احتمال أيّ شيء». حقيقتان مختلفتان، وجدارٌ لا يُسأل.

**وصُحّح افتراض المراجعة الجوهري:** ظنّت أن JIH تعني «رُسي علينا» فيجب أن يغادر المسار المفتوح. في هذا النظام يصف **وضع المقاول** لا وضعنا — فإخراجه كان سيُنقص الدفتر المفتوح معظم قيمته.

**«يتطلّب الانتباه» صفّ واحد لكل فرصة، مرتّب بالعاقبة** لا بالتاريخ: صفقة 8 مليون متأخّرة يومين قبل صفقة 100 ألف متأخّرة عشرة أيام. ومتابعتان متأخّرتان على مشروع واحد سطر واحد لا سطران.

**و«لا إجراء تالٍ» لا يُرفع علمًا حين لا يملكه أحد** — 739 صفًّا بلا إجراء ثغرة إعداد واحدة، لا 739 إخفاقًا فرديًّا؛ ورفعها يدفن كل صفقة لها مشكلة حقيقية محدّدة.

**لونان دخلا الهوية.** الصورة المرجعية تستعمل خمسة ألوان واللوحة تحمل أربعة. `--violet` و`--teal` **وُضعا داخل مدى الهوية نفسه** — إضاءة 0.55 وتشبّع 0.095–0.13، أي منتصف مدى إخوتهما — فيُقرآن فردَين من العائلة لا لونين من قالب. وقياسهما 5.07 و4.65 على السطح، و6.29 و5.94 نصًّا على تينتهما. **وامتدّ `accent-contrast.contract.test.ts` ليحرسهما، وأُثبت أنه يمسكهما** بإضعاف أحدهما عمدًا حتى سقط الاختبار باسمه.

**شريط أخبار متحرّك.** حركتان لا واحدة: الشريط يسير **عكس اتجاه القراءة** أو التقت العين بكل خبر من آخِره. والنصّ مكتوب مرّتين وكل دورة تقطع نصف المسار بالضبط، فلا فاصل ولا فراغ. والمدّة مشتقّة من طول النصّ (~11 حرفًا/ثانية) لا مثبّتة — مدّة ثابتة تجعل ثلاثة عناوين تزحف وعشرين تمرّ كالبرق.

ومحتواه من **نفس أرقام البطاقات**؛ شريط يحسب أرقامه بنفسه مصدر ثانٍ للحقيقة. ولا يطبع صفرًا ولا يخترع قيمة ولا يفرغ: شريط أبيض على جدار يُقرأ «الشاشة معطّلة»، فيقول «لا مستجدّات في هذه الجولة».

## 2026-09-02 — تسعة PRs من قائمة المستخدم

**رفع الملفات لم يعمل يومًا منذ 23 أغسطس** — صفر رفعة ناجحة. السبب أنّ سياسة القراءة تُطبَّق على السطر الذي يعيده `INSERT … RETURNING`، وهي تبحث عنه في الجدول نفسه قبل أن يدخل اللقطة.

**والبحث في صفحة الفرص كان يبتلع الحروف**: الحقل مربوط بحالة الموجّه و`navigate` غير متزامن، فيُعاد رسمه بالقيمة القديمة بين ضغطة وأخرى.

**وأرقام «جودة البيانات» ثابتة** لأنها تُغذَّى من مَشهدٍ عن الأرشيف كلّه — **وهي نفسها أزرار التصفية**.

**ونموذج الإدخال** نال حفظ مسودّة (لشخص لا لمتصفّح، ومُعلَنًا لا صامتًا)، و`+٩٦٦` كبادئة لا قفص، وخمسة حقول إلزامية (**والبريد ليس منها عمدًا**)، وقوائم تطابق العمل مع «أخرى» لكلٍّ عمودها، وإكمالًا تلقائيًّا **بطيَّين لا واحد**: كريمٌ للترتيب، وحافظُ الطول للتمييز.

**وصورة الموقع ترتفع أصغر بثلاثة عشر ضعفًا** — 9,818 KB ← 753 KB. والبصمة كانت بريئة: 23ms لـ25 ميجابايت.

**وخمس مرّات كانت أداتي معطوبة والإنتاج سليمًا** — بحثٌ عن أسماء دوالّ يمحوها التصغير، وعن حزم في مسار خاطئ، ونصٌّ مقتطع عند 74 حرفًا، ومطابقة تامّة تفوّت `SBG`، وفرضية أن النافذة تسبق الترشيح.

---

## 2026-09-02 — رفع الملفات لم يعمل يومًا

بلاغ من مستخدمة: «لا أستطيع إرفاق ملف». القياس قال إنّ العطل أوسع — **صفر رفعة ناجحة منذ إطلاق سجلّ المستندات في 23 أغسطس**، وثلاثة صفوف قديمة من الترحيل فقط.

**وسياسة الإدراج لم تكن السبب.** جُرِّبت على الإنتاج بهويّة المُبلِّغة داخل معاملة تراجعت: تجتاز كل شروطها، والإدراج المجرّد ينجح. الذي يفشل `INSERT … RETURNING` — وPostgres يطبّق سياسة القراءة على السطر الذي يعيده الإدراج، وتلك السياسة تبحث عن السطر في `documents` نفسه وهو ليس في لقطة الجملة بعد.

الإصلاح ذكرُ حقّ المُرفِع على أعمدة السطر بلا قراءة للجدول — **لا صلاحية جديدة**: من يقبله هذا الفرع كانت الدالّة تقبله بعد لحظة.

**وثلاثة عيوب أخرى ظهرت أثناء الإصلاح:**

· **لا `GRANT` في أي مهاجرة.** الإنتاج يعمل بصلاحيات Supabase الافتراضية التي لا يذكرها المستودع، فأي بيئة جديدة معطوبة. ظهر في pgTAP برسالة `permission denied` — رسالة مختلفة كانت ستُقرأ خطأً كنفس عيب RLS.

· **`t()` يعيد المفتاح حين يجهل النصّ**، فرأى المستخدم `doc_err_` ملصوقًا برسالة Postgres خام.

· **تدقيق التبعيات يفشل على `main`** — تحذيرا `browserslist` نُشرا 1 سبتمبر. و`bun update` وحده ترك نسخة متداخلة قديمة؛ العلاج `override`.

**واختباري كان خاطئًا مرّتين:** بريد `@test.local` رفضه محفّز التسجيل، ثم كتبت الإدراج والرابط جملةً واحدة بـCTE — **والعميل يرسل جملتين**، وبينهما يصير السطر مرئيًّا.

**2462 اختبارًا · صفر خطأ typecheck · البناء ينجح.**

---

**رقاقات تُقرأ من بعيد.** الصناديق التسعة في الصفّ السفلي كانت ثلاثة تصاميم: ارتفاعات 85 و117، وصفوف تبدأ عند 867 و883 و893 لأن كل لوحة كدّست ما لديها فوق الرقاقات. صارت تمرّ كلّها من `ChipRow` و`Chip` — خانة ترويسة ثابتة، وصفّ ثابت الارتفاع، ورقم يسارًا ونصّ يمينًا.

**والاتّجاه ليس تفصيلًا:** `flex-row` في RTL يضع الابن الأول على حافّة القراءة أي اليمين، فنفس الترميز الذي يقرأ صحيحًا بالإنجليزية وضع كل رقم على الجانب الخطأ. العكس في العربية وحدها يثبّته يسارًا في اللغتين.

**والعمودان مقيسان:** أعرض رقم 60.0px وأعرض نصّ 89.9px في 156.2px متاحة. وثلاثة وسوم قُصّرت لأن القياس طالب: «مفتوحة > سنة» و«Follow-ups late» و«Open 1 year+» — والعيبان الإنجليزيّان لم يظهرا إلا بتبديل اللغة.

**وعيوب صامتة كشفها القياس:**

· **`text-amber-deep` غير معرَّف** — في سبعة مواضع، تُرسم كلّها أسود `oklch(0.2 0.01 253)`. Tailwind لا يحذّر: صنف مجهول لا يُخرج شيئًا فيرث النصّ لون المقدّمة. عُرّف `--amber-on-tint` عند 0.50 (قياسه 5.65)، **وحارس جديد يفحص أن كل صنف `text-*` و`bg-*` يقابله رمز معرَّف**.

· **`TONE` كان `Record<string, …>`** فوسّع `keyof` إلى `string`، فمرّ `tone="destructive"` (والمفتاح `danger`) من المدقّق نظيفًا وأسقط اللوحة كاملةً وقت التشغيل. حذف التعليق النوعيّ يعيد الاتّحاد الحقيقي.

· **الشريط كان يكتب «فوز هذا الأسبوع»** ونافذته يوم واحد.

· **«+88 فرص جديدة» فوق «بلا حركة»** — عدّ صحيح فوق تعليق كاذب. أُضيف `newValue` إلى `movement` فصارت تقول 138.4 مليون.

· **مسار المبيعات يفيض 68px** عند 1920×1080 ومرحلتان تُرسمان خارج البطاقة. صفوف تتقاسم الارتفاع بدل جدول يتمدّد. و«أهمّ الفرص» كانت تفيض 12px بنفس السبب.

**2459 اختبارًا · صفر خطأ typecheck · البناء ينجح.**

### 2026-08-31 — الشاشة الجدارية، وأداء القوائم بعد الاستيراد

**#257 · `/board`** — شاشة مكتب تعمل بلا مراقبة أسابيع. تعترف حين تتوقّف عن المعرفة: بعد دورتين فائتتين «بطيء»، وبعد أربع تخفت وتقول إن الأرقام قديمة. والاستطلاع يستمرّ في تبويب خامل — React Query يوقفه افتراضيًّا، وهو عيب على جدار لا مستخدم فيه يعود فيوقظه.

**#259 · `bd_manager` يقرأ الأهداف** — قراءةً فقط. لم يُضَف الدور إلى `is_commercial_manager` لأنها تحكم **كتابة قرارات الموافقة** أيضًا، وسلسلة BAFO موجودة لمنع أي دور واحد من ذلك.

**#260 · تنافذ القوائم** — الفرص 739 والحسابات 248 وجهات الاتصال 137. من ~22,000 عقدة DOM إلى ~1,500، **مع إعلان ما لم يُعرض**: قائمة تخفي بلا إعلان تكذب بالإغفال.

**#256 · `reference_projects.extra_data`** — الجدول الوحيد الذي بقي بلا مكان لتسجيل مصدر صفوفه.

### 2026-08-31 — استيراد سجلّ المبيعات 2022–2026، ومهاجرة عمود واحد

**السكربتات خارج المستودع** (scratchpad الجلسة): بيانات إنتاج تُشغَّل يدويًّا بمفتاح المستخدم،
لا كودًا يُدمج. المهاجرة وحدها داخل المستودع.

#### Added
- **مهاجرة `20260918100000_reference_projects_extra_data.sql`** — `reference_projects` كان
  الجدول الوحيد بلا `extra_data` (ولا `source` ولا `notes`)، فلا مكان لتسجيل مصدر أي صفّ.
  مهاجرة `20260727140000` عدّدت سبعة جداول ونسيته لأن شيئًا لم يكن يُستورد إليه وقتها.
  إضافية ومتكرّرة الأمان: العمود وفهرس GIN، ولا سياسة تُمسّ.
- **سكربتا استيراد لـ937 صفًّا** من `PHC Quotation List - JULY 2026.xlsx` (وهو في الحقيقة
  سجلّ 2022–2026 في عشر أوراق): 690 فرصة · 5 أهداف سنوية · 65 شركة · 133 جهة اتصال ·
  45 مشروعًا مرجعيًّا · 4 فرص محتملة. كل صفّ يحمل مصدره في `extra_data` فكل ترجمة قابلة للردّ.

#### Fixed
- **مضاعفة الشرطة المائلة في اقتباس SQL** — `standard_conforming_strings = on` يجعلها حرفًا
  عاديًّا، فكانت كل هروب JSON تصل مضاعفة في **259 موضعًا** وتُسقط التحويل إلى `jsonb`.
- **ورقة مرجعية بجدولين مختلفَي ترتيب الأعمدة** — ترويسة ثانية في الصفّ 40 بلا عمود قيمة.
  القراءة بترتيب واحد كانت ستكتب اسم المدينة مكان القيمة في 25 مشروعًا.
- **دمج 12 مشروعًا مذكورًا في الجدولين** (57 ← 45). `NOT EXISTS` يقيس على حالة الجدول قبل
  الجملة، فلا يمنع تكرارًا داخل نفس الإدراج — وهو فخّ في نظام لا يسمح بالحذف الصلب.

#### Security
- **ورقة `VENDOR PORTALS` مستبعدة** من الاستيراد كلّه: فيها عمود `PASSWORD` نصّي صريح في
  مصنّف يُشارَك برابط. لم تُطبع ولم تُنقل.

#### Notes
- **لوحة العرض الجدارية نوقشت ولم تُبنَ.** حساب `sales_manager` لا يصلح لها: عضو في
  `MFA_REQUIRED_ROLES` وفي نطاق الخروج بالخمول (30 دقيقة)، وشاشة جدارية خاملة بحكم تعريفها.
  و`viewer` له قراءة كاملة فيكشف الجدار سجلّات لا مجاميع.
- **التحصيل غير موجود في النظام:** لا فواتير ولا دفعات ولا ذمم. `payment_terms` نصّ حرّ لا مبلغ.

### 2026-08-30 — دليل تشغيل للفريق باللغتين، بقياس A4 (خارج المستودع)

**منشور كـArtifact، لا كودًا.** `https://claude.ai/code/artifact/f24a14c8-6377-408d-8dba-efdb2492e0a2`

#### Added
- **أحد عشر لوحًا A4** يشرحان النظام من أول دخول إلى تسليم المشروع: النموذج الذهني، الأدوار، الدخول، سير العمل، الإدخال والمراجعة، سلّم المراحل، البوابات وسلسلة BAFO، قراءة الأرقام، الروتين اليومي، والقواعد. الألوان والخط مقيسان من الإنتاج لا مُخترَعان.
- **اتجاه عربي كامل (RTL)** مع بقاء الإنجليزية `ltr` في مواضعها. الاتجاه ضُبط مرة واحدة على `body` وحلّ التخطيط نفسه، لأن القواعد كانت منطقية لا فيزيائية.

#### Fixed
- **`linear-gradient(to right)` ← `to left`** — التدرّج لا ينعكس مع الاتجاه، فكان سلّم المراحل سيبدأ بـRFQ حيث تنتهي القراءة.
- **١١ سهمًا `→` ← `←`** — السهم ليس محرفًا انعكاسيًا في يونيكود، فلا يقلبه bidi.
- **١٤١ جزءًا إنجليزيًا نال `direction: ltr; unicode-bidi: isolate`** — بدونها تلتفّ العلامات المحايدة عند حدود المقاطع فيُقرأ `INT-2026-0001` من الطرف الخطأ.

#### Added (دفعة ثانية — الاكتمال)
- **من ١١ لوحًا إلى ٢١.** ستّ فجوات تغطية مقابل `docs/USER_GUIDE.md` أُغلقت بألواح جديدة: الترسية والتسليم (§5.8) · مسار المناقصات والتحويل وقاعدة ٩٠ يومًا (§6) · خريطة الصفحات و`⌘K` (§7) · الإجراءات مقابل الإشعارات (§7b) · ما يُحتسب مبيعًا (§7a) · القيود الحالية (§10).
- **شعار PHC على كل صفحة.** المصدر لون مسطّح `rgb(240,240,240)` على شفافية — نسخة الخلفيات الداكنة، غير مرئية على ورق. أُعيد تلوينه إلى `--ink` عبر قناة الشفافية نفسها، فالحروف هي الأصل.
- **صنف `.sub-en`** — سطر إنجليزي تحت تسمية عربية ضيّقة. غطّى **٩٨ عنصرًا** كانت عربية فقط: شروط دخول المراحل العشرة، وتسميات المسارين وقيمهما، وخلايا ثلاثة جداول.

#### Fixed (دفعة ثانية)
- 🔴 **أربعة ألواح كانت تتجاوز A4 في مستند بيعُه أنه A4** — الأدوار ٣٧١مم، الإدخال ٣٦٩، الأرقام ٣٣٧، القواعد ٣٠٨ مقابل ٢٩٧. لوح الأدوار لم يُضف إليه شيء، **أي أن العيب سبق الجلسة وبقي لأن العرض قِيس والارتفاع لم يُقس قط**. حُلّت بسبعة انقسامات، وأُعيد ترقيم ٢٠ قسمًا وتذييلًا وصفحة **برمجيًا**.
- **«أحمد زيد» ← «أحمد زائد»** (الإنجليزية `Ahmed Zaid` نقحرة صحيحة، فتُركت).

#### Notes
- **أربعة أخطاء كانت في أدوات القياس لا في المنتج**، وكلها بدت كعيوب: خادم بلا `charset` أعاد الترميز مفكوكًا؛ وشرط فحص عدّ فاصلَي `·` أسهمًا؛ وفحص إنتاج بحث عن `--brand-mark` وهو صنف لا متغيّر؛ و`\ben\b` طابق `en-name` فأنتج ١٨ فجوة لغوية وهمية. **لا تقبل نتيجة فحص قبل معرفة ما يقيسه حرفيًا.**
- **والعيب الحقيقي الوحيد (تجاوز A4) لم يظهر لأي من تلك الفحوص** — ظهر حين قِيس البعد الذي لم يُقس. الفحص الذي لم يُكتب لا يفشل، ولا يعني ذلك أن ما يقيسه سليم.

### 2026-08-30 — اللون في البطاقات، وشارة تغيّر تقول «لا أعرف» (PR #253 → `572af8d`)

**منشور ومُتحقَّق منه حيًّا** — `--won-on-tint:oklch(52% .13 155)` و`--destructive-on-tint:oklch(54% .19 25)` حرفيًا في الـCSS المنشور.

#### Added
- **لكنة لونية للبطاقات** (`money`/`won`/`count`/`risk`) وشريط 3px على حافة البداية، ودونات، وشارة فرق شهرية.
- **`--won-on-tint` و`--destructive-on-tint`** — رمزا نصّ أغمق.

#### Fixed
- 🔴 **`--won` و`--destructive` يعبران 3:1 كتعبئة ويسقطان كنصّ على تينت من لونهما** (3.40 و3.91 مقابل 4.5 المطلوبة). بديا سليمين ولم يكونا. **الحلّ رمز نصّ أغمق لا تينت أفتح** — شارة تذوب في البطاقة ليست شارة.
- 🔴 **اختبار التباين الذي «أثبت» السلامة كان يمزج في فضاء الإضاءة** وأعاد 9.1:1 لحالة قاسها المتصفح 3.40. **التركيب يحدث في sRGB**، فأي نموذج يمزج في مكان آخر لا يصف ما يراه القارئ.
- **شارة الفرق لا تُرسَم بلا مقارنة حقيقية**، و`goodDirection` إلزامي — **الصعود ليس خيرًا بالضرورة**: فرص أكثر مرحَّب بها، وخسائر أكثر ليست كذلك.

### 2026-08-30 — قوس وسطر جديد مرّا من حارسٍ كتبتُه أنا (PR #252 → `e53bd4b`)

**منشور ومُتحقَّق منه حيًّا.**

#### Fixed
- 🔴 **ثغرة رابعة على التوالي في حدود الأنماط التي أكتبها**: `[\w.]*` لا يعبر سطرًا جديدًا ولا قوسًا، فمرّت سلسلة نداء موزّعة على سطرين. **وهذه شُحنت إلى الإنتاج فعلًا** — اكتُشفت بمسح الحزم المنشورة لا بقراءة المستودع، وأُثبت إصلاحها بإعادة إدخال العيب عمدًا ومشاهدة الاختبار يسمّي الملف.

### 2026-08-30 — قيمة الصفقة: قاعدة واحدة في مكان واحد (PR #251 → `396ceb4`)

**منشور ومُتحقَّق منه حيًّا.**

#### Fixed
- 🔴 **التطبيق كان يجيب «كم تساوي هذه الصفقة» بخمس طرق مختلفة** عبر 13 موضعًا، بينما `opportunityValue()` مُصدَّرة ولا يستخدمها أيٌّ منها:

  | الصيغة | المواضع | الخطأ |
  |---|---|---|
  | `contract ?? quotation ?? estimated ?? 0` | team-dashboard · sales-ai | الترتيب صحيح، لكن `?? 0` يطمس المجهول |
  | `contract ?? estimated ?? 0` | award-queue ×2 · my-workspace | **يتخطّى عرض السعر** |
  | `quotation ?? estimated ?? 0` | targets-metrics | **يتخطّى العقد** — واسمها `opportunityValue` تُظلّل الحقيقية |
  | `estimated ?? 0` | RfqJihPanel ×2 · projects · accounts · my-workspace ×3 | **يتخطّى الاثنين** |

  ليس فرق تقريب: صفقة بعقد موقّع قيمته 14 مليون بلا تقدير كانت تُحسب **صفرًا** في مساحة العمل وبكامل قيمتها في مركز القيادة — لوحتان، إجماليان، نفس الدفتر، ولا شيء على أي شاشة يقول إنهما تختلفان.

- 🔴 **`targets-metrics` لم يكن ممكنًا أن يكون صحيحًا أصلًا**: نوع الصف لا يحوي `contract_value` والاستعلام لا يجلبه. فـ`wonValue` — الرقم الذي تُقاس عليه نسبة تحقيق المندوب — كان يُحسب من عروض الأسعار **ومُنقَّصًا لكل صفقة بلغت مرحلة العقد**. أُضيف العمود إلى النوع وإلى الاستعلام.
- **`stage-canonical` كان يحمل نسخته الخاصة** لأن `sales-kpis` يستورد منه، فالقاعدة لم تكن قابلة للاستيراد بلا دور دائري — **وقاعدة لا تُستورَد تُنسَخ، والمنسوخة تنحرف**. نزلت إلى `src/lib/opportunity-value.ts` تحت الاثنين، و`sales-kpis` يُعيد تصديرها فلا استيراد قائم يتغيّر.
- **وثلاثة مواضع منها كتبتُها أنا** في تمديد مركز القيادة قبل ساعات — أي أن الصيغة السادسة وُلدت أثناء إصلاح الخامسة.

#### Added
- **`sumOpportunityValue`** يعيد `{ total, valued, unvalued }`. الجمع بـ`?? 0` يطوي «مجهول» داخل «صفر» فيبدو الإجمالي كاملًا وهو ليس كذلك؛ الآن يستطيع المستدعي أن يقول كم صفًّا لم يستطع ضمّه.
- **`opportunity-value-single-source.contract.test.ts`** — يمنع تسلسل الأعمدة يدويًا، ويمنع تعريف دالة ثانية بالاسم القانوني، ويؤكد أن النوع والاستعلام يريان كل عمود تقرؤه القاعدة.

#### Note
**الحزمة كلها كانت خضراء طوال هذا.** لا اختبار واحد يغطّي التباعد — ولهذا نجا. المواضع التي تحتاج احتياطيًا أوسع (`estimated_value_min` للتقييم وللقمع) تكتبه **عند نداءها** لا داخل القاعدة: تعريف واحد للقيمة، واستثناء واحد مرئي.


### 2026-08-30 — لوحة القيادة تتصدّر بالإجمالي وتركيبه، لا بخمس عشرة غيابًا (PR #250 → `31b0fa3`)

**منشور ومُتحقَّق منه حيًّا** — `--stage-1` و`--stage-7` في الـCSS المنشور.

#### Changed
- 🔴 **الصفحة كانت تفتح بجدار من الغياب.** العدّ من الإنتاج: **19 بطاقة مؤشر فوق الطيّة، 15 منها «لا بيانات» أو «يحتاج إعدادًا»**، و`63,407,478` مكرّرًا حرفيًا في صفّين، **والرسوم السبعة الموجودة أصلًا كلها تحتها**. الطلب كان «أضف رسومًا» — والرسوم كانت موجودة ومدفونة.
- **`PipelineComposition`**: الإجمالي يتصدّر بشريط تركيب ومفتاح. **اللون يشفّر حدًّا قائمًا في العمل** — رمادي قيد العمل، كهرماني ملتزَم به وقابل للخسارة — وهو نفس الحدّ الذي يفصله المحرّك في كل حساب. لا دائرة نسب: سبع شرائح تتجاوز حدّ قراءتها، وطول القوس أضعف مقارنة تجريها العين.
- **`KpiGroup`**: المؤشرات بلا رقم تُطوى في سطر يُفتح ليسمّيها مجمَّعة **بالسبب** ويعطي الحلّ مرّة لا خمسًا. **لا شيء يُحذف** — قاعدة «الشرطة والصفر حقيقتان مختلفتان» محفوظة كاملة.
- **توحيد التدرّج** مع رسم المراحل الأسفل: كانت المرحلة الواحدة بلونين في صورتين لنفس البيانات.

#### Fixed
- 🔴 **ادّعاء تباين كاذب في تعليقي أنا**: التدرّج الأول قال إن السبع تبلغ 3:1؛ ثلاث لم تبلغ (2.67 · 2.19 · 2.96). الفحص المُخطئ كان يقرأ `getComputedStyle` — تعيد مكوّنات oklch الخام، فقراءتها كـRGB تعطي **8.68:1 لكل نبرة رمادية متطابقة**. القياس الصحيح عبر canvas، والتدرّج أُعيد بناؤه: 3.11 · 4.67 · 7.44 · 12.74 · 3.16 · 4.05 · 5.46.
- **النِسَب على الشريط مستحيلة أصلًا**: لا لون نصّ واحد يبلغ 4.5:1 على سبع تعبئات كلها ≥3:1 (النبرة 2 تسقط أمام الأبيض 3.95 **وأمام الأسود** 4.19). نُقلت إلى المفتاح.
- **مرحلة فيها 137,000 ر.س. كانت تُعرض «0%»** — صارت عشرية. لا `<1%`: `<` منعكس فيُعرض `1%>` في RTL.

#### Note on method
**ثلاثة اختبارات تقرأ المصدر سقطت اليوم على تعليق لا على كود.** الإصلاح المشروح جيدًا يقتبس ما أزاله، فكلما تحسّن الشرح زاد احتمال كسر grep ساذج — والإصلاح البديهي معكوس. `src/lib/source-under-test.ts` يحمل `stripComments` والحالات الثلاث.


### 2026-08-27 — تهدئة الواجهة، وإغلاق #418 (PRs #247 و#248 → `96c71c3`)

**منشور ومُتحقَّق منه حيًّا.**

#### Fixed
- 🔴 **React #418 أُغلق.** أي مسار محمي يُفتح بجلسة منتهية كان يجعل React يرمي الصفحة ويعيد بناءها. السبب بنصّ React: `beforeLoad` كان **يرمي** `redirect(...)` فيبدّل مطابقة المسار **أثناء** hydration تحت حدّ Suspense أرسله الخادم. القرار صار يُعاد كبيانات، والتنقّل في `useEffect`. **مُثبَت على الإنتاج: سبعة مسارات محمية، صفر أخطاء console.**
  - محاولتان فشلتا وقيستا قبل الوصول للسبب، ومسجَّلتان في الكود: `ssr:false` على `/auth`، وتأجيل محتواها حتى التثبيت. **الدرس: المحتوى المختلف داخل حدّ `ssr:false` مقبول؛ تبديل المطابقة تحته ليس كذلك.**
- 🔴 **`uppercase` كان لا يفعل شيئًا في نصف التطبيق.** العربية بلا حروف كبيرة، فالتحويل كان يطبّق **التباعد وحده** — وهو يفكّ وصل الحروف. وُجد **حيًّا على شاشة الدخول**: سطران من ثلاثة كانا تعليقين يبدّلان اللغة. **مقيس على الإنتاج بعد الإصلاح:** `بي إتش سي · مركز القيادة` عند `0.24px` بلا تحويل، و`PHC` وحدها تحتفظ بـ`1.68px` و`uppercase`.
- **سطور التركيز كانت مبعثرة الاتجاه** — نصّ لاتيني في فقرة عربية بلا عزل، فتُهاجر الشرطة إلى الرأس. `<bdi>` يوقف تخمين المتصفّح.

#### Changed
- **155 موضعًا كانت تكتب وسمًا صغيرًا يدويًا** بـ**ثماني** قيم تباعد لنفس الوظيفة، بينما `section-label` موجود ومُهمَل. واحدة الآن، محروسة باختبار.
- **الموجز التنفيذي:** أربع بطاقات بحدود بدل أعمدة بلا حدود · سطران ثم «عرض المزيد (n)» · الأرقام بولد · علامة على أسطر الذكاء الاصطناعي فقط ومفتاح واحد أسفل اللوحة بدل شارة على كل سطر.
- **قيمة KPI غائبة** كانت تُرسم `—` بحجم 40px — شريط أسود أثقل من أكبر رقم حقيقي. صارت أهدأ ما في البطاقة.
- **`attention` و`warning`** كانتا متطابقتين بصريًا؛ صارتا تختلفان بالنوع (إطار مقابل ملء) بنفس اللون.
- **لم يتغيّر لون واحد.**


### 2026-08-27 — أرقام لاتينية في العربية، وتقويم لا ينحرف (PR #245 → `3dd0621`)

**منشور ومُتحقَّق منه حيًّا على `agent.phc-sa.com`.**

#### Changed
- 🔴 **الشاشات العربية كانت تعرض أرقامًا عربية-هندية**، لأن `ar-SA` كذلك: SAR 63,407,478 تصل القارئ ٦٣٬٤٠٧٬٤٧٨. طباعةً عربية صحيحة، وخطأ لهذا العمل — كل مستند يُقارَن به الرقم (ERP، عرض مورّد، كشف بنكي، بند BOQ) مكتوب بأرقام لاتينية، فيضطر القارئ للترجمة قبل المقارنة. **رقم لا يُقارَن بنظرة رقمٌ لا يُدقَّق.**
- 🔴 **التقويم — وهذا النصف الأخطر.** `ar-SA` لا يثبّت تقويمًا بل يأخذ افتراض ICU، **والبنى تختلف**: Chrome وNode يعطيان `gregory`، وBun يعطي `islamic-umalqura` (١٤ ربيع الأول ١٤٤٨ هـ لنفس اليوم). **والتطبيق يعرض من الخادم** — فتاريخ يُنسَّق على الـWorker ويُعاد تنسيقه في المتصفح مُترَك لبنيتَي ICU مستقلّتين: اختلاف hydration في أحسن الأحوال، ومستخدم عربي يقرأ تاريخًا هجريًا لسجلٍّ موعده ميلادي في أسوئها. `-ca-gregory` يزيل الصنف، واختبار يؤكد أن اللغتين تسمّيان اليوم ذاته.
- **وسم واحد، دالة واحدة، 19 موضعًا** — `localeFor(lang)`، وجانبها العربي غير قابل للتجاوز قصدًا.

#### Fixed
- رقمان عربيان-هنديان **مكتوبان يدويًا** في نصوص (`"إغلاق خلال ٣٠ يومًا"`) — لا يراهما أي مُنسِّق.
- خمسة نداءات `toLocaleString()` **بلا لغة**، تتبع نظام تشغيل القارئ: نفس البناء يعرض أرقامًا لاتينية على حاسوب وعربية-هندية على آخر.
- `fmtTime(iso, lang: string)` كان يقبل أي نص كلغة.

#### Discovered (لم يُصلَح — وليس من هذا العمل)
- ⚠️ **React #418 على الإنتاج**: أي مسار محمي يُفتح بجلسة منتهية يُنتج عدم تطابق hydration. الصفحة تعمل وتستجيب. **دليل أنه سابق:** الفرق لم يمسّ `__root.tsx` ولا الموجّه ولا الحارس، وناتج الخادم لتلك المسارات خالٍ من أي نص أو رقم — فلا شيء ليختلف عليه.

#### Note on method
محاولة تبديل أولى فشلت وسُجّلت: نمط يطابق `ar ? "ar" : "en"` في أي موضع أصاب `WEEKDAYS[…]` و`FLAG_LABEL[…][…]` — **مفاتيح كائنات لا لغات**. تراجعتُ وأعدتُ التبديل على الوسيط الأول لنداء تنسيق فقط. واختبار الحراسة يتجاهل ما مرّ عبر `localeFor`، فلا يُسكَت بلفّ النداء بدل إصلاحه.


### 2026-08-27 — حارس الجمع، واللينت الذي كان يحرس البوابة الخطأ (PR #243 → `a842477`)

**منشور ومُتحقَّق منه حيًّا.**

#### Fixed
- 🔴 **جمعٌ واحد كان يُبطل حارس الأفعال الممنوعة بالكامل.** القياس قبل الإصلاح: **14 من 14 فعلًا قانونيًا تتسرّب**. `send_emails to every client` يمرّ من الحارس الذي يرفض `send_email`. السبب هو نفسه الذي أُعيدت كتابة الحارس لإصلاحه، طبقة واحدة للخارج: `\b` يعدّ `s` حرف كلمة، فيفشل `\bsend_email\b` على الجمع تمامًا كما فشل `\bsend\b` على `send_email`. **هذه ثالث مرة يلدغ فيها نفس نمط الحدّ.** مُثبَت حيًّا: `RegExp(\`\\b${e}s?\\b\`,\`i\`)` موجود حرفيًا في `command-center-BjnAMopH.js` على الإنتاج.
- **مقايضة محسومة بوعي:** كان `Review the change_owners spreadsheet column` مثالًا *مسموحًا*، والسماح به هو ما مرّر `send_emails`. أُخذ الإفراط في المطابقة، بقاعدة الوحدة نفسها: توصية مرفوضة تكلّف اقتراحًا، ومقبولة تكلّف حدًّا حوكميًا. المقايضة مكتوبة في الاختبار لئلا تُعكس بصمت.

#### Changed
- **اللينت انتقل من بوابة النشر إلى CI.** التوصيف الأول («CI لا يشغّل اللينت») كان ناقصًا: `bun run verify` داخل `deploy-cloudflare.yml` **يشغّله فعلًا** — ولهذا **سقط نشر الإنتاج على `abd9bba`** بخمسة أخطاء لينت في ملف أنشأه PR #241. الفحص لم يكن غائبًا، بل **في آخر لحظة ممكنة**: بعد الدمج، يمنع نشرًا بدل أن يمنع دمجًا. صار يعمل في CI أيضًا — الأخطاء تُسقط البناء، والتحذيرات الـ121 لا تُسقطه، فيبدأ الخط بالصمود اليوم لا بعد تنظيف قد لا يُجدوَل.
- الأخطاء الخمسة نفسها مطابقة سلوكيًا (`[.\-]` → `[.-]`)، و47 اختبار المحلّل تمرّ قبلها وبعدها دون تغيير. **وهذا سبب نجاتها** — ما كان لها أن تكسر شيئًا.

### 2026-08-27 — إصلاح جهات الاتصال من المنبع، ونظام خط ولون للواجهة (PR #241 → `abd9bba`)

**منشور** على `a842477` مع PR #242 و#243. لا migration في هذا العمل إطلاقًا.

**النشر الثاني الذي لا يُنسى:** `import-pipeline` **v33 → v34** (2026-08-27 09:12 UTC) — منفصل تمامًا عن نشر الواجهة. بدونه كانت الوقاية كودًا لا سلوكًا.

#### Fixed
- 🔴 **جهات الاتصال كانت تُعرض فارغة لأن الاستيراد كتب أربعة حقول في عمود واحد.** الاسم والمسمّى والهاتف والبريد ملتصقة في `name`، فتبدو بقية الأعمدة خالية. المحلّل الآن **مصدر واحد** (`supabase/functions/_shared/contact-repair.ts`) يستورده الـEdge Function والواجهة معًا، فلا يمكن للقواعد أن تنحرف بينهما. **33 جهة: 26 نظيفة، و11 بريدًا كان يرتدّ أُصلح.** بقيت **10 أسماء** تحتاج قرار إنسان في `/contacts/repair` — الأداة تقترح ولا تقرّر.
- 🔴 **الوقاية عند المنبع**: `normalizeContactPayload` تفصل الحقول **قبل** كتابة الصف، ولا تكتب فوق عمود ملأه التعيين، ولا تعيد كتابة `name` إلا عند ثقة عالية. **منشورة** — `import-pipeline` v34.
- **اختبار التكرارية كشف قاعدة تقطع أكثر من اللازم**: `Nestor.Mindoro@ihg.com` كانت تصير `Mindoro@ihg.com`. القاعدة صارت تشترط أن يلي الرمزَ حرفٌ (أي أن الضجيج **ملتصق**)، فالفاصل يعني أن ما قبله اسم الشخص نفسه.
- **الجدول لا يتمدد أفقيًا**: 10 أعمدة → 6 بعرض ثابت. القياس لكل خلية أظهر أن عمود الإجراءات به 176px لأزرار تحتاج 214 — لا الأسماء الطويلة كما بدا أولًا.

#### Added
- **`/calendar`** — كل ما له تاريخ على شبكة واحدة: المتابعات، ومواعيد ردّ عروض الأسعار، والإجراءات التالية. المحرّك (`src/lib/calendar.ts`) **نقي**: لا يقرأ ساعة ولا يملك عميل قاعدة بيانات (كلاهما مُختبَر). **ما لا تاريخ له لا يظهر** بدل أن يوضع على تاريخ مُخمَّن.
- **`Callout` / `ToneCard`** — خمس دلالات بشدة واحدة لكل دور. القياس قبلها: **126 صندوق تنبيه في 42 ملفًا**، نفس المعنى بأربع شدّات مختلفة، فلا يستطيع القارئ تعلّم ما يعنيه اللون.
- **حذف جهة اتصال** عبر نفس قائمة دورة الحياة المدعومة بالموافقات.

#### Changed
- **خط Lama Sans** لكامل الواجهة، وأرضية مقياس الطباعة رُفعت (`--text-2xs` صارت `0.75rem`) — القياسات المكتوبة بالبكسل كانت تتجاوز `--font-scale` فلا يفعل تكبير الخط شيئًا.

#### Removed
- **`fonttools`** — أداة فحص استُعملت مرة واحدة، جرّت `node-gyp → request → form-data` و`semver`: **14 تحذيرًا أمنيًا منها 2 حرجان**. بوابة `Dependency audit` أسقطت الـPR عليها، وهي كانت مُحقّة.

#### Docs
- 🔴 **دليل المستخدم كان يكذب على قارئه.** PR #241 غيّر تدفق المستخدم ولم يُحدِّث الدليل — مخالفة لقاعدة `CLAUDE.md`. والأسوأ أنه كان يقول إن **تعليق الذكاء الاصطناعي معطّل** (يعمل منذ PR #238)، وإن **Phase 5 غير حيّة** (حيّة، ويناقض فقرة أعلاه منه)، وإن **بوابة مراجعة الفرص لم تُطبَّق هجرتها** (مطبَّقة)، وإن الإنتاج فيه **فرصتان** (49). صُحِّح القسم 7 والقسم 10 والتذييل معًا.

### 2026-08-26 — Phase 5.1 حيّة، وإصلاح عقد تعليق الذكاء الاصطناعي

**Phase 5.1 مدموجة (PR #235) ومنشورة على الإنتاج** عند `538e53b` عبر نشر يدوي مُعتمَد. الـmigrations الخمس مطبَّقة، المواءمة 148/148، وصفر انحراف بيانات.

#### Fixed
- 🔴 **تعليق الذكاء الاصطناعي كان ميتًا منذ شحنه.** مركز القيادة يرسل `entityType: "opportunities"` لوكيل `sales_report_insights`، والسجل المرجعي يسمح بـ`["reports"]` وحده — فكل نداء يردّ **400 `AI_ENTITY_NOT_ALLOWED`**. لم يُلاحَظ لأن الموجز الحتمي يتراجع بشكل صحيح إلى «التعليق غير متاح»، وهي نفسها رسالة انقطاع المزوّد. الحارس صار `AGGREGATE_ENTITY_ID` مشتركًا بين المستدعيَين. **مُثبَت حيًّا: القديم 400، الجديد 200 `ok:true` بحالة `pending_review`.**
- 🔴 **`last_verified_client_contact()` كانت متاحة لـ`anon`** عبر منح PUBLIC الافتراضي — تحقّق حي: POST بلا مصادقة ردّ 200. أُغلقت، ثم صُحِّحت مرة ثانية بعد أن كسر سحبُ `authenticated` **viewين في الإنتاج**: صلاحية تنفيذ الدالة داخل view تُفحص على المستدعي لا على مالك الـview.
- **الـharness كان يمنح `rls_tester` تنفيذًا على كل الدوال**، فأعطى نتيجة خضراء بينما الإنتاج يردّ 42501. صار الامتياز يصل بالوراثة من `authenticated` وحدها.
- **CI لم يكن يشغّل أي اختبار Deno** — تسمية `*.deno-test.ts` لا تطابق اكتشاف Deno الافتراضي. صار يشغّلها صراحةً، ويفحص `ai-orchestrator` أيضًا.

#### Fixed (تكملة — ما ظهر بعد كتابة ما سبق)
- 🔴 **عقد الاستجابة، خلف عقد الطلب مباشرة** (PR #238): إصلاح الطلب جعل النداء يردّ **200** — ومع ذلك لا يظهر شيء. الوكيل يعيد `key_insights`/`risks`/`recommended_actions`، والمستهلك يقرأ `insights`/`recommendations`. كلاهما `undefined`. **نجاح النداء لا يثبت أن الإجابة استُهلكت** — ولهذا لا يفحص أيٌّ من الاختبارات الجديدة رمز حالة HTTP.
- 🔴 **حارس الأفعال الممنوعة كان يتسرّب** (PR #238): `\b` لا يطابق داخل `send_email` لأن `_` حرف كلمة، فالرمز المجرَّد يُرفض بينما `send_email to the client` يمرّ. القياس قبل الإصلاح: **39 من 56 حالة تتسرّب**. الحدّ صار حول الرمز كاملًا، مبنيًّا من `AI_FORBIDDEN_ACTIONS` نفسها: **0 من 84**، وبلا رفض لنصوص بريئة مثل `resend_email`.
- **حالة ثالثة صريحة**: `unavailable` (فشل النداء) · `empty` (نجاح بلا محتوى مفيد) · `ok`. سابقًا كان `ok:true` يكتم التحذير كليًّا، فتبدو خريطة معطوبة كنموذج لا جديد لديه — وهكذا نجا العيب من مراجعة كاملة ومن نشر.

**الإغلاق:** PR #237 → `7f36961` ثم PR #238 → `5f791ca`، كلاهما بنشر إنتاج يدوي معتمَد. **تعليق الذكاء الاصطناعي يظهر فعليًا الآن** — أسطر `AI INFERENCE` و`RECOMMENDATION` مرئية ومنفصلة بصريًا عن `FACT`/`CALCULATED`، والأرقام القطعية مطابقة لما كانت عليه قبل أن يعمل التعليق (SAR 63,407,478 / 49 سجلًا). صفر انحراف · 148/148 · 246 سياسة RLS مطابقة للأساس.

#### Changed
- **CORS**: `CORS_ALLOWED_ORIGIN` صارت قائمة سماح مفصولة بفواصل، والـpreflight يعيد أصل المستدعي إن كان عليها. **الإنتاج بلا تغيير** — لا يضبط المتغيّر فتبقى قائمته أصلًا واحدًا. لا `"*"` في أي مسار.

### 2026-08-26 — تصليب ما قبل التطبيق (`feat/phase-5.1-sales-intelligence`)
عيبان من نوع واحد: **رقم يبدو صحيحًا وليس كذلك**. ثلاثة أخرى كشفها التحقق في المتصفح.

**الـmigrations الثلاثة طُبِّقت على الإنتاج في 2026-08-26** (`20260913100000` · `20260914100000` · `20260915100000`) بعد موافقة صريحة. لا نشر واجهة، ولا Edge Functions، ولا دمج. **صفر انحراف في البيانات** — الجداول الثمانية المرجعية بنفس الأعداد قبل وبعد، وصفوف `stakeholders` الأربعة لم يُكتب فيها شيء (`role_code` = NULL، و`role` كما كان).

#### Fixed
- 🔴 **«صانع القرار» كان يُجاب عليه في مكانين.** `attention.ts` يقرأ عمود `contractor_decision_maker` وحده، بينما `stakeholder-roles.ts` يقرأ `stakeholders.role_code` أيضًا — فكانت لوحة العلاقات تؤكد وجود صانع قرار على صفقة تُدرجها «جودة البيانات» بلا واحد. كل المستهلكين صاروا يمرّون عبر `decisionMakerState()`. الحالات ثلاث لا اثنتان: **دور غير مقروء = «لا يمكن تحديده»، ولا يُبلَّغ عنه** — غياب دليل ليس دليل غياب.
- 🔴 **الأرقام «المرجعية» كانت تُحسب على أول 200 صف.** الفرص 200، المتابعات 100، عروض الأسعار 400 — ثم يُحسب خط الأنابيب والتوقّع والتغطية والمعرَّض للخطر وجودة البيانات على ما عاد. عند 49 سجلًا ذلك هو الدفتر كله؛ عند 201 هو **إجماليّ دقيق وخاطئ ولا شيء على الشاشة يقول ذلك**. كلها تُقرأ الآن حتى النهاية عبر `fetchAllRows()`. السقف باقٍ كحدّ أمان، لكن بلوغه يرفع **تحذيرًا فوق الأرقام** بدل ترك إجماليّ ناقص يبدو كاملًا.
- 🔴 **`stage_transition_history` كان أسوأها ولم يكن في الطلب**: سقف 2000 **مع ترتيب تصاعدي**، أي أقدم 2000 انتقال — فمع نمو السجل كانت مقاييس «الركود» ستتجمّد على صفوف قديمة وتكفّ عن وصف الدفتر الحالي.
- 🔴 **لوحة القيادة كانت ستُصبح بيضاء تمامًا.** القراءة الجديدة تطلب `role_code`، وهو غير موجود حتى يُطبَّق `20260915100000`؛ PostgREST يردّ 400، و`fetchAllRows` يرفع الخطأ، فيسقط استعلام اللوحة كله. تعليق يوثّق ترتيب النشر ليس ضمانة — صارت تطلب العمود، وتعيد الطلب بدونه إن لم تجده، وتلك بالضبط قراءة ما قبل الـmigration.
- **زر «كيف حُسب هذا الرقم» كان داخل زر البلاطة نفسه** — HTML غير صالح، وخطأ hydration في كل رسم، والأثر الظاهر للمستخدم: السؤال عن طريقة الحساب كان *ينقلك بعيدًا* بدل أن يجيب. صار هدف النقر طبقة شقيقة، فلا يتداخل عنصران تفاعليان.
- **جدول تنفيذ المبيعات (`min-w-560`)** كان في عمود شبكة افتراضي يُقاس بأكبر محتواه، فيسحب **الصفحة كلها** جانبًا على شاشة 375px بدل أن ينزلق داخل حاويته.

### 2026-08-25 — ملاحظات العميل (`feat/client-feedback-2026-08-25`)
مصدرها ملف `PHC Agent Comments 25-08-2026.pptx` — ست شرائح. **لا migration: كل التغييرات واجهة تقرأ أعمدة قائمة.**

#### Added
- **«تعديل بيانات المشروع»** في قائمة مراجعة الفرص — اسم المشروع، النطاق، القيمة التقديرية، الموعد النهائي، المقاول الرئيسي، الاستشاري، الملاحظات. المراجع الذي يرى موعدًا خاطئًا كان يملك أربعة إجراءات (اعتماد · رفض · طلب معلومات · مراقبة) ولا سبيل لإصلاحه.
- **«JIH أو منافسة» صار قابلًا للتحرير** في بطاقة بيانات العميل. القيمة تسكن في `rfqs.classification` — وهي المصدر الذي تقرأه كل شاشة تعرضها — والفرصة التي لا RFQ لها يُنشَأ لها سجل يحمل الإجابة وحدها.
- **مجموعة مرحلة `awarded`** = ترسية شفهية · استلام عقد · توقيع عقد · ربح. ليست تعريفًا للإيراد: `LATE_STAGE_EXPOSURE` قائم لأن الترسية الشفهية قد تُخسر، ومؤشرات المال تبقى على `WON_STAGES`.
- **`commercialBookKpis`** — تسعة مؤشرات جديدة في محرك المؤشرات المشترك، و20 اختبار سلوك لها.

#### Changed
- **شعار تسجيل الدخول** صار «وضوحٌ يُصنَع ويُركَّب» / "Clarity built into place" — «architecture» كانت تُفهم كخدمة تصميم، والشركة تُصنّع ولا تُصمّم.
- **أعمدة قائمة المراجعة**: اسم المشروع · كود المشروع · نوع الطلب · الموعد النهائي · الحالة. الكود كان مُحمّلًا أصلًا ولا يظهر إلا بعد فتح الصف. آخر عمود كان عنوانه «قيد المراجعة» — وهي *حالة* لا اسم عمود.
- **نوع الطلب في الجدول** صار «JIH» أو «منافسة». نموذج الإدخال يحتفظ بالأسماء الكاملة، لأن اختصارها هناك يجعل «منافسة — مقاول» و«منافسة — حكومية» متطابقتين في اللحظة التي يختار فيها المستخدم بينهما.
- **شريط مؤشرات صفحة الفرص** استُبدل بالكامل: المستهدف · المتحقق · المتبقي للإغلاق · بانتظار التقديم، وصفٌّ ثانٍ لحالة المشاريع (ترسية شفهية · JIH · منافسات · قيد الانتظار لكلٍّ منهما). الصفحة لم تعد تحسب أي مؤشر بنفسها.

#### Fixed
- 🔴 **«المشاريع المُرساة» كانت تعرض «لا نتائج»** — كانت تُرشِّح على `won` وحدها، وهي آخر خطوة إدارية في الترسية لا الترسية نفسها. الفريق الذي ربح ثمانية مشاريع كان يُقال له لا يوجد شيء.
- **«أخرى» في تصنيف JIH/منافسة كانت تُعرض «—»** — قيمة يسمح بها قيد `CHECK` وتقدّمها القائمة، فكان الاختيار المتعمَّد لا يُميَّز عن عدم السؤال أصلًا.
- **بلاطتان من أربع كانتا عالقتين هيكليًا**: «الطبقة أ» تقرأ 0 لأن الطبقات غير مُسنَدة، و«معدل الفوز» يقرأ 0% لأن لا شيء أُغلق داخل النظام. نصف عرض الشريط كان يقول لا شيء، مرتين.

### Added
- نظام AI Handoff (docs/ + tasks/ + prompts/) لحفظ ذاكرة المشروع عبر الجلسات.
- **شريط الفلاتر النشطة** على قائمة الفرص — يسمّي كل فلتر مطبَّق، بما فيه المندوب والفترة القادمان من رابط لوحة (لا يملكان أداة تحكّم في الصفحة).
- **وسم «استُنتجت مرحلتها»** على رسم قيمة خط الأنابيب — يكشف كم عمودًا يقوم على مرحلة مُخمَّنة.
- 12 اختبار سلوك لمُرشِّح قائمة الفرص (`matchesOpportunitySearch`) على صفوف حقيقية.
### Changed
- **`to` صار مُوثَّقًا بشجرة المسارات** (`LinkProps["to"]`) في القائمة الجانبية و`StageDashLink` بدل `string` + `as any` — رابط إلى مسار غير موجود صار خطأ بناء.
- **`validateSearch` صار يستخدم `SearchSchemaInput`** ليفصل نوع الإدخال (روابط تمرّر أي مجموعة جزئية) عن المخرَج (كائن كامل مُهيّأ).
- استُبدل تأكيدا فحص-نص في `phase-5-ui-wiring.contract.test.ts` بتأكيدات توصيل ذات معنى، والسلوك انتقل لاختبارات حقيقية.
### Fixed
- 🔴 **قائمة الفرص كانت تتجاهل المندوب والفترة القادمين من رابط لوحة** — الـ`useMemo` يقرأهما ولا يذكرهما في اعتمادياته. فتح خط أنابيب مندوب ثم آخر بنفس المرحلة كان يعرض **صفقات الأول تحت رابط الثاني**.
- 🔴 **«مسح الفلاتر» لم يكن يمسح المندوب والفترة** — القائمة تبقى فارغة بلا سبيل للخروج منها.
- **بلاطة «نظرة خط المبيعات» كانت تقود إلى `/pipeline-overview`** — مسار لم يوجد قط. حيّ ومكسور منذ PR #68 (`d93fab6`)؛ صار يفتح Command Center.
- `inferredCount` كان يُحسب كل render ولا يُعرض رغم أن تعليقه يَعِد بإظهاره.
- فقرة مكرَّرة حرفيًا في القسم 10 من `USER_GUIDE.md`.

---

## 2026-08-22 — Phase 6: سجل المستندات والصور والموقع (فرع، غير مدموج)
### Added
- **`documents` + `document_links`** — الملف يُخزَّن مرة ويرتبط بعدة سجلات (فرصة / RFQ / مناقصة / مشروع / عقد / BOQ / عرض سعر / وارد). bucket/path · الاسم الأصلي · MIME · الحجم · checksum · النوع · العنوان/الملاحظات · من رفع/حذف ومتى · `superseded_by`. **لا signed URL في أي عمود.**
- **الصور** مستندات نوعها صورة — نفس الجدول ونفس السياسة، معرض بدل صف. لا معمارية تخزين ثانية.
- **الموقع:** `projects.site_latitude/site_longitude/site_address` + `documents.captured_lat/lon`. NUMERIC(9,6)، بلا PostGIS ولا geocoding ولا مزوّد خرائط ([[D27]]).
- **Timeline:** فئة `documents` (رفع/ربط/استبدال/حذف/صورة) فوق نفس الـread projection — لا event store جديد.
- `document_backfill_status` view · `register_legacy_documents()` · `src/lib/audit.ts` (بديل مشترك للنسخة المكررة في ثمانية ملفات — لم يُضَف تاسع).
### Security
- **استُبدلت staging policy الخاصة بـmigration 109** بنموذج مشتق من الكيان: `documents → document_links → صلاحية الكيان`. الكائن غير المسجَّل يقرأه رافعه فقط (fail closed).
- **الصلاحية لا تُشتق من RLS الكيان نفسه** — `projects`/`inbox_items` سياستهما `is_active_user()` و`contracts` سياستها `true`؛ الاشتقاق منها كان سيسلّم `viewer` كل عقد ([[D26]]).
- سياسة INSERT على الروابط تشترط **قراءة الطرفين** — بدونها يصير ربط ملف بفرصة تملكها بدائيةَ قراءةٍ للـbucket.
- **trigger** يجمّد `storage_path` والـprovenance والـchecksum — بدونه يُعاد توجيه صفٍّ تملكه إلى ملف غيرك.
- **لا حذف فيزيائي:** لا سياسة DELETE على أيٍّ من الجدولين؛ الحذف الناعم يوقف تقديم البايتات ويُبقي كل شيء.
### Fixed
- **`rls_tester` لم يكن عضوًا في `authenticated`** في هارنس الاختبار، ومعظم السياسات `TO authenticated` — فأي فحص عزل كان ينجح للسبب الخاطئ وسيظل ينجح لو حُذفت السياسة. أُضيف الـGRANT.
- `getProjectCoverUrl` كانت تصنع توقيعًا عمره 7 أيام — TTL ثانٍ يناقض العشر دقائق. تمرّ الآن عبر `signAttachment`.

---

## 2026-08-21 — Security hotfix: عزل الوصول إلى المرفقات (PR #196)
### Security
- 🔴 **كل مستخدم مسجَّل كان يقرأ كل مرفق.** سياسة `storage.objects` كانت `bucket_id = 'attachments'` بلا شرط آخر — أي حساب، بما فيه `viewer`، يقرأ أي BOQ أو عقد أو دليل على فرصة مندوب آخر. استُبدلت بـ owner / role / linked-entity، والمسارات غير المفهومة تفشل مغلقة. `can_read_attachments()` تستثني `system_admin` و`viewer` عمدًا.
### Fixed
- 🔴 **المرفوعات كانت تُخزَّن كرابط ينتهي بعد 7 أيام** بدل المسار، في ثلاثة من أربعة مواضع. الملف يصير غير قابل للفتح بعد أسبوع بصمت، لأن السجل يحمل رابطًا يبدو سليمًا. يُخزَّن المسار الآن ويُوقَّع عند القراءة.
- **خمسة مواضع قراءة** كانت تضع العمود مباشرة في `href` — تمرّ الآن عبر `AttachmentLink` الذي يوقّع عند الضغط. بدون هذا الشق كانت الأدلة المرفوعة حديثًا ستظهر **بلا رابط إطلاقًا**.
- **`upsert: false`** بعد أن كانت `true` — اسم ملف متصادم كان يمسح السابق بلا إشعار (مُثبت حيًّا: 409 Duplicate). TTL من 7 أيام إلى 10 دقائق.
### Added
- `public.document_backfill_report` + `rerun_attachment_backfill()` — استرجاع حتمي فقط (2 مسترجَع، 3 مُبلَّغ، 1 كائن يتيم على الإنتاج). لا يُختلق مسار، ولا يُتبنّى رابط خارجي، ولا يُعدَّل عمود قديم، ولا يُحذف كائن.
- `rfqs.document_storage_path` · `inbox_items.evidence_storage_path` · `src/components/phc/AttachmentLink.tsx`.

---

## 2026-08-18 (2) — Phase 3: تنفيذ JIH والمناقصات والفرص
### Fixed
- 🔴 **مرحلتان من دورة الحياة الكنسية كانتا غير قابلتين للوصول.** خريطة الانتقالات موجودة مرّتين — في العميل وفي الخادم — والخادم كان ينقصه `jih_bafo` و`contract_signed`. المستخدم يرى المرحلة في القائمة، يضغط، فيأتيه **409 «Transition jih -> jih_bafo is not allowed»**. وهو **نفس العطل** الذي سبق اكتشافه وإصلاحه للمناقصات، ولها اختبار يقارن الخريطتين — لكن خريطتي المبيعات لم تنالا الحراسة نفسها. أُصلحت الخريطة وأُضيف `sales-transitions.contract.test.ts` يقارنهما ويمشي الدورة كاملة فعلياً.
### Added
- **`tender_subtype`** على `tenders` (contractor/government) — التمييز كان يُلتقط في الاستقبال ثم **يُفقد لحظة إنشاء المناقصة** لعدم وجود عمود له. يُنقل الآن من مصدره.
- **المقاول الفائز:** `winning_contractor_id` + الاسم + تاريخ الترسية + الدليل.
- **رابط عكسي `opportunities.source_tender_id`** — المناقصة كانت تشير للفرصة ولا عكس، فمن JIH محوَّل لا سبيل للعودة لتاريخ مناقصته.
- **حماية التكرار** بفهرس فريد جزئي: مناقصة واحدة ← فرصة واحدة. قيد في القاعدة لا في الكود، لأن للتحويل مستدعيين.
- **`commercial_handoff_status`** بحالاته التسع، **مستقلة عن `sales_stage`** — صفقة قد تكون في «JIH» والملف عند التجاري. المبيعات تحرّك ثلاثاً فقط؛ البقية مفردات جاهزة للمرحلة القادمة.
- **احتمالية الفوز مفصولة:** `human_win_probability` بأعمدته الخاصة. كان تقدير المدير يُكتب فوق درجة الذكاء عبر `score_manual_override` فيُتلف المقارنة — لم يعد أحد يستطيع سؤال «أين يختلف النموذج عن المكتب؟».
- `lost_to_competitor` و`lost_at_stage` و`contract_signed_date`.
### Notes
- بوابات المراحل الحساسة (§4) كانت **مبنية ومفروضة على الخادم أصلاً** — تحققت منها ولم أُعِد بناءها.
- الاختبارات 821 → **880**. الـmigration محلية ومختبَرة سلوكياً على تسع حالات، **لم تُطبَّق remote**.

---

## 2026-08-18 — Phase 2: استقبال المبيعات وبوابة مراجعة الفرص
### Added
- **بوابة مراجعة قبل التسعير.** كل طلب جديد يقف عند `pending_review` حتى يقرّر **مدير المبيعات أو مدير التطوير** — أيٌّ منهما وحده يكفي. القرارات الأربعة: اعتماد للتسعير · طلب معلومات · مراقبة · رفض.
- **أربعة أنواع طلبات** بدل اثنين: `jih` · `tender_contractor` · `tender_government` · `unknown`. النوعان الفرعيان للمناقصة يذهبان للوحة نفسها — الفرق تجاري لا هيكلي: مناقصة جهة حكومية قبل الترسية لا مقاول معيّن فيها لتُسعَّر له.
- **حقول الاستقبال الناقصة:** الجهة المالكة/الحكومية · مرجع طلب العميل · المرجع الداخلي · وصول BOQ/مخططات/مواصفات.
- **دورة «طلب معلومات» كاملة:** البنود الناقصة، ملاحظة، مسؤول، تاريخ استحقاق، إعادة إرسال مع عدّاد، وسجل تدقيق لكل قرار.
- `src/lib/intake-assessment.ts` — اكتمال الحزمة واقتراح النوع **بقواعد حتمية لا نموذج**: «هل يوجد موعد نهائي؟» حقيقة على السجل، والإجابة عليها بنموذج أبطأ وغير قابلة للاختبار وبلا فائدة.
### Changed
- **حفظ نموذج الاستقبال لم يعد يحوّل شيئًا.** كان يستدعي `convertInboxToRfq`/`convertInboxToTender` لحظة الحفظ (D10/D11) — وهو ما حلّ مشكلة فيصل، لكنه عنى أن لا شيء يُراجَع قبل دخول الأنبوب. **نفس التحويل يعمل الآن عند الاعتماد** لا عند الحفظ؛ تجربة المُدخِل لم تتغيّر.
- `ActionDialog` صار يدعم نوع `checkbox` (قيمته نصية حتى لا تتوسّع `Record<string,string>` على كل نوافذ النظام).
### Security
- **الصلاحية مفروضة في القاعدة** عبر `protect_intake_review` و`can_review_intake` — لا في الواجهة فقط. `system_admin` وحده **لا يعتمد شيئًا**، نفس قاعدة D15 مطبَّقة على البوابة الجديدة يوم بنائها لا بأثر رجعي.
- **إعادة الإرسال استثناء مقصود:** تُفحص *قبل* بوابة الصلاحية، وإلا لما استطاع المندوب الذي طُلب منه الـBOQ أن يعيده بنفسه. اكتشفه اختبار سلوكي على Postgres مؤقت قبل الالتزام.
### Notes
- **ثلاثة اختبارات كانت تثبّت التحويل الفوري** وأُعيدت صياغتها للسلوك الجديد. النمط تكرّر في كل مرحلة: عقد يثبّت التنفيذ يقاوم أي تغيير مشروع.
- **ما لم يُنفَّذ من §14:** استخراج الحقول من ملفات PDF/Excel واستخراج الموعد من نص حر وملاحظة التأهيل النصية — كلها تحتاج وكيلًا جديدًا في `ai-orchestrator` **ونشر Edge Function**، وهو محظور في هذه المرحلة. الأجزاء الحتمية (نقص البيانات، اقتراح النوع، كشف التكرار) نُفِّذت وتعمل الآن.
- الاختبارات 777 → **821**. الـmigration محلية ومختبَرة سلوكيًا، **لم تُطبَّق remote**.

---

## 2026-08-12 — Phase 1: تنظيف بنية المبيعات + المرحلة الكنسية + حوكمة مسؤول النظام
### Changed
- **تنقّل المبيعات صار أربع وجهات فقط** — Inbox · Opportunities · Tenders · Awarded Projects. و«المشاريع المرساة» **عرض مفلتر** على `‎/opportunities?stage=won` لا كيان مستقل. أُضيفت مجموعة **Home** (مركز القيادة · مساحتي · الإجراءات · الاعتمادات · الإشعارات).
- **خرجت من التنقّل** مع بقاء المسارات والبيانات كاملة: `quotations` (تنتظر Commercial & Finance) · `follow-ups` · `targets` · `award-queue` · `tender-conversion`. كلها تعمل بالرابط المباشر وتظهر في ⌘K.
- **`ai-agents` و`agent-activity`** صارتا AI Configuration وAI Audit تحت Admin المطوي، خارج تنقّل الأعمال.
- **حُذف `IntakeHubTabs`** بعد إزالته من الصفحات الثلاث — كان يعرض على كل صفحة الصفحتين الأخريين كتبويب فتبدو الثلاثة شيئًا واحدًا.
### Fixed
- **`my-workspace` كان آخر سطح يقرّر من `stage` القديم.** أربعة فلاتر (`.eq("stage","won")` و`.not("stage","in",…)`) تعارض ما تعرضه لوحات الإدارة. نُقلت إلى `resolveCanonicalStage`. **لم تُستبدل باستعلام `sales_stage` على الخادم عمدًا:** العمود nullable والصفوف القديمة تحمل القيمة القديمة فقط، فكان ذلك سيُسقط صفوف won/lost صامتًا. الفلترة تمرّ عبر الـresolver في العميل كما في `opportunities.index`، وكل استعلام محدود بـ`owner_id`.
- **تعليق `stage-canonical.ts` القديم** كان يقول «Nothing in the UI imports this yet» بعد أن تبنّته ثلاث صفحات — وصار يُقتبس كدليل أن إعادة الهيكلة لم تبدأ.
- **`useRouterState` بمُحدِّد يعيد `Map` جديدة كل نداء** — أُدخل في هذه الجلسة ثم أُصلح قبل الالتزام. لا هوية ثابتة للقيمة المعادة، وهو سبب معروف لحلقة إعادة تصيير. صار يعيد قيمة أوليّة.
### Security
- **`system_admin` فقد كل سلطة تجارية — على الطبقتين.** كان يمرّ في **الخطوات الأربع** لسلسلة BAFO («platform-admin override» منصوص عليه في `20260727220000`) وفي `canEditTotalValue`، فحساب يحمله وحده يستطيع رفع طلب خصم واعتماده بالكامل: السلسلة كانت تفرض **ترتيبًا لا أربعة أحكام مستقلة**. أُزيل من كل خطوة في `roles.ts` وفي migration محلية `20260812100000`.
- الأدوار تراكمية، فـ`system_admin + finance_manager` ما زال يعتمد خطوة المالية — **وباسم finance_manager**، وهو ما يجب أن يقوله سجل التدقيق.
### Notes
- الـmigration **additive بالكامل** (`CREATE OR REPLACE` فقط، بلا DROP/DELETE/UPDATE) و**لم تُطبَّق remote**. اختُبرت سلوكيًا على Postgres مؤقت في Docker بلا منافذ منشورة: admin وحده مرفوض في الخطوات 1 و2 و4، bd_manager ينجح، admin+finance ينجح ويُسجَّل باسمه، و`can_edit_total_value` = f/t/t.
- **خمسة اختبارات كانت تثبّت السلوك القديم** وأُعيدت صياغتها للسلوك المطلوب: أربعة تؤكّد أن `system_admin` *يجب* أن يمرّ في BAFO، وواحد يشترط وجود `/quotations` في الشريط الجانبي فكان سيمنع نقلها. أُضيف اختبار الخاصية: لا مجموعة أدوار من `system_admin` وحده تجتاز أي بوابة.
- الاختبارات 731 → **777**.

---

## 2026-08-10 (2) — إصلاح عاجل: CSP المفروضة حجبت beacon تحليلات Cloudflare
### Fixed
- **`static.cloudflareinsights.com/beacon.min.js` محجوب** بعد أول نشر بـCSP مفروضة (PR #184). Cloudflare تحقن beacon تحليلات الويب في الاستجابات **عند الحافة**، بعد أن يعيدها الـWorker — فهو ليس تبعية للتطبيق ولا يظهر في المصدر، ولا يُحمَّل محليًا ولا في CI. أُضيف `script-src` لـ`static.cloudflareinsights.com` و`connect-src` لـ`cloudflareinsights.com` (كلاهما لازم: الأول لمصدر السكربت والثاني لنقطة إرسال بيانات RUM). PR #185.
### Notes
- **التطبيق نفسه ظل يعمل؛ التحليلات وحدها توقفت** — وهذا النوع الصامت من الانحدار لا يكشفه إلا فتح الموقع المنشور وقراءة الكونسول. التحقق بعد النشر هو ما التقطه، لا الاختبارات ولا البناء.
- الدرس المعمّم: أي مورد تحقنه منصة الاستضافة عند الحافة (تحليلات، RUM، حماية) غير مرئي لكل ما يسبق النشر. عند فرض CSP لأول مرة، **افحص الإنتاج مباشرة بعد النشر**.

---

## 2026-08-10 — فحص QA حي في المتصفح: ثمانية إصلاحات، أخطرها البحث الشامل
### Fixed
- **البحث الشامل (⌘K) لا يعيد الفرص ولا المشاريع ولا جهات الاتصال** — النافذة كانت تمرّر `value={result-<uuid>}` لكل نتيجة، و`cmdk` تفلتر العناصر محليًا بمطابقة النص المكتوب مع تلك القيمة. الـUUID لا يحوي إلا أحرف hex، فـ`acc` طابقت بالمصادفة بينما `MURABBA` لم تطابق: الخادم كان يجد النتائج ثم تُخفيها المكتبة. أُطفئ فلتر `cmdk` (`shouldFilter={false}`) لأن النتائج مفلترة أصلًا على الخادم والصفحات عبر `filterPages`.
- **نافذة البحث تظهر فارغة بلا رسالة "لا نتائج"** — نفس الجذر: شرط الفراغ كان `results.length === 0`، والنتائج موجودة لكنها مخفية، فلا تظهر نتائج ولا رسالة. المنطق انتقل إلى `isCommandEmpty` في `src/lib/command-search.ts` ويُختبر وحدويًا.
- **`/boq` و`/rfq-jih` صفحة بيضاء عند الدخول المباشر** — المساران متقاعدان ويحوّلان إلى تبويبات `/quotations` عبر `throw redirect` من `beforeLoad`. كلاهما تحت `_authenticated` وهو `ssr: false`، فالخادم يرسل هيكل الصفحة الأصلية ثم يرمي العميل التحويل أثناء الـhydration — ما يترك شجرة Suspense غير محلولة ويصيّر صفحة فارغة. التحويل صار من المكوّن عبر `<Navigate>`، وهو النمط المستخدم أصلًا في `src/routes/index.tsx` للسبب نفسه. التبويب داخل التطبيق لم يكن يمرّ بهذا المسار، لذلك بقي العيب مخفيًا.
- **رسائل أخطاء المصادقة بالإنجليزية على الواجهة العربية** — أربع شاشات كانت تعرض `err.message` الخام من Supabase. أُضيف `src/lib/auth-error-messages.ts` بترجمة منسّقة لكل رمز خطأ، ويعيد رسالة عامة للأخطاء غير المعروفة بدل تسريب نص المزوّد.
- **مناطق واسعة غير مترجمة في الوضع العربي** — `agent-activity` و`ai-agents` و`data-import`. أُضيف ~60 مفتاحًا. المقياس على `agent-activity`: من 196 كلمة لاتينية/97 عربية إلى 140/182، والمتبقي كله بيانات (مفاتيح الوكلاء وملخصاتهم المكتوبة في القاعدة) لا واجهة.
- **CSP بوضع `report-only` فقط** — وبلا `report-uri`/`report-to`، أي أنها لا تمنع ولا تُبلغ. صارت مفروضة عبر `Content-Security-Policy` بنفس التوجيهات، وتم التحقق حيًّا من عدم وجود أي مخالفة.
- **نص فراغ قائمة داخل سياق سجل واحد** — صفحة تفاصيل الفرصة كانت تعرض "لا توجد فرص بانتظار الاعتماد" (بالجمع) عن فرصة واحدة. أُضيف `empty_approvals_record`.
- **تنبيه الخطأ يغطي شعار PHC** — كان مثبّتًا على `top-right` بصرف النظر عن الاتجاه، وفي العربية الشعار هناك. صار يتبع الاتجاه.
### Notes
- **تحذير من اختبار يثبّت العيب:** `phase2-page-consolidation.contract.test.ts` كان يؤكّد آلية `beforeLoad` نفسها التي سبّبت الشاشة البيضاء، فمنع الإصلاح حتى أُعيدت صياغته ليؤكّد **السلوك** (التحويل يصل للتبويب الصحيح) لا الآلية. اختبار العقد يجب أن يثبّت العقد، لا التنفيذ.
- **خطأ hydration الظاهر على كل صفحة محليًا ليس عيبًا إنتاجيًا** — سببه سمات `data-tsd-source` من إضافة التطوير؛ الإنتاج يسجّل صفر أخطاء كونسول. تُحقَّق دائمًا مقابل الإنتاج قبل رصد خطأ كونسول.
- الاختبارات: 695 → 731 (+36). `typecheck` و`lint` و`build` خضراء.

---

## 2026-08-05 (4) — فحص متصفح حي: ثلاثة حقول فارغة لم تكشفها قاعدة البيانات
### Fixed
- **`rfqs.classification` لا يُضبط** — حقل "JIH أو Tender" بصفحة الفرصة يقرأ هذا العمود، فاختيار المستخدم بالنموذج لا يظهر على السجل الناتج. `createRfq` كانت تقبل المعطى؛ `createRfqWithOpportunity` لم تمرره.
- **لوحة Client Details فارغة** — جهة الاتصال تُربط بالـRFQ بينما اللوحة تقرأ جدول `stakeholders`. يُكتب صف stakeholder الآن بجانب جهة الاتصال، مع اختبار يثبّت الارتباط.
- **`supabase/seed.sql` بلا `sales_stage`** — الفرص الست التجريبية غير مرئية لكل لوحات JIH. نفس فئة خلل D6 الذي أصلح كود التطبيق وفات هذا الملف.
### Notes
- أول فحص متصفح فعلي بعد أربعة PRs من تغيير السلوك. التوجيه كله سليم (jih ← فرصة · tender ← مناقصة بلا فرصة · ناقص ← يبقى بالاستقبال)، لكن **672 اختبارًا وCI أخضر كانت عمياء عن الثلاثة**: كل واحد رابط لم يُوصل لا قيمة خاطئة.

---

## 2026-08-05 (3) — نموذج إدخال واحد يوجّه نفسه
### Changed
- **نموذج واحد فقط لكل ما يدخل النظام** (`NewIntakeDialog`) — مُركَّب في ترويسة `AppShell` وفي صفحة الاستقبال بنفس المكوّن. عند الحفظ يُستنتج التصنيف ويُوجَّه العنصر مباشرة: `jih` ← فرصة في Pipeline (+RFQ وجهة اتصال وشركة ومتابعة ونشاط)، `tender` ← لوحة المناقصات، وبلا نوع/اسم ← يبقى للفرز اليدوي. §25 كلها خلف حفظة واحدة.
- `convertInboxToTender` أصبحت كل معطياتها اختيارية وتشتق الباقي من سجل الاستقبال — نفس شكل مسار الـRFQ، وهو ما يتيح للنموذج الواحد أن يوجّه بلا نافذة ثانية.
### Removed
- **`NewRfqDialog.tsx` ومفاتيحه في i18n** — نموذجان يغطيان نفس الأرض أسوأ من واحد يوجّه نفسه، ونموذج الاستقبال يحمل كل حقول §24 وأكثر. شرط §6 يتحقّق بتركيب النموذج الواحد في الترويسة.
- نسخة قائمة الحقول المحلية من صفحة الاستقبال — المصدر الوحيد الآن `newIntakeFields` داخل `NewIntakeDialog`.

---

## 2026-08-05 (2) — التحويل يُنتج فرصة، ومشروع الإنتاج يُؤجَّل إلى ما بعد الفوز
### Fixed
- **التحويل من الاستقبال كان يُنتج صف RFQ فقط بلا فرصة إطلاقًا** — فلا شيء يظهر في Pipeline → Opportunities بعد التصنيف والتحويل، ولا سجل قابل للتمرحل. `convertInboxToRfq` تستدعي الآن `createRfqWithOpportunity`: فرصة عند `rfq_received` + RFQ مربوط + جهة اتصال + شركة + متابعة + سجل نشاط (§25 بندا 2 و10).
- **حُذف "إنشاء مشروع جديد" من نافذة تحويل RFQ** — مشروع الإنتاج مكانه نهاية دورة الحياة (§29 Awarded → "create project handover")، وtrigger `create_project_from_won_opportunity` يبنيه عند الفوز. **ضرر خفي إضافي:** الـtrigger مشروط بـ`project_id IS NULL`، فإعطاء الفرصة مشروعًا مبكرًا كان يمنع إنشاء مشروعها الصحيح بعد الترسية للأبد.
- الواجهة تنتقل إلى **صفحة الفرصة** بعد التحويل، وعنصر الاستقبال يُشير إليها بدل الـRFQ.
### Changed
- بقي ربط اختياري بمشروع **قائم** في نافذة التحويل لحالة §39 (عدة مقاولين على مشروع واحد).
- `convertInboxToProject` (تصنيف "مشروع" الحقيقي) تنقل القطاع والمصدر من سجل الاستقبال بدل إسقاطهما.

---

## 2026-08-05 — معالجة ملاحظات فيصل الميدانية على تدفق الاستقبال
### Fixed
- **النموذج كان يُمسح بالكامل عند العودة للنافذة** — `ActionDialog` كان يُعيد البذر في `useEffect([open, fields])`، و`fields` تُبنى inline بكل render، وReact Query تُعيد الجلب عند focus. الخروج لنسخ رابط والعودة = فقدان كل ما كُتب. أصاب **كل نوافذ النظام**. أصبح البذر على حافة فتح النافذة فقط.
- **المشروع المُنشأ من نافذة التحويل كان يصل فارغًا** — الاختصار كان يسأل عن الاسم فقط ويُهمل 18 حقلًا عبّأها المستخدم بالاستقبال. `createProjectFromInboxItem` تنقلها كلها وتربط الشركات بمطابقة اسم دقيقة (بلا إنشاء تلقائي).
- **صفوف "تقديمات عاجلة" في My Day كانت جامدة** — تبدو قابلة للنقر بلا رابط. أصبحت تفتح الفرصة (أو لوحة RFQ إن لم تُربط بعد)، وأُصلح عنوان عمود كان يقول "رقم الطلب" عربيًا و"Project Name" إنجليزيًا فوق نفس الخلية.
- **إعادة التصنيف بعد التحويل كانت تُيتّم السجل الناتج** — `markConverted` يستبدل الرابط بلا فحص (§40 تشترط حفظ الأصل). كلا المسارين يرفض الآن برسالة صريحة.
### Added
- **زر "+ طلب جديد" بالترويسة** (§6) — نموذج واحد يُنشئ الشركة وجهة الاتصال والفرصة وسجل RFQ **مربوطًا بها** ومتابعة وسجل نشاط (§25)، بدل أربع شاشات. `createRfqWithOpportunity` كانت مبنية بلا مستدعٍ — رُبطت، وأُضيف `rfqs.opportunity_id` الذي كان مفقودًا.
- **التصنيف يُستنتج من النموذج** (§25.3) عند توفر `project_type` واسم المشروع؛ التصنيف اليدوي يبقى للعناصر الغامضة.
- **`updateInboxItem`** — سجل الاستقبال كان write-once، فلا يمكن تصحيح خطأ إملائي أو تغيير نوع المشروع. أصبح قابلًا للتعديل قبل التحويل.
- **حقل `file_or_url`** — يقبل رابطًا ملصوقًا أو ملفًا مرفوعًا. حقل الدليل كان مسمّى "URL" بينما نوعه رفع ملف فقط، ومصدر RFQ الأشيع بريد إلكتروني (§24 "Email reference").

---

## 2026-08-05 — إصلاح ربط المراحل + التحقق من التواريخ (فرع `fix/stage-wiring-and-date-validation-2026-08-05`)
### Fixed
- **`contract_signed` كانت تختفي من Award & Contract Queue** — الاستعلام كان يسرد 3 مراحل بشكل مباشر ولم يُحدَّث عند إضافة المرحلة (migration 20260716100000). صفقة على بُعد خطوة من الترسية كانت تغيب عن الطابور تمامًا.
- **`sales_stage` كان يبقى NULL** في مسارَي إنشاء من أصل 5 (`createOpportunityForCompany` من صفحة الحساب، وتحويل Lead إلى Opportunity) — السجل يعمل لكنه غير مرئي لأي لوحة JIH. رُصد حيًّا: فرصتان من 4 بالإنتاج.
### Added
- `src/lib/date-bounds.ts` — تحقق مركزي من حدود التواريخ + `min`/`max` على كل حقل `date` في `ActionDialog`. سببه سجل إنتاج حي بتاريخ `275760-07-29` (حد تاريخ JavaScript) كان يُخفي الـRFQ من كل استعلامات المواعيد للأبد.
- `src/lib/stage-canonical.ts` — تحضير refactor توحيد حقل المرحلة (غير مستخدَم بعد، لا تغيير سلوك).
- اختبارات حارسة: تغطية مراحل طابور الترسيات، وعقد يفرض ضبط `sales_stage` في كل `INSERT`.
- `docs/migration/sales-stage-backfill-plan.md` و`docs/migration/automation-idempotency-audit.md` — تخطيط فقط، لا تنفيذ.
- `docs/USER_GUIDE.md` — دليل تشغيلي كامل لسير العمل لكل الأدوار.

---

## 2026-08-04 — "إنشاء جديد" مباشر بنافذة تحويل RFQ (PR #167)
### Added
- حقلا Project/Company بنافذة تحويل RFQ (Lead & Tender Inbox) يدعمان "+ إضافة جديد" مباشرة.

---

## 2026-08-04 — اختبار شامل بالمتصفح + إصلاحات (PR #165)
تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Added
- `supabase/functions/deno.json` — يصلح تعطُّل `ai-orchestrator` بالتطوير المحلي بالكامل.
### Fixed
- كل استدعاءات AI (9 مواضع) تُظهر الآن رسالة الخطأ الحقيقية بدل رسالة SDK عامة.
- تحذير وصولية (a11y) بكل `ActionDialog` بلا وصف.
- تسمية "CRM" قديمة بصفحة Projects (الصحيح: Production).

---

## 2026-08-04 — توسيع تغطية AI عبر النظام (PR #163)
تفاصيل كاملة في `docs/AI_HANDOFF.md` وَ`docs/ai-orchestrator.md`. 4 وكلاء AI جدد، توحيد KPIs في Agent Activity، وإصلاح خللين حقيقيين كانا يعطِّلان ميزات AI موجودة منذ إطلاقها.
### Added
- وكلاء: `project_job_notes`، `project_budget_variance`، `commercial_risk_assessment` (RFQ/Tender/Quotation/Accounts)، `sales_report_insights`.
### Changed
- `agent-activity.tsx`: شريط KPI منفصل لكل من النظامين (الدفعي القديم + لكل-طلب الجديد) بدل حجب أحدهما.
### Fixed
- "Draft Follow-up" (My Workspace) و"Scan Pipeline" (`project_radar`) كانا معطَّلين بالكامل منذ الإطلاق — شكل طلب خاطئ في كليهما.

---

## 2026-08-04 — حذف زر "طلب جديد" من صندوق الاستقبال (PR #161)
### Changed
- "إدخال جديد" فقط الآن — JIH/Tender يبقيان متاحين بالكامل عبر إدخال جديد ← تصنيف ← تحويل.

---

## 2026-08-03/04 — لوحة مشاريع Production + نقلها لقسم الإنتاج (PR #160)
تفاصيل كاملة في `docs/AI_HANDOFF.md`. `project_number` تلقائي للمشاريع والاستقبال، صورة غلاف، Job Pipeline (Kanban مرن)، Budget، نقل المشاريع لقسم "الإنتاج" مع ربط تلقائي عبر trigger عند فوز الفرصة، Discussion قابل للتعديل/الحذف + منشن، Client Details قابل للتعديل، إصلاح خلل توجيه `/projects/$id`.
### Added
- `projects.project_number`, `inbox_items.project_number` (تلقائي)، `project_job_stages`/`project_jobs` (Kanban)، `project_budget_items`، `navgroup_production`، منشن على Discussion.
### Changed
- المشاريع نُقلت من قسم المبيعات إلى قسم الإنتاج بالتنقّل.
- Discussion على الفرص أصبح قابلاً للتعديل/الحذف (كان سجلاً غير قابل للتغيير).
### Fixed
- `/projects/$id` كانت غير قابلة للوصول إطلاقًا (خلل توجيه TanStack Router سابق).

---

## 2026-07-28 — تدقيق أمني شامل (/cso)
تدقيق أمني على كل مستويات النظام بناءً على طلب المستخدم — الكود، RLS، CI/CD، سلسلة التبعيات، أمان الذكاء الاصطناعي. تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Fixed
- 3 ثغرات في تبعيات البناء (`@babel/core`، `@hono/node-server`، `esbuild`) — `bun audit` نظيف تمامًا الآن.
- كل GitHub Actions عبر كل الـ workflows مثبَّتة الآن بـ commit SHA بدل tag فقط (حماية من اختراق سلسلة التوريد).
- توثيق قديم في `security-baseline.md` وَ`KNOWN_ISSUES.md` حُدِّث ليعكس إصلاحات سابقة فعلية.
### Added
- `.github/CODEOWNERS` يفرض مراجعة على تغييرات CI/CD وملفات الأمان.
### Security
- لا ثغرات جديدة حقيقية اكتُشفت في RLS أو الكود أو منطق الذكاء الاصطناعي — التدقيق أكَّد أن الحوكمة القائمة (RLS الشامل، تثبيت search_path، عزل الأسرار، حماية حقن أوامر LLM) سليمة وفعّالة.

---

## 2026-07-28 — توسيع ظهور الذكاء الاصطناعي + إصلاح قائمة الفريق
### Added
- ربط وكيلَي `data_cleanup` و`contact_mapping` (مبنيّان مسبقًا، بلا واجهة) بقسم جديد في صفحة تفاصيل دفعة الاستيراد.
- زر تشغيل لـ `opportunity_evaluation` بصفحة تفاصيل الفرصة (لم يكن له أي زر بالتطبيق سابقًا)، مع عرض حالة المراجعة واعتماد/رفض في السياق لكل من `opportunity_evaluation` وَ`risk_finance`.
### Fixed
- `relationship_resolver`: زر "Accept" كان كودًا ميتًا (يقرأ حقلًا لا يُرجعه مخطط مخرجات الوكيل) — استُبدل بحلّ فعلي يُخزِّن في جدول `import_candidate_links` المخصَّص عند الإمكان، أو ملاحظة موسومة بوضوح بدل الصمت.
- `admin-settings`: قائمة الفريق كانت تُخفي أي حساب معلَّق أو محذوف بالكامل (لا فقط زر التفعيل) — اكتُشف عبر بلاغ دعم حقيقي (تعذَّر استعادة حساب مُعلَّق).
### Security
- لا تغيير — كلا الإصلاحين طبقة تطبيق بحتة، بلا migrations.

---

## 2026-07-27 — سلسلة اعتماد BAFO / الخصومات التجارية
أول ميزة مُختارة من مواصفة أكبر بكثير (16 قسمًا، "دور مدير تطوير الأعمال داخل النظام") بعد سؤالين توضيحيين: الإبقاء على نموذج الرؤية المسطّح الحالي (بلا هرمية فريق)، وبناء سلسلة اعتماد BAFO فقط الآن (لوحة تحليلات BD وتتبع المنافسين وقائمة تسليم مؤجَّلة). تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Added
- دور `estimation_manager` جديد (خطوة اعتماد التكلفة في سلسلة BAFO).
- جدول `bafo_requests`: سلسلة اعتماد ثابتة من 4 خطوات بالترتيب الإلزامي — مراجعة تجارية (bd_manager/sales_manager) ← اعتماد التكلفة (estimation_manager) ← مراجعة مالية (finance_manager) ← اعتماد نهائي (تنفيذي).
- لوحة `BafoPanel` جديدة ضمن تبويب "القرار" بصفحة تفاصيل الفرصة.
### Changed
- —
### Security
- الترتيب الإلزامي للخطوات والصلاحية المطلوبة لكل خطوة مفروضان على مستوى قاعدة البيانات (trigger)، وليس الواجهة فقط.
- لا يمكن ضبط "تم الإرسال للعميل" إلا بعد اكتمال الاعتماد بالكامل (trigger يرفض أي محاولة مبكرة).
- كل قرار خطوة وكل إرسال للعميل يُسجَّل في audit_log.

---

## 2026-07-27 — عزل بيانات المبيعات، دور مالي جديد، ترقيم RFQ، حذف الحساب
تنفيذ مباشر لمستند متطلبات كامل من العميل، بعد قرارين حاسمين معماريًا أُكِّدا مع المستخدم قبل البدء (إضافة دور `finance_manager` جديد؛ عزل الفرص/RFQs/المناقصات فقط — الشركات/جهات الاتصال تبقى مشتركة لمنع تكرار الإدخال). تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Added
- دور `finance_manager` جديد (صلاحية وحيدة: تعديل Total Value).
- `rfqs`: أعمدة city، classification (+classification_other)، ترقيم تلقائي `RFQ-YYYY-####`.
- حالة حساب جديدة `deleted` — منفصلة تمامًا عن `suspended`، system_admin فقط، حذف منطقي بحت.
### Changed
- RLS: `opportunities`/`rfqs`/`tenders`/`quotations`/`follow_ups` مقصورة الآن على المالك أو الأدوار الإدارية (المندوب وحده يتأثر — `viewer` أُبقي كما كان).
- `/command-center`: حارس مسار جديد يُبعد مندوبًا خالصًا إلى `/my-workspace`.
- تعليق الحساب أصبح يتطلب تأكيدًا (لم يكن يطلب سابقًا).
### Security
- Total Value محمي على مستوى قاعدة البيانات (trigger) وليس الواجهة فقط.
- حذف الحساب محمي بـ trigger يقصره على system_admin، دفاعًا بالعمق فوق فحص الواجهة.
### Fixed during CI
- فحص pgTAP كشف نسيان دور `viewer` من قائمة "يرى كل شيء" — أُصلح قبل الدمج (45/45 pgTAP ناجح).
### Verified
- `bun run verify` نظيف (535/535 اختبار) + `supabase test db` (45/45 pgTAP) + تحقّق مباشر على الإنتاج بعد النشر.

---

## 2026-07-27 — Data Import: إصلاح فقدان البيانات الصامت + صلاحيات system_admin
تنفيذ مباشر بعد طلب المستخدم مراجعة شاملة لصفحة الاستيراد. تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Fixed
- عمود مستورَد لا يُطابِق حقلًا معروفًا كان يُفقَد صمتًا بالكامل (فُلتِر في التدفّق التلقائي، ومفتاح `__extra::` لم يكن يُفكَّك أبدًا، وأغلب الجداول لم يكن لديها `extra_data` أصلًا). أُصلح على مستوى Edge Function + migration (10 جداول) + التدفّق التلقائي (فلتر محذوف + احتياطان دفاعيّان).
- `import_batches_target_entity_check` كان يمنع 4 من أصل 10 أنواع كيانات قابلة للاستيراد (rfqs/tenders/follow_ups/quotations) من الإنشاء أصلًا.
- `system_admin cannot commit imports` — سُمح لـ system_admin بعمل approve/commit/rollback للاستيراد بقرار صريح من المستخدم.
### Changed
- التدفّق التلقائي (Auto-Import) يستدعي `generate_candidates` تلقائيًا بعد dry-run.
- `docs/ai-orchestrator.md` وثَّق 11 وكيل AI إضافي لم يكونوا موثَّقين (من أصل 14).
### Verified
- `bun run verify` نظيف (510/510 اختبار). Migrations مُطبَّقة ومُتحقَّق منها على الإنتاج. `import-pipeline` Edge Function أُعيد نشرها صراحةً (v33).
### Blocked / Future
- وكيلا AI `data_cleanup`/`contact_mapping` مبنيّان بلا واجهة مستخدم؛ `relationship_resolver` لا يزال يكتب لـ `raw_data` بدل `import_candidate_links`.

---

## 2026-07-27 — دفعة إصلاحات شاملة (9 مشاكل مُبلَّغة + الأشياء المؤجَّلة)
تنفيذ مباشر بموافقة شاملة مسبقة. تفاصيل كاملة في `docs/AI_HANDOFF.md`.
### Fixed
- خطأ "تعذّر إنشاء المسودة" (AI Draft) في متابعات My Day — قيم `channel` غير مدعومة تُطابَق الآن إلى ما يقبله وكيل `smart_followup_draft`.
- Agent Activity كان يقرأ من جدول `agent_runs` المهجور دائمًا الفراغ — أُعيد توجيهه إلى `ai_agent_runs` (البيانات الحقيقية).
- حقول "إضافة جديد" (شركة/مشروع) مفقودة في NewEntryDialog وفورمي المناقصات وجهات الاتصال — أُضيفت.
- بطاقات Projects/Reference Library كانت تُظهر تفاصيل قليلة رغم توفّر بيانات إنتاج حقيقية (verification_status، signage_package_status، source_confidence) — أُبرزت.
- قفل RBAC متكرر (منح sales_manager لحساب المدير الأعلى يمنع تصحيحه ذاتيًا) — migration تصحيحية ثالثة بنفس النمط المُثبَت، ثم **إصلاح جذري** لاحق (الحادثة الرابعة): `protect_last_manager()` كانت تمنع self-revoke لأي دور تجاري (sales_manager/executive) وليس فقط system_admin؛ ضُيِّق النطاق إلى system_admin فقط، مما يُغلق الحادثة نهائيًا دون الحاجة لـ migration يدوية مستقبلًا.
- فجوات توافق الجوال في صفحات أُنشئت بعد فحص 2026-07-14 (جداول overflow-hidden، شبكة عمودين ثابتة داخل dialog، صف KPI غير متسق).
- ثغرة brace-expansion (GHSA-mh99-v99m-4gvg) — أُصلحت فعليًا عبر ترقية eslint 10.x بعد فشل محاولة override سابقة.
### Security
- تصحيح ذاتي فوري: migration إصلاح Agent Activity أضافت سياسة RLS زائدة سمحت مؤقتًا لمستخدمين معلَّقين بقراءة `ai_agent_runs` (السياسة الأصلية `is_active_user()`-gated كانت موجودة أصلًا ولم تُكتشف في الفحص الأول لأنها أُنشئت ديناميكيًا). اكتُشف وصُحِّح خلال دقائق من التحقّق بعد النشر.
### Verified
- `bun run verify` نظيف بالكامل (typecheck + lint 0 أخطاء + 499 اختبار + build). `brace-expansion@5.0.8` مؤكَّد عبر `bun pm ls --all`. تحقّق مباشر لكل تغيير على بيانات الإنتاج الحقيقية عبر `supabase db query --linked` (قراءة فقط) بعد كل migration.
### Blocked
- تعيين أهداف مبيعات Faisal/Abdelrahman — لا حساب لأي منهما في `public.profiles` حاليًا.

---

## 2026-07-26 — Phase 5: مراقبة BOQ/package متغيّر حسب كل مقاول
كانت مطروحة كسؤال تصميم مفتوح من العميل، وليس مواصفة جاهزة. الاكتشاف الرئيسي: نموذج البيانات (`opportunities.project_id` + `opportunities.main_contractor_id` منفصلان) يدعم بالفعل عدّة فرص/مقاولين على نفس المشروع، كل واحدة بتتبّع مستقل تمامًا (مرحلة، حالة باكج، BOQ). الفجوة الفعلية: صفحة تفاصيل المشروع لا تُظهر هذا بوضوح.
### Changed
- لوحة "Opportunities" في صفحة تفاصيل المشروع تُظهر الآن لكل فرصة مرتبطة: اسم المقاول، حالة الباكج (`signage_package_status`)، وحالة BOQ — بجانب المرحلة والقيمة الموجودتين أصلًا. رسالة توضيحية تظهر تلقائيًا عند وجود أكثر من مقاول على نفس المشروع.
### Verified
- تحقّق حي عبر استعلام PostgREST مباشر على قاعدة بيانات محلية (مقاولان اختباريان على نفس المشروع، بحالتَي باكج وBOQ مختلفتين) قبل الالتزام — أُزيلت بيانات الاختبار بعد التأكد. `bun run verify` نظيف.

---

## 2026-07-26 — Phase 4: قائمة مراحل الصفقة (Milestone Checklist) + ملاحظات فنية
تنفيذ مباشر. ميزة جديدة بالكامل (لا يوجد مكافئ سابق في الكود، تأكَّد أثناء Phase 1's brainstorming).
### Added
- جدول `opportunity_milestones` (migration `20260726130000`): 7 عناصر ثابتة (RFQ Recvd، Quotation Sent، Meeting w Management، BAFO Request، Discount Sent، Final Negotiation، Received Contract)، كل عنصر يُعلَّم مستقلًا بغضّ النظر عن `sales_stage` الحالي أو حالة العناصر الأخرى. RLS بنفس نمط stakeholders/evidence_sources (سياسة واحدة موحَّدة، ليست 4 منفصلة).
- عمود `opportunities.technical_notes` (نص حر).
- لوحتان جديدتان في صفحة تفاصيل الفرصة: "Milestone Checklist" (بجانب Evidence)، و"Technical Notes" (ضمن تبويب Assignment).
### Verified
- `bun run verify` نظيف، `bun run test:db` 45/45، `supabase db lint --local` بلا أخطاء.

---

## 2026-07-26 — Phase 3: لوحات منفصلة للمبيعات والإدارة
تنفيذ مباشر بموافقة المستخدم. اتضح أن أغلب البنية التحتية موجودة أصلًا (`sales_targets`, my-workspace.tsx الشخصية) — الفجوة الفعلية كانت في التوجيه فقط.
### Fixed
- مندوبو المبيعات (`salesperson`) كانوا يهبطون على `/command-center` (نفس صفحة الإدارة) بدل لوحتهم الشخصية `/my-workspace` (التي تعرض هدفهم الفردي أصلًا). أصبحوا يهبطون على `/my-workspace` مباشرة.
### Added
- بطاقة KPI جديدة "Team Target" في `/command-center` (لوحة الإدارة) تجمع أهداف كل المندوبين (سنوي، مع fallback شهري) — يحل طلب "الإدارة تشوف الهدف الإجمالي".
### Verified
- `bun run verify` نظيف، 463/463 اختبار.

---

## 2026-07-26 — Phase 2: نقطة إدخال موحّدة + توحيد صفحات الـ pipeline
تنفيذ مباشر بموافقة المستخدم على العمل بشكل مستقل دون توقف للمراجعة بين كل خطوة. التفاصيل الكاملة في PR الخاص بهذه المرحلة.
### Added
- حوار "New Entry" موحَّد (`NewEntryDialog`) يجمع 5 نماذج كانت منفصلة (Intake/Lead/RFQ/Quotation/BOQ) خلف مصنِّف نوع واحد، مربوط بقائمة "+" العائمة الموجودة أصلًا في كل صفحة. توجيه بحت فوق دوال create* الحالية — لا جداول جديدة، لا تغيير في أي حارس أمان قائم.
### Changed
- صفحتا "RFQ & JIH Board" و"BOQ Center" أُلغيتا كصفحتين منفصلتين؛ محتواهما الكامل (بلا أي تغيير سلوكي) أصبح تبويبين داخل صفحة Quotations (التي تبقى الصفحة الوحيدة الناجية، حسب قرار العميل الصريح). الروابط القديمة `/rfq-jih` و`/boq` أصبحت إعادة توجيه لـ `/quotations؟tab=...` بدل الحذف الكامل، حفاظًا على أي رابط محفوظ مسبقًا.
### Verified
- `bun run verify` نظيف، بناء الإنتاج ناجح. فحص QA يدوي تفاعلي مؤجَّل (لا توجد أداة متصفح في هذه الجلسة).

---

## 2026-07-26 — Phase 1: إصلاحات UX سريعة ومنخفضة المخاطر
تنفيذ المرحلة الأولى من طلب تعديلات شامل من العميل (مصمَّم عبر brainstorming → spec → plan → تنفيذ مباشر بعد توقف subagent عن العمل بسبب حد الإنفاق الشهري). التفاصيل الكاملة في `docs/superpowers/specs/2026-07-26-phase1-quick-fixes-design.md` و`docs/superpowers/plans/2026-07-26-phase1-quick-ux-fixes.md`.
### Added
- حقول جديدة في نموذج Intake (`lead-tender-inbox.tsx`): Client Type، Project Type، Project Number، RFQ From، Date Received؛ وتحويل Scope وLocation من نص حر إلى قوائم منسدلة ثابتة (migration جديدة على `inbox_items`).
- `contacts.confidence_level` (High/Medium/Low) يحل محل الحقل الرقمي `confidence_score` في نموذج جهات الاتصال (migration جديدة، بيانات تاريخية مُرحَّلة تلقائيًا حسب حدود 70/40).
- قدرة "creatable select" جديدة في `ActionDialog` (خيار "+ إضافة جديد" داخل أي قائمة منسدلة)، مُفعَّلة الآن في قائمة اختيار المشروع بنموذج New RFQ.
- رسائل توضيحية بعد الإنشاء (RFQ وIntake) تُبيّن للمستخدم أين يجد السجل الذي أضافه.
- لوحة "View Details" على بطاقات RFQ في لوحة RFQ & JIH Board.
### Changed
- حُذف قسم "Recent" من الشريط الجانبي (ميزة Cmd+K "Recent" وقسم "Pinned" لم يتأثرا).
### Fixed
- **(اكتُشف أثناء العمل، غير مرتبط بـ Phase 1)** صفحة Vendors كانت تحاول كتابة `reference_prices`/`internal_rating` مباشرة في جدول `vendors` رغم أن migration من أسبوع مضى (`20260719120000`) نقلت هذين الحقلين إلى `vendors_private` — كان سيفشل أي حفظ لمورّد جديد بقيمة في أحد الحقلين. اكتُشف فقط لأن `types.ts` الملتزم كان قديمًا ولم يعكس هذا التغيير. أُصلح: `createVendor` يبقى يكتب في `vendors` فقط، وأُضيفت `upsertVendorPrivateData()` جديدة تكتب في `vendors_private` (بوابة RLS: مديرو خط الأنابيب فقط)، والحقلان في النموذج أصبحا يظهران للمديرين فقط.
### Verified
- `bun run verify` (typecheck + lint + test + build) نظيف بالكامل.
- `bun run test:db` (pgTAP): 45/45 ناجحة على قاعدة بيانات محلية جديدة.
- `supabase db lint --local`: بلا أخطاء.

---

## 2026-07-26 — إصلاحات متابعة بعد فحص شامل للنظام
### Added
- كشف تكرار في `import-pipeline` (`compareSignals()`) يقارن الآن `main_contractor` أيضًا (بجانب company_name وproject_name)، مستخدمًا نفس `normalizeCompanyName()` الموحَّدة — كانت `DedupSignals.main_contractor` معرَّفة وممرَّرة لكن غير مقارَنة فعليًا (فجوة صامتة من D1). قرار موثَّق في `docs/DECISIONS.md`.
- Migration توثيقية بحتة (`20260726100000_document_leads_source_owner_id.sql`، `COMMENT ON COLUMN` فقط) تُثبِّت `leads.source = 'import'` كقيمة رسمية وتوثِّق أن ترك `owner_id` فارغًا عند إنشاء leads من الخادم مقصود — لم تُنشَر بعد (بانتظار بوابة الموافقة المعتادة).
### Fixed
- 4 ملفات contract test فاشلة لـ `ai-orchestrator`/`service-key-resolver` بسبب `readdirSync(migrationsDir).find(f => f.includes("ai_orchestrator"))` يختار ملف migration خاطئ (ترتيب القراءة غير مضمون عبر 3 ملفات تطابق نفس الاستبدال الجزئي) — استُبدل بمسار صريح لكل ملف، مطابقًا للنمط المستخدم أصلًا في اختبار idempotency-fingerprint.
### Changed
- دُمجت 3 PRs من dependabot (`actions/upload-artifact` #72، `gitleaks-action` #73، `actions/checkout` #74) بعد تحقّق CI أخضر.
- حُذفت ملفات `.handoff/rbac-hardening-sprint8-*` (قديمة، منجزة عبر مسار آخر) وworktree `d1-normalize-company-name` المحلي (مدموج بالكامل، لا عمل فريد فيه).
- صُحِّحت ملاحظة قديمة/غير دقيقة في `docs/ROADMAP.md` تدّعي أن ملفات Docker غير متتبَّعة — كانت مُلتزَمة بالفعل منذ PR #113.
### Discovered (غير مُصلَح بعد — انظر `docs/KNOWN_ISSUES.md`)
- `bun audit` (v1.3.14) يطبع gzip خامًا غير مقروء بدل تقرير، مما أخفى ثغرتين **high** حقيقيتين على main: `brace-expansion` (عبر eslint) وpostcss (عبر vite) — كلاهما devDependency انتقالية غير مشحونة للإنتاج. فحص "Dependency audit" في CI أحمر على main حاليًا لهذا السبب.
- PRs dependabot #75/#76 (dependency bumps) معطوبتان بشكل منفصل (`bun install --frozen-lockfile` يفشل) ولا تُصلحان الثغرتين أعلاه إطلاقًا — لم تُدمَجا.

---

## 2026-07-23 — Pathfinder D1–D6: توحيد التكرار المعماري (6 PRs مدموجة)
مسح معماري كامل (Pathfinder، 2026-07-22) كشف 6 حالات تكرار/مخاطر عبر الكود، نُفِّذت كل واحدة في worktree منفصل، رُوجعت مرتين (بناء + مراجعة fresh-eyes مستقلة بعد فتح الـ PR)، ودُمجت جميعها إلى main بالترتيب #116→#117→#118→#119→#120→#121.
### Added
- helper خادم مشترك لإنشاء leads (`insertLeadServerSide`) يوحّد مساري `run_protenders_ingest` وimport `commit_candidates` (PR #119).
- migration لتوسيع قائمة الحذف المحكومة (`execute_approved_record_delete`) لتشمل `import_batches`، بحارس يمنع حذف الدفعات ذات السجلات الملتزمة (PR #120) — **نُشرت إلى الإنتاج 2026-07-23** عبر `supabase db push --linked` بعد preflight نظيف.
- اختبار انحدار يقفل حذف `/team.tsx` غير المحمي (PR #118).
### Changed
- توحيد normalization أسماء الشركات العربية في module مشترك (`company-normalize.ts`)، إزالة نسختين مكررتين (PR #116).
- نقل زر Scan Pipeline من `/ai-agents` إلى `/agent-activity` (PR #117).
- توحيد حساب KPIs (JIH الإجمالي، الفرص المُرسّاة) بين لوحتَي المندوب والمدير في `dashboard-helpers.ts` (PR #121) — أصلح أيضًا bug عمود `stage` المفقود من استعلامَي `awardedOpps`.
### Fixed
- إزالة صفحة `/team` غير المحمية (بلا beforeLoad role check) التي كانت تعرض روستر الشركة الكامل لأي مستخدم مسجّل دخول (PR #118، أولوية أمنية).
- حلقة إدراج leads في `run_protenders_ingest` كانت بلا try/catch — فشل صف واحد كان يُسقط الدفعة كاملة (اكتُشف أثناء مراجعة fresh-eyes، أُصلح في PR #119).

### Deployed (2026-07-23 ~13:35 UTC)
- migration `20260723120000_extend_delete_allowlist_import_batches.sql` مُطبَّقة على `lrfdtoexyeghrzynapyn` (preflight نظيف، lint نظيف بعد التطبيق).
- `import-pipeline` v31→v32، `sales-os-api` v38→v39 — فحص صحة (401 غير مصادَق، متوقَّع) ناجح على كليهما. `ai-orchestrator`/`error-ingest` لم يُنشرا (بلا تغيير، مؤكَّد v26/v10).
- الفحوصات الوظيفية وUAT على الإنتاج متبقية يدويًا (قائمة التحقق في Obsidian).

---

## 2026-07-20 — Data Import to Live CRM (Part 3/3)
### Added
- التزام المرشّحين المعتمَدين إلى الـ CRM الحي (PR #108).


## 2026-09-07 — بيئة فحوص مؤقتة

أضيف Isolated Readiness: قاعدة Supabase مؤقتة داخل GitHub Actions، 13 حسابًا و5 عوامل MFA. لا أسرار إنتاج أو مشروع مدفوع. التحقق السحابي ونقل بوابات النشر ما زالا مطلوبين قبل تعطيل حسابات الإنتاج. راجع docs/isolated-readiness.md.

الفحص المعزول كشف 403 على notifications في القاعدة الجديدة: أضيفت مهاجرة 20260928130000 بمنح SELECT فقط، مع اختبارات عزل المستلم ومنع الحساب الموقوف. المهاجرة غير منشورة على الإنتاج.

التحقق التالي نجح في 74/75 اختبارًا وكشف أن لوحة القيادة تستدعي sales_report_insights تلقائيًا لدور viewer رغم رفض الخادم له. صارت الواجهة تشترط canManageSalesPipeline نفسها، مع مفتاح تخزين مؤقت خاص بالمستخدم والأدوار.

نقل فحوص الأدوار وMFA إلى قاعدة مؤقتة داخل GitHub Actions؛ Production Readiness يعتمد نجاحها ثم يفحص الدخول العام وحماية الصفحات على الموقع المنشور دون TEST_* secrets. لا تغيير لبوابة هوية canary أو الموافقة على النشر. تعطيل حسابات الإنتاج ينتظر نجاح المسار البديل على main.
