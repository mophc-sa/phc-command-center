# AI Handoff ⭐ — PHC Command Center

## 2026-12-24 (latest) — Ant Design rollout, all pages (phased): phases 1, 2, 3a merged; 3b in Draft PR #499 (branch feat/antd-action-dialog, last commit 09fcba1, CI green, not merged, not deployed)
Done: #496 (app shell on antd Menu/Drawer, global `AntdProvider` in `_authenticated/route.tsx`, StatusPill/EmptyState/Panel), #497 (home + command center), #498 (sales lists) merged into main. #499: `ActionDialog` (52 call sites) on antd Modal/Input/Select/Checkbox, `RecordLifecycleMenu` on antd Dropdown; Escape fix: Select `transitionName=""` because a fading popup stays on top of rc-portal's global Escape stack and swallows Escape; e2e picks options from `#<field>_list`. Pitfalls: antd CSS beats Tailwind `hidden`/`sm:` on antd components (put them on a wrapper); no Button inside Link. **Not done:** visual check with a real login; merge of #499 awaits Mo; nothing deployed. Update: #499 merged (main c216cd9, Mo approved). Phase 3c #500 merged (main baafc5f, Mo approved). Phase 4a Pricing (buttons, tabs, dialogs, native fields across 28 pricing files) in Draft PR #501 (branch feat/antd-pricing), CI green, awaiting Mo; select handlers now get the value, not the event. Next: 4b pricing tables (14 shadcn tables), then, Projects, Admin & Settings, remaining pages.

## 2026-12-24 — finance mirror + Ant Design released to production (Mo's approval; PRs #492, #493 merged, main 7b8427b)
Done: migrations `20261223100000`..`160000` applied to production through the Supabase SQL editor (each file checked by SHA-256, history rows inserted by hand; history = 273 = main; 12 tables with RLS and `audit_session_boundary`); `ai-orchestrator` deployed with `ledger_tag_suggester` and preferences (`ai-preferences.ts` new; no-auth POST 401, OPTIONS 200); frontend deployed with `bun run deploy`: Cloudflare version `21dbb323-8da9-4898-a2ad-63e01bfd90f9`, previous `baf50aa1-2460-43ba-9987-d873e6afc2fa` (rollback: `wrangler rollback baf50aa1…`); finance routes answer 200. Types regenerated in draft PR #494. Before merge CI caught a real gap (mirror tables lacked the supplier session boundary) fixed by `20261223160000`. **Not done:** measure the tag suggester on Ahmed's real file before trusting it; browser test on production with a real login; journal-file upload, budget save/approve and AI risk analysis never exercised after the redesign; ai-orchestrator was deployed with `supabase functions deploy` after the dashboard editor refused the bundle (HTTP 400).

## 2026-12-24 (latest+4) — pricing file "what now?" bar + how-to guide (branch feat/pricing-next-step, commit 691c63d, Draft PR #495, not merged/deployed)
Done: `NextStepBar` + `HowToGuide` on `/pricing/$id`, pure helper `src/lib/pricing-next-step.ts` (+ tests); read-only, no DB/permission change; USER_GUIDE updated. In progress: Mo's review; real-login and RTL browser check not done. Next: after about a week of use decide on option C (pricing redesign, high risk). Draft #494 (types + handoff) still awaiting Mo.

## 2026-12-23 (latest+3) — finance Ant Design redesign (branch feat/finance-antd-redesign, last commit 363d0e5, pushed; Draft PR #492 is the ledger branch, not merged)
Done: finance pages converted to Ant Design inside `AntdScope` (finance route chunks only): home, collections, statements, allocation + AI suggestions panel, budget, upload ledger, project profit, contracts and tenders; shared `useFinanceUi` (antd toast + confirm), `charts.tsx`. bun 3764 pass, tsc + build clean; browser-checked on local data (ledger-sync, project-profit, finance-deals render). Not done: USER_GUIDE section + section 10 + footer, DECISIONS entry; Arabic/mobile check; browser test of upload/save/delete/lock actions after conversion; contract cards in `components/phc/contracts/*` still use sonner (shared with sales). Bundle: about +0.46 MB gz, finance chunks only.

## 2026-12-23 (latest+2) — preferences + finance "Needs you today"
Done: `/finance` "Needs you today" (read-only), AI working standard in every prompt (v8), per-person AI preferences + feedback hints (migration `20261223150000`, orchestrator change). Needs on release: apply migrations 1-6 of this branch (approval), deploy `ai-orchestrator`, `bun run gen:types`. Not built: cross-role daily brief with urgent push, continuous deadline watch (sales automations already raise overdue follow-ups), web search with sources (needs a vendor/key decision and a source allow-list).

## 2026-12-23 (latest+1) — finance AI agent
Built `ledger_tag_suggester` (schemas/guardrails/prompts/registry, `LedgerTagSuggestions.tsx` on /ledger-allocation, 3 Deno tests). Needs: deploy `ai-orchestrator` (approval), provider key/model set, then measure acceptance vs Ahmed's real tags on the Jan file before trusting it. Browser pass on finance pages done 2026-12-23 (all green; one bug fixed: runs filter matched raw status). Not tried: the new panel in the browser (needs a live model).

## 2026-12-23 (latest) — Inner tables + Collections certification (branch feat/finance-ledger-mirror, uncommitted, no PR)
**Done:** migration `20261223140000_ledger_edit_delete.sql` (rule update/delete, clear tags, clear class, delete account, delete draft budget; pgTAP 54/29 green); `TableSearch` filter component; filter/edit/delete wired into /ledger-sync, /ledger-allocation, /ledger-reports (filter + export), /budget, /collections (now shows submitted/certified/received). bun 3753 pass, tsc + vite build clean.
**In progress / Next:** browser pass not yet run on these changes (MFA aal1 gate, Arabic RTL + mobile, month lock/reopen, Excel export, revised budget, both-roles preparer check); USER_GUIDE section text + section 10 not yet expanded; types.ts not regenerated. Still awaiting Mo: T5/T6 decision and approval to commit + open Draft PR.

## 2026-12-23 — Ledger mirror 7-0 to 7-3 (branch feat/finance-ledger-mirror, worktree .claude/worktrees/finance-ledger-mirror, not pushed, no PR)

**Done:** migrations `20261223100000_ledger_mirror.sql` + `20261223110000_ledger_mirror_reports.sql`; parser/actions in `src/lib/finance/`; pages `/ledger-sync` (upload, management map, month locks), `/ledger-allocation` (tags, wording rules, cost-centre↔contract), `/ledger-reports` (statements, ageing, project profit, data quality); nav entries; USER_GUIDE section. Trial balance upload + tree rebuild + suggested map are in `/ledger-sync`. Tests: 33 + 40 pgTAP (local phc DB 56322, rolled back), 24 bun for ledger code; the real 2025 trial balance and the real Jan-2025 journal run end to end through the real functions. **Also done:** budget 5-1 + 7-4 (`20261223120000_budget.sql`, `/budget`, 25 pgTAP). **Update (2026-12-23, later):** D5 settled by Mo: light payment model. `20261223130000_invoice_certification.sql` adds certified amount/date to invoices, `contract_invoice_certify` (finance), view `contract_certification_summary`; contract card shows submitted → certified → received. pgTAP `contract_billing` 34/34, bun 3746 pass, tsc clean. Phase 2 is therefore done in its light form (no retention/certificate model unless real contracts show retention). Not done: `/collections` does not show certified; types.ts not regenerated; no browser run. Still open: T5/T6 decision, commit + Draft PR approval.

**Status of the old phases (checked 2026-12-23):** #482 is merged and #481 is docs only; main already has legacy-contract entry (Phase 0 code), billing, variations and costs; Phase 1 is replaced by the mirror (7-1); **Phase 2 waits on D5 = C** (Mo, 2026-12-19: read 3-5 real contracts first, form in `docs/finance-d5-contract-questions.md`); Phases 3, 4, 6 need Phase 2 and months of mirrored actuals. **Not done:** T5/T6 (month lock in the manual record RPCs, manual | mirror | difference on the contract card) because "the mirror replaces manual cost entry" is still Mo's open decision; budget revenue layers, bank guarantees, Excel template; the year-end trial balance can only check a journal whose period ends on its date (a full-year 2025 journal is still needed); accounts the trial balance omits (zero at year end) come from the journal without a parent; Phases 0-6 and R2/D5; no browser run of the pages (no logged-in session here); `finance_assistant` (branch feat/finance-assistant) is not wired into the allocation page. **Env:** the shared node_modules lacks `unpdf` (declared, locked); this worktree has its own `bun install`, and with it `tsc`, eslint (0 errors), `vite build` and the full bun suite (3732) are clean. Migrations were NOT applied to any remote DB.

## 2026-12-20 — Response speed: prefetch on hover, no network lookup per action (branch `perf/response-speed`, frontend only, no migration, not deployed, Draft PR)

**Measured first** (from the office network): one Supabase round trip (Tokyo) = 0.37–0.45s; a cached 780-byte chunk from the app = ~0.34s; the database is not the cost (largest table ~1,700 rows, `profiles` 17 rows). Three changes: (1) `defaultPreload: "intent"` in `router.tsx` — the comment there already claimed hover-prefetch but the option was never set, so every click downloaded the page's code first; (2) `getLocalUser()` (`src/lib/auth-user.ts`) replaces `supabase.auth.getUser()` in the 22 action modules under `src/lib` — each action paid a ~0.4s auth-server lookup before its own call; route guards keep the server lookup; (3) the `_authenticated` guard fetches `profiles` and `user_roles` together (one round trip fewer on every cold start). **Tried and dropped:** caching the guard result — a probe showed TanStack Router does not re-run a retained parent layout's `beforeLoad` on sibling navigation, so there was nothing to save. **Tests:** bun 3,720; typecheck; lint 0 errors; build; two new guards in `query-performance.contract.test.ts`. **Not verified:** before/after timings in a signed-in browser. **Not changed (needs a decision):** the database region — see the PR.

## 2026-12-20 — Supplier emailed link, slice 3 (branch `feat/supplier-link-send`, not deployed)

The pricer's `SupplierLinkPanel` shows the link and code once (only hashes are stored); the pricer sends the message themselves (`mailto:` or copy) because only the compose modal may call `send_email` (enforced by `email-send.contract.test.ts`). To email suppliers automatically, change that rule deliberately and add the sender to the test. The supplier's copy is built in the browser (`supplier-link.ts` `copyRows` + SheetJS; PDF = print). The link feature is now complete end to end but NOTHING is deployed: three migrations, the `supplier-link` function and the frontend are all still on branches.

## 2026-12-20 — Supplier emailed link, slice 2 (branch `feat/supplier-link-page`, not deployed)

To know before you touch it: (a) `supplier-link` is the only unauthenticated function that reaches supplier data; its whole surface is `_shared/supplier-link.ts`, keep it thin; (b) the session lives in `sessionStorage` per token, never in a cookie or URL; (c) the page reuses `InvitationForm` through its `actions` prop, so a rule change to the form applies to both portals; (d) CORS allows only the app origin (`corsHeadersFor`); (e) nothing creates links from the UI yet (slice 3). Deploy needs `supabase functions deploy supplier-link` plus the three migrations: not done.

## 2026-12-20 — Supplier emailed link, slice 1 (branch `feat/supplier-link-db`, not deployed)

To know before you touch it: (a) the link path has NO user: `supplier_quotes.created_by` and `supplier_invitation_submissions.submitted_by` are NULL, the audit actor is NULL/`system`; (b) never raise on a wrong code in `supplier_link_verify`, a raise would roll back the failed-attempt counter; (c) sessions die when the link is revoked, re-issued, locked or expired (`_supplier_link_session_invitation`); (d) any change to submit/read rules goes in `_supplier_submit_core` / `_supplier_invitation_read`, both portals use them; (e) the sweep pins the link API: only issue and revoke are open to signed-in users. Next: slice 2 Edge Function and page, slice 3 email and PDF/Excel copies.

## 2026-12-20 — Legacy contract entry (branch `feat/legacy-contract-entry`, migration `20261220100000`, not deployed, Draft PR)

`contract_legacy_record` is the only way to create an approved contract without a quotation; it bypasses the maker-checker rule (D4) on purpose, for finance only, and says so in the audit log. `contracts.origin` is guarded in `contracts_terms_guard`. Gaps: no opening balance for pre-system invoices; the B2 approval RPCs still need the deal owner or a pipeline operator. Related read-only page lives in PR #482 (`/finance-deals`).

## 2026-12-20 — Contracts and tenders for finance (branch `feat/finance-deals`, not deployed, PR against main)

`/finance-deals` is read only and frontend only: it reads `opportunities` (with `contracts.terms_status`) and unconverted `tenders` under existing row security. Groups come from the canonical stage; totals use `toRec().value`. It does not open the billing chain for contracts won before the system: that is T1 (legacy contract entry) in the finance plan, still to build.

## 2026-12-18 — AI tender-file reader (branch `feat/tender-file-reader`, migration `20261218100000`, not deployed, PR against main)

To know before you touch it: (a) it is **off** (`tender_reader_settings.mode`); the GM switches off → shadow → live from the panel; shadow shows proposals and refuses apply. (b) The text is extracted **in the browser** and staged by RPC; the server verifies every quote against the staged text, so the evidence is only as honest as an authorised pricer's browser (an integrity limit, not a privilege one). (c) Rules classify files and read clean BOQ sheets; the model reads text chunks only and never sees a drawing. (d) Nothing writes `boq_lines` except `tender_proposals_apply` → `pricing_boq_import` / `pricing_boq_line_update`; no money field exists in the schema, the table or the prompt, and `figure_set_by` / `figure_set_agent` are untouched. (e) `normKey` exists twice (TS `tender-read.ts`, SQL `tender_norm_key`) with the same test vectors on both sides; change both. (f) `.ifc` is `bim_model` / `not_supported_yet`: the extension point is `classifyFile` + a new reader in `tender-read-extract.ts`; nothing else. (g) Evaluation: `bun scripts/eval-tender-reader.ts` on `tests/fixtures/tender-reader/cases.ts` (8 invented packages, recorded model answers incl. bad ones): lines 100%/100%, quantity precision 100% (recall 90%: one wrong recorded quantity is refused, not guessed), unit, screen, finish 100%. This measures our rules and defences, **not** a real model; real accuracy comes from shadow mode on real files.

**Release steps (Mo):** merge; `db push` `20261218100000` (additive); deploy `ai-orchestrator` only; frontend release; `bun run gen:types`; GM sets mode to shadow; read the shadow comparison on a few real files; then live. Rollback: mode off (instant), `wrangler rollback`, the migration only adds objects. **Open:** Q1 tender text goes to the AI provider (confirm NDA terms); Q2 only the GM switches shadow → live.
## 2026-12-17 — Released: tender express lane and finance fixes (production)

#475 and #478 are live (migrations `20261217110000`–`150000`; frontend `911ccac4-0d7b-4a84-8d18-95ea4cf7e07e`, previous `61b9018b-4c2e-47c6-b806-d699c59d4f28`). Details in CHANGELOG. The two entries below that say "not deployed" are history. Express cap = SAR 300,000 (Mo). **Open:** (1) nobody has opened the new screens in a browser; (2) `bun run gen:types` still to run; (3) next in Mo's order: the AI tender-file reader (PDF Issued-For-Construction drawings first, `.ifc` later; it proposes lines, a person applies), then importing project expenses from accounting; (4) Ahmed's "Preview button" note needs a screenshot to know which control; (5) Mo owns the Supabase/GitHub approvals for each release.

## 2026-12-17 — Finance fixes from Ahmed Zaid (branch `feat/finance-p1-small-fixes`, migrations `20261217120000`, `130000`, `140000`, `150000`, not deployed)

One PR, six items; details in CHANGELOG and DECISIONS. To know before you touch it: (a) free sheet columns live in `boq_lines.extra` with definitions on `boqs.extra_columns` (per BOQ, not per revision: a deviation from the brief, justified in the migration header); `pricing_boq_import` and `pricing_file_client_round` were re-issued only to copy the new columns, so any later change to those two must start from `20261217130000`. (b) Finance margin edits: `pricing_file_set_line` / `pricing_file_set_inputs` now admit `can_set_pricing_margins`, with the floor refused at 23514 and typed prices left to the GM; build and propose are untouched. (c) **Pricers could not upload files at all** (documents INSERT and attachments storage policies lacked `estimation_manager` / `finance_manager`); fixed in `20261217150000`, replace/delete of someone else's file is still the uploader's or a commercial manager's. (d) `boq_lines` and `boqs` use column-level SELECT grants: a new column is unreadable until granted (done for the new ones). Local DB is at `20261214140000`: pgTAP for the mail_* suites and `pricing_file_due_and_notice` needs the 12-15/12-16 migrations replayed first. Next: P2 (AI BOQ reader, fills comply / drawing / finish), P3 (cost-centre import), release of this PR and #475 by Mo.

## 2026-12-17 — Released: BOQ sheet, file viewer, internal estimate column (production)

#474 is live: migration `20261217100000`, frontend `61b9018b-4c2e-47c6-b806-d699c59d4f28` (previous `d4950026-6cf4-4354-8777-34dd4f8d6010`). Details in CHANGELOG. The entry below that says "not deployed" is history. Open: PR #475 (tender express lane, built by the `pricing-express` session) awaits Mo's decision on the SAR 500,000 cap and its own release approval; it must merge `main` first.

## 2026-12-17 — Pricing express lane (branch `claude/pricing-express-lane-497b92`, migration `20261217110000`, not deployed, PR against main)

Mo's decision of 2026-12-17: every NEW pricing file may be priced by the system from the 2025-2026 price book and approved by Zayed alone (no supplier round, no Kalas step). Design `docs/superpowers/specs/2026-12-17-pricing-express-lane-design.md`; decision lines in DECISIONS. **Figure-setter:** the system (`internal_prices.figure_set_agent = 'express_pricer'`, `figure_set_by` NULL), stamped only under a flag raised inside `pricing_express_approve`; a human change of the figure clears it, so Zayed still cannot approve a price he typed. **Cap** `express_max_file_value_sar` = SAR 300,000, set by Mo on 2026-12-17. Lines with no evidence need Zayed's typed cost (`pricing_express_set_cost`; per-line source in `pricing_express_lines`). Approval is one transaction and refuses a moved price. Decision capture skips system-priced lines (no self-confirming book). pgTAP `pricing_express_lane` 71/71; whole pricing/price_book/sweep set green with the migration (sweep's pinned state-map count edited 15 → 18). Builds on #474 (BOQ sheet), already in main. **Not done:** browser test of `ExpressReview` and the Package button; real-file dry run; override-rate view; `db push`, `bun run gen:types` and frontend deploy (all need Mo).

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

## 2026-12-16 — Outlook category *PHC Pricing* (branch `feat/mail-category-pricing`, migration `20261216110000`, **not deployed**)

Part 2 of Marie's stage 2. Tagged mail → `outlook-sync/category-pass.ts` → `info_mail` `via='category'` → files via `_shared/mail-request-core.ts` → `mail_request_read` as the service (`checkAccess(…, service)`: service only on category rows) → `mail_category_apply` → pending-review request, the tagger's, JIH. Not auto-approved: approval routing is client-side (`approveIntakeForPricing`). **Deploy:** migration, `ai-orchestrator`, `sales-os-api` (shared core refactor), `outlook-sync`. No frontend change. **Next:** part 3, AI suggestions from each inbox. Untested against a real mailbox: the Graph `categories/any` filter (falls back to category-only on 400).

## 2026-12-16 — New Intake reads one email (merged `0cd29e7`; migration `20261216100000` and functions deployed; frontend release of `ee037c1` in progress)

Mo moved Marie's stage 2 forward and widened it: read from each user's own mailbox, not only info@ (the info@ pass has never run — `INFO_MAILBOX` unset, `info_mailbox_state` empty). Decisions in DECISIONS 2026-12-16. Part 1 built here: paste link/text → `outlook_read_request` (sales-os-api, `handlers/mail-request.ts`) → `info_mail` row `via='link'` → attachments to `documents` → agent `mail_request_read` as the caller → form suggestions (`src/lib/mail-request-fields.ts`) → on save `mail_request_attach` + `linkDocument`. Parsing in `_shared/mail-link.ts` (new-Outlook `AAQk…` links are conversation ids: newest message of the thread is read). **Not built yet:** part 2, Outlook category *PHC Pricing* → auto intake + send; part 3, AI scan of each user's inbox → suggestions to confirm. **Deploy:** migration, `sales-os-api`, `ai-orchestrator` (new agent), `outlook-sync` (via filter), frontend. Also fixed: Intake missing from the sales-team sidebar (Marie's roles bd_manager+sales_manager+sales_ops+salesperson → reduced nav without `/lead-tender-inbox`).

## 2026-12-15 — Released: Daily 10, researcher, save & send to pricing (production)

The three 2026-12-15 entries below that say "not deployed" are history; all three are live on `lrfdtoexyeghrzynapyn` and agent.phc-sa.com.

- **#463 save & send to pricing:** migration `20261215120000` pushed (3 triggers present, 8 of 9 open files got `due_at`); merged `9884211`; Cloudflare version `c4552aba-9d7e-4c93-aecf-7ccf1044e999`.
- **#461 Daily 10 + #462 researcher:** fixed the supplier-isolation sweep (boundary policies on 7 tables, `has_app_access` checks in `target_priority`/`target_pick_close`, `normalize_project_key` revoked from clients) and lint; merged `3f3637d`, `d66b8f2`. Migrations `20261215100000` and `20261215110000` pushed with `--include-all` after a dry run listed exactly those two. Verified: 69 research queries, 2 Daily 10 owners, 4 cron jobs, 7 boundary policies.
- **Functions (deployed by name):** `ai-orchestrator` v52 → v53; `research-collect` v1 (new, `verify_jwt` false; POST without the key → 403). `APIFY_TOKEN` set by Mo (checked by name only). `research_settings.active = true` (cap $150/month, 5 leads/day); first fetch 00:30 UTC.
- **Target import `targets-2026-12`:** 75 projects from the two sheets (rehearsed in an aborted transaction first), all owned; 224 November follow-ups cancelled. Output kept in gitignored `scripts/targets/out/`.
- **Frontend:** canary run 49519307257 → readiness 49521492441 (green) → production run 49522358200; Cloudflare version `a8084cfb-d36c-4bed-95c6-590f718991f8` from `d66b8f2`; site returns 200.
- **Rollback:** frontend `wrangler rollback c4552aba-9d7e-4c93-aecf-7ccf1044e999`; `ai-orchestrator` back to v52; researcher off with `update research_settings set active = false`.
- **Open:** Mo runs `bun run gen:types`; check the first research fetch tomorrow; Marie's stage 2 (forward to info@) after a week of use.

## 2026-12-15 — Target researcher + one score on Project Radar (branch `feat/target-research`, stacked on #461, migration `20261215110000`, **not deployed**)

Mo asked for the system to find new clients beyond the sheet (R1–R6 in DECISIONS; Fable 5.2 reviewed the design, its 11 points are folded into the spec). Apify is in from the start (R6, Mo's call).

- **DB (`20261215110000`):** `lead_priorities()` (Discovery's one score); `research_settings` (one row, **`active = false`** until Mo switches it on; cap $150, 5 leads/day, backlog 25, fetch cap 40), `research_queries` (43 seeded: 12 RSS + 12 Apify daily, 19 owner weekly, plus up to 30 won-client queries generated at push), `research_runs` (spend ledger: reserve → settle/release, advisory lock, refuses under $1 left), `research_items` (unique URL and title hash). Functions for service_role: `research_due_queries/store_items/limits/gate/claim/item_failed/ingest/archive_stale`, `research_reserve/settle/release/spend_month`, `target_pick_owner` (the import's owner rule, promoted; the import keeps its pg_temp copy for now), `normalize_project_key` (Arabic folding). `research_accept()` for people. `source_registry` rows `research:news`/`research:google` approved; `ai_usage_limits` row `research` (200). pg_cron `research-fetch` 00:30 UTC, `research-classify` */15 00–02, `research-archive` 03:00 — reuses the Vault `outlook_sync_key`. pgTAP `target_research.test.sql` 32/32, Daily 10 still 25/25.
- **Agent `target_research`:** serviceCallable, entity `research_items`, headline + publisher + date only, strict schema with no person field; orchestrator bills it as `research`, not `mailbox`. `ai-info-mail.deno-test.ts` widened to allow it.
- **Collector `supabase/functions/research-collect`** (`verify_jwt = false`): `collect.ts` is RPC-only and tested with fakes (13 Deno tests); Apify actor `apify~google-search-scraper`, one run for all due Google queries, leads enrichment forced off.
- **UI:** Project Radar sorts by priority, shows Priority/hold label, a *Research* filter, `ResearchFindBlock` (links, possible duplicate, early), **Accept** (stage + contractor + confirm suggested company) and reject reason codes (`code: note`).
- **Release (each Mo's approval):** merge #461 first, then this; `db push`; Mo sets `APIFY_TOKEN`; deploy `research-collect` and `ai-orchestrator`; frontend; `bun run gen:types`; Mo reviews `research_queries` and sets `research_settings.active = true`.
- **Not verified:** no live Google News / Apify call was made (tests use fakes); the `site:` and `when:` behaviour and real headline quality are unmeasured until the first run.

## 2026-12-15 — Save & send to pricing (branch `feat/intake-one-click` from `main`, migration `20261215120000`, **not deployed**)

Marie's RFQ-intake feedback, Fable 5.2 consulted. Mo chose: one button for reviewers, the in-app bell for Estimation, stage 1 before email prefill (DECISIONS 2026-12-15).

- **Form (`NewIntakeDialog.tsx`):** `canReviewIntake(roles)` → fast track. Required: source, request type, project, company, deadline; contact and phone not. `pricingAssumption` field, checked before the save when BOQ is unticked. Save → `approveIntakeForPricing` → deal page (tender → `/tenders`). Unknown type → review queue as before. Approval failure after the save → toast + review queue, no duplicate.
- **DB:** `pricing_files.due_at` filled from `rfqs.response_due_date` on insert/`rfq_id` change, synced on RFQ date change (only while it still equals the old date), open files backfilled (9 in prod). `pricing_file_events` received → bell to `estimation_manager` (`pricing_received`, dedupe per file). pgTAP `pricing_file_due_and_notice.test.sql` 7/7.
- **Production facts (read-only, 2026-12-15):** 9 pricing files, all `received`, none with a date; the estimation manager has no mail connection; BD manager does.
- **Next (stage 2, not started):** Marie forwards the RFQ to info@; widen the info@ pass to internal forwards (`info-mail.ts:51-54`, `info-pass.ts:120`), read the full body not `uniqueBody` (`graph-client.ts:236`), credit the forwarder in `info_mail_create_intake`, copy file attachments into the `attachments` bucket.
- **Not verified in a browser:** the fast track needs a reviewer login and the preview runs on the prod DB without this migration.
- Separate: the researcher is PR #462, stacked on #461.

## 2026-12-15 — Daily 10 target accounts (branch `feat/target-daily-10`, migration `20261215100000`, **not deployed**)

Mo asked for target-account cards, a priority score, 10 a day for Marie, and a PHC research agent. CEO and engineering reviews (condensed) plus Fable 5.2 reframed it: November's 109 targets / 224 follow-ups had 0 completions, so v1 is the **Daily 10** as a test instrument; full card editing and the research agent wait for a two-week gate. Decisions D1–D7 in DECISIONS.md.

- **DB:** `leads.company_id/contact_id/next_touch_on` (backfilled from `extra_data.company_id`), `companies.phone`, `target_daily_owners` (seeded marie@ / fisal@), `target_daily_picks`, `target_daily_runs`; `target_priority()`, `target_daily_build()` (pg_cron `target-daily-10`, 02:00 UTC Sun–Thu), `target_daily_list()`, `target_pick_close()` (logs an activity, sets `next_touch_on`), `target_daily_summary()`. Writes only through DEFINER functions; explicit grants (the project does not auto-grant). pgTAP `target_daily_10.test.sql` 24/24 locally.
- **Import:** `bun scripts/targets/import.ts --as <email> a.xlsx b.xlsx` → `scripts/targets/out/targets-2026-12.sql` (gitignored; holds names and numbers). Runs as a person through JWT claims: **no source is agent-approved on production**, so an insert without a user fails `lead_guard`. It also does D2 (Abdelrahman's `targets-2026-11` leads to Marie/Faisal) and D5 (cancels November follow-ups still scheduled/due/overdue, with a note). Undo by `extra_data.tag`. Checked on the local DB with a synthetic sheet and ROLLBACK.
- **UI:** `TargetDailyPanel` at the top of My Workspace (owners only), `TargetDailySummary` on Sales Management → Follow-up & priorities.
- **Release order (each needs Mo's approval):** `db push` → Mo downloads both sheets as .xlsx and runs the import (review the SQL file first) → frontend deploy → Mo runs `bun run gen:types`. The first list appears the next working morning or with *Build today's lists*.
- **Phase 2, only if the gate passes:** card editing and photo upload, `target_research` agent (the orchestrator's provider adapter has no tool loop or web search yet), project-news radar.

## 2026-12-14 — RFQ pricer released to production (Mo's approval, 2026-12-14)

Merged #453–#457 into `main` (`b314ec1`). `db push` of `20261214100000`, `110000`, `115000`, `120000`, `130000`, verified read-only (`migration list`, 6 functions, capture trigger, USD→SAR 3.75). Archive loaded: **9,029 lines · 15,361 prices · 232 tenders · 2,400 dated · 402 allowed words · 0 excluded leaked**, identical to the local load. The Management API refuses `load.sql` (5.7 MB, HTTP 413), so `build.ts` now also writes `book/load-parts/NN.sql` (whole tenders per part, 00 clears, the last dates and refreshes the word list); run them in order, re-run from 00 after a failure. `ai-orchestrator` deployed (no-auth POST 401, OPTIONS 200). Frontend deployed from `main`: Cloudflare version `d38f277e-385d-4b2e-85c9-8bc7de951ec7`, previous `243532d3-bf89-4ec2-af6c-4faeca3b73f3` (rollback: `wrangler rollback 243532d3…`); `/`, `/approvals`, `/pricing`, `/pricing/settings` 200, `/auth` 307. **Second release the same day (Mo's approval):** #459 merged (`9e35d5a`), `20261214140000` pushed (3 functions; match key verified on production), frontend `6eb138bd-4b74-4bd8-bd32-206fce21d44b` (previous `d38f277e…`). Read-only check on production data: band for identification / wall / unlit / 0.06 m² = 45.00 – 60.49 – 109.61 SAR from 5 tenders (newest 2026); redacted comparable text keeps type, size, material and RAL codes. **Not yet tried in a browser:** production has 9 pricing files and **no BOQ lines at all** (`boq_lines` = 0), so the panels show nothing until a BOQ is imported into a file.

## 2026-12-14 — RFQ pricer step 5: learning loop and scoreboard (branch `feat/price-book-scoreboard` on step 4, migration `20261214130000`, **not deployed**)

Trigger `internal_prices_zzzz_price_book_capture` (AFTER UPDATE OF status, to `gm_approved`) writes `price_book_decisions` per line from `pricing_selling_grid` (supplier unit = materials/qty, so the screen price when chosen), `pricing_file_lines.built_selling_price`/qty and `price_book_revision_bands`. Runs as the approver: a non-cost approver captures nothing (shortcut comment). Wrapped in an exception block, so a failure is a WARNING and the approval stands; pgTAP proves it with no FX rate. Table: SELECT for cost readers/pricers, no write grants. `price_book_scoreboard(_months)` and `price_book_promotion(_months)` are INVOKER; the panel is `PriceBookScoreboard` on `/pricing/settings`. pgTAP `price_book_decisions.test.sql` (12). Not built: extraction accuracy, intake completeness and AI-vs-human corrections from the spec's scoreboard list.

Also fixed on #453 and merged forward: `price_book_lines.test.sql` picked its fixture by tender code and counted all prices, which broke with the archive loaded locally.

## 2026-12-14 — rfq_pricer redaction (on `feat/rfq-pricer-agent`, migration `20261214115000`)

Mo decided "strip names first" for the NDA question. `price_book_vocabulary` (materialized: words in ≥8 distinct tenders' descriptions) and `price_book_redact(text[])` (SECURITY DEFINER, service_role only). The loader sends all free text through it in one call per chunk; an rpc error throws and a length mismatch returns AI_INPUT_INVALID, so nothing raw is sent. `load.sql` ends with `REFRESH MATERIALIZED VIEW public.price_book_vocabulary`; before the load only numbers pass. Locally 402 words qualify. Arabic is mostly removed (archive rarely repeats it). pgTAP `price_book_redaction.test.sql` (7), Deno +2 (153).

## 2026-12-14 — RFQ pricer step 4: comparables panel (branch `feat/rfq-pricer-ui` on step 3, migration `20261214120000`, **not deployed**)

`price_book_revision_bands(_revision_id)` returns every line of a revision in chunk order with its attributes, cost and selling band (SAR) and up to 5 comparables, in one call. Evidence is withheld (NULLs, empty comparables) unless `can_read_commercial_cost` or `is_pricer`; the band functions run behind a gating subquery with `OFFSET 0` because a LATERAL set-returning call otherwise runs before the WHERE (and raised for non-readers). pgTAP `price_book_revision_bands.test.sql` (6). Frontend: `src/lib/price-book.ts` (+8 tests) and `HistoricalComparablesPanel` on CostReviewTab: supplier unit vs cost band, selling unit (`selling_price / quantity`; selling_price is a line total) vs selling band, AI verdict per line from `getLatestAgentOutput('boq_lines', chunkStart, 'rfq_pricer')`, *Review with AI* runs chunks in order. Capturing Kalas's figure and the supplier's at decision time moved to step 5.

**Release order:** db push 20261214100000 → 110000 → 120000, load `price-memory-extract/book/load.sql`, deploy `ai-orchestrator`, then the frontend. Each with Mo's approval.

## 2026-12-14 — RFQ pricer step 3: `rfq_pricer` agent (branch `feat/rfq-pricer-agent` on step 2, **no migration, function not deployed**)

One registry entry in `ai-orchestrator` (schema, prompt, guardrails, loader in `_shared`). Entity `boq_lines` = a chunk's first line, chunk = 5 lines, because the orchestrator keeps one pending output per (agent, entity, requester) and a per-file entity would let each chunk supersede the last. Context: each line's text/size/material/mounting/illumination/qty, its SQL attributes, and up to 5 comparables (description excerpt, year, area ratio, scaled USD cost) — **no tender codes**. Output per line: verdict (`use_band`/`weak_evidence`/`no_evidence`), position (low/mid/high), cited `source_ids`, `needs_supplier_quote`, reason; **no price field at all** (strict schema), `requires_human_review: true`. Citation ids are `<boq_line_id>:<price_book_line_id>` so the existing `stripUncitedSources` enforces per-line citation. Access by `is_pricer`/`can_read_commercial_cost` RPC. Deno tests `ai-rfq-pricer.deno-test.ts` (7); suite 151.

**For Mo to weigh before deploy:** comparable descriptions are archive text sent to the AI provider. Guardrail 5 (2026-12-12) kept corpus text away from the *embeddings* API over the unresolved client-pack NDA question; the same question applies here. Tender codes are already stripped; descriptions can still name a building.

**Release:** steps 1–2 `db push` first (the loader calls their functions), then deploy `ai-orchestrator` only, with approval. Nothing calls the agent until step 4.

## 2026-12-14 — RFQ pricer step 2: comparables and band (branch `feat/price-book-comparables` on step 1, migration `20261214110000`, **not deployed**)

`price_book_comparables(family, mount, illuminated, face_area, …)`: same family (never `other`), UoM class, illumination, mounting equal or unknown, same supplier, face area ×0.8–1.25, quote year within 2 years (default) and not after `_on`; **one line per tender** (closest area, then newest); rate = line median over its prices × target/comparable area. `price_book_band(…)`: tenders, newest/oldest year, cited `line_ids`, cost low/mid/high in USD and SAR at the dated rate (raises when no FX decision covers `_on`), selling low/mid/high where the archive had a selling rate. `price_book_boq_line_attributes(boq_line_id)` classifies a new RFQ line with the archive's rules; `install_type` and the illumination column win over the text. All SECURITY INVOKER under the caller's RLS (supplier gets nothing). pgTAP `price_book_comparables.test.sql` 16.

**Held-out measurement (local, 2026 lines vs ≤2025 history, own tender excluded):** 419 test lines · 386 get a band · actual inside band **52%** · within ±15% of mid **18%** (22% with 3+ tenders) · within ±30% 40%. Matches the design's 21%. Far below the promotion bar (80%), so the band is evidence for Kalas, never a pre-fill.

**Known gap:** a BOQ line whose text names no family (`P-01 Main entrance sign`) classifies as `other` and gets no comparables.

## 2026-12-14 — RFQ pricer step 1: price-book lines (branch `feat/price-book-lines`, migration `20261214100000`, **not deployed, not loaded**)

Tables `price_book_fx_rates` (dated, append-only; USD→SAR 3.75 seeded per DECISIONS 2026-12-14), `price_book_lines` (one per tender × item; family, mount, illuminated, face area from the two largest sides) and `price_book_line_prices` (supplier USD ex-works + selling SAR, per contractor/revision, traced to workbook/sheet/row). `price_book_fx()` returns NULL when no decision covers a currency. Exclusion trigger also refuses contractor suffixes (`AH26085-B`). RLS = cost readers + pricers; supplier sees zero (pgTAP `price_book_lines.test.sql`, 23).

**Cleaning** (`scripts/price-book/clean-lib.ts`, 9 unit tests; `build.ts` writes `price-memory-extract/book/load.sql` + `report.json`, gitignored): drops lump sums, rows without USD, other-trade sheets (OM25014 PVT, OM25020 accessories/equipment, NI25008 civil), Marie/Projects copies already in a project folder (238), tender clones ≥80% identical (AH25062, NI25036), exact copies (7,406). FA26058 has no USD twin, so nothing to drop.

**Loaded locally only:** 74,481 rows → **9,029 lines, 15,361 prices, 232 tenders; 2,992 sized (2,092 sized, per-unit, known family = the comparable pool); 2,400 dated from the register**; 0 excluded rows. Families: identification 3,314 · directional 1,112 · regulatory 991 · directory 419 · vehicular 361 · channel letters 279 · pylon 203 · informational 84 · other 2,266 (never family-matched). **Classification is SQL** (`price_book_size/_family/_mount/_illuminated/_uom_class`), so new RFQ lines use the same rules; the TS script only selects and deduplicates. Supplier is assumed COSUN (shortcut, commented).

**Release (Mo approves each):** merge → `db push` (one migration, additive) → load: `bun scripts/price-book/build.ts price-memory-extract/out price-memory-extract/book`, then run `load.sql` against production (idempotent: deletes `origin='archive_2025_2026'` first). The 61 partial projects / 1,768 unread files are still not in it. Next: step 2, comparables function.

## 2026-12-14 — Release: #446, #447, #448 merged; the three migrations are APPLIED to production

`20261212100000`, `20261212110000` and `20261212120000` were pushed to `lrfdtoexyeghrzynapyn` by Mo and verified read-only afterwards: `supabase migration list` shows all three remote; `price_book_excluded` 9 · `price_book_tenders` 100 · `price_book_submissions` 120; exclusion trigger present; `supplier_quotes.source` CHECK admits `agent_prefill`; `info_causes` and `pricing_assumption` columns exist. Entries below that say "not deployed" / "NOT APPLIED REMOTELY" are history. **Closed 2026-12-14:** `types.ts` regenerated from production (PR #452, typecheck clean); frontend deployed from `main` `04f7a94` (Cloudflare version `243532d3-bf89-4ec2-af6c-4faeca3b73f3`, previous `e2fe56b3-e4d6-426e-84b9-06b89a8ad4f2` — rollback: `wrangler rollback e2fe56b3…`), `verify` green (3547 tests) before deploy; `/`, `/approvals` 200, `/auth` 307. The FX decision for USD ex-works is made (DECISIONS 2026-12-14: fixed 3.75 SAR/USD stored as a dated value, quote date kept, no CNY re-basing), so step 1 of the RFQ pricer is unblocked.

## 2026-12-14 — The full-archive extraction pass is DONE (2025 + 2026); second pass and the matcher decision are open (branch `feat/price-book-register-2026`, last commit `dcd0214`, **nothing from this pass is committed**)

**Mo overrode the sampling approach** and asked for the whole 2025–2026 pricing history — every line, table, file, revision, material and price — skipping nothing but the nine excluded projects. This pass is the measurement that tells us whether the auto-pricing goal survives; it is **not** stage 2 as designed. Nothing from it is in the database, by design.

**Where it lives:** `price-memory-extract/` (**gitignored**, local to Mo's machine). `SPEC.md` is the contract every agent followed; `inventory/folders-2025.txt` (152 coded entries + 4 irregular; `x ` marks the excluded) and `folders-2026.txt` are the folder lists; `report.py` merges every `out/*.jsonl` shard — run `python3 -I price-memory-extract/report.py`. Caveats in `report.py`: `expected` still reads only the 2026 inventory (it prints "310/97"), "files read" actually counts file records, and the cluster key is the full normalised description + dimension text (very strict).

**How it was run:** read-only subagents, one shard each, hand-reading every workbook through the M365 connector — **no parser or converter** (a generic parser silently mangles these irregular sheets; this is why shard `b` was stopped once). 2026: shards `a`–`h`, 97 projects. 2025: shards `n1`–`n14` over 154 in-scope entries (`Marie/` and `Projects/` handled as irregular folders). Progress was appended per project, so the three 5-hour usage-limit stops and one network outage lost nothing. The 2025 wave ran on Sonnet 5.5, 2026 on Opus; quality was not compared. Several shards took shortcuts against "skip nothing" (hidden sheets, per-location rows collapsed to type rows, unpriced BOQs recorded as `lines:0`); each was overruled and re-run, the brief tightened from `n10` on.

**Merged result (all shards, shard hand-backs not independently re-verified):** 74,481 rows · dimension in text **25.5%** (18,969) · of rows carrying a rate, **32.8%** have a dimension (7,640 of 23,308) · lump sums 2.6% · material stated 13.0% · USD ex-work 32.0% · 61 projects marked partial · **1,768 files unread** (too large, zip/rar, `.xls`/`.xlsb`, image-only PDFs, corrupt workbooks, connector-truncated sheets).

**What it says about reuse:**
- Strict key (full description + dimension): 3,878 clusters, **0 in 3+ distinct tenders.**
- Dimension-only key: 1,945 keys, 211 in 2+ tenders, 36 in 3+ — **but not trustworthy yet**: bare numbers ("200", "300", "100") are not dimensions and pollute the key (spread ×19,895 for "200"). Genuine sizes are tight (3000×800×250 ×1.05; 600×900 ×1.26; 450×600 ×1.25). The key must drop single-number "dimensions" and be re-measured before any figure is quoted.
- 107 of 243 projects with priced SAR rows have **zero** sized rows; 93 have ≥50%. Dimension coverage is bimodal by estimator/workbook. Sizes usually live in drawings or inside rate formulas, not in the BOQ.
- Unpriced rows name their own cause verbatim ("missing dimensions", "missing drawings", "pls supply the size") — direct support for the intake gate.
- Conclusion for the goal: history-based auto-fill will cover a **small, size-annotated slice**; the intake gate is the better-supported capability. This is a reading of the numbers, not yet a decision.

**Findings the merge must handle** (all recorded as seen, none fixed): wrong-project / misnamed files in many shards (a file's own project reference must be checked against its folder); printed totals that don't reconcile (formula ranges, double counts, SAR-headed columns holding USD, AED/EUR); `Marie/` and `Projects/` hold copies of project-folder files (duplicates matched by name/size, not re-read); `OM25019` "Bill Nr 2K" duplicates the Turtle Bay BOQ, `FA26058` Tabuk is an unchanged copy of Abqiq (count once); `FA26036` sizes are W×D×H and its second rate column headed SAR holds US$; hidden whole-project / other-trade sheets (`OM25014` PVT pivot, `NI25008` civil, `OM25020` AED) must be excluded; `status` vocabulary differs per shard (`done`/`partial`/`read`/`complete`). Price paths are often target-total repricing, not cost-built (`FA25097`: SAR 4.48M → 2.59M → 2.88M → 2.30M by cutting rates ~20%; `OM26028` −42%, `AB25170` −50% at one revision) — rates there are not a cost reference. Only fixed multiplier found anywhere: `FA26084` to-sales is exactly 2.00× internal.

**Open, in order:**
1. Clean the match key and re-measure (local, no agents).
2. Second pass over the 61 partial projects and the 1,768 unread files — **not started; needs Mo's go-ahead.** Long sheets the connector truncates at ~1,250 rows (`OM25014` Internal Signage ~10,298 rows, `NI25008` rows 435–787, `FA26102` Etimad bills, `AH25062`, `FA25142`) can only be captured from a **downloaded** file — Mo's decision, an action on his OneDrive data. Rule to rule on: shard `b` (2026) skipped whole-bill client forms for other trades and gave exact twins `lines:0`.
3. Reconcile `price_book_submissions` against the folder tree (`FA26034` has five contractor folders, the register four) and decide whether to read the 2025 register (`Project List.xlsx`, never read).
4. Merge hygiene listed above; then the stage-2 schema if the numbers justify it.

**Memory tooling note:** claude-mem was signed out 2026-12-12 18:11Z to 2026-12-14 ~07:20Z, so this pass's session was **not** recorded there — these project files are the only record. It is working again.

## 2026-12-12 — Price memory stage 1, part 3: the 2026 register (branch `feat/price-book-register-2026` on top of part 2, commit `eed6293`, **not deployed**)

`20261212120000_price_book_register_2026.sql` turns `PHC DATA/2026/Project List.xlsx` (sheet "2026", read 2026-12-12) into `price_book_tenders` + `price_book_submissions`: **100 tender codes and 120 (code × main contractor) rows**, with each row's workflow dates. The arithmetic: 102 register rows, minus the 4 excluded, plus the 2 that reuse a serial under a second owner prefix.

**Three facts in the register decided the schema, and a later ingest will hit all three again.**
- **The serial is not unique.** `FA26033`/`OM26033` and `AB26094`/`FA26094` each share one across owner prefixes. The key is the full code; `serial` is indexed with `year` for lookups and carries a comment saying so.
- **The unit of record is (code × contractor).** Ten of 102 projects were quoted to 2–5 main contractors at once (`FA26088` has five). `variant_index` 0 is the register's own row; 1..n are its sub-rows. One approved price per quotation already forbids folding them into one record, so these become N pricing files later, and their spread is a contractor factor, never N pieces of evidence.
- **The year comes from the register, not the folder** (`OM24189` sits under 2025).

**The exclusion is enforced, not omitted.** Mo named nine projects on 2026-12-12 to be treated as non-existent. `price_book_excluded` holds all nine — four inside the 2026 register (`OM26020`, `AH26025`, `OM26075-FA`, `AH26085`), four older codes (`AB25096`, `AN23149-FA`, `BA24127`, `OM25167`) and one with no code at all (*Khobar Office Villa (Jadeite)*) — and `trg_price_book_tenders_excluded` refuses the code on insert. **If you ingest 2025, or re-read 2026, you do not need to remember the list: the database does.** Register rows 20, 25, 75 and 85 are missing for this reason and no other.

**Read access is the pricing loop's, not the pipeline's** — `can_read_commercial_cost() OR is_pricer()` — because the register names every competitor PHC quoted. A test asserts the supplier role sees zero rows.

**Not built, and a reader will look for it:** no file manifest, no folder crawl, no prices. `price_book_lines` and `price_book_line_prices` (design §6) come with the extraction pass, stage 2. The register is the spine they hang off.

The ingest is replayable (`ON CONFLICT DO NOTHING`), and the generator that produced the INSERT block is not in the repo — a correction is a new migration, not an edit to this one.

Checks: `price_book_register_2026.test.sql` **13/13**, all 65 pgTAP files pass. No TypeScript touched. No user flow or page changes, so `docs/USER_GUIDE.md` is untouched by design. Migration carries `NOT APPLIED REMOTELY`. (A note on part 2's entry below: it says "all 65 pgTAP files" when the suite was 64 at that moment — this part's test is the 65th.)

## 2026-12-12 — Price memory stage 1, part 2: the intake gate's four completions (branch `feat/intake-gate-completions` on top of part 1, commit `0911ae7`, **not deployed**)

**Everything named in part 1's finding is now closed**, in `20261212110000_intake_gate_causes_and_escalation.sql` plus the four screens that feed it:

1. **Causes are countable.** `info_causes text[] NOT NULL DEFAULT '{}'` with a `<@` CHECK over the exact 13-key vocabulary `missingIntakeFields()` already emits — no second list to keep in step. The Need Information dialog pre-ticks BOQ/drawings/specs from the row's own state, and `requestIntakeInformation` now accepts `causes` and dedupes them. The "say something" guard accepts causes alone, so a reviewer who ticks boxes need not also write prose. The stage-1 kill criterion is measurable from today's rows forward.
2. **The pack has three states.** The three booleans are nullable with `DEFAULT NULL`; NULL means nobody verified. `IntakeReviewPanel` renders a dashed chip with `HelpCircle` for it, and the "no documents" line switched from `!got` to `got === false` so an unverified row no longer reads as a client failure. **Still true: nothing writes these flags automatically** — a reviewer sets them. Worth knowing before anyone reports on them.
3. **Rule 14 escalates.** `run_sales_automations` gained a sweep over `inbox_items` where `review_state='need_information' AND info_due_date < today` and the request was never answered (`resubmitted_at IS NULL OR resubmitted_at < info_requested_at`), raising an `opportunity_flags` row (`linked_record_type='inbox_item'`, `risk_flag='follow_up_overdue'`) owned by `info_responsible_id`. The `condition_key` embeds the item id *and* the due date, so the flag cannot repeat and a new due date opens a new one. Delivery needs no new code: `notify_overdue_items()` already covers `inbox_item`. The function body was recreated verbatim from `20261116150000` with rule 14 inserted before "13. Notify owners".
4. **The third outcome is modelled.** `pricing_assumption text`, and `protect_intake_review()` now raises `check_violation` when a row is approved with `has_boq IS NOT TRUE` and no assumption. `approveIntakeForPricing(id, pricingAssumption?)` carries it; `IntakeReviewPanel` opens an assumption dialog when `has_boq !== true` and approves directly otherwise. **Asymmetry to know:** the Approvals page's `UnifiedApproval` carries the pack as an `evidence` string, not a boolean, so it cannot tell when to insist — its assumption field is offered, and the database is the backstop (the reviewer sees a refusal, not a prompt). Approving a BOQ-less intake belongs on the Intake queue. Recorded in USER_GUIDE §10.

**The design's defect enum was wrong, not incomplete.** It mixed causes with outcomes: `internal_gap` is not a cause anyone records — it is derived from rule 14 — and `declined_commercial` is already `review_state='rejected'`. Only the `boq`/`drawings`/`specs` shortlist is surfaced in the UI; the other ten keys are accepted by the database for later.

Checks: `intake_gate_causes_and_escalation.test.sql` **12/12 on its first run**, all 65 pgTAP files pass, 3547/3547 unit tests (the first run caught a real omission — `flag-text.test.ts` guards that every English literal in `run_sales_automations` has an Arabic translation, and rule 14's two new strings had none), typecheck clean, lint 0 errors, build OK. The preview at `/lead-tender-inbox` redirects to sign-in, so the panel was not exercised in a browser; no console errors on the way there. Migration carries `NOT APPLIED REMOTELY` and is applied only to the local container.

## 2026-12-12 — Price memory stage 1, part 1: price provenance (branch `feat/price-source-provenance`, commit `21c067f`, **PR #446**, **not deployed**)

**`price_source` was already in the schema.** PR 3 of the pricing loop shipped `supplier_quotes.source IN ('internal','portal','on_behalf')` — `portal`/`on_behalf` are the design's `supplier_quote`, `internal` is its `human`. Only the fourth value was missing, so `20261212100000_price_source_agent_prefill.sql` widens the CHECK with `agent_prefill` rather than adding a parallel column, and spends the work on the guards: `agent_prefill` is admitted only behind a transaction-local flag whose helper is revoked from `authenticated` (the `_pricing_supplier_entry_open()` pattern), and `source` is now **immutable after insert in both directions** — which is what stops an agent row being relabelled as human evidence. Nothing writes `agent_prefill` yet; stage 5 does. Tests: `price_source_agent_prefill.test.sql` 9/9 including the laundering attempt, and all 63 pgTAP files pass. No user-facing change, so `docs/USER_GUIDE.md` is untouched by design.

**The big stage-1 finding: the intake gate is already built**, in `20260818090000_phase_2_intake_review_gate.sql` (Aug 2026) — `has_boq`/`has_drawings`/`has_specs`, `review_state` with `need_information`, `info_required_items`/`info_comment`/`info_responsible_id` (owner)/`info_due_date` (due date)/`resubmit_count`, an authority trigger (`can_review_intake`, and `system_admin` deliberately excluded), a mandatory reason on reject, and the requester-driven resubmit loop. Part 2 is therefore not a build but **four completions**: (1) `info_required_items` is free text, so flags cannot be counted by cause and the stage-1 kill criterion is unmeasurable today; (2) the three pack booleans are `NOT NULL DEFAULT false`, so "absent" and "unverified" collapse — the UI already compares `=== true`, so going nullable is small; (3) `run_sales_automations` sweeps rfqs/opportunities/tenders/follow_ups/approvals/quotations but **not** `inbox_items.info_due_date`, so there is no escalation on no reply — only the one notification at request time; (4) stage 0's third outcome (price with a recorded assumption) and the recorded `no_boq` fallback ("price per unit of each type") are not modelled. Part 3 is the 2026 register + manifest ingest.

## 2026-12-12 — Price memory + intake gate: design + **stage 0 closed** (branch `main`, last commit `a1ae1eb`, nothing built)

### Stage 0 closed — five projects, four clients, both years, read-only (§13 + §14 of the design)

Claude's two measurements are done. Only **(c)** remains: one checklist from Marie and Kalas — "what must arrive for a request to be priceable?" — theirs to write.

**The ex-works column is archive-wide because the supplier is.** A content search for `Ex-work Price` returns **~190 workbooks** across 2025 and 2026 and a dozen clients, including the raw `2025/Marie/OneDrive_1_4-27-2025/` dumps. But `Production/` invoices are **100 of 100 COSUN** of ~152. So §11 q5 is answered both ways: coverage is wide, and the cost side of the book is a **single-supplier price history**. The book must be partitioned by supplier and `price_source` must record the supplier, not just "archive" — cheap now, very expensive later. The USD figure is a build-up at the CNY→USD rate of the costing day (`/6.4` in `FA26034` vs `/6.8` in `OM25124`), so cost rows are not comparable across dates unless the date is stored.

**There is no standard markup.** Selling ÷ ex-works over five projects: 2.18 (`AH26074`) · 2.68 (`OM26096`) · 2.80 (`FA26034`) · 2.84 (`OM25124`) · 3.40 (`FA25135`) — a 56% spread. §13's "suspiciously consistent 2.68/2.80" was two samples; it does not hold. `AH26074` shows the mechanism: two lines sell at one rounded SAR 2,200 over costs of US$269 and US$279, so margin falls out per line. Derived margin is the correct model.

**The accuracy floor is a matching problem, not a spread problem.** Same name + same dimensions → PHC gives the *identical* rate (`M06` Level ID = 350 in five separate bills; every traffic marking = 1,450 flat; `DR02`/`DR2.1`, `DR03`/`DR3.1`, `IN01`/`IN1.1` all identical). Same name + different dimensions → **+44%** (`ID02` 8,000 vs `ID2.1` 11,500) and **−20%** (depth 0.21 vs 0.15). Across projects, name alone is worthless: "Vehicular directional" is 6,000–7,500 in `OM25124` against 13,000 in `FA25135` = **2.1×**. So Fable's "matching dimensions" bar is not a refinement to the matcher — it *is* the matcher.

**The real ceiling on coverage, newly found.** Two of four internal workbooks cannot meet a name+dimension bar at all: `AH26074 - BOQ.xlsx` identifies lines by an **embedded image** (description column empty in text), and `FA25135 - BOQ.xlsx` has no dimension columns. **Stage 2's headline number must be the share of archive lines carrying a dimension in text** — that is the price book's real size and the ceiling on straight-through value, and it must be reported before any matching code.

**A sixth defect cause, different in kind.** `FA25135` carries `missing drawings - our rate depended on standared` on five lines — priced anyway, on a stated assumption. The intake gate therefore needs a **third** outcome: price with a recorded assumption, beside proceed and request-the-missing-item; and those rates enter the book flagged as assumptions, not observations.

Also: the `-to sales` convention is archive-wide (~25 workbooks, both years, a dozen clients) — the cost/selling split is standing practice. `AH26074`'s header reads `Manufacturing only – Ex-Works (EXW) from our warehouse`, a usable extraction signal.

Written this round: §14 of the design (plus §11 q2/q5 closed, q6 added, §13's "still open" marked superseded), the stage 0 block in `tasks/current.md`, four more lines in `docs/DECISIONS.md` (partition by supplier · name+dimension match required · no stored markup · three-way gate).

### Stage 0 (a) and (b) — first round, two projects, §13 of the design

**(a) Supplier cost IS in the archive, as ex-works material cost.** `FA26034 - BOQ-RV.01.xlsx` has 15 columns: I–J are `RATE/AMOUNT (SAR)` (PHC's selling price), M–O are `RATE (USD$)` / **`AMOUNT (USD$, Ex-work Price)`** / the supplier's remarks. Its sibling `FA26034 - BOQ-RV.01-to sales.xlsx` is the same sheet with M–O deleted (11 columns), internal notes stripped (`ناسيها روبي`), identical SAR total 1,074,890 — **PHC already practises the cost/selling boundary the repo enforces with `can_read_commercial_cost()`**. A `Production/` subfolder holds a supplier invoice (`COSUN INVOICE FOR FA26034`). **§10 of the design is dead**; the correct path exists — inject the archive figure as the **materials** component of `pricing_file_build_price()` so margin stays derived and the margin floor stays live. The limit: ex-works is materials at the factory gate, **not `cost_total`** — freight, customs, installation and overhead are absent and must come from the project's own cost inputs. Aggregate SAR ÷ (USD×3.75) is 2.80 (`FA26034`) and 2.68 (`OM26096`, excl. demolition + BIM which have no USD), but **per line it ranges 2.4 to 24** — never apply it to a line, never treat it as a margin.

**(b) The variant-spread measurement is void.** `FA26034` to FIRST GROUP = SAR 1,074,890 (qty 1,966); to ACC (`FA26034-B`) = SAR 1,079,690 (qty 5,766) — a 0.45% gap in which **every unit rate is identical**. The whole difference is quantities (`ID05 - Internal Lift Lobby` 12 vs 348). The contractor variants share one rate card, so the ~12 multi-contractor projects give **zero** independent observations — Fable's round-4 correction confirmed in its strongest form. **The accuracy floor is still unmeasured.** Replacement measurement: take the 20 most repeated sign types and compare their rate across different projects and dates. (One anecdote: "Room Identification Sign" is SAR 300 in both sampled projects, at different specs.)

Also found: per-line scope exclusions are already written with a reason (`wall painting - out of our scope`) — direct input to the intake gate, and lines that must never enter the book as a zero price; internal notes sit in client-adjacent files, so extraction must drop the remarks column; one archive file is corrupt and unreadable via Graph (`FileCorruptTryRepair`) — extraction needs a quarantine path, not a retry; multi-contractor layout is one subfolder per contractor each with `Quotation/`, plus a shared `Production/`, and the quotation ref carries the suffix (`FA26034-B` = ACC).

Written this round: §13 of the design, the stage 0 block in `tasks/current.md`, two more lines in `docs/DECISIONS.md` (dedupe variants to one observation; archive price enters as materials only).

*(The "still open" items listed here in the first round — 2025 samples, supplier universality, the cross-project comparison — were all closed in the block above. Only (c) remains.)*

### The design, as written earlier the same day

This answers the open question listed on 2026-12-06 ("old-tender analysis — needs file format/count/competitor prices"). **No code, no migration, no schema.** Four files written: the design `docs/superpowers/specs/2026-12-12-price-memory-design.md` (supersedes the two deferred lines in `2026-11-03-pricing-loop-design.md:12-16`), stage 0 as the active item in `tasks/current.md`, the cut scope in `tasks/backlog.md`, five lines in `docs/DECISIONS.md`.

**Corpus, verified read-only via the Microsoft 365 connector:** OneDrive `PHC DATA/2025` + `/2026` hold **253 coded project folders** (152 + 101), not the 264 first assumed; **247 in scope** after Mo's 9 exclusions (3 of the 9 are not at that top level); **v1 = 2026 only, 97 submissions**. Each year root has `Project List.xlsx`, an official register (2026 = 102 rows, serials 26001–26102, no gaps). **The unit of record is (full code × contractor)** — ~12% of 2026 projects quote the same scope to competing main contractors (`FA26088` to five), which is what the `-A`/`-C` PDF suffixes are; serials collide across owner prefixes (`FA26033`/`OM26033`), so the full code is the key. The year folder is not a date (`OM24189` sits under 2025). Each client supplies its own pricing form (RCRC, KSIA, PTC). Lump sums are common and poisonous as unit evidence (`AB26003 V3`: SAR 2,565,000 at UoM `LS` over "622 signs approximately"). ~15 hand-written `Remark` cells across 287 rows collapse to four causes (`no_boq`, `no_drawings`, `internal_gap`, `declined_commercial`) with a recorded `no_boq` workaround ("priced per unit of each type"); the workflow date chain is complete in under 10% of rows, so there is no cycle-time baseline in the archive.

**Two repo facts that constrain the build:** `20261110110000_pricing_quotation.sql:175` rejects any quotation whose subtotal differs from the single GM-approved price, so contractor variants must be separate pricing files; and the engine is cost-plus (`pricing_file_build_price()`), so a pre-filled *selling* price would leave margin derived from nothing and the margin-floor guard passing vacuously — pre-fill must target cost.

**Decision (Mo, "نفذه الاثنين"):** both tracks in parallel, overriding the advice to defer the price book. They share **one** extraction pass; a pass per track would make Kalas review the same 25–35% twice, and he is the existing bottleneck. v1 does **not** touch the `figure_set_by` seal — pre-fill is proposed to Kalas, Zayed still approves; agent-as-figure-setter is stage 6 and needs Mo's signed decision with a value cap.

**Stage 0 as originally planned:** (a) 10 archive workbooks, 5 per year — answered, 3 workbooks settled it, and 2025 was sampled in the second round (`FA25135`, `OM25124`); (b) spread from the ~12 multi-contractor projects — ran, the method turned out invalid, and the replacement cross-project comparison ran and is reported above; (c) one checklist from Marie and Kalas, still theirs. **Next: stage 1** — intake gate (defect enum, owner + due date + escalation, three-way output, `price_source` live from day 1, `docs/USER_GUIDE.md` in the same PR) plus the 2026 manifest + register ingest.

**Known-unverified:** no workbook opened for extraction feasibility; the four gate checks untested against a real client pack; forms not counted by volume; the spread floor and the ~50-hour review estimate are flagged as estimates in the design; `Marie/` and `Projects/` under 2025 never opened (~33 of the 2025 serials have no top-level folder).

## 2026-12-06 — ⌘K finds deals by sales code (branch `fix/search-sales-code`, PR #443, not merged)

Marie searched `AH25164-FA` and got nothing: the palette matched opportunities on `project_name` only. Now also `project_code` via `orIlike` (quoted PostgREST `or` value) in `src/lib/command-search.ts`; code shown under the name. Prod is still `9d04cad` (#437–#442). Next: on "ادمج وانشر 443" merge + release, then search AH25164-FA in prod to confirm the quoted `or` syntax returns rows. Open questions to Mo: MA260008 duplicate mark, Year Awarded prefill, OM260769 unarchive, old-tender analysis (needs file format/count/competitor prices).

## 2026-11-19 — PHC orange accents (branch `feat/phc-orange-accents`, frontend only)

`--primary` = oklch(0.58 0.17 42) #C94E0C, one step deeper than the images' #EF6C22 so white button text clears 4.5:1; `--primary-soft` peach, `--primary-on-tint` for orange text on peach. Sidebar active, `TableHeader` default, chevrons, banners, `StagePill` (DealParts). Production data mirrors the master list (run `3924065a`, see CHANGELOG).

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


## 2026-11-16 — AI audit fixes + Riyadh days (branch `fix/ai-audit-riyadh`, Draft PR, not deployed)

Migrations `20261116150000`–`20261116150300`. Functions changed: `ai-orchestrator` and `sales-os-api` (intelligence handler). Frontend: opportunity AI panels, correspondence panel, intake review queue, and the Command Center brief call. See CHANGELOG for details.
**Release (Mo approves each step):** merge → `supabase db push` (4 migrations; the 150100 backfill marks ~535 production pending outputs as superseded) → deploy `ai-orchestrator` and `sales-os-api` → frontend deploy. **Order matters:** deploy `ai-orchestrator` right after the db push. The old function inserts directly, and with the new unique index a second run on the same record fails with AI_OUTPUT_PERSIST_FAILED until the new version is live.
**Post-release checks:** `select agent_key, count(*) from ai_agent_outputs where status='pending_review' group by 1` has at most one row per key; reload the Command Center twice, and `sales_report_insights` outputs for the day stay at 1; after the next info@ intake, `ai_extracted_fields` is filled.
**Not done:** `src/integrations/supabase/types.ts` is generated from production (`bun run gen:types`); regenerate after the db push. No UI yet to set `verification_status` on deals/companies (columns only).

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


## 2026-11-14 — Full system review (main @ fe1be25, review only, no code change)

**Checked:** `bun run verify` green (3465 tests). Live crawl of all 45 authenticated routes on production as Mo: no console errors, no broken pages, no horizontal scroll at 1568 or 606 px, text contrast passes (647 samples).
**Open findings, nothing fixed yet. Mo was asked whether to fix them in a Draft PR.**
1. **Bug:** the BOQ tab on `/quotations` will always be empty. [BoqPanel.tsx:60](../src/components/phc/pipeline/BoqPanel.tsx) runs `select *` on `boqs` and `boq_items(*)`, but `authenticated` has no column grant on `boqs.estimated_value` or `boq_items.unit_rate`/`cost_estimate`. The request returns 403, the error is swallowed, and the tab shows nothing. Production has 0 BOQs today. Fix: select the allowed columns by name.
2. Hard-coded English on `/agent-activity` (lines 220 and 304). The i18n keys already exist in `lib/i18n.tsx`. AI outputs on `/reports` and `/agent-activity` are in English.
3. Arrows don't flip in RTL: `/projects` pagination (icon-only buttons, no aria-label) and the "view all" chevrons on `/my-workspace`.
4. Inputs with no label: opportunity detail (7), `/contacts/repair` (70), `/knowledge` search, `/vendors` select, `/reference-library` select.
5. Lower priority: `window.confirm` is used in 10 places; tap targets are under 32px; the focus ring is 1px.
**Update (same day):** Mo approved items 1–3, now fixed on branch `fix/review-2026-11-14` (Draft PR, verify green with 3468 tests). Item 1 was broader than it first looked: creating a BOQ, changing its status and adding an item also failed, because `.select()` after insert/update returns every column. Agent outputs staying in English is intended: they are row data (see the comment in `i18n.tsx`). **Release:** frontend only, with no migration. **Shipped:** #383 merged (`861bf68`) and deployed to production 2026-11-14, verified live. **Items 4–5:** fixed on branch `fix/a11y-labels-confirm` (Draft PR, verify green with 3470 tests). Release is frontend only, but needs Preview URLs ON for the canary.

## 2026-11-13 — Master list full detail applied (production data, no code)

Run `4c9cc8c9-c6c8-484a-bc31-7230d8ffb8a1` (`data_sync_runs`, file *PHC-Quotation-List-SEPT-2026.xlsx*, as of 2026-11-03): 651 deal contacts (`stakeholders`), 496 company contacts, 562 history notes (`activities`, "Master list · …": update log, weekly report, client relations feedback), 23 deals given a missing company/client/location, 26 companies created, 65 companies updated from CLIENT RELATIONS (owner, priority, PHC-client flag, feedback, prequalification), 27 target contractors 2027-2030 tagged on companies, 1 reference project, 10 ProTenders leads. Every created id is in the run's `summary->'created'`; deal/company field changes are in `data_sync_changes` with their before values. Staging scripts are local only (scratchpad, `stage.py` + `apply_template.sql`); VENDOR PORTALS never read.
**Kept:** 2026 target 40M (Mo, 2026-11-13; the file has no 2026 figure). SEVEN sheet shows Exit 15 / Makkah as final negotiation; the quotation list (newer) says won — kept won.
**Not loadable:** PHC TEAM mobile numbers (profiles have no phone field); code OM25185 has no deal and no data in the file.

## 2026-11-13 — Wall board readability (PR #381, merged `fe1be25`)

Frontend only. The board renders English and now sets `dir=ltr` itself (it inherited RTL from the app toggle and mirrored every row). KPI row: Won YTD · **Win rate this year** · Weighted forecast · Open pipeline · **Annual target** (the two target tiles merged). Empty pipeline stages fold into one line; the probability column hides until a top deal has one; the forecast shows "—" plus one sentence on omitted deals; pulse is a bulleted list; chips ≥12px.
**Release state:** canary deployed and production-readiness passed on canary; **production deploy pending (Mo runs** `gh workflow run deploy-cloudflare.yml -f target=production -f confirm=agent.phc-sa.com`**)**, then turn Preview URLs off.
**Next:** visual check of the board on a 1920×1080 screen after production; data decisions still open — 2026 annual target (40M?), probabilities/close dates on 345 open deals, 2025 wins vs sheet; load remaining workbook sheets (SALES TARGET, CLIENT RELATIONS, PROJECT REFERENCE, PROTENDERS).

## 2026-11-12 — Master list sync (branch `feat/data-sync`)

Migration `20261113100000`; no function change. The run is staged from the file by a local script (two sheets only; never VENDOR PORTALS), planned and applied as the server (management API as postgres), and can be undone with `select public.data_sync_undo('<run>')`. **Release:** merge, `supabase db push`, frontend deploy (canary → readiness → production), then stage → plan → show Mo the plan → apply.
**Not loaded yet:** SALES TARGET, CLIENT RELATIONS, PHC PROJECT REFERENCE, PROTENDERS NEW LEADS, SEVEN statuses beyond their codes.
**Security:** the workbook's VENDOR PORTALS sheet holds portal and mailbox passwords and is shared by link; Mo was told to rotate them.

## 2026-11-12 — Phase B, B5: project costs and profit (branch `feat/contract-costs`, stacked on B4 #377). Phase B complete.

Migration `20261112140000`; no function change. **Release (Mo):** after #377: `supabase db push`; canary: approve a test contract built from a pricing file → its cost items appear (cost readers only); record a factory invoice and payments; a late-paid invoice shows its financing cost on `/project-profit`; a rep's session sees no cost (`GET /rest/v1/contract_cost_items` returns `[]`).
**Local checks (2026-11-12):** pgTAP 55 files, 1498 tests, PASS (clean reset); `bun run verify` green (3462).
**Phase B is built (B1–B5, PRs #374–#378), all stacked on PR 4 (#372) and PR 5 (#373).** Merge in order, retargeting each to `main`; one `db push` after the last merge applies all eight migrations in order.
**Not done (next):** indirect costs and cost centres in the accounting system (the meeting's "later" phase); emailing claims and quotations (no email provider); AI review of drawings (vision input); carrying supplier prices forward in a client round.

## 2026-11-12 — Phase B, B4: variations and executed quantities (branch `feat/contract-variations`, stacked on B3 #376)

Migration `20261112130000` (changes the one-open-file index to the main file only; replaces `_pricing_file_open` and `pricing_issue_quotation`); no function change. **Release (Mo):** after #376: `supabase db push`; canary: open VO-1 on an approved test contract, price it through the loop, issue its quotation (`…-VO1`), *Client accepted* → contract value and a VO-1 payment; record executed quantities below the contract → the final payment drops.
**Local checks (2026-11-12):** pgTAP 54 files, 1483 tests, PASS (clean reset); `bun run verify` green (3442).
**Next, B5 (costs and project profit).**

## 2026-11-12 — Phase B, B3: invoices, receipts, claims, lateness (branch `feat/contract-billing`, stacked on B2 #375)

Migration `20261112120000` (adds pg_cron job `contract-collections-escalate`); no function change. **Release (Mo):** after #375: `supabase db push`; check `select jobname, schedule from cron.job where jobname = 'contract-collections-escalate';` returns one row; canary: record an invoice for the advance due (number from the accounting system), a partial receipt, a claim; `/collections` lists it.
**Local checks (2026-11-12):** pgTAP 53 files, 1464 tests, PASS (clean reset); `bun run verify` green (3429).
**Next, B4 (variations):** a variation order before extra work; executed vs contract value. Needs Mo's answers.

## 2026-11-12 — Phase B, B2: execution approvals and dues (branch `feat/contract-approvals`, stacked on B1 #374)

Migration `20261112110000`; no function change. **Release (Mo):** after #374: `supabase db push`; canary: approve a test contract → the advance shows due; record the drawings approval with a late consultant (submitted and approved 13 days apart for 5 allowed) → MIR and WIR expected dates move by 8 days; record MIR at 40% then the rest; finance voids one.
**Local checks (2026-11-12):** pgTAP 52 files, 1436 tests, PASS; `bun run verify` green (3408).
**Next, B3 (invoices and collection):** invoices against `contract_dues` (one or several dues per invoice; deducted from the contract balance), receipts, claim letters, lateness from `due_on`, escalation; `contract_approval_void` must refuse a due already invoiced. Needs Mo's answers: who issues invoices (finance?), whether the invoice is made in the system or in the accounting system and only recorded here, and when lateness escalates.

## 2026-11-12 — Phase B, B1: contract terms and payment schedule (branch `feat/contract-terms`, stacked on PR 5 #373)

Design `docs/superpowers/specs/2026-11-12-contract-terms-design.md`; Phase B order B1 → B5 (DECISIONS 2026-11-12). Migration `20261112100000`; no function change.
**Release (Mo):** after #372 and #373: merge, `supabase db push`, canary: on a quoted test deal the rep records the contract (change the value → a reason is required), sends it; finance sees *Review contract*, returns it, the rep edits and sends again, finance approves; the terms are then read-only; another rep cannot read the payments.
**Local checks (2026-11-12):** pgTAP 51 files, 1412 tests, PASS; `bun run verify` green (3399 tests).
**Next, B2:** execution approvals (shop drawings, MIR, WIR) set `contract_payments.event_on` and `due_on = event_on + credit_days`; consultant delays push the expected dates. Needs Mo's answers: who records each approval, and how a consultant delay is recorded.

## 2026-11-12 — Pricing loop PR 5: the supplier quote check (branch `feat/pricing-quote-check`, stacked on PR 4 #372)

Mo chose a data comparison over reading drawings (DECISIONS 2026-11-12). Migration `20261111100000`: `pricing_quote_check` (rules: no price, screen price missing, quantity differs, spec differs), a notice to estimation and finance on `supplier_priced`, and *Quote check* on Cost review with a prepared return (lines ticked, bilingual message) that Zayed sends himself. No function change.
**Release:** after PR 4: merge, `supabase db push` (one migration), canary: a supplier submits with a missing screen price → Zayed gets "Quote check: 1 lines need attention…", the panel lists the line, *Return these lines* opens with it ticked and the message filled, the supplier sees only that line reopened with the message.
**Local checks (2026-11-12):** pgTAP 50 files, 1381 tests, PASS; `bun run verify` green (3380 tests).
**Not done:** the package review of drawings and location plans (needs vision input in `ai-providers.ts`, a function deploy, and Zayed checking quality on real files first).

## 2026-11-09 — Pricing loop PR 4: Zayed's review, the quotation, sales status, client rounds (branch `feat/pricing-review-quotation`, worktree `~/dev/phc-pricing-review`)

Plan `docs/superpowers/plans/2026-11-09-pricing-review-quotation.md`. Migrations `20261110100000`–`20261110120000`. No function changes.
- Finance reviews (`pricing_file_review`); notifications from a trigger on `pricing_file_events`; the BD or sales manager issues the quotation (`pricing_issue_quotation`, line snapshot `quotation_revision_lines`, approved by the issue through the transaction-local flag `pricing.issuing`), prints it (`/quotation-print/$revisionId`) and marks it sent; a pricer opens a client round (`pricing_file_client_round`).
- **Defaults applied (Mo to confirm, DECISIONS 2026-11-09):** no second GM signature on an in-file quotation; line prices on the PDF; BD + sales manager issue; a client round goes back through the supplier.

**Release (Mo runs):** merge once CI is green → `supabase db push` (three additive migrations) → no function deploy → Cloudflare canary → Production Readiness → production.

**Canary walk-through (real accounts):**
1. Kalas proposes on a test file → Zayed is notified; `/approvals` shows *Review selling price*.
2. Zayed returns it with a reason → Kalas is notified; the reason is on the file, not in the notice.
3. Kalas proposes again; Zayed approves → Marie and the rep are notified.
4. Marie, on the deal page, issues with terms → the print page opens; print to PDF in Arabic and English; totals and VAT match.
5. Marie marks it sent. The rep sees the state, the quotation and its lines, and no cost (`GET /rest/v1/pricing_file_lines?select=built_cost` with the rep's token returns `[]`).
6. Zayed presses *Client changes* → the file is at Package on BOQ Rev 2.

**Local checks (2026-11-09):** pgTAP 49 files, 1369 tests, PASS (local stack on the 563xx ports); `bun run verify` green (3371 bun tests, typecheck, lint 0 errors, build). Browser walk-through not run locally (MFA roles); the canary covers it.

**Contract for PR 5 (AI reviews):** notify through `emit_notification*` as `_pricing_notify_event` does; the quote review runs when a file reaches `supplier_priced`, the package review at `package_review`; agents only notify and list (spec decision 8), never move a file or a price.

**Not in PR 4:**
- Carrying supplier prices forward for unchanged lines in a client round (needs Zayed's rule for "unchanged").
- Emailing the PDF (no transactional email provider; Postmark parked).
- Quotation numbering beyond the deal code (`project_code`, else `Q-<id>`); confirm Marie's format.
- The GM's below-floor justification on the Approval tab (`internal_prices.below_floor_justification` has no column grant; expose it through a finance-gated view in a clean-up PR).

## 2026-11-08 — Supplier portal (branch `feat/pricing-supplier-portal`, worktree `~/dev/phc-pricing-supplier`)

Plan `docs/superpowers/plans/2026-11-08-pricing-supplier-portal.md`. PR 3 of 5: the `supplier` role and accounts, sending a frozen file to one supplier, the portal (`/supplier`), submission into a 7B quote revision, returned lines, notifications on submit and overdue.
- Migrations `20261108100000`–`20261108150000`. Functions: `sales-os-api` (new module `supplier-portal`), the shared `resolveCaller` change for `ai-orchestrator` and `import-pipeline`, and `meetings-inbound` (attendee match skips vendor-linked profiles). Task 2 (send) and Task 4 (submit / on-behalf entry) must ship together: they do, in this PR.

**PENDING MO SIGN-OFF (also in the PR text and the CHANGELOG):** until email activation exists, the pricer who creates a supplier account holds its first way in. A pricer (or system_admin) can **intercept the copied set-password link** (set the password and enrol MFA before the supplier does), or **create the account on an address they control** (the address is typed by the pricer, nothing proves it is the supplier's). Either way a portal submission is **not proof that the supplier sent it**: it proves only that someone holding that account did. Mitigations in place: the account's creation (`supplier_account.created`, with the creator) and every issued link (`supplier_account.link_issued`, with the issuer and whether MFA was already enrolled) are audited; no new link for a supplier who has enrolled MFA unless the issuer is system_admin; the supplier role holds no other role and reads nothing outside its own requests. Procedural until the fix: the address must be one the supplier gave in writing, and the pricer confirms with the supplier (by a channel the supplier already uses) that it set the password itself and can see the request. Lasting fix: the account is activated by a GoTrue recovery email sent to the supplier's own address (no link passes through PHC staff), once an email provider is approved; also show "created by / link issued by / MFA enrolled at" on the Supplier tab.
**MO TO CONFIRM:** production exposed API schemas = `public` + `graphql_public` only (Supabase dashboard, API settings), and `scripts/supplier-preflight.sql` returns zero rows on production (see "Before the first supplier account").

**Plan defaults applied (Mo did not answer the open questions; all changeable):** copy-link invite (no email provider); pricers and system_admin create supplier accounts; the supplier role cannot combine with others; a second vendor's pre-freeze quote is cancelled on explicit confirmation; the supplier sees specs, quantity and the screen flag only (no location, no other prices; files renamed `<code>-NN.ext`); terms required on submit; overdue reminder 08:15 Riyadh to estimation + finance; returned lines carry an optional supplier message plus an internal cost note.

**Release (Mo runs; nothing here was pushed or deployed):**
1. Merge once CI is green.
2. Order: `supabase db push` **first**, from `~/dev/phc-command-center` on `main` (six migrations). They are additive: the functions now live keep working on the new schema. **Then** deploy `ai-orchestrator`, `import-pipeline`, `sales-os-api` and `meetings-inbound` (`supabase functions deploy <name>` for each). Never the other way round: the new `_shared` `resolveCaller` selects `profiles.vendor_id` and `meetings-inbound` filters on it, so either deployed before the migration fails with 42703 (every staff call to the three `resolveCaller` functions would get 403). Check `select jobname, schedule from cron.job where jobname = 'pricing-supplier-overdue';` returns one row. **No supplier account (the canary test account included) may be created before the migrations and all four functions are live and the checks under "Before the first supplier account" are clean.**
3. No new secret; `APP_URL` defaults to `https://agent.phc-sa.com`. `https://agent.phc-sa.com/reset-password` must stay in Auth's redirect allow-list (forgot-password already uses it).
4. Cloudflare canary with a supplier test account, then Production Readiness, then production. Suspend the test account after the walk-through.

**Before the first supplier account (the canary test account included):**
- Run `scripts/supplier-preflight.sql` read-only against production (one read-only SELECT with all four sections in one result: `supabase db query --linked -f scripts/supplier-preflight.sql` from `~/dev/phc-command-center`, `psql -f`, or the SQL editor). Expect **zero rows in every section**: (1) tables with row security off, (2) tables without the restrictive `audit_session_boundary`, (3) owner-run views selectable by `authenticated`/`anon` that do not filter on the caller and are not reviewed, (4) SECURITY DEFINER functions callable by `authenticated`/`anon`/PUBLIC that check no caller and are not on the sweep's reviewed list or the five `supplier_portal_*` functions. Any row: stop, review it, and fix it in a migration before creating the account. Local DB 2026-11-09: zero rows in all four (and a planted table, view and function each showed up).
- Supabase dashboard, API settings: exposed schemas are only `public` and `graphql_public`. Any other exposed schema has no session boundary and must be removed first.

**Canary walk-through (real accounts: Zayed, Kalas, and a supplier test account on a mailbox Mo controls, never the factory's):**
- Zayed: a test deal's file to `boq_frozen`; Supplier tab, create the portal account for a test vendor; copy the set-password message.
- Supplier test account: set the password, set up two-step verification, land on `/supplier`; open the request; download a file; check no client name or site shows; submit with the confirmation.
- Kalas and Zayed: the notification opens the pricing file; the file is at *Supplier priced*; Cost review shows the portal prices.
- Zayed: return one line with a message; the supplier sees only that line open; re-submits; the other line kept its price.
- The supplier account opening `/command-center`, `/pricing` or `/opportunities` lands back on `/supplier`; with its access token, `GET /rest/v1/opportunities?select=id` and `/rest/v1/vendors?select=id` return `[]`.
- Entry on behalf on a second test file: pick the supplier's own file; the request closes as entered on behalf.
- Both languages, desktop and phone width.

**Local checks (2026-11-08):** DB suite (`dbtest-sup.sh`): 45 files, 1291 tests, PASS; `bun run verify` green; `bun run test:deno` 134 passed, 0 failed; `bun audit --audit-level=high` exit 0. After the final whole-branch review fixes (2026-11-09, `.superpowers/sdd/final-fix-report.md`): 45 files, 1302 tests, PASS; verify green (3337 bun tests); deno 136 passed; audit exit 0; `scripts/supplier-preflight.sql` zero rows on the local DB. A browser walk-through on a local stack was not run; the canary walk-through above covers it.

**Behaviour that changes outside the portal** (DECISIONS 2026-11-08): the session boundary on every public table; `vendor_duplicate_candidates` and `automation_health` as invoker; `current_margin_floor` hidden from suppliers and closed to anon; `estimation_cost_basis` closed to anon and NULL for non-cost callers outside the margin trigger; `next_sales_code` revoked; historical helpers gated; `my_day`, `meeting_review_queue` and `my_fireflies_connection` empty without `has_app_access` (also staff on an aal1 session whose role needs MFA); `is_active_user` / `has_any_role` false about suppliers; the user_roles guard refuses deleting a linked supplier's role (Admin settings: suspend instead) and ex-suppliers cannot get staff roles; staff pickers and the Fireflies/meetings attendee match skip vendor-linked profiles; `enforce_signup_email_domain` admits a non-PHC address for supplier accounts only (plus a deferred commit check) and ignores updates that keep the address; `resolveCaller` refuses suppliers; OAuth consent and MCP tools refuse suppliers; `next` redirects go through `safeNextPath` (same origin only; control characters and `\` refused); `pricing_enter_supplier_quote` gains `_document_id` and the request rules; staff routes send suppliers to `/supplier`.

**Residual risk:** client names inside line descriptions, specs or drawings' title blocks reach the supplier; this relies on the pricer (amber warning on send). The PR text must say so.

**The PR text must include:** (1) the sign-off item above (impersonation by link interception or by an address the pricer controls; a submission is not proof the supplier sent it; mitigations; lasting fix) and that **Mo signs it off before merge**; (2) the residual risk of client names in lines, specs and drawings, which relies on the pricer and the amber warning on send; (3) the two checks before the first supplier account: exposed API schemas are only `public` and `graphql_public` (dashboard), and `scripts/supplier-preflight.sql` returns zero rows on production; (4) the release order (`db push` first, then the four functions).

**PR 3 contract items (AI_HANDOFF 2026-11-04), closed:** `is_selected` never set (send clears 7B selections); one current quote per vendor (submission supersedes); the portal's own entry path keeps the file-at-supplier condition (PR 2's flag); a second vendor's pre-freeze quote (cancelled on the pricer's confirmation); returned lines reopen alone; `supplier_invitations`, the role, `profiles.vendor_id`, the supplier's original file on an on-behalf quote; notifications for supplier steps. Several BOQs per deal: every request binds to the file's own `boq_revision_id`, never the deal's current revision. PR 1's tables now carry `audit_session_boundary`.

**Contract for PR 4:**
- Returning *selected* lines from `price_review` already works in SQL (`pricing_return_lines_to_supplier` accepts `price_review` and returns the price through `pricing_file_move`). PR 4's Approval tab calls it; without a portal request it falls back to `pricing_file_move` with a note.
- A client round (`quoted -> boq_frozen`) needs a new request: the old request belongs to the old revision and is never reused.
- Read requests with listed columns from `supplier_invitations` (pricers and cost readers only; reps must not see which supplier).

**Carried Minor items (PR 4/5 or a clean-up PR):**
- T1: the floor guard's error text reveals the margin to anyone moving to `gm_pending` (pre-existing); `profiles_supplier_self_guard` checks `current_user` only; staff on an aal1 session get an empty My Day.
- T2: open invitations are not reconciled when the file moves past `at_supplier` (manual cancel on a client round).
- T4: the staff on-behalf RPC has no `line_cost` overflow bound (raw 22003); the price lock in submit is unnecessary but harmless.
- T8: add bun tests for `addDays` / `replyByProblem` in `src/lib/supplier-portal.ts`; a system_admin without pricing rights cannot reach the account-creation UI (SQL allows it).
- Show "link issued by / MFA enrolled at" on the Supplier tab.

**Not done (each with its reason):**
- `pricing_settings_audit` still writes full rate rows to `audit_log`: not a supplier exposure (suppliers fail the session boundary on `audit_log`); fixing it rewrites PR 1 assertions and needs Mo's choice (strip values or gate the read). Clean-up PR.
- Automated email: no transactional provider yet. When Postmark or custom SMTP is live, send the two messages from the system.
- AI quote review and its notice to the supplier: PR 5.
- Server-side drafts in the portal: the form keeps typed values until submit; a refresh loses them.
- Carried minor items from PR 2 (lock-order TOCTOU on `estimations`, extras bounds, UTC `current_date` for "in force since", direct writes to `installation_rates`, settings UI rough edges) are unchanged.

## 2026-11-04 — Pricing loop screens (branch `feat/pricing-loop-screens`, worktree `~/dev/phc-pricing-ui`, stacked on PR #365)

Plan `docs/superpowers/plans/2026-11-03-pricing-loop-screens.md`. PR 2 of 5: Zayed's and Kalas's screens up to Propose, plus settings, plus entry of the supplier's prices on their behalf (Task 14, moved here from PR 3 by Mo on 2026-11-03).
- Migrations `20261104100000`–`20261104160000`.
- UI: `/pricing`, `/pricing/$id`, `/pricing/settings`, and the sidebar group "Pricing & Finance" with `/quotations` back in the sidebar.
- No Edge Function change.

**Release (Mo runs; nothing here was pushed or deployed):**
1. Merge PR #365, then this PR, once CI is green.
2. `supabase db push` from `~/dev/phc-command-center` on `main`. It applies PR 1's six migrations and PR 2's seven.
3. Cloudflare canary.
4. Production Readiness.
5. Production.

No secrets. Settings to confirm with Zayed and Kalas after release: the fallback % (10), the default margin (25), the logistics values seeded in PR 1, the first installation rates, the extras catalog (ships empty: freezing suggests nothing until it is filled), and the margin floor (whatever `margin_policies` holds from Phase 8; changed on `/pricing/settings`).

**Canary walk-through (to do with real accounts: Zayed, Kalas, Omar, and a rep):**
- A rep sees no Pricing links except Quotations, and `/pricing` says no access.
- Zayed: one file from received through package, freeze, sent to the supplier, entry on behalf, *The supplier has priced*.
- Kalas: start the selling price, margins, extras, Build, Propose.
- Omar: `/pricing` and settings read-only.
- Use a real Excel BOQ for the import, and also a CSV saved without a BOM: check that Arabic decodes (open point from Task 9).
- Both languages, desktop and phone width.

**Local checks (2026-11-04):** `bun run verify`, `bun audit --audit-level=high`, and the DB suite (`dbtest-ui.sh`: 39 files, 939 tests, PASS). After the final-review fixes (2026-11-08, `.superpowers/sdd/final-fix-report.md`): 39 files, 955 tests, PASS. No browser walk-through on a local stack was run in this task; the canary above covers it.

**Behaviour that changes outside pricing files** (all recorded in DECISIONS 2026-11-04):
- `has_app_access` fails closed (hardening; no production change). `daily_task_completion.test.sql` needed `aal2` for it.
- `margin_policies` INSERT/UPDATE are revoked from `authenticated`. The Phase 8 INSERT/UPDATE policies are now unreachable and `phase8-schema.contract.test` still pins the old policy text. The floor changes only through `pricing_set_margin_floor`.
- The Phase 7B supplier-quote guards admit a write on a frozen revision only inside `pricing_enter_supplier_quote` (transaction-local flag `phc.pricing_supplier_entry`, set for that revision, and the file `at_supplier`). The guards call the helper only when the flag is set, because the helper is revoked from `authenticated`.
- The estimation freeze under review and the propose gate apply only to prices linked to a pricing file.
- Final review (2026-11-08): a pricing file never supersedes a Phase 7A revision it did not attach (a file with no revision gets its own BOQ); `pricing_decide_extra` (PR 1) returns the rate only to a cost reader and no longer logs it.
- PR 1 tests edited here: `pricing_calc.test.sql` (Task 4) and `pricing_rates.test.sql` (Task 3).

**PR 1 deferred items, closed here:**
- suggest/propose race (file lock in both);
- rounds (extras per `boq_revision_id`);
- fallback % store;
- `open_pricing_file` RFQ check;
- cost basis frozen under review (in-file prices only, `gm_pending` and `gm_approved`);
- RFQ moved to another deal (re-point, never auto-close);
- Zayed as the only finance manager (selling inputs are the GM's, and the selling screen says who reviews);
- placeholder RFQ (kept, a pricer closes it);
- no backfill (`/pricing` "Open a pricing file for a deal").

**Open point to confirm with Zayed:** extras and logistics are allocated to lines by materials + installation. Freight and customs could follow materials only. Totals do not change; per-line figures in the quotation do.

**Known trade-offs:**
- Re-entering a supplier's prices overwrites them in place; the audit has no price history.
- A non-SAR quote is left unpriced; margin and `below_floor` are NULL while any line is unpriced.
- Finance changing the global default margin moves lines priced by default; propose's stale check (total and total cost) protects Kalas.

**Contract for PR 3 (supplier portal):**
- Never set `supplier_quote_lines.is_selected` in pricing files: `pricing_file_build_price` refuses a revision with a selected line.
- The grid takes the latest current, non-cancelled quote per line and refuses a line with two (`multi_quote_lines`).
- The 7B exception for a frozen revision exists only inside `pricing_enter_supplier_quote`. The portal needs its own entry path (same flag pattern, or a supplier-role policy) and must keep the file-at-supplier condition.
- A second vendor's quote entered before the freeze (7B) makes the file unbuildable: the grid counts the line in `multi_quote_lines`, and a quote on a frozen revision cannot be cancelled. PR 3 must handle it (choose or cancel per file, or let the file pick its vendor).
- Returned lines reopen (spec §2) and are not built yet. `supplier_invitations`, the `supplier` role, `profiles.vendor_id`, and attaching the supplier's original file are PR 3.
- Notifications for supplier steps.

**Contract for PR 4 (review, quotation, sales status, client rounds):**
- Zayed approves with the existing in-file move (`internal_prices.status gm_pending → gm_approved`). PR 1's guard already checks finance, the GM's proposal, never his own and never his figure.
- The approved per-line figures are `pricing_file_lines.built_selling_price` / `built_cost` from the last build. The quotation subtotal must equal `internal_prices.proposed_price`, which equals Σ `built_selling_price`.
- Returning *selected* lines from `price_review`: PR 1's `pricing_file_move(…, 'at_supplier', note)` returns the price. Choosing the lines and reopening only them is PR 4.
- Client round (`quoted → boq_frozen`):
  - `pricing_boq_import`, `pricing_boq_line_delete`, `pricing_file_attach_revision` and `pricing_file_freeze_boq` accept `package_review` only. PR 4 adds the quoted-round entry: a new draft revision while `quoted`, frozen through `pricing_file_move(…, 'boq_frozen')`, whose check needs a revision frozen after the last quote.
  - Extras then start a new round by themselves.
- The opportunity page's pricing state for sales: reps cannot read `pricing_queue` (cost readers only). Read `pricing_files` (readable with the deal, no cost) and `pricing_file_events` with listed columns.
- The rep answering missing items from their own screen (PR 2 has the pricer record it), and the Approval and Quotations tabs.
- Notifications for review, return and quotation steps.
- In-file edits: the propose gate now refuses direct changes of a built in-file price's figure (`proposed_price`, `estimation_id`, `below_floor_justification`) outside build/propose. Tighten other in-file direct edits further in PR 4 if review needs it (for example columns the approval or return moves touch).

**Carried minor items (not done; pick up in PR 3/PR 4 or a clean-up):**
- PR 1's `pricing_settings_audit` trigger still writes full rate rows (installation, catalog, logistics) to `audit_log`, which platform admins read without being cost readers. Strip the values or gate the audit read.
- A pricing file with no revision now creates its own BOQ, so a deal can hold several BOQs. Anything that reads "the deal's current revision" must pick by BOQ, or the latest.
- Link helper reads `estimations` unlocked (TOCTOU on `boq_revision_id`); lock order should be estimation, price, file.
- `pricing_decide_extra` (PR 1) has no upper bound on quantity or rate; no index on `pricing_file_extras.boq_revision_id`.
- `current_date` for "in force since" is UTC, so it lags Riyadh by 3 hours (00:00–03:00).
- Pricers can still write `installation_rates` directly (audited; the future-date rule is RPC-only).
- `canSuggestExtras` helper in `src/lib/pricing-access.ts` is not wired everywhere it could be.
- Settings: a rights-query error shows "no access" (use `QueryFailure`); the catalog Save is silently disabled for a short or Arabic-only code, and a duplicate code shows a raw 23505.
- Checklist ticks on the Package tab are local to the browser.
- `BoqLineForm` typed path uses plain `Number()`.
- Propose gate applies to prices linked to a file with built lines; a hand-linked never-built fixture bypasses it (unreachable in production: Build is the only linker).
- `sellingFromMargin` returns null for a margin of −100 or below (SQL computes it; the database never stores it).

**Follow-ups found while planning (not done):**
- PR 1's pricing tables (`pricing_files`, `pricing_file_events`, `installation_rates`, `pricing_extras_catalog`, `logistics_rates`, `pricing_file_extras`) lack the restrictive `audit_session_boundary` policy that later tables carry. PR 2's new tables have it.

## 2026-11-03 — Pricing loop foundation (branch `feat/pricing-loop-foundation`, worktree `~/dev/phc-pricing`)

Spec `docs/superpowers/specs/2026-11-03-pricing-loop-design.md`; plan `docs/superpowers/plans/2026-11-03-pricing-loop-foundation.md`. Commercial & Finance part 1, PR 1 of 5: **database foundation only, no screens**. Migrations `20261103100000` (`pricing_files`, events, one open file per deal, auto-opened from its RFQ), `20261103110000` (enforced path, needs-info RPCs), `20261103120000` (installation rates, extras catalog, logistics rates, structured BOQ attributes, `unit_cost_with_screen`), `20261103130000` (cost calculation), `20261103140000` (Kalas sets the price, Zayed reviews it; guard rewrite), `20261103150000` (`can_read_commercial_cost` gains `sales_manager`). pgTAP per migration; `src/lib/pricing.ts` mirror, `pricing.contract.test.ts`, `pricing-actions.ts` (SQL RPC wrappers). Actions are SQL RPCs, not `sales-os-api`, so **no function deploy**.

**Needs `supabase db push` before PR 2's screens are useful.** Nothing is deployed or pushed; the PR is opened by the controller after a final review. Release is `db push` only.

Behaviour that changes OUTSIDE pricing files (the Phase 7A guard `internal_price_transition_guard` was rewritten; see DECISIONS 2026-11-03): runs SECURITY DEFINER; `gm_pending` price frozen; `gm_approved` price immutable (propose a new one); proposer/reviewer stamps not editable outside a status move; an authenticated INSERT must be `draft` or `internal_price_proposed`. Inside a file, `service_role` price edits are refused.

Local checks: `bun run verify` and `bun audit --audit-level=high` (results in `.superpowers/sdd/task-8-report.md`, final-review fixes in `.superpowers/sdd/final-fix-report.md`); DB suite via `supabase test db` on a rebuilt local DB (32 files, 553 tests after the final-review fixes).

**Final-review fixes (same migrations, edited in place before release):** the approver is never `internal_prices.figure_set_by` (who last typed the figure; Zayed holds estimation and finance, D12); `_pricing_file_open` is race-safe (`ON CONFLICT … DO NOTHING`, then reselect); the file also opens when an RFQ is linked to a deal later (`AFTER INSERT OR UPDATE OF opportunity_id`); the return reason is not copied into file events, and notes on moves out of cost stages go to `cost_note` (read through `pricing_file_cost_notes`, cost holders only); `logistics_rates_stamp` has a fixed `search_path`; `pricing_settings_audit` writes `actor_type 'system'` with no session.

**A file cannot pass `package_review` until PR 2.** Nothing in PR 1 sets `pricing_files.boq_revision_id`, `estimation_id` or `internal_price_id` (only fixtures do), so `boq_frozen` (which needs a frozen revision on the file) is unreachable through the RPCs. PR 2 adds the linking RPC.

**PR 2 contract (must hold):**
- The linking RPC checks: the revision belongs to the file's deal (`boq_revisions → boqs.related_opportunity_id = pricing_files.opportunity_id`); the estimation belongs to that revision; the price belongs to that estimation; the price's status is at most `internal_price_proposed` (`draft`, `cost_complete` or `internal_price_proposed`), never one already under review or decided.
- Any SECURITY DEFINER RPC that inserts `internal_prices` runs as the owner, so `internal_price_insert_guard` (which checks `current_user = 'authenticated'`) does not stop it: the RPC must enforce the draft-or-proposed status rule itself. `figure_set_by` is still stamped from `auth.uid()`.
- `pricing_file_events` uses column grants (`cost_note` is not granted), so a PostgREST `select=*` returns 42501 for every user. Always list columns explicitly.
- The close dialog says the reason is visible to the sales rep.

**Deferred to PR 2:**
- Suggest-vs-propose race: `pricing_suggest_extras` can add a suggestion while Kalas's propose checks for open extras. Lock the file row (`FOR UPDATE`) in `pricing_suggest_extras` and in the guard's open-extras check (`_pricing_price_has_open_extras`).
- On a client revision, old decided extras suppress new suggestions for the same catalog item. Add `UNIQUE (file_id, catalog_id)` scoped to the round (or reset per round) and insert with `ON CONFLICT DO NOTHING`.
- A store for the installation % fallback: `logistics_rates.key` has a closed CHECK, so the fallback % has no row to live in yet.
- `open_pricing_file(_opportunity_id, _rfq_id)` does not check that `_rfq_id` belongs to the deal.
- The cost basis is not frozen under review: Zayed, as estimation, can still edit the estimation's `cost_total` / `wastage_pct` while Kalas's price is `gm_pending`, and `compute_margin` re-runs on the approve. Freeze the linked estimation while its price is under review.
- An RFQ moved from deal A to deal B leaves A's open file pointing at an RFQ that now belongs to B. Decide whether the move closes or re-points A's file.
- If Zayed is the only finance_manager, a figure he types in a file can be approved only after Kalas retypes it (approver ≠ `figure_set_by`). The selling-price screen should say so.
- Decision for PR 2: the placeholder RFQ that the classification edit creates on a deal with none (`src/lib/opportunity-collab-actions.ts`, `upsertClientDetails`) also opens a pricing file. It has no column, flag or source value that tells it apart from a real RFQ saved with few fields, so it is not excluded. If that is wrong, PR 2 marks it (e.g. a `source_type` value) and the trigger skips it.
- No backfill: RFQs that existed before `20261103100000` get no file; pricers open them by hand with `open_pricing_file`.

**Open points**
- `scripts/db-behaviour.sh` cannot replay this branch locally: its stubs lack `extensions.gen_random_bytes` and `vault.create_secret`. Pre-existing, not caused by this branch. CI uses `supabase test db`, which is the source of truth.
- Spec open points, to confirm with Zayed during build (not blockers): exact installation types and modifier bands and the first rate-card values; the default margin % and the margin floor value (existing `margin_policies`); the default logistics values (the meeting's figures are partly unclear: customs about 5%?, container 12,000 in what currency?); whether stickers are bought and fitted by the installer (meeting 76 [05:19-05:36], unclear). Seeded logistics rows mark the unclear figures.
- The Phase 7B migration comment (`20260827100000_phase7b_supplier_costing.sql` lines 44-48) still says the sales manager is refused cost. It is superseded by `20261103150000`; migrations are not edited after release.
- Next: PR 2 screens (`/pricing`, `/pricing/$id`, `/pricing/settings`, BOQ import, price grid), PR 3 `supplier` role and portal, PR 4 price-review card and quotation revision, PR 5 AI reviews (notify only).

## 2026-10-22 — Meetings phase 1 (branch `feat/meetings-phase1`, worktree `~/dev/phc-g8`)

Spec `docs/superpowers/specs/2026-10-22-meetings-phase1-scope.md` (PR 357; Mo approved all four
recommendations). Built: per-rep Fireflies key in Vault + 30-minute pull through `meetings-inbound`;
attendees decide their own items (`can_decide_meeting_item`), organiser also the unassigned ones, managers
everything; reviewers notified on arrival + working-day digest + `MeetingReviewCallout` in Work Queue and
My Day; 3 Saudi business-day default due date; deal suggested from project name / RFQ number, confirmed by
a person, summary written once to `opportunity_updates`; 14-day auto-dismiss with the organiser told (the
backlog gets a 7-day window first); numbers on `/meetings`. Migration `20261028100000` (number chosen above
g5/g7's `20261026100000`, which both sessions claimed — one of them must move).

Local: `supabase test db` 23 files / 288 green (new `meetings_phase1` 45), `bun run verify` green
(2935 tests), `bun run test:deno` 106. Tried in a browser on a local stack (migration applied,
`sales-os-api` served) as a seeded salesperson: list numbers and filter, the meeting page (own item,
organiser's unassigned item, a colleague's item read-only), Confirm deal → items pre-filled → Approve
(task due +3 working days, summary in `opportunity_updates` once), My Day callout, Settings card in
both states, Arabic RTL, bell click → meeting. Not tried: a real Fireflies key (connect + the 30-minute
pull) — covered by Deno tests with a faked Fireflies; the first real connect is the test.

**Release — Mo runs, in this order (nothing here was pushed, deployed or set):**
1. Merge the PR once CI is green.
2. `supabase db push` from `~/dev/phc-command-center` on `main` → applies `20261028100000`. It creates the
   Vault key `meetings_sync_key` and schedules `meetings-daily` (04:10 UTC) and `meetings-sync` (every 30 min;
   idle until someone connects). If the samples migration `20261026100000` merges after this was pushed,
   that push needs `--include-all`.
3. `supabase functions deploy meetings-inbound` (keeps `verify_jwt = false` from config.toml) and
   `supabase functions deploy sales-os-api`.
4. No new secrets. `FIREFLIES_API_KEY` / `FIREFLIES_WEBHOOK_SECRET` stay as they are.
5. Check: `select jobname, schedule from cron.job where jobname like 'meetings-%';` → two rows.
6. Release the UI through the usual canary → readiness → production flow.
7. Each salesperson: Settings → Fireflies → paste their own API key (Fireflies → Settings → Developer
   settings). The key must belong to the Fireflies account with their PHC email.
8. Clean-up week: the 59 pending items expire 7 days after step 2. Review them on `/meetings` (Needs
   review filter; Dismiss the rest per meeting).

Rollback: `select cron.unschedule('meetings-sync'); select cron.unschedule('meetings-daily');` stops the pull,
the expiry and the digest; redeploy `sales-os-api` and `meetings-inbound` from the previous `main`. The
migration only adds columns, functions and a table, so it can stay in place.

Not done (out of scope or later): meeting numbers on the manager dashboard (spec mentions it; only on
`/meetings` here), AI re-reading transcripts, emailing the summary to attendees.

## 2026-10-22 — Manager feedback group 5: samples, drawings, client reminders (branch `feat/samples-drawings-reminders`)

Spec `docs/superpowers/specs/2026-10-22-samples-drawings-reminders-design.md` (Mo approved; Mo chose
"sales records the steps for Ammar and the designer"). Migration `20261027100000` + pgTAP
`samples_drawings_reminders` (30); full local `supabase test db` 273 green (23 files) on an isolated
db-only stack (project id `phc-g5-test`, port 57322, so it does not collide with other worktrees).
`bun run verify` parts green (typecheck, lint 0 errors, 2932 tests, build). Not tried in a browser
(needs the migration in production and a signed-in user).

What to know: the migration **reproduces `run_sales_automations` from `20260914100000`** with three
changed lines (rules 6–7 filtered to `opportunity_id IS NOT NULL`; `notify_due_follow_ups(_today)`
added to the closing notify pass) — a later migration that redefines it must start from this copy.
`follow_ups.opportunity_id` is now nullable (client reminders); frontend readers were checked
(TodayPanel/action-center route a client reminder to `/accounts/<id>`, My Workspace and Follow-ups
show the client; calendar-feed and daily-assistant already tolerated a null deal). Step state on
`deal_submittals` is written only by the trigger (column grants: clients insert/update title and
notes only). Release: `db push` (approval-gated); no Edge Function deploy needed.

Not done: sample approvals on the Approvals page (after group 3's #353), notifications or logins for
Ammar/the designer, editing recorded steps, Action Center flags for overdue client reminders.

## 2026-10-22 — Manager feedback group 6: drafts, short links, section keys (branch `feat/autosave-shortlinks-sections`)

Worktree `~/dev/phc-g6b`. Spec `docs/superpowers/specs/2026-10-22-autosave-shortlinks-sections-design.md`.
PR 356 (Back button, full intake notes) is the other half of group 6 and is separate.
- Drafts: `ActionDialog` drafts by default (see DECISIONS 2026-10-22). Found by audit, not fixed:
  several deal-page actions (`runSafe`), approvals `submitDecision`, the contract form and project
  assign catch their own errors, so ActionDialog treats a failed submit as success: the form closes
  and the draft is cleared. Pre-existing behaviour; fixing means rethrowing in those handlers.
- Short links resolve `rfqs.rfq_number` → `opportunity_id`, then read the deal as the user.
- Release: frontend only, plus `calendar-feed` deploy (approval-gated) for short links in Outlook.

## 2026-10-22 — Site stage and a code for every deal (branch `feat/construction-phase-owner-code`)

Two items from the manager's 2026-10-19 feedback that #351 left partly done. Migration
`20261026100000` + pgTAP `construction_phase_and_deal_code` (20); full local `supabase test db`
263 green (23 files) on an isolated local DB (scratch copy, project_id `phc-g7-test`, ports 583xx).

- **Site stage**: no new field — `project_stage` (already on deals and projects, read by scoring)
  gains `excavation`, `structure`, `mep_finishing`. Asked at intake (`inbox_items.project_stage`),
  carried by `createRfqWithOpportunity`, set by a project update (`opportunity_updates.project_stage`,
  same trigger as the %), shown on the deal page and in `ProjectProgressPanel`. Labels and order live in
  `SITE_STAGES` / `SITE_STAGE_LABEL` (`src/lib/project-tracking.ts`), held to the enum by a test.
- **Deal code**: `opportunities.project_code`. Generated by `generate_opportunity_project_code()`
  (owner's sales code, RFQ sequence) when no numbered RFQ exists; `generate_rfq_number()` lets an RFQ
  inherit the deal's code; `sync_deal_code_from_rfq()` keeps the deal on its RFQ's number. Because
  `createRfqWithOpportunity` inserts the deal before the RFQ, every intake conversion burns one
  sequence number (accepted, DECISIONS). Backfill audited as `opportunity.project_code_backfilled`.
- Not done: no UI to edit a deal's code (DB rule only); `lead-scoring.ts` (edge) left without the new
  stages — leads never carry them.

Release: `db push` of `20261026100000` (approval-gated) before the UI; no function deploy.

## 2026-10-23 — The info@ mailbox, group 3 part B (branch `feat/info-mailbox`)

**Built, not deployed, never run against the real mailbox.** Setup for Mo: `docs/info-mailbox-setup.md`
(Exchange PowerShell, RBAC for Applications only, no Entra Mail permission).

What it is: `outlook-sync` reads info@ every 5 minutes (`supabase/functions/outlook-sync/info-pass.ts`),
stores each message in `info_mail`, binds replies to their deal, and has `ai-orchestrator` agent
`info_mail_triage` sort it. A request becomes an inbox item (account owner, else waits for the sales
manager); anything else keeps sender, subject, label and one line and is shown in the router panel at the
top of Lead & Tender Inbox. Migrations: `20261025090000_inbox_source_info_mailbox.sql`,
`20261025100000_info_mailbox.sql`.

Rules that are easy to break:
- Triage never overrides a router: a dismissed or forwarded message never becomes a request.
- A client reply reaches the active people on the deal or item, else the sales managers.
- An AI outage pauses sorting without spending the message's three tries; `info_mailbox_state.last_error`
  reads `triage paused: <code>`.
- Forwarding claims the message first (no double send). "This is an RFQ" re-fetches the full text from Outlook.
- The orchestrator's service caller is authenticated by the outlook-sync Vault key and runs as the info@
  profile (counted against its 300 a day; that profile must stay active). The gateway still needs a JWT, so
  the pass sends the anon key.
- The triage summaries are readable by the info@ account in the system, which is also the board screen's
  login: it sees summaries of mail that already sits in its own mailbox.
- Non-request mail never stores its text. A conversation binds to its deal through `info_mail`, not `email_threads`.

Final-review fixes (2026-10-22, same branch): pre-go-live mail is stored header-only and shown as "Not sorted -
route by hand" (`started_at`, `triage_attempts = 3`); bulk mail (List-Unsubscribe / Precedence) is stored as
spam without the AI and cleared with `info_mail_dismiss_spam()`; triage is newest-first and backs off 30 min
doubling to 120 on an outage (`triage_retry_at`, `triage_backoff_minutes`); a row handled less than 5 minutes
ago is "claimed" (a stale claim can be taken again by the forward handler); Mention uses
`mentionable_colleagues(opportunity)`; Agent Activity hides `info_mail_triage`.

Release order: (1) deploy `ai-orchestrator`, `outlook-sync`, `sales-os-api` first (they answer "off" until
`INFO_MAILBOX`); (2) `db push`, approval-gated (creates the cron job); (3) Mo's Exchange setup (30 minutes to 2 hours to apply); (4) `supabase secrets set INFO_MAILBOX=info@phc-sa.com`,
only after (3) and the AI provider key; (5) watch the first pass (`select last_run_at, last_error from
info_mailbox_state`); (6) canary, then production. Nothing deploys on merge. Production serves `f5a7af1`;
newer main also carries #353 (part A), still pending.

## 2026-10-21 — Release of PRs 349–352, and the project-owner spec (branch `feat/project-owner`)

**Released.** Production serves `f5a7af11a27d166cf7ac069bb534a9e44d628963`, Worker version
`19a718a5-a101-4af2-af7d-bd585063249f` (run 39603761198). Canary `ed006245`
(39600169636), canary readiness 39602643937, post-production readiness 39604533237 —
all passed; the live bundle carries the `f5a7af1` stamp (178 chunks crawled). The three
migrations (`20261020100000`, `20261022100000`, `20261023100000`) were already applied.
`sales-os-api` v75 → v76, deployed by the user with Docker — it carries #351's tightening
of `canEditRfqNumber` (bd_manager removed). Release notes: the `gh` account had reverted
to `moalagab` (cannot dispatch workflows); a production run approved before readiness
finished failed safely at the evidence gate — approve production only after readiness is
green. The classifier now blocks agent-dispatched production deploys, so the user runs
that command.

**In progress.** `feat/project-owner` (commit `e86606a`) holds the approved spec
`docs/superpowers/specs/2026-10-21-project-owner-design.md`: `projects.owner_id`, owner
set on creation / on auto-create from a won deal / by a manager; project data editable by
owner **or while unowned** (today's behaviour, narrows as projects are assigned); the
**budget is the assigned owner only** (user's choice) plus finance/BD; the 40 existing
projects stay unowned; owner changes guarded by a trigger and audited.

Measured before designing: `projects` had no owner column, 0 projects link to any
opportunity, `created_by` is set on 2 of 40, 0 budget items exist, and a salesperson
could already edit projects and jobs — only the budget was closed.

**Next task.** User reviews the spec, then the writing-plans skill produces the
implementation plan (migration `20261024100000`, pgTAP `project_owner_access`, a TS↔SQL
drift test, project page assign action, user guide + DECISIONS).

Also open: Postmark account approval (submitted 2026-09-14, no reply — chase support);
the reply-capture test; Cloudflare Preview URLs are ON and should be disabled again; and
the salespeople's daily tasks feature (PR 339) is live but has one task in it — nobody is
using it yet.

## 2026-10-20 — Manager feedback group 3, part A: Today's actions (branch `feat/manager-actions`)

Spec `docs/superpowers/specs/2026-10-19-manager-actions-info-mail-design.md`, plan
`docs/superpowers/plans/2026-10-19-manager-actions.md`. Stacked on #349 (needs `isManagerDecision`).
Five cards on `/command-center`; one new read-only `sales-os-api` action (`outlook_calendar_upcoming`).
Release: `sales-os-api` deploy (approval-gated) before the UI. Part B (info@ mailbox) follows in its own PR.
The phc-sa.com "Staff login" link is a separate task in the website repo. Not yet tried in a browser with a signed-in manager.

## 2026-10-19 — Deal money columns guarded in the database (branch `fix/opportunity-money-guard`)

Stacked on `feat/project-tracking-group4` (PR 351). Migration `20261023100000` adds
`protect_opportunity_money()`, modelled on `protect_rfq_estimated_value`: signed-in callers without
`can_edit_total_value` cannot change the four money columns (42501, bilingual). The brief said the
SQL helper still includes system_admin; it does not (removed 20260812100000), so SQL and the TS
`canEditTotalValue` already agree. Write paths checked: only `updateOpportunityFigures` writes these
columns from the browser; `updateContract` writes the `contracts` table; stage advance sets
`contract_value` through the sales-os-api service client; RFQ/tender/lead/historical paths are
INSERTs. Local `supabase test db` 226 green (20 files); the new test fails 6/11 without the trigger.
Release: `db push` (approval-gated); no function deploy. Found, not fixed: `finance_manager` is not
in either opportunities UPDATE policy, so a Finance user's value edit on someone else's deal matches
0 rows and saves nothing silently; only the BD Manager can actually save values today.
`contracts.contract_value` has no equivalent guard.

## 2026-10-19 — Manager feedback group 4: project tracking (branch `feat/project-tracking-group4`)

Spec `docs/superpowers/specs/2026-10-19-project-tracking-design.md`, plan
`docs/superpowers/plans/2026-10-19-project-tracking.md` (Mo approved the design). Migration
`20261022100000` + pgTAP `project_tracking` (14); full local `supabase test db` 215 green (19 files) on a local
`supabase db start`. Two findings changed the design while building: deals are private to their owner,
so "everyone edits inputs" became owner + pipeline operators in the UI with no RLS change; and project
numbers are BOQ-gated (20260820100000), so the deal's code is applied when the number is issued, not at
win. `canEditRfqNumber` also changed in `supabase/functions/_shared/roles.ts` (unused by handlers; no
function deploy needed for it). Not tried in a browser (needs a signed-in canary). Before the UI
release: `db push` (approval-gated). The home panel sits in `command-center.tsx` after Needs attention;
group 3 (manager home page) may move it. Not done: a DB guard on money columns (pre-existing gap), codes
for deals without an RFQ, a finance module.

## 2026-10-19 — Manager feedback groups 1–2 (branch `fix/manager-feedback-oct20`)

Mo pasted a six-group list (deadlines 20 Oct → 3 Nov). Chosen: groups 1–2 here, groups 3–6 each in its own
session. Done here: notification click routing + migration `20261020100000` (overdue type), won drilldown
period/owner + target tiles' record count, approvals split into Manager decisions / Other requests with
plain names, annual targets in the Set target dialog. **Production data, 2026-10-19 (Mo: "do what you
recommend"):** annual 2026 targets set to 10M each for Omar (was 25M), Marie, Faisal, Abdelrahman (40M total),
4 audit_log rows `sales_target.upsert`. Not done: archiving the test records — the agent's permission
classifier blocked the write; candidates are intake "evvv" (5747ef26…), its RFQ-2026-0004 (dc1ace14…) and
opportunity "o" (82f9e1a1…); left alone: "mzt" ×2, CENOMI mock-up, Fireflies Demo Meeting (reviewed, no
pending items), Mo's July 120k monthly target. Also not done: the 660M pipeline
review (needs the sales team), and renaming projects imported from Abdelrahman's file (needs the file).
Not tried in a browser (needs a signed-in canary). Local `test:db:behaviour` fails at the pre-existing
`20261003100000` migration (`gen_random_bytes`), so the overdue check is also in `supabase/tests` for CI.
Noticed, not changed: `computeSalespersonMetrics` (Targets page) dates "won" by `updated_at`, not `won_at`.

## 2026-10-07 — Stage playbook phase 2 released (PR 345)

Production served `4aeee4c`, Worker `dc0dc31d-40b3-4c4b-884c-2dfac7c30ede` (run 37596749105). Migration `20261007100000` applied first; `sales-os-api` v75. Rollback UI: `9d3ff89` (Worker `4602164a`).

Spec `docs/superpowers/specs/2026-10-07-stage-playbook-design.md` (user pre-approved "do what you
recommend"). Shared rules in `_shared/stage-checklist.ts`; migration `20261007100000`; panel
`StageChecklistPanel`; account prequalification on `accounts.$id.tsx`; daily assistant `checklist`
suggestions. Needs `db push` + `sales-os-api` deploy before the UI release. Generated types patched by
hand for the new columns. Not yet tried in a browser (needs a signed-in canary). Phase 3 remains.

## 2026-10-07 — Security audit (branch `fix/untrack-crm-import-pii`)

Mo asked for a full security check. gstack `/cso` daily run `1791359279225-bd724fb34588f1a3`
(helper report at `~/.gstack/security/cso/a81a7c91193bd4bda05a867e/<run>/report.md` says
**partial, no findings persisted** — my submission was refused after the run closed, so the
assessment lives in this entry and the CHANGELOG, not in the helper artifact). One supported
finding (client PII in `scripts/crm-import`), fixed here. Six dependency advisories were already
patched 2026-10-06/07 via overrides. Not assessed: git history, scanners (Gitleaks/OSV/Semgrep/
zizmor/Trivy), MCP tool handlers, injection sinks (A05). An orphan `start` run also exists (ID lost).

## 2026-10-07 — Fireflies webhook 403 and "Fetch from Fireflies" (branch `feat/meetings-fireflies-sync`)

Mo: yesterday's two meetings did not arrive. Fireflies' delivery log showed HTTP 403 from
meetings-inbound = signature mismatch. Mo set a new Signing secret in Fireflies and the same value as
`FIREFLIES_WEBHOOK_SECRET` (all functions bumped: sales-os-api v73, ai-orchestrator v45, meetings-inbound v4).
The first real webhook is still unproven — the next processed meeting is the test. Added a reviewer
button that pulls recent meetings straight from the Fireflies API (needs `sales-os-api` deployed).
Phase 2 brainstorm is paused on one question: how a checklist item counts as done (recommended: auto from
data where possible, manual for the rest).

## 2026-10-06 — Daily task completion + sales-team cards released (PRs 339, 340, 341)

Production serves `9d3ff89`, Worker `4602164a-15c2-41c0-9bda-f4cf0bc3fe51` (run 37448371530).
Canary `8a1323aa` (37446614941), canary readiness 37447398575, post-production readiness 37448615824
(79 + 11). Migrations `20261006100000` (daily completion) and `20261006110000` (`board_sales_reps`)
applied before the UI. Rollback UI: `59fb1d3` (Worker `0b97fff3`). Caught on the canary: a fifth
column in Team performance left rep names 1px wide at wall size (#340); the user then asked for the
sales team only, as cards (#341). Also: overrides for seroval/proxy-addr/source-map-js advisories.


Spec `docs/superpowers/specs/2026-10-06-daily-task-completion-design.md`, plan
`docs/superpowers/plans/2026-10-06-daily-task-completion.md`. Phase 1 of a three-phase
sales-engineer playbook (user's role document, 2026-10-06). Migration `20261006100000`
(`day_items`, `my_day`, `daily_completion`, `create_task`, `set_task_status`, task status CHECK,
`follow_ups.completed_at`). UI: `MyDayPanel`, `TeamDayPanel`, board Today column. Before release:
Mo runs `supabase login` (CLI 403 on 2026-10-06), then decide what to do with existing open tasks
(nothing ever closed them before).

## 2026-10-04 — Meetings readable by attendees released (PR 337)

Production serves `59fb1d3`, Worker `0b97fff3-a6cb-4336-9cb5-1a7b367416ce` (run 37196326496).
Canary `95b834a9` (37195450208), canary readiness 37195955278, post-production readiness 37196428187
(79 + 11). Migration `20261005100000` applied before the UI. Rollback UI: `bab3f4e` (Worker `98404ec6`).


Mo: reps don't see Meetings. By design (v1: reviewers only). Chosen: A — attendees read their
meetings. Migration `20261005100000` (`can_read_meeting`: reviewer, or sign-in email = organizer /
in participants — entries split on commas —, or owner of an APPROVED item). Nav link for everyone;
non-reviewers get read-only item cards. pgTAP extended (19). Note: the only stored meeting lists just
Mo as participant, so in-person meetings without invites reach reps only through approved tasks.

## 2026-10-04 — Deal page email from the latest update released (PR 335)

Production serves `bab3f4e`, Worker `98404ec6-12f8-453f-ae4d-ac68bdcea545` (run 37191154734).
Canary `0348b00a` (37190625517), canary readiness 37190788442, post-production readiness 37191309445
(79 + 11). `ai-orchestrator` v44. No migration. Rollback UI: `1a1e2e7` (Worker `42d6bcf3`).
Not yet tried by hand with a signed-in user: the first real use of the deal page email window.


Request: the deal page "Send email" should be written from the project's latest update, not
the standard template. Chosen: A — draft automatically when the window opens; template link
stays; template is the fallback. Backend: `loadDealRecentUpdates` in `ai-agent-registry.ts`,
`smart_followup_draft` takes `input.recent_updates`, deal access via `checkDealReaderAccess`,
prompt `phc-ai.v5`. UI: `EmailComposeModal` prop `aiDraftForOpportunity`, passed from
`CommunicationActions aiEmailDraft` on `opportunities.$id.tsx` only. No migration. Needs
`ai-orchestrator` v44 deployed 2026-10-04 (before the UI release).

## 2026-10-04 — Today's email inside My daily assistant released (PR 333)

Production serves `1a1e2e7`, Worker `42d6bcf3-a63d-4a19-ae77-35926775ed99` (run 37188656561).
Canary `2e24feed` (37187996884), canary readiness 37188110919, post-production readiness 37188751427
(79 + 11). UI only. Rollback: `4a48b2a` (Worker `02b76702`).
Live data on this date: 3 connected mailboxes (Mo, Faisal, Abdelrahman), 99 captured client emails,
but 97 unbound — 75 because the client company has no deal linked by company_id (690 of 821
opportunities carry the client only as free text), 22 because the company has several open deals,
0 with a project code. Next proposed: link opportunities to company records (reviewed list), and
a one-click "suggested deal" from the project name in the subject.

## 2026-09-30 — Today's email released (PR 331)

Production serves `4a48b2a`, Worker `02b76702-75dd-4f92-92bf-051e6f54894c` (run 36689924606).
Canary `1dcd99b4` (36689083050), canary readiness 36689279222, post-production readiness 36690140496
(79 + 11). `ai-orchestrator` v43 (agent `daily_email_brief`, sentinel entity `my_email`). No migration.
Rollback UI: previous production `f731de7` (Worker `e101e81a`).
Caught by the isolated role checks before release: with no new email the card called the
orchestrator, which answers 400 → console error on My Workspace. The card now checks (no AI) first.
Also: brace-expansion override → 5.0.12 (GHSA-qhr7-859c-m2p7, GHSA-6j4f-fj2g-mc7p).
The whole Outlook plan (phases 1–4) is live; the two-way calendar (phases 5–6) is what remains.
Lesson: a doc edit that anchors on text from an unmerged PR silently does nothing — assert anchors.

## 2026-09-30 — Outlook phase 3 released (PR 329)

Production serves `f731de7`, Worker `e101e81a-34c9-4863-83b7-e37c72631b42` (run 36677471172).
Canary `73db7fb4` (36571706322), canary readiness 36572034706, post-production readiness 36678145661
(79 + 11). Backend: migration `20261004100000`, `ai-orchestrator` v42. Rollback UI: previous
production `8012af0` (Worker `39e8f2b4`). User turns Preview URLs off again.
State: 1 connected mailbox (Mo), 0 captured client emails (none in his mailbox), 44 company domains,
1 meeting with 28 pending action items. Next: salespeople connect Outlook; phase 4 (daily digest).

### Phase 3 build notes

Agent `deal_correspondence_summary` in the orchestrator (schema with cited points, prompt forbidding
first-person quotes because `scanForGuardrailViolations` rejects "I sent", loader trims to 11 000 chars,
checkAccess = `can_read_boq`, role = `canCreateSalesRecords`). `DealCorrespondencePanel` on
opportunities.$id.tsx lists the deal's emails and shows the latest summary with "N newer" staleness.
Migration `20261004100000`: permissive SELECT on ai_agent_outputs for this agent by `can_read_boq`
(other agents stay requester-only). Deploy: db push + `ai-orchestrator`, then UI release.

## 2026-09-29 — Outlook phase 2 released (PR 327)

Production serves `8012af0`, Worker `39e8f2b4-9ada-4d40-ad85-3fde90a70a70` (run 36567438990).
Canary `2ee481ba` (36566423812), canary readiness 36566657592, post-production readiness
36567691335 (79 + 11). Rollback UI: previous production `6a4fb60` (Worker `89261543`).
Backend: migrations `20261003100000` + `20261003110000`, `outlook-sync` v5, `sales-os-api` v72.
Mo's mailbox holds no client mail (checked: 164 inbox messages in 30 days, all services) —
the real test is a salesperson connecting. User turns Preview URLs off again.

## 2026-09-29 — Outlook phase 2: capture live (backend), UI pending

Deployed: migration `20261003100000`, `outlook-sync` v4, `sales-os-api` v72. The first three
syncs failed with Graph 400: `sensitivity` is not a v1.0 message property, and delta rejects
`$expand`. Sensitivity is now read as PR_SENSITIVITY (0x0036) with the body, per matched message.
Since 11:45 UTC both folders sync cleanly, but 0 emails matched: only 81 contacts had emails and 1
company a domain. With approval, 43 company domains were filled from contacts' emails (15 held back:
2 bad data, 5 multi-domain, 8 duplicate company records). Follow-up migration `20261003110000`
(contact email fills company domain; new client restarts the 30-day round) is built, not deployed.
Duplicate company records (Saudi Icon, SAUDICO, SHAPOORJI, MAG SA) block domain matching for them.

### 2026-09-29 — Outlook phase 2 built: capture + deal binding (branch `feat/outlook-capture`, not deployed)

`outlook-sync` (verify_jwt=false) is called by pg_cron every 5 min via pg_net with header
`x-phc-sync-key` read from Vault at run time (secret `outlook_sync_key`, generated by migration
`20261003100000`; compared by service-only `outlook_sync_key_matches`). Per active connection:
refresh token → Graph delta for inbox + sentitems (first round from connected_at − 30 days,
`changeType=created`, ≤10 pages/run, 45 s budget; out of time → keep old position) → skip
private/drafts → match contacts (email) / companies (website_domain, excluding phc-sa.com and
free-mail) → fetch `uniqueBody` only for matches → bind thread → project code → single open deal.
Dedupe `imid:<internetMessageId>` plus the Graph id of system sends. Unbound emails get a
"Link to deal" select on the account timeline (`bind_email_to_deal` → `bind_email_conversation`,
owner or pipeline operator, whole conversation of that mailbox). The earlier service-key cron
approach failed (verify_jwt) — this one targets a verify_jwt=false function.

## 2026-09-29 — Outlook phase 1 released (PR 325)

Production serves `6a4fb60`, Worker `89261543-ac77-453b-95d1-d2f3edcc90a6` (run 36558973315).
Canary `562e1484` (36558148749), canary readiness 36558400449, post-production readiness
36559185378 (79 + 11 passed). Previous production `b48c942` (Worker `c0399944`) is the rollback
target. Settings → Outlook and the compose label are live. User turns Preview URLs off again.
Next: phase 2 (capture + binding by conversation / project code / single open deal).

## 2026-09-29 — Outlook via Graph, phase 1 deployed and tested (PR 325)

Backend live: migration `20261002100000` (verified; Vault round-trip probed in a rolled-back
transaction), `outlook-connector` v1, `sales-os-api` v71 (from `719aa65`). Mo connected
`moalagab@phc-sa.com` (via the GoDaddy-federated sign-in) and sent a test email through Graph:
recorded on the deal with `via: outlook`, Graph message id and conversation id stored.
First attempt failed "Access is denied": draft+send needs `Mail.ReadWrite`; switched to
`/me/sendMail` + Sent Items lookup (`Mail.Read`). Function versions also rise by one each time
a secret is set — a jump is not by itself a foreign deploy. Test ran from the live site's
console because production CORS allows only agent.phc-sa.com (deliberately not widened).
DKIM records are published in Cloudflare and resolve; Microsoft's Enable was still pending.

### Phase 1 build notes

The 2026-09-13 "Graph refused" decision is reversed (Mo holds tenant admin via GoDaddy
Admin Access). Design: `docs/superpowers/specs/2026-09-29-outlook-graph-design.md` (a
parallel session wrote it uncommitted; this session added the project-code binding rule,
the Correspondence panel + on-demand AI summary, and the daily digest, per the user).
Phase 1: `sales-os-api` `send_email` sends through Graph when the caller has an active
`mail_connections` row, else Postmark; expired → 409, never rerouted. Sign-in: actions
`outlook_connect_start`/`outlook_disconnect`; callback function `outlook-connector`
(verify_jwt=false, one-time state hashed in `mail_oauth_pending` with the PKCE verifier,
mailbox must equal `profiles.email`). Refresh tokens in Vault behind service-only SQL
functions (`20261002100000`). Graph URLs only in `_shared/graph-client.ts`.
Blocked on the user: SPF/DKIM, Entra app (redirect
`…/functions/v1/outlook-connector/callback`, delegated scopes, Assignment required +
`PHC-Sales-Mail`), secrets `MS_TENANT_ID MS_CLIENT_ID MS_CLIENT_SECRET`.

## 2026-09-29 — Meetings from Fireflies released (PR 322)

Production serves `b48c942`, Worker version `c0399944-f5a9-4bcd-9ea4-13ea6e043482`
(run 36543159897). Canary `06c8ccb4` (36540424342), canary readiness 36542473590,
post-production readiness 36543457791 (79 + 11 passed); `agent.phc-sa.com/meetings` → 200.
Previous production: `274fca6` (Worker `8bcb1288`) — the rollback target.
The first real meeting (the 2026-09-28 review, recorded in two parts) was stored as one
meeting with 28 items through `toIngestPayload` + `ingest_meeting`, because Fireflies does not
resend webhooks for meetings already processed.

Release lesson: the production gate (`scripts/verify-release-evidence.ts`) needs readiness
evidence newer than the LATEST canary. An accidental second canary made the first production
run fail; re-running readiness against the canary fixed it. Production dispatch is run by the
user (the agent's classifier blocks it). User turns Preview URLs off again.

## 2026-09-28 — Meetings from Fireflies (branch `feat/fireflies-meetings`, backend deployed, UI not merged)

Deployed 2026-09-28: migration `20261001100000` (from `3f80c35`, verified: list local==remote,
tables/RPCs deny anon with 42501); `meetings-inbound` v1 (verify_jwt=false; 503 until secrets
are set) and `sales-os-api` v66→v67 from `181a867`. Rollback: redeploy `sales-os-api` from
`main`; leave `meetings-inbound` without secrets. Remaining: secrets, Fireflies webhook,
end-to-end test, then merge PR 322 (the Worker ships the /meetings pages on merge).
Two bugs caught only by CI pgTAP: CASE…THEN inside a PL/pgSQL IF condition, and an
11-argument call to the 10-argument emit_notification. The supabase guard must be
loaded (`zsh -c 'source ~/.supabase-guard.zsh && supabase …'`); `supabase login` was
needed again (403).

The user moved meeting recording to Fireflies.ai, so the 2026-09-24 in-app recording
design (pyannoteAI, voiceprints) is superseded — see the spec
`docs/superpowers/specs/2026-09-28-fireflies-meetings-design.md` and DECISIONS.

Built: `meetings-inbound` (verify_jwt=false, HMAC `x-hub-signature`, fetches the
transcript over the Fireflies GraphQL API, stores via service-only `ingest_meeting`);
pure rules in `_shared/fireflies.ts` (Deno-tested on the real 2026-09-28 samples);
migration `20261001100000_fireflies_meetings.sql` (tables, RLS for
`can_review_meetings`, `decide_meeting_action_item` → `tasks` with
`source='meeting_action:<id>'` + notification, entity_type `task` allowed);
sales-os-api action `meeting_action_decision`; pages `/meetings`, `/meetings/$id`.
`bun run verify` and `test:deno` pass locally. pgTAP `fireflies_meetings.test.sql` runs in CI only
(the local Supabase container belongs to another project).

To go live (each step needs the user's approval): CI green → `db push` → deploy
`meetings-inbound` and `sales-os-api` → `supabase secrets set FIREFLIES_API_KEY`
and `FIREFLIES_WEBHOOK_SECRET` (16–32 chars, same value in Fireflies → Developer
Settings) → webhook URL `<SUPABASE_URL>/functions/v1/meetings-inbound` → test with one meeting.
Webhooks only fire for meetings owned by the account that set them (moalagab@phc-sa.com).

Note: `~/Documents/Work Station/Work/PHC/phc-command-center` is a stale July checkout;
the live one is `~/dev/phc-command-center`.

## 2026-09-21 — RTL sidebar hotfix released (PR 319)

The interface release (`9a547d6`) drew the Arabic sidebar on the left, over every
page. Cause: the phase-3 codemod turned `right-0`/`left-0` into `end-0`/`start-0`
inside AppShell's existing `dir === "rtl" ? … : …` branch, flipping the side a
second time. Fixed back to physical sides; a contract rule forbids logical sides
inside any `dir === "rtl"` class branch, and the readiness suite now measures the
Arabic sidebar's box on the intake-operator account (the per-role check could
not see the shell for MFA-gated roles).

Production serves `274fca676e443a338fa84eed1da5a7e7cfb46087`, Worker version
`8bcb1288-8629-4dd6-85d2-4a95258668d8` (run 35576351556). Canary `54d726a2`
(35575676694), canary readiness 35575890864, post-production readiness
35578416995 — the new sidebar test passed against the live site. The live bundle
carries the `274fca6` stamp and the `right-0` RTL branch. User disables Preview
URLs again.

Lesson: a direction codemod must skip any code that already branches on `dir`,
and vendored overlay positioning (`left-[50%] translate-x`) — both double-flip.

## 2026-09-21 — Interface audit released (PRs 315–317)

Production serves `9a547d63b2c592bbd705037db256088bd6e0cf52`, Worker version
`8c20a1a3-4b80-4b7b-b3f4-1e3a378c5c90` (run 35567378979). Canary `55125a48`
(run 35566824284), canary readiness 35566954552 and post-production readiness
35573103639 passed; the live bundle carries the `9a547d6` stamp (169 chunks
crawled). Frontend only — no migrations or Edge Function changes. The user
disables Cloudflare Preview URLs again after the release.

### How it was built

The user asked about adopting IBM Carbon; declined (clashes with Tailwind/Radix,
rewrites 110 components, weaker Arabic support). Instead a four-axis audit
(spacing, colour/contrast, accessibility, typography/RTL) and three fix phases.
Presentation only; no business logic, no migrations.

- **PR 315 (merged, `7372cc6`)** — 71 faded text tokens to full strength,
  disabled opacity 50→60 (3.45→4.76:1), 5 bare-`lang` date/number formatters →
  `localeFor`, 19 unnamed filters labelled, `aria-pressed` on pill groups, overdue
  is red everywhere, `KpiTile size="lead"` replaces a page CSS that redefined
  `.text-xs`.
- **PR 316 (rebased onto main, auto-merging on green)** — `ui/table.tsx` (had zero
  importers) now owns density/direction/scope/caption; all 17 hand-rolled tables
  migrated; `KpiRow` replaces 26 KPI grids; focus rings on 8 inputs; `/quotations`
  gets a PageHeader.
- **PR 317 (next)** — logical direction classes (~120), keyboard drag-and-drop on
  ProjectKanban, clamped wall-board type, 12px text floor, sr-only text for
  colour-only dots. **Regression caught by isolated readiness and fixed before
  merge:** the codemod turned the shadcn dialog's `left-[50%] translate-x-[-50%]`
  into `start-[50%]`, which in RTL put dialogs off-screen on phones. Vendored
  `components/ui` positioning is now excluded from the direction rule and a test
  pins physical centring.

Guard: `src/lib/ui-baseline.contract.test.ts` (18 rules). Merge order matters:
branches were stacked, so each is rebased with `git rebase --onto origin/main
<previous phase commit>` after the previous squash-merge.

Still open: Postmark approval and the
reply-capture test (last blocker was the inbound domain, fixed 2026-09-16 —
Postmark now answers `250 Ok`; the re-test reply was not yet seen), SPF in
Cloudflare, Dependabot PR 310, dead `StageTable` in my-workspace.

## 2026-09-15 — Project Code follows the entering rep (PR 314): released

Production serves `421697f6fe973af2d9f81302d1818ac9dcb87989`, Worker version
`48a856d0-b87c-4edd-8d72-f066c250ec94` (run 34942168261). Canary `840cef98`
(run 34941299553), canary readiness 34941643123 and post-production readiness
34942382842 passed. The live bundle carries the `421697f` stamp and the
`sourceInboxId` conversion wiring (crawled 168 chunks with curl; Cloudflare 403s
Python's user agent, and assets need `--compressed`).

PR 314: intake Project Code is `<rep code>-<YY>-<NNNN>` from the RFQ sequence,
using the creator's sales code; an RFQ converted from an open intake
(`rfqs.source_inbox_id`, caller may convert it, code unused) keeps that code.

- Migration `20260930140000` applied by the user 2026-09-14 14:04 UTC. Pre-change
  snapshot (Docker was off, so no full dump):
  `~/.phc-release-backups/numbering-snapshot-20260914T140331Z-pre-20260930140000.json`.
  Renumbered and audited (`inbox.project_number_renumbered`): INT-2026-0001 →
  FA-26-0013 (Janadriya), INT-2026-0013 → AB-26-0014 (Seven Al Ahsa),
  INT-2026-0014 → AB-26-0015 (KeyStone).
- Release notes: the first canary (34853494650) got no preview URL because Preview
  URLs were off; a production run approved before any canary (34853328313) failed
  safely at the evidence gate. The docs PR was held so main's SHA did not move
  between canary and production.
- First real conversion of one of the three intakes should be checked: its RFQ
  number must equal the intake code.

Open: user disables Cloudflare Preview URLs again. PR 310 (Dependabot
`@lovable.dev/mcp-js` 0.28 → 2.0.4, major, lockfile fails) needs its own review.

## 2026-09-14 — Email: send works and logs; reply capture not yet arriving (parked)

Parked by the user until Postmark answers the approval request (submitted
2026-09-14 ~13:50 Riyadh; Postmark says within 24h, or Monday).

Verified today:
- Frontend `be5f5ae` (includes PR 308 page fix) is live; Cloudflare Preview URLs
  are off (canary alias 404).
- Send: test at 11:34 UTC logged on deal `93f2455b…` as `email_draft`/`sent`,
  audit `logged: true`, `email_threads` row created. Postmark shows 2 sent, 0% bounce.
- Reply capture configured: `MAIL_INBOUND_SECRET` (set 11:14 UTC via the
  generate-and-pbcopy command; never shown), `MAIL_CAPTURE_DOMAIN` =
  `crm.phc-sa.com` (digest-checked), Cloudflare MX `crm` → `inbound.postmarkapp.com`
  (10), Postmark inbound webhook + inbound domain set by the user. Probes:
  webhook without/with wrong secret → 403.
- **Open problem:** the user replied from Outlook to `reply+<id>@crm.phc-sa.com`
  (id verified to hash to that deal's thread); no `email_received` row after
  10+ minutes, and no Outlook bounce. Next diagnostic: Postmark → Default Inbound
  Stream → **Activity** — empty (not reaching Postmark / inbound domain), 403
  (secret mismatch: regenerate and re-paste), 503 (capture env not read: redeploy
  `mail-inbound`), 200 without a row (code bug in `readInbound`).

Still pending: Postmark approval (client recipients rejected until then);
confirm the Server token was rotated after the screenshot; delete the saved
`curl` query in Supabase SQL editor; SPF record fix in Cloudflare.

## 2026-09-13 (evening) — Postmark setup in progress; paused by the user

**Where we stopped:** the user was about to re-test Send after the #308 fix went
live. Next session starts there.

Done today, verified:
- Postmark: account and Server `PHC Command Center` (type Live), Transactional
  stream `outbound`. **Account still pending approval** — until approved, mail goes
  only to `@phc-sa.com` recipients (Postmark rejects others with a clear message).
- DNS is at **Cloudflare** (registrar GoDaddy; nameservers bruce/simone). Verified
  live: DKIM TXT `20260913131209pm._domainkey.phc-sa.com` (k=rsa) and Return-Path
  CNAME `pm-bounces` → `pm.mtasv.net`. `pm-bounces` (hyphen) is correct; the guide
  was fixed in PR 306.
- Supabase secrets in `lrfdtoexyeghrzynapyn`: `POSTMARK_SERVER_TOKEN` and
  `MAIL_FROM_DOMAIN` (digest-checked equal to `phc-sa.com`). Send button appears.
- First send (14:01 UTC) delivered but was not logged: the opportunity page passed
  a stakeholder id as `contactId`, failing `activities.contact_id` FK after send.
  Fixed in PR 308 (`570247a`): handler resolves optional links before sending;
  page stops passing stakeholder ids. `sales-os-api` v61 deployed by the user
  from the fix commit (Docker bundle). The page change awaits the next frontend
  release; the backend fix alone resolves it.

Next, in order:
1. User re-tests Send to an `@phc-sa.com` address: expect "Email sent", an activity
   on the deal, and `dkim=pass` / `dmarc=pass` in the received headers.
2. User submits **Request approval** in Postmark (honest description: individual
   sales emails, no marketing). After approval, client recipients work.
3. Security: a screenshot shared in chat showed the Server API token. Confirm the
   token in Supabase was regenerated afterwards; if not, rotate it in Postmark and
   replace the secret. The user also pasted Postmark's curl command (with a token)
   into the Supabase SQL editor — ask them to delete that saved query.
4. Optional: add an activity for the 14:01 test send (audit has message id
   `77fd5536-…`), or leave it.
5. Then reply capture (setup guide §6): secret of letters/digits only (it sits in
   the webhook URL), Postmark inbound domain `crm.phc-sa.com`, Cloudflare MX
   `crm` → `inbound.postmarkapp.com` (10), secrets `MAIL_CAPTURE_DOMAIN` and
   `MAIL_INBOUND_SECRET` together.
6. Next frontend release (canary → readiness → production) ships PR 308's page change.
7. User: disable Cloudflare Preview URLs; SPF fix in Cloudflare DNS.

## 2026-09-13 — Outlook integration released (PRs 301–304, plus undeployed 295–300, 255)

Production serves `0aaefce83db9e38df5d6fb5c121ce54ac52a1f07`. Worker version
`de30c5e9-79c3-482c-b634-8e3e966c7975` on agent.phc-sa.com (run 34756409409); the
live bundle carries the `0aaefce` stamp and the Add to Outlook code. Canary
`50590472-57c2-4df9-9f98-769d790d9c60` (run 34755432979), canary readiness
34755605092 and post-production readiness 34758544210 passed. Stale run
34474097266 (`2400477`) was cancelled: it held the production concurrency group.

Supabase `lrfdtoexyeghrzynapyn`, applied by the user from this machine:
- Backup first: `~/.phc-release-backups/public-data-20260913T113639Z-pre-20260930.sql`.
- Migrations `20260930100000`, `…110000`, `…120000`, `…130000` — dry run listed
  exactly these four; `migration list --linked` now local == remote.
- `sales-os-api` v57 → v58 (Docker bundle; also carries PRs 295–297),
  `mail-inbound` v1 and `calendar-feed` v1 (both `verify_jwt = false`, `--use-api`).
  Probes: calendar-feed bad token 404, mail-inbound without auth 403,
  sales-os-api without JWT 401.

Gotchas: `--use-api` cannot bundle `sales-os-api` — server bundling refuses
`cdn.sheetjs.com` (`_shared/spreadsheet.ts`, reached via `knowledge-document.ts`);
deploy it with Docker. The CLI on this machine was once signed in to another
account (403 on PHC); `supabase login` fixed it. Classifier blocks agent-run
`db push`, production dispatch and run cancel until the user permits them.

Not active yet: email send and reply capture need a Postmark account, domain DNS
(DKIM, `pm-bounces` Return-Path, capture-subdomain MX — all in Cloudflare DNS) and the secrets in
`docs/implementation/email-sending-setup.md`. The calendar link works now.
Still open: disable Cloudflare Preview URLs; fix SPF (DNS is at Cloudflare; M365 DKIM needs the tenant admin); PR 254
(TypeScript 7) and 258 (draft) stay open.

## 2026-09-13 — Outlook integration: built without Microsoft admin (PRs 301–304)

Requested: send from the system, capture incoming client email, sync the calendar.
The company has no Microsoft relationship beyond Outlook as a mail client (M365 via
GoDaddy, tenant `1b17e1ac-5944-4398-860e-4a07ac7c8476`, realm `Federated` via
`sso.godaddy.com`), so Microsoft Graph is blocked on a Global Admin nobody holds.
The user approved paid services if they automate the work. Built instead:

- **PR 302 — send** via Postmark from the caller's own `@phc-sa.com` address; Bcc and
  Reply-To the caller; logged on the deal; audit has no body. Only a click sends:
  `send_email` stays in `AI_FORBIDDEN_ACTIONS`, unreachable from automation.
- **PR 303 — reply capture** (stacked on 302): `reply+<id>@<capture domain>` on
  Reply-To, Postmark inbound webhook `mail-inbound` (`verify_jwt = false`, Basic
  auth user `postmark`), binds only by SHA-256 of the id; a reply is
  `email_received` and counts as client contact in both SQL and TS (drift test).
- **PR 304 — calendar** (stacked on 303): per-person private ICS link
  (`calendar-feed`, `verify_jwt = false`), token hashed, nine owner-filtered
  sources, contract test pins each filter. Outlook refreshes ~3h, can exceed 24h.

Nothing works until the user acts: create the Postmark account, verify the domain
(DKIM TXT, Return-Path CNAME `pm-bounces` → `pm.mtasv.net`), capture subdomain MX,
Supabase secrets, then an approved deploy of migrations `20260930100000`,
`…110000`, `…120000`, `…130000` and the functions. Steps:
`docs/implementation/email-sending-setup.md`. Calendar needs no provider.

Independent defect, live today: SPF is `include:secureserver.net -all` with no
DKIM, so mail sent from Exchange Online fails SPF; DMARC `p=none` is why it still
delivers. DNS fix in §2 of the design doc; the user's action in Cloudflare DNS (nameservers
are Cloudflare although the registrar is GoDaddy).

Gotchas met: gitleaks scans every PR commit (a renamed fixture needed a squash);
CodeQL flags `.includes("host")` URL checks — use an anchored regex. Local
`deno check --frozen` reports a stale lockfile; CI does not.

Release state at session end: main `2400477`; production still serves `120529f`
(PR 296). Deploy run 34474097266 for PRs 297, 299, 300, 298, 255 awaits approval.
PR 297 also changes Edge Functions, which the Cloudflare deploy does not carry.
Open and deliberately unmerged: 254 (TypeScript 7 breaks typescript-eslint),
258 (draft, blocked on Azure). The active `gh` account keeps reverting to
`moalagab`, which cannot push; switch with `gh auth switch --user mophc-sa`.
In-app calendar still shows historical quotations' expiry; the feed excludes them.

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


## 2026-09-08 — Board release deployed (PR 291; verification completed above)

PR 291 is merged and deployed at `d885f47dbd980682a9e2c5c653d274065b43d7aa`.
Production run 34194643810 passed; Worker `127a5c12-b5ed-4907-ad91-f275afe61c9f`
serves 100%. Canary 34194060680 and canary readiness 34194234299 passed. Preview
URLs are disabled again. Post-production readiness: run 34194781057 passed. No database, role, commercial-record or subscription changes.

Validation: `bun run verify` passed with 2682 tests; isolated readiness 34193721474
passed all 76 browser/role/MFA checks, including changed-input polling, read-error
retention and recovery without a page reload. The transition query now reads the
real `created_at` column. Production aggregate reads before/after agree for pipeline counts and value,
unassigned value, missing-value counts, won YTD and annual target. Actual
commercial figures are retained in private release evidence.

The original renewed-session check is complete; see the final follow-up above.
System realtime publication is empty; refresh uses 60-second polling plus
focus/reconnect, with stale/error status and user-scoped cache.


## 2026-09-08 — Board consistency and refresh

Branch `fix/board-live-consistency`, base `3c15ce7`. Board reads are paginated, error-propagating and scoped to the signed-in user. All-year open pipeline includes paused/unassigned work; team and stage totals reconcile. Historical promotions no longer appear as new business, loss dates and completed follow-ups use their correct fields, and stale-activity wording matches 10 days. Canonical outcomes govern YTD comparison; weighted figures validate inputs and include all open stages. The old transition read referenced nonexistent `changed_at`; it now aliases `created_at` and filters that real column. Last successful update is visible; automatic 60-second polling, focus and reconnect refresh remain independent of realtime (production publication has no tables). No database, role or commercial-record changes. Local `bun run verify` passed: typecheck, lint, 2682 tests and production build. Browser polling/error-recovery test added to isolated readiness; CI and deployment verification pending.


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

> **أهم ملف بعد CLAUDE.md.** يُحدَّث في نهاية كل جلسة. اقرأه أولًا عند بداية أي جلسة/حساب جديد.

## 2026-09-07 — أحدث عمل: إصلاح الفحص الشامل

الفرع `fix/system-audit-hardening` مبني على `ec89d123`. شمل F01–F16؛ راجع
`docs/audit-remediation-release.md` للملفات والترتيب وحدود التحقق. لا تستنتج أن هذه
التغييرات منشورة من نجاح الاختبارات: المهاجرات وEdge وWorker مراحل مستقلة.
الاختبارات الجديدة تشمل AAL1/AAL2، الحسابات الموقوفة، الموافقات المزورة، IDOR،
فشل حفظ سجل الأصل وفشل إغلاق الدفعة، إعادة المحاولة والتراجع الآمن.
أداة replay/pgTAP تفشل الآن عند SQL error أو غياب خطة TAP، حتى إن نجحت assertions سابقة.
Deno معزول بإعداد `nodeModulesDir: none`؛ لا تستعمل `--node-modules-dir=auto` لأنه يلوث اعتمادات Bun.

## 2026-09-06 — Wall board visual pass (PR 284)

PR 284 is merged at `ec89d12` and deployed; production run 34037150795 passed
with `Deploy production custom domain` and `Upload canary version` skipped.
Verified by reading the live bundle rather than the workflow report: `board-dark`,
`DARK_GROUND`, `badgeStyle` and `#0f1a26` are absent from both the JS and the CSS;
`bandClass` and the two `n%2==1?bg-muted` stripe rules are present; grid rows read
`0.9/0.85/1.78/1.02`; the list is twenty. Eleven commits, no migration, no role or
data change. The two remaining `var(--stage-)` uses are the pipeline-health bars,
which is their original purpose.

Changes: alternating white/tinted row grounds chosen once in `bandClass` (`--muted`
measures 1.17:1 against the white card, `--surface-2` only 1.06:1); the dark
attention panel removed together with everything that supported it; icons stripped
of their tinted badges and enlarged to five sizes, one per role; Top opportunities
at twenty rows, striped, 1.15vw, with the rank badge dropped because the list is
sorted by value and the order already is the rank; Team performance converted from
a table to rows so it can stripe and scroll, showing every rep without the initials
disc; the lists row raised 304→361px with rows one and two giving up the height;
the sales wire 1.05→1.35vw.

METHOD, AND WHY IT MATTERS FOR THE NEXT SESSION

`/board` is behind authentication and no credentials are entered into any field,
so the page was rendered from a copy of the route at `/board-preview` with a fixed
fixture, measured, and deleted before merge (server stopped, file removed,
`routeTree.gen.ts` restored).

Rendering found three defects no test caught. The movement tiles were clipping all
ten of their strings to sixteen pixels against labels needing up to 86. The marquee
had stopped twice because the panel grew until the list fit — 200px of content in a
197px box against a threshold of 8 — so row count and row height are one decision,
not two. The headline figure was 38% of its card's height and crowded everything
around it.

The first clipping check reported zero problems while five tiles were visibly cut:
it compared `scrollWidth` to `clientWidth` on leaf elements, and the clipping is on
the CONTAINER, whose `overflow` is hidden while the leaf inside it sits at its
natural size. The correct check walks elements whose computed overflow is hidden,
compares both dimensions, and excludes `.board-marquee` and the wire, whose overflow
is the point.

A JSX comment placed inside a ternary's expression slot — `{cond ? ( {/* … */} <X/> )
: null}` — blanked the page twice in one session. It is two expressions in a slot
that takes one.

## سياق سابق محفوظ

## Date
2026-09-06

## Current Branch / Last Commit
`feat/readiness-donut-opens-records` — **[#283](https://github.com/mophc-sa/phc-command-center/pull/283) مفتوح**.
`main` @ `801a0cf` (#282) · **المنشور `801a0cf`** — ومهاجرة أكواد المبيعات مطبَّقة ومقيسة.

**⚠️ الحارس `supabase` لا يعمل في لقطة القشرة:** `_SB_ALLOWED_LINKS` تُعرَّف في `~/.supabase-guard.zsh`
ولا تُلتقط، فيسقط `db push` بـ`bad math expression`. الحلّ **تحميل الحارس** —
`zsh -c 'source ~/.supabase-guard.zsh && supabase db push --linked'` — **لا تجاوزه**.

### عشرون PR، كلّها من قائمة المستخدم في 2 سبتمبر وما تلاها

| PR | ماذا | منشور؟ |
|---|---|---|
| #262 | **رفع الملفات — لم يعمل يومًا منذ 23 أغسطس** | ✅ |
| #263 | البحث يبتلع الحروف · أرقام الجودة ثابتة | ✅ |
| #264 | المسودّة · `+٩٦٦` · الإلزاميّات · القوائم | ✅ |
| #265 | الإكمال التلقائي مع التمييز | ✅ |
| #266 | زر «إضافة جهة اتصال» | ✅ |
| #267 | الحقول تعبر للفرصة · المرجع التلقائي | ✅ |
| #268 | زر الرئيسية · الإشعار يفتح الصفقة · «اعتماد» | ✅ |
| #269 | تعديل القيم · «ما يحتاجك اليوم» أسفل | ✅ |
| #270 | ضغط الصور — ×13 | ✅ |
| #271 · #272 | اللوحة: إنجليزيّة، أيقونات، شريط أكبر | ✅ |
| #273 | حساب العرض `is_display_account` + الزناد | ✅ |
| #274 | ما فقدته اللوحة حين سُحب `bd_manager` | ✅ |
| #275 | الصفّ السفلي كما بالصورة، وكل الأيقونات | ✅ |
| #277 | حبرٌ أبيض على شريط الانتباه، وأربع بطاقات تصطفّ | ✅ |
| #278 | **الزناد كان يرفض المدير وحده** | ✅ قاعدة |
| #279 | `fast-uri` — أربع ثغرات عالية | ✅ |
| #281 | **التقويم: ستّة عشر تاريخًا لا ثلاثة** | ✅ |
| #282 | كود المبيعات · توكيل اليتامى · الاسم بجوار الرقم | ✅ + قاعدة |
| #283 | قرص جاهزية التنبؤ يفتح سجلّاته | ⏸️ مفتوح |

**والقاعدة محدَّثة بالكامل: صفر مهاجرة معلّقة.** و#275 واجهةٌ خالصة — ستة ملفات، لا مهاجرة فيها، فلا شيء يُدفع إلى القاعدة.

## ✅ اللوحة حيّة — والزناد الذي عطّلها كان يمنع الجميع

**العلم مضبوط، والقراءات عادت.** مقيسًا بهويّة الشاشة نفسها تحت RLS كاملة:

| ما تقرأه | قبل | بعد |
|---|---|---|
| `sales_targets` | 0 | **7** |
| `board_quotation_pulse` | 0 | **45** |
| `opportunities` | 741 | 741 |
| `profiles` | 17 | 17 |

**والدرس أهمّ من الإصلاح.** كتبتُ الزناد في `20260924100000` وقلت إنه «يمنعني عمدًا». كان يرفض المدير أيضًا: **محرّر SQL في Supabase يعمل كـ`postgres`**، فـ`auth.uid()` فارغٌ هناك كما هو عندي — فرُفض `system_admin` يحمل كل الأدوار المطلوبة، **والرسالة تخبره أنه ليس مديرًا**.

**والقياس يقول لماذا كان الشرط عبثًا:** `UPDATE` على `public.profiles` ممنوحٌ لـ`authenticated` و`postgres` و`service_role` فقط، وسياستها الوحيدة `TO authenticated` — **فـ`anon` لا يبلغ الجدول أصلًا**. فالهويّة الفارغة لا تعني مُناديًا مجهولًا بل مُناديًا داخل القاعدة، و`postgres` يحذف الزناد بجملة:

```sql
alter table public.profiles disable trigger profiles_guard_display_flag;
```

**فحصٌ لا يرفض إلا صاحب الحق ليس حاجزًا، بل قفلٌ من داخل الباب.** أصلحته `20260926100000` — **منشورة** — فيعمل حين توجد هويّة تنقصها الصلاحية، وهي الحالة التي كُتب لها. ويثبّتها `supabase/tests/display_account_flag.test.sql` بأربع دعاوى، منها أن الـ`viewer` ما زال يعدّل اسمه: **الزناد يحرس عمودًا لا جدولًا**.

## 🎯 المهمّة التالية: البيانات لا الكود — وقد صحّحتُ ما كان مكتوبًا هنا

**كان هذا القسم يقول إن `setHumanWinProbability` «لا شيء في الواجهة يستدعيها». هذا لم يعد صحيحًا:**
تستدعيها `src/routes/_authenticated/opportunities.$id.tsx:1050`، وحقل `expectedContractDate` في
النافذة نفسها `:1023`. **الكاتبان موجودان وموصولان.**

وقياس 2026-09-06 على الإنتاج يقول أين المشكلة فعلًا — **ستّة أعمدة فارغة تمامًا عبر 741 فرصة**:

```
human_win_probability   0/741      next_action           0/741
expected_contract_date  0/741      contract_value        0/741
next_action_due         0/741      estimated_value_max   0/741

score  1/741      last_activity_at  46/741      quotation_value  641/741 ✅
```

**فالمال مسجَّل والحكم لا.** لم يُدخل أحدٌ احتماليةً بعد — **مسألة استعمال لا برمجة، ولا يُصلَح كودٌ يعمل.**

**وما بُني في #283** هو الطريق من الجملة إلى العمل: قرص «جاهزية التنبؤ» صار يفتح سجلّاته،
فمن «581 بلا احتمالية» إلى الفرصة في نقرتين. **وإحياء البطاقات الثلاث يبقى بيد من يُدخل الأرقام.**

**والخطوة التالية المقترحة:** `score` مملوء في صفٍّ واحد من 741، و`last_activity_at` في 46 —
فمحرّك التسجيل لا يعمل، وكشف الركود أعمى في 94% من الكتاب. **لم أقس سببهما بعد.**

## ❓ ثلاثة أسئلة ما زالت بلا جواب

1. **`contractor_jih`** للصفوف العشرة القديمة — مقاول رئيسي أم من الباطن؟
2. **التندر المكرّر** — أين يُرى؟ قِستُ: `tenders` صفر صفوف، و`rfqs` صفر أرقام مكرّرة، والفرص متشابهة الاسم عملاءُ ومقاولون مختلفون فعلًا (DIRIYAH MONTAGE: 9 صفوف · 5 عملاء · 5 مقاولين). **لم أخترع إصلاحًا لعطلٍ لم أجده.**
3. **«رابط سيرفر الشركة»** — استضافة على سيرفرهم (قرار بنية تحتية) أم إرفاق رابط؟

وبندان غامضان: **«الإجراء المطلوب في الشريط الجانبي»** — شارة عدد أم العمل نفسه؟ · **«in sales
panels - add new lead»** — اللوحة أم صفحات المبيعات؟

## ✅ قائمة 2 سبتمبر اكتملت

- **ز · التقويم** — أُنجزت في #281. كان يقرأ **ثلاثة من ستّة عشر** تاريخًا؛ و37 صفًّا مؤرَّخًا لا
  يُرسم في أي مكان. **والأثر الفعليّ بعد ترشيح المُغلَق: 17 ← 32 حدثًا (+15)** — لا +37 كما قلتُ
  أوّلًا؛ تسعةٌ من اثني عشر متابعة طلبٍ على طلباتٍ حُوِّلت أصلًا.
- **ج · الترقيم** — أُنجزت في #282. الكود يُسنَد عند إنشاء الحساب، ويظهر مع الاسم على السجلّات،
  ورقم المشروع يحمل مُدخِله.

**وطلبان جديدان في 6 سبتمبر عولجا في #282 نفسه:** صلاحية مديرة تطوير المبيعات لتوكيل مشروعٍ
بلا مالك، وتوكيل مدير المبيعات لأحد مندوبيه — **والثاني كان يعمل أصلًا، والأول كان عطلًا حيًّا.**

## 🔴 رفع الملفات لم يعمل يومًا — 23 أغسطس ← 2 سبتمبر

بلاغ من `marie@phc-sa.com` كشف عطلًا أوسع منه:

```sql
select count(*) filter (where not is_legacy) from documents;  →  0
```

**سياسة الإدراج لم تكن السبب.** جُرِّبت على الإنتاج بهويّة المُبلِّغة داخل معاملة تراجعت: تجتاز كل شروطها، والإدراج المجرّد ينجح.

الذي يفشل `INSERT … RETURNING` — والعميل يستعمله ليأخذ المعرّف ويكتب الرابط. **وPostgres يطبّق سياسة القراءة على السطر الذي يعيده الإدراج**، وتلك السياسة تبحث عن السطر **في `documents` نفسه**، وهو ليس في لقطة الجملة بعد. وفرع «المُرفِع يقرأ سطره» داخل الدالّة لا يُبلَغ: `EXISTS` المحيط لم يطابق شيئًا.

الإصلاح: ذكر ذلك الحقّ **على أعمدة السطر** بلا قراءة للجدول. لا صلاحية جديدة.

## 🟠 أربعة دروس من جلسة 2026-09-02

**١٠ · المهاجرات لا تُعيد إنتاج الإنتاج.** لا `GRANT` واحدة في أي مهاجرة. الإنتاج يعمل بصلاحيات Supabase الافتراضية للمخطّط `public` — والمستودع لا يذكرها، **فأي بيئة جديدة معطوبة**. ظهر فورًا في pgTAP برسالة `permission denied for table documents`، وهي **رسالة مختلفة تمامًا** كانت ستُقرأ خطأً كنفس عيب RLS.

**١١ · `t()` يعيد المفتاح حين يجهل النصّ.** فـ`t(key) || fallback` لا يصل إلى احتياطيه أبدًا، والمستخدم يرى `doc_err_` ملصوقًا برسالة Postgres خام. **اسأل `t()` بمقارنة الناتج بالمفتاح.**

**١٢ · اختبار يخالف ما يفعله العميل لا يقول شيئًا.** كتبت الإدراج والرابط جملةً واحدة بـCTE فسقط لنفس سبب العيب الأصلي — **والعميل يرسل جملتين**، وبينهما يصير السطر مرئيًّا. واختبار يُدرج بلا `RETURNING` يمرّ على السياسة المعطوبة ويثبت العكس.

**١٣ · تدقيق التبعيات قد يفشل على `main` بلا أن تلمس شيئًا.** تحذيرا `browserslist` نُشرا 1 سبتمبر فحجبا كل PR. و`bun update` وحده لا يكفي: يرفع النسخة العليا ويترك نسخة متداخلة قديمة — العلاج `override` كما يفعل المستودع مع خمس حزم أخرى.

## ⚠️ ملاحظة أمنية مفتوحة — لم تُعالَج
`authenticated` يملك **`TRUNCATE`** على `documents` وكل جداول `public` (افتراضي Supabase)، **و`TRUNCATE` لا يخضع لـRLS**. PostgREST لا يعرّضه فالخطر نظريّ، لكنه ليس ما تقوله القراءة السريعة للسياسات. قرار منفصل عن هذا الإصلاح.

## 📋 28 ملاحظة مستخدم مفتوحة — 2 سبتمبر
قائمة من المستخدم + 3 في PDF. أُنجزت اثنتان (رفع الملفات، رسالة الخطأ). التصنيف الكامل في `tasks/current.md`.

## 🔵 ثلاثة دروس من جلسة 2026-08-31 تستحقّ البقاء

**١ · تدفّق نشر أخضر لا يعني نشرًا.** `deploy-cloudflare` يأخذ `target` افتراضيه `canary`. شغّلته بلا مدخلات فمرّ **بكل خطواته `success`** بينما `Deploy production custom domain` كانت `skipped` والإنتاج بلا تغيير. لم يظهر إلا لأنني قِست `/board` نفسه فوجدته 404. **النشر الحقيقي يحتاج `-f target=production -f confirm=agent.phc-sa.com`.**

**٢ · `supabase db push` من مجلّد بلا مهاجرات ينجح ولا يفعل شيئًا.** ينتهي بـ`Finished` بلا تحذير. عرفناها من مخرجات `migration list` التي أظهرت العمود المحلّي **فارغًا في كل سطر**.

**٣ · `COMMIT` معلَّق يبتلع العمل صامتًا.** سكربت التنظيف عُرضت أرقامه الصحيحة مرّتين ثم تراجعت المعاملة عند إغلاق الجلسة. الحلّ كان حذف `BEGIN` أصلًا.

## 🟠 أربعة دروس من جلسة 2026-09-01

**٦ · صنف Tailwind غير معرَّف لا يُحدث ضجيجًا.** `text-amber-deep` كُتب في **سبعة مواضع** والرمز خلفه لم يوجد قط. لا تحذير، ولا خطأ بناء، ولا فشل مدقّق — الصنف المجهول لا يُخرج شيئًا فيرث النصّ لون المقدّمة وتبدو الصفحة معقولة. **لم يظهر إلا بقراءة `getComputedStyle(...).color` في المتصفّح** فإذا هو `oklch(0.2 0.01 253)` حيث يجب أن يكون كهرمانيًّا. الحارس الآن في `board-chip.contract.test.ts`.

**٧ · `Record<string, T>` يمحو الفحص الذي تظنّه قائمًا.** `TONE` كان معلَّمًا هكذا فصار `keyof typeof TONE` هو `string`، فمرّ `tone="destructive"` (والمفتاح `danger`) من `typecheck` نظيفًا ثم رمى `.wash` وقت التشغيل وأسقط اللوحة إلى حدّ الخطأ. **حذف التعليق النوعيّ واستعمال `satisfies` يعيد الاتّحاد الحقيقي.**

**٨ · قِس الحبر لا الصناديق.** الرقاقات كانت متوسّطة هندسيًّا تمامًا (`spaceAbove = spaceBelow`) وتبدو مائلة. القياس الصحيح عبر `TextMetrics.actualBoundingBox*` بخطّ الصفحة الفعلي: سطر فارغ يرفع الكتلة 11.5px، وشرطة `—` تحمل 3.6px من الحبر حيث يحمل الرقم 23.8 فتترك 18px ميتة.

**٩ · بدّل اللغة قبل أن تصدّق التخطيط.** عمود النصّ مرّ نظيفًا بالعربية وقصّ وسمين بالإنجليزية. و`flex-row` في RTL يضع الابن الأول **يمينًا**، فنفس الترميز يعكس الجانبين بين اللغتين.

## 🟠 الدرسان السابقان من جلسة 2026-09-01

**٤ · لوح المتصفّح المخفيّ يجمّد كل حركة CSS.** قِستُ الشريط المتحرّك فوجدته يزحف **صفر بكسل في الثانية** ثلاث مرّات متتالية، و`animationPlayState` تقول `running`. السبب أن `document.hidden === true` فالخطّ الزمني للمستند متوقّف عند `currentTime: 0`، و`tabs_select` لم يُظهِر اللوح. **البديل الذي نجح:** تحريك الحركة يدويًّا بـ`el.getAnimations()[0].currentTime = ms` وقراءة `transform` عند ٠٪ و٢٥٪ و٥٠٪ و١٠٠٪ — يُثبت المسافة والاتّجاه والخطّية بلا اعتماد على مؤقّت. وهو **تحقّق لا مشاهدة**، وقيل ذلك صراحةً للمستخدم.

**٥ · شريط الأخبار يحتاج حركتين لا واحدة.** يجب أن يسير عكس اتجاه القراءة: العربي يدخل من **اليسار** ويسير يمينًا، والإنجليزي العكس. حركة واحدة كانت ستعرض كل عنوان عربي **بنهايته أولًا** — عيب لا يظهر في أي اختبار وحدة، ولا يُكتشف إلا بقراءة الشاشة.

**والقاعدة الجامعة: لا تُصدّق تقريرًا عن الإنتاج، قِس الإنتاج.** ثلاث مرّات قيل «تم» والقاعدة تقول غير ذلك.

## منشور ومُثبَت على الإنتاج — 2026-08-31

**قِيس من الحزم المخدومة وقاعدة الإنتاج، لا من نجاح تدفّق:**

| ماذا | الدليل |
|---|---|
| اللوحة `/board` | `HTTP 200` · `board-uCjCzzTZ.js` 22,298 بايت · وفيها «المفتوح — آخر 12 شهرًا» و«لا يُبنى عليها قرار» و«أمام إيقاع السنة» |
| مهاجرة `extra_data` | `20260918100000` في عمودَي `migration list` · `db lint` نظيف |
| مهاجرة الأهداف | السياسة الجديدة قائمة و`qual LIKE '%bd_manager%'` = true · **القديمة اختفت** · بوّابات الكتابة خلف `is_commercial_manager` بلا مساس |
| الاستيراد | **690 فرصة** بصفر تكرار · **45 مشروعًا مرجعيًّا** · **50 شركة** · **132 جهة اتصال** بصفر تكرار · **5 أهداف** (2026 = 25,000,000) |
| سجلّات الموظفين | لم تُمسّ — 40 مشروعًا · 45 عرضًا · 49 فرصة سابقة · 9 طلبات |

## استيراد `PHC Quotation List` — ما يجب تذكّره

**الملف ليس رابطًا حيًّا بل لقطة.** ما يُحدَّث على SharePoint بعد اليوم لا يصل النظام.

- **239 فرصة مالكها موزَّع** حتميًّا بين فيصل وعبدالرحمن (كودها بلا بادئة معروفة). كلها `extra_data->>'owner_assignment' = 'distributed'` مع كودها الأصلي — تصحيحها استعلام واحد.
- **الفرص الأربع المحتملة محجوبة** بـ`lead_guard`: `source_registry` **فارغ تمامًا**، فلا مصدر معتمد فيه. اعتماد `protenders` قرار حوكمة يكتبه `sales_manager` أو `ceo`.
- **ورقة `VENDOR PORTALS` فيها كلمات مرور نصّية** — لم تُستورد ولم تُنقل، ولا تزال في الملف.
- **الترجمة معلنة في `phc-import-build.py`**: `SUBMITTED` → `rfq_received`/`jih` حسب النوع · `DECLINE` → `lost` بسبب «اعتذرنا» **مختلف عن** خسارة لمنافس.


## Completed جلسة 2026-08-31

### الشاشة الجدارية `/board`
صفحة واحدة، تعمل بلا مراقبة أسابيع، تحت `_authenticated` كامل البوّابة و`AppShell` يرسمها **عارية**. تشغَّل بحساب **غير حسّاس** — `sales_manager` في `MFA_REQUIRED_ROLES` وفي نطاق الخمول، والجدار خامل بحكم تعريفه.

**ثلاثة رفضٍ تحكمها:** لا رقم بلا سند (نسبة الفوز `null` لا 0%) · لا تبدو حيّة وهي ليست كذلك (`refetchIntervalInBackground` لأن React Query يوقف الاستطلاع في تبويب خامل — لطفٌ على مكتب وعيبٌ على جدار) · لا تعيد اشتقاق قاعدة (`requiresConversionReview` من `dashboard-helpers`).

**ونافذة 12 شهرًا:** بدونها قرأت **633.7M مقابل هدف 25M**، لأن الاستيراد حمل أربع سنوات وعرضٌ من 2023 لم يُردّ عليه يجلس في مرحلة مفتوحة **لأن أحدًا لم يغلقه**. والمستبعَد مذكور على اللوحة.

### أداء القوائم (#260)
739 صفًّا × ~30 عقدة = **~22,000 عقدة DOM** تُعاد مصالحتها مع كل ضغطة بحث. صارت **~1,500**. والقاعدة بريئة: تنفيذ 0.6ms ودوالّ RLS كلها `STABLE`.

**وعيبٌ صحّحت ادّعائي فيه:** `latestRfq` كانت تُستدعى **8,666 مرّة** لفرز 739 صفًّا (2.1ms ← 0.9ms). كتبت أنه «معظم التأخير»، ثم قِسته فكذّبني — قياسي الأول كان بايثون، و`sorted(key=)` يستدعي مرّة لكل عنصر لا لكل مقارنة.

### `board-intel.ts` — غير مدموج
مراجعة منتج طلبت توقعًا مرجّحًا وتغطية واحتمالية و30/60/90. **الفحص: كل تلك الأعمدة فارغة** (`human_win_probability` 0/739 · `next_action` 0/739 · `last_activity_at` 46/739). فبُنيت الطبقة تُرجع **حالة** لا رقمًا: `ok` · `no_data` · `not_configured` · `not_applicable`.

**وتصحيح لأهمّ نقطة في المراجعة:** افترضت أن `JIH` تعني «فزنا» وطالبت بإخراجه من الأنابيب المفتوح. الدليل يقول إنه **موقف المقاول** لا موقفنا. بقي في مكانه، وغُيّرت **التسمية** إلى «المقاول يملك المشروع» — وهو اقتراحها الثاني.

## Completed جلسة 2026-08-30 — لوحة القيادة (#250)

**التشخيص انقلب على الطلب.** الطلب كان «أضف رسومًا»؛ العدّ من لقطتَي الإنتاج أظهر أن **الرسوم السبعة موجودة أصلًا ومدفونة**:

| | |
|---|---|
| بطاقات مؤشر فوق الطيّة | 19 |
| منها «لا بيانات» / «يحتاج إعدادًا» | **15** |
| `63,407,478` مكرّرًا حرفيًا في صفّين | 2 |
| رسوم موجودة، كلها **تحت** الجدار | 7 |

- **`PipelineComposition`** — الإجمالي يتصدّر بشريط تركيب ومفتاح يعطي كل مرحلة قيمتها ونسبتها وعددها. **اللون يشفّر حدًّا قائمًا** (رمادي = قيد العمل، كهرماني = ملتزَم به وقابل للخسارة) لا زخرفًا. `--stage-1..7` في `styles.css`.
- **`KpiGroup`** — المؤشرات بلا رقم تُطوى في سطر واحد يُفتح ليسمّيها **مجمَّعة بالسبب** ويعطي الحلّ مرّة لا خمسًا. لا شيء يُحذف.
- **الرسم الأسفل وُحِّد** على نفس التدرّج — كانت المرحلة الواحدة بلونين في صورتين لنفس البيانات.

### 🔴 ثلاثة أخطاء ارتكبتُها وقاستها الأدوات لا أنا

1. **تدرّجي الأول ادّعى في تعليقه أن السبع تبلغ 3:1؛ ثلاث لم تبلغ** (2.67 · 2.19 · 2.96). الفحص الذي «أكّده» كان يقرأ `getComputedStyle` — وهي تعيد مكوّنات oklch الخام، فقراءتها كـRGB تعطي **8.68:1 لكل نبرة رمادية متطابقة**. القياس الصحيح: ارسم اللون على canvas واقرأ البكسل.
2. **النِسَب على الشريط مستحيلة**: لا لون نصّ واحد يبلغ 4.5:1 على سبع تعبئات كلها تبلغ 3:1. نُقلت إلى المفتاح.
3. **`<1%` خطأ في RTL** — `<` حرف منعكس فيُعرض `1%>`. صارت عشرية.

### 🔴 نمط تكرّر **ثلاث مرات** في يوم واحد
اختبار يقرأ المصدر يسقط على **تعليق** لا على كود، لأن الإصلاح المشروح جيدًا يقتبس ما أزاله. كلما تحسّن الشرح زاد احتمال كسر grep ساذج — والإصلاح البديهي (حذف الاقتباس من التعليق) معكوس تمامًا. **`src/lib/source-under-test.ts`** الآن يحمل `stripComments` والحالات الثلاث. **أي اختبار جديد يقرأ مصدرًا يستورده.**

## Completed هذه الجلسة

- **PR #241 مدموج** (`abd9bba`، merge بأبوين، خمس commits) — إصلاح جهات الاتصال من المنبع، التقويم، نظام الخط واللون. **CI و Security خضراوان على `main`.**
- **جهات الاتصال:** 33 جهة → **26 نظيفة**، و**11 بريدًا كان يرتدّ أُصلح**. بقيت **10 أسماء** تحتاج قرار إنسان في `/contacts/repair`.
- **دليل المستخدم صُحِّح** — كان يقول إن تعليق AI معطّل (يعمل)، وإن Phase 5 غير حيّة (حيّة)، وإن هجرة بوابة المراجعة لم تُطبَّق (مطبَّقة)، وإن الإنتاج فيه فرصتان (49).
- **`fonttools` أُزيلت** — تبعية أضفتُها لفحص واحد، جرّت 14 تحذيرًا أمنيًا منها 2 حرجان. بوابة `Dependency audit` أسقطت الـPR عليها وكانت مُحقّة.
- **بوابة النشر صمدت:** الدمج لم يُطلق نشرًا. كل نشر في هذه الجلسة كان `workflow_dispatch` يدويًا بموافقة صريحة.
- **PR #242** — تصحيح الدليل (`1be9563`).
- **PR #243** — حارس الجمع + اللينت في CI (`a842477`).

### 🔴 عيبان اكتُشفا أثناء المراجعة، لا قبلها

**١. جمعٌ واحد كان يُبطل حارس الأفعال الممنوعة.** القياس: **14 من 14 تتسرّب**. `send_emails to every client` يمرّ من حارس يرفض `send_email`. السبب هو نفسه الذي أُصلح سابقًا، طبقة للخارج: `\b` يعدّ `s` حرف كلمة. **هذه ثالث مرة يتكرّر فيها نفس نمط الحدّ** — إن ظهر مطابق رمز جديد، ولّد له اختبار جمع من `AI_FORBIDDEN_ACTIONS` قبل أن تكتب النمط.

**٢. اللينت كان يُشغَّل في **بوابة النشر** لا في CI.** وهذا أدق مما ظننتُ أولًا: `bun run verify` داخل `deploy-cloudflare.yml` يستدعي `eslint`، فسقط **نشر الإنتاج على `abd9bba`** بخمسة أخطاء لينت في ملف أنشأتُه أنا. الفحص لم يكن غائبًا — كان **في آخر لحظة ممكنة**، بعد الدمج، يمنع نشرًا بدل أن يمنع دمجًا. نُقل إلى CI في PR #243.

## Completed جلسة 2026-08-30 (ب) — دليل المستخدم كـArtifact بقياس A4

**خارج المستودع عمدًا.** الطلب كان دليل تشغيل للفريق باللغتين، قابلًا للحفظ كـPDF، بهوية النظام. لا يخصّ كودًا، فلم يُضَف إلى `src/`.

**الرابط:** `https://claude.ai/code/artifact/f24a14c8-6377-408d-8dba-efdb2492e0a2` (يُحدَّث على نفسه، فلا تنشئ رابطًا ثانيًا)
**المصدر:** ملف واحد في مجلّد الجلسة المؤقّت — **غير محفوظ في المستودع.** لتعديله لاحقًا في جلسة جديدة: اقرأ الـArtifact نفسه (`action:"read"` بالرابط)، فالملف المحلي يزول مع الجلسة.

- **واحد وعشرون لوحًا** بقياس A4 (بدأ بأحد عشر)، ألوانه مقيسة من الإنتاج (`--paper` · `--desk` · `--amber` · `--won` · `--s1..s7`)، وخطّه `IBM Plex Sans Arabic` — وهو البديل الذي يعلنه التطبيق نفسه لـLama Sans، لا اختيار جديد.
- **ثم حُوِّل إلى RTL بالكامل** بناءً على طلب لاحق: العربية تقود الاتجاه، والإنجليزية تحتفظ بـ`ltr` في مواضعها.

### كيف نُفِّذ الاتجاه — ولماذا لم يحتج قاعدة معكوسة واحدة

الاتجاه ضُبط مرة واحدة على `body`، وحلّ التخطيطُ نفسَه لأن القواعد كانت **منطقية لا فيزيائية** أصلًا (`border-inline-start` · `padding-inline-start` · `text-align: start/end`). انقلبت معه الأعمدة والترويسات والسلالم والجداول والتذييلات دون تدخّل.

**ثلاثة أشياء لا يحلّها الاتجاه، وكلها كانت ستمرّ صامتة:**

| | لماذا |
|---|---|
| `linear-gradient(to left)` | التدرّج فيزيائي بطبيعته؛ لولا القلب لبدأ سلّم المراحل بـRFQ حيث تنتهي القراءة |
| ١١ سهمًا `→` ← `←` | السهم **ليس محرفًا انعكاسيًا** (mirrored) في يونيكود، فلا يقلبه bidi تلقائيًا — يبقى مشيرًا للخلف |
| ١٤١ جزءًا إنجليزيًا: `direction: ltr; unicode-bidi: isolate` | بدونها تلتفّ العلامات المحايدة عند حافة كل مقطع، فيُقرأ `INT-2026-0001` و`/my-workspace` من الطرف الخطأ |

**والمحاذاة قرار منفصل عن الاتجاه، عمدًا:** الإنجليزية الواقعة *تحت* العربية تتدفّق LTR وتُحاذى يمينًا (حافة واحدة نظيفة للورقة)؛ والإنجليزية في عمودها الخاص تُحاذى يسارًا (هامشان متقابلان وممرّ واضح).

### 🔴 خطآن في أدوات القياس، لا في المنتج — وكلاهما كاد يُقرأ كعيب

1. **`python -m http.server` يرسل `text/html` بلا `charset`** — فقرأ المتصفح كل حرف عربي كـwindows-1252 وأعاد `â†` بدل `←`. أي أن **أول تحقّق أجريته كان على صفحة مفكوكة الترميز أصلًا**، ونتائجه النصّية كلها بلا قيمة (الهندسية سليمة، فالإحداثيات لا تتأثر بالترميز). أُعيد على خادم يصرّح بالترميز.
2. **فحصي ادّعى فشل الأسهم (١٣ لا ١١)** — الاثنان الزائدان `·` فاصلان بين ثلاث حالات **متوازية** لا خطوات متتابعة. الشرط كان خاطئًا لا المستند.
3. **وفحص الإنتاج بحث عن `--brand-mark`** بينما هو صنف لا متغيّر — فأعاد صفرًا وبدا كفجوة نشر. `.brand-mark` منشور كاملًا.

**النمط الواحد الجامع للثلاثة:** *أداة القياس أخطأت وأعطت نتيجة تبدو كعيب في المنتج.* وهو انعكاس مرآة للنمط المسجَّل أدناه (أداة تعطي نتيجة تبدو كسلامة) — والدفاع واحد: **لا تقبل نتيجة فحص قبل أن تعرف ماذا يقيس الفحص حرفيًا.**

### ثم اكتمال المحتوى واللغة والشعار — الطلبات الثلاثة التالية

**١ · «أحمد زيد» ← «أحمد زائد».** موضع واحد. الإنجليزية `Ahmed Zaid` تُركت — وهي نقحرة صحيحة لـ«زائد» — ويرد الاسم بالإنجليزية في `docs/USER_GUIDE.md` و`DECISIONS.md` و`security/separation-of-duties-2026-08-06.md`.

**٢ · «الشرح الكامل بالإنجليزي أيضًا».** القياس أثبت الطلب: **٩٨ عنصرًا عربيًا بلا مقابل إنجليزي**. أُضيف صنف `.sub-en` (سطر إنجليزي تحت تسمية عربية ضيّقة، معزول الاتجاه ومحاذى يمينًا) وغُطّي به: **١٠ أوصاف مراحل + ١٠ شروط دخول** (وشرط دخول المرحلة ليس زخرفًا — قارئ إنجليزي لا يراه لا يعرف ما تطلبه البوابة) · **٢٠ تسمية وقيمة** في مساري JIH/المناقصات · **٢٠ خلية** في جداول قرارات المراجعة وحالات الرقم الخمس والقواعد.

> **تحذير قياس:** أول فحص لي ادّعى ٦٠ كتلة عربية مقابل ٧٤ إنجليزية. السبب أن `\ben\b` يطابق `en-name` أيضًا، فانزاح الاقتران وأنتج ١٨ «فجوة» وهمية. القياس على DOM حقيقي أعطى **٤٠ زوجًا، صفر فجوات**. ثم أظهر فحص العناصر خارج الأزواج الفجوات الحقيقية. **الفجوات كانت في العناصر الصغيرة لا في النثر.**

**٣ · «جميع الخطوات بالنظام».** الطلب كان في محلّه — ستّ فجوات تغطية مقابل `docs/USER_GUIDE.md`، كلها أُضيفت كألواح:

| اللوح الجديد | المصدر |
|---|---|
| الترسية والتسليم إلى الإنتاج | §5 خطوة 8 — وأن **«مُرسّى» وحدها تُحتسب** في الهدف |
| مسار المناقصات · التحويل · قاعدة ٩٠ يومًا | §6 كاملًا (خمس مراحل ومنافذها) |
| خريطة الصفحات (لوحان) + `⌘K` + الصفحات التي غادرت الشريط | §7 |
| الإجراءات مقابل الإشعارات | §7b |
| ما يُحتسب مبيعًا | §7a — الأرقام الثلاثة التي يُخلط بينها |
| القيود الحالية | §10 |

**٤ · الشعار على كل صفحة.** `public/phc-logo.png` لون **مسطّح واحد** `rgb(240,240,240)` على شفافية — نسخة الخلفيات الداكنة، **غير مرئية على ورق أبيض**. أُعيد تلوينه إلى `--ink` **عبر قناة الشفافية نفسها**، فالحروف هي الأصل لا رسمًا جديدًا.

### 🔴 قراران في التنفيذ، وسببهما قياس لا ذوق

- **الشعار داخل `.sec-head` لا في شريط مستقلّ.** الشريط كان سيأخذ ~١٢مم من ألواح مصمَّمة أصلًا لملء A4، فيدفع المحتوى إلى صفحة زائدة. داخل الترويسة يكلّف **صفرًا** رأسيًا: الرقم يفتح السطر عند بداية القراءة، والشعار يغلقه.
- **الشعار رمز `--mark` واحد لا إحدى عشرة نسخة.** تضمين الـURI عند كل استخدام كلّف **٣٠٠ ك.ب لصورة ٢٠ ك.ب**؛ الملف عاد من ٣٧٠ إلى ٩٦ ك.ب.

### 🔴 أربعة ألواح كانت تتجاوز A4 — في مستند بيعُه أنه A4

القياس الرأسي كشف ما لم يكشفه أي فحص سابق: **الأدوار ٣٧١مم · الإدخال ٣٦٩مم · الأرقام ٣٣٧مم · القواعد ٣٠٨مم** مقابل ٢٩٧. لوح الأدوار لم أضف إليه شيئًا — **أي أن العيب سبق هذه الجلسة، وسبب بقائه أنني قِست العرض ولم أقس الارتفاع قط.** حُلّت بالتقسيم لا بالتصغير (٧ انقسامات)، وأُعيد ترقيم الأقسام والتذييلات وأرقام الصفحات **برمجيًا** لا يدويًا — ٢٠ قسمًا × ٣ أرقام لا تُضبط باليد دون انحراف.

### دفعة ثالثة — الأرقام، والغلاف والختام، وأدوار الروتين

- **٣٦ رقمًا عربيًا-هنديًا ← لاتينية** (و`٪` ← `%`)، اتساقًا مع قاعدة التطبيق نفسها (`-u-nu-latn`).
- **صفحة ختام.** الغلاف كان موجودًا أصلًا؛ والختام مرآته: الشعار موسَّطًا، والسلّم، وثلاث بطاقات خلاصة، وبيان الإصدار (نُقل إليه من لوح القواعد).
- **صفحة فهرس أُضيفت ثم حُذفت بطلب المستخدم.** كانت تُبنى من الأقسام نفسها لا بيدٍ ثانية. حُذف اللوح **وقواعد CSS الخاصة به معه** — قاعدة لا تحكم شيئًا تُغري من يأتي بعدك بأن يظنّ الميزة قائمة.
- **الأدوار الأربعة في لوح الروتين** (مدير المبيعات · التطوير والعمليات · التقدير والمالية · التنفيذيون) كانت **عناوينها ثنائية اللغة ونصّها عربيًا فقط**. أُضيف النصّ الإنجليزي لكلٍّ منها.

### 🔴 إحالة داخلية كسرَتها إعادة الهيكلة بصمت

«اقرأ صفحة ٩» كانت تشير إلى لوح قراءة الأرقام. بعد سبعة انقسامات صار اللوح **صفحة ١٨**، والإحالة بقيت تقول ٩ — **ولا فحص كان يراها**. الإصلاح ليس تصحيح الرقم بل إزالة إمكانية انحرافه: الإحالة صارت `<span data-ref="عنوان القسم">`، وسكربت إعادة الترقيم يضبطها من الخريطة نفسها التي يبني منها الفهرس. **الرقم المكتوب بيدٍ في مستند يُعاد ترقيمه سينحرف؛ السؤال متى لا هل.**

### دفعة رابعة — غلاف داكن، مخطّطات أكثر، وقسم الذكاء الاصطناعي

- **الغلاف والختام داكنان** (`--ink`). استلزم ذلك **نسخة فاتحة من الشعار** (`--mark-light`) — النسخة الحبرية تختفي على داكن — وكتابة **كل لون على اللوحين صراحةً**: لوح داكن يرث رمزًا واحدًا من اللوحة الفاتحة عيبٌ لا يُرى إلا بعد الطباعة. وأُضيف `print-color-adjust: exact` وإلا طُبع النصّ الأبيض على أبيض.
- **من ٩ مخطّطات إلى ١١** (٥٠ عقدة): سلسلة نسخ عرض السعر · مراحل المناقصة الستّ · تفرّع قرار المراجعة بمنافذه الأربعة · قاعدة التسعين يومًا (سؤالان ثم ثلاثة منافذ) · ورحلة مخرَج الذكاء الاصطناعي.
- **قسم كامل عن الذكاء الاصطناعي، لوحان:** ثمانية عشر وكيلًا · «يقترح ولا يطبّق» · رحلة المخرَج الخمسية (طلبك ← خدمة محكومة ← فحص مزدوج ← `pending_review` ← قبولك) · الأفعال الممنوعة · أين تراجع (٨ من ١٨ بهذا المسار، والعشرة الأخرى وكلاء استيراد بمسارهم) · وكيف تُقرأ الأوسمة.

### 🔴 خطأ واقعي في الدليل، ورقمان في أدوات القياس

- **الدليل كان يقول «١٤ فعلًا ممنوعًا»؛ الكود يفرض ١٧.** `PROHIBITED_ACTIONS` في `supabase/functions/_shared/ai-guardrails.ts` — عُدّت من المصدر لا من الذاكرة. صُحّح في موضعين.
- **قياس التباين على الداكن أعطى 18.13 لكل عنصر** — لأن `/\d+/g` على `rgba(255,255,255,0.66)` يلتقط `0` من `0.66` كقناة ثالثة، فصار كل أبيض شفّاف أبيض صرفًا. أُعيد بتحليل عشري وتركيب ألفا في sRGB: **أدنى نسبة 5.28** وكلها فوق 4.5.
- **الفحص اللغوي أبلغ عن فجوة واحدة** هي عقدة `.s = "MD · GM"` — إنجليزية، لكن `[A-Za-z]{3}` لا يطابق كلمتين من حرفين. **فجوة صفر فعليًا.**

### التحقّق — قياس على الصفحة المعروضة

**٢٥ لوحًا، ولا واحد يتجاوز A4** · ١١ مخطّطًا و٥٠ عقدة · تباين اللوحين الداكنين مقيس بتركيب ألفا (أدنى 5.28) · إحالتان → صفحة ٢٠ وهو الصحيح · صفر رقم عربي-هندي · صفر فجوة لغوية · صفر وسم غير مغلق.

**والقياس السابق (٢٢ لوحًا) كان صحيحًا لحظته:** · أرقام صفحات متتابعة ١…٢٢ وأقسام ٠١…٢٠ بلا ثغرة · إحالتان تشيران إلى **١٧** وهو الصحيح بعد حذف الفهرس · عدّاد الصفحات على الغلاف تتبّع الحذف تلقائيًا (٢٢) · صفر رقم عربي-هندي · صفر فجوة لغوية · صفر بقايا للفهرس المحذوف.

**الحذف نفسه كان اختبارًا للآلية:** إزالة لوح واحد تُزيح كل رقم بعده. لم يُلمس رقم بيد — سكربت إعادة الترقيم أعاد ضبط الأقسام والتذييلات وأرقام الصفحات **والإحالة المتقاطعة** (١٨ ← ١٧) وعدّاد الغلاف في مرور واحد. **هذا هو الفرق العملي بين رقم مشتقّ ورقم مكتوب.**

**والقياس السابق (٢١ لوحًا) كان صحيحًا لحظته:** · ٦١ زوجًا ثنائي اللغة · **صفر فجوات لغوية** (خلايا جداول، شروط مراحل، تسميات مسارات، أوصاف أرقام، شروح عقد) · ٢٠ شعارًا · أقسام `01…20` وصفحات `1…21` متتابعة بلا ثغرة · لا فيض أفقي · بنية HTML سليمة (صفر وسوم غير مغلقة).

## Completed جلسة 2026-08-31 — استيراد سجلّ المبيعات التاريخي من SharePoint

**الطلب:** لوحة عرض حيّة لمدير المبيعات، ثم — بعد نقاش — استيراد ملف Excel كامل.

### 🔴 لوحة الجدار: الحساب المطلوب لا يصلح لها، والسبب في الكود

`sales_manager` عضو في `MFA_REQUIRED_ROLES` (`src/lib/roles.ts:233`) وفي نطاق
`useIdleLogout` (خروج بعد 30 دقيقة بلا `mousedown/keydown/scroll`). **وشاشة جدارية خاملة
بحكم تعريفها** — فتُسجِّل خروجًا كل نصف ساعة وتطلب TOTP من إنسان يمشي إليها. وأخطر: جلسة
مدير حيّة على شاشة مكشوفة تتيح لأي مارّ أن **يفعل** لا أن يرى فقط.

و`viewer` لا يكفي بديلًا: `roles.ts:175` يقول إن له **قراءة كاملة** — فالجدار يكشف أسماء جهات
الاتصال والقيم وأسباب الخسارة. **الخلاصة المعمارية:** رمز جهاز + نقطة نهاية تُرجع مجاميع فقط،
بلا جلسة Supabase على الشاشة إطلاقًا. واستطلاع كل 30–60 ثانية لا websockets (`Realtime`
مستخدم مرّة واحدة في المستودع كلّه، في `pending-approval.tsx`). **ولم تُبنَ بعد.**

### 🔴 «المبالغ والسداد والمستلم والمتبقي» — ثلاثة أرباعها غير موجود

`contracts` فيه `contract_value` و`start_date` و`end_date` فقط. **لا جدول فواتير ولا دفعات
ولا ذمم.** و`payment_terms` نصّ حرّ («30% مقدم») لا مبلغ. وتعليق في
`20260822130000_contract_security.sql:107` يقول صراحةً «Finance owns invoicing and payment
terms» — أي أن المجال مُتوقَّع وغير مبنيّ.

### الاستيراد — دفعتان، 937 صفًّا

الملف `PHC Quotation List - JULY 2026.xlsx` ليس قائمة يوليو: **سجلّ 2022–2026 في عشر أوراق**.

| الدفعة | إلى | صفوف |
|---|---|---|
| ١ | `opportunities` | **690** (من 695؛ خمسة بلا اسم مشروع و`project_name` حقل `NOT NULL`) |
| ١ | `sales_targets` | 5 (2022 `5M` … 2026 **`25M`**) |
| ٢ | `companies` · `contacts` · `reference_projects` · `leads` | **247** |

الملفات في scratchpad الجلسة (خارج المستودع عمدًا). **كل صفّ يحمل مصدره في `extra_data`**:
الكود الأصلي، حالة العرض، رقم الصفّ، وسبب إسناد المالك — فكل ترجمة قابلة للردّ باستعلام.

**قرارات معلنة لا مخترعة:** الملف **لا يحمل عمود مرحلة** (فيه `QUOTATION STATUS`: 341
`SUBMITTED`، 159 `LOST`، 75 `DECLINE`…) فبُنيت خريطة ترجمة · `DECLINE` ← `lost` بسبب
**«اعتذرنا»** لا «خسارة لمنافس» · المالك من بادئة `SALES CODE` (`OM/FA/AH/BA/AB`) و**239 صفًّا
بلا بادئة وُزّعت حتميًّا** على فيصل وعبدالرحمن بأمر المستخدم — مع حفظ الكود الأصلي · **المبلغ
صفر يُكتب `NULL`**.

### 🔴 عيب كان سيُفسد البيانات، وخمسة أخطاء في أدوات فحصي أنا

**العيب الحقيقي — واحد:** دالّة اقتباس SQL عندي كانت تضاعف الشرطة المائلة. لكن
`standard_conforming_strings = on` (الافتراضي منذ 9.1) يجعلها حرفًا عاديًّا، فكل هروب JSON
كان سيصل مضاعفًا — **259 موضعًا** — ويُسقط التحويل إلى `jsonb`.

**وثلاثة عيوب في المصدر أوقفها الفحص:** ورقة المشاريع المرجعية فيها **جدولان بترتيب أعمدة
مختلف** (ترويسة ثانية في الصفّ 40 بلا عمود قيمة) وكانت ستكتب «Riyadh» مكان القيمة في 25
مشروعًا · **12 مشروعًا مذكور في الجدولين** و`NOT EXISTS` يقيس على ما قبل الجملة فلا يمنع
تكرارًا داخلها ⇒ دُمجت 57 ← **45** · و`reference_projects` **بلا `extra_data`** فكان السكربت
يسقط عليه.

**وخمس مرّات ضلّلني فحصي:** عدّاد أقواس (أسماء المشاريع فيها أقواس) · محلّل حقول («28 صفًّا
خاطئًا») · مستخرج jsonb («40 حمولة فاسدة») · `grep` بمسافة واحدة والمهاجرة تكتب `contacts  ADD`
بمسافتين · ومقارنة أعمدة `INSERT` بـ`alias` بدل تعابير `SELECT`. **في كل مرّة كان السكربت
سليمًا والفاحص معطوبًا.**

**الدرس المنقول إلى العمل:** التحقّق انتقل إلى **داخل المولّد** — كل صفّ يؤكّد أن حقوله 12، وأن
حمولته تعود من دورة `dict → JSON → SQL → فكّ هروب → JSON` مطابقةً. فحص النصّ الناتج أضعف
من فحص المصدر الذي وَلّده.

### مهاجرة جديدة (غير معتمدة بعد)

`supabase/migrations/20260918100000_reference_projects_extra_data.sql` —
`reference_projects` كان **الجدول الوحيد بلا `extra_data`** (ولا `source` ولا `notes`)، فلا مكان
إطلاقًا لتسجيل مصدر الصفّ. مهاجرة 20260727140000 عدّدت سبعة جداول ونسيته لأن شيئًا لم يكن
يُستورد إليه وقتها.

### 🔴 كلمات مرور نصّية في ملف يُشارَك برابط

ورقة `VENDOR PORTALS` فيها عمود `PASSWORD` صريح. **مستبعدة من الاستيراد كلّه**، ولم تُطبع ولم
تُنقل. تستحق قرارًا منفصلًا: نقلها إلى مدير كلمات مرور وإزالتها من المصنّف.

## In Progress

**لا شيء.** كل ما بدأناه اليوم مدموج ومنشور ومُتحقَّق منه حيًّا. ودليل المستخدم منشور خارج المستودع.

### ما أُغلق بعد آخر تحديث لهذا الملف

| PR | ماذا | النتيجة |
|---|---|---|
| #235 | Phase 5.1 كاملة | مدموجة `0f5692b` |
| #236 | تصحيح فقرة توثيق قديمة | مدموجة `538e53b` |
| #237 | عقد **الطلب**: `entityType` صار `reports` بدل `opportunities` | مدموجة `7f36961` + نشر |
| #238 | عقد **الاستجابة** + حارس الأفعال الممنوعة | مدموجة `5f791ca` + نشر |

**تعليق الذكاء الاصطناعي يعمل ويظهر فعليًا في الإنتاج** — أسطر `AI INFERENCE` و`RECOMMENDATION` مرئية في الموجز التنفيذي، منفصلة بصريًا عن `FACT`/`CALCULATED`، والأرقام القطعية لم تتغيّر (SAR 63,407,478 / 49 سجلًا، مطابقة لما كانت عليه قبل أن يعمل التعليق أصلًا).

**ثلاثة عيوب متسلسلة في هذا المسار، وكلها من نوع واحد:** الحالة الشائعة كانت تعمل فتبدو السلامة مؤكَّدة. الرمز المجرَّد كان يُرفض فبدا الحارس سليمًا؛ الطلب كان يُقبل فبدا النداء سليمًا. الدفاع الوحيد الذي صمد هو **توليد الاختبارات من القائمة المرجعية نفسها** — وهو مطبَّق الآن على سجل الكيانات، ومخطط الإخراج، والأفعال الممنوعة.

**قاعدة مستخلَصة:** نجاح النداء لا يثبت أن الإجابة استُهلكت. لا تقبل 200 أو `ok:true` أو fallback سليم كدليل على أن ميزة تعمل.

## Next Task

1. ~~ادمج #249 ثم #250~~ · ~~انشر~~ — **تمّا.** الخمسة مدموجة و`572af8d` منشور ومقيس.
2. 🔴 **تحقّق من الأرقام ببياناتك الحقيقية** — **البند الوحيد الذي لا أستطيع إغلاقه بنفسي.** شريط التركيب، ودونات جاهزية التوقّع، ونسبة تحقيق الأهداف (التي ارتفعت بعد #251) — كلها بُنيت ورُئيت من مقعد معاينة ببيانات مقدَّرة من لقطة شاشة. **لم أرَ رقمًا حقيقيًا واحدًا، إذ لا جلسة دخول لديّ.** رقم يبدو صحيحًا وليس كذلك أسوأ من رقم يعترف بعجزه.
3. **`my-workspace` لم يُمسّ** — 23 صندوقًا، نفس مرض مركز القيادة. `KpiGroup` و`PipelineComposition` جاهزان لإعادة الاستخدام هناك.

**قرارا عمل، بلا كود:**

4. **تعبئة `sla_policies`** — فرع `stalled_deal` صامت بالتصميم بلا حدّ معتمَد.
5. **ضبط هدف مبيعات سنوي** — هذا وحده يُخرج **خمسة** مؤشرات من الطيّة إلى بطاقات.

**عمل تقني متبقٍّ:**

6. **مراجعة 10 أسماء جهات اتصال** في `/contacts/repair` — تحتاج قرار إنسان بالتعريف.
7. **لغة تعليق الذكاء الاصطناعي** — إنجليزي رغم واجهة عربية. **يتطلب تغيير `ai-orchestrator` ونشرها**: `runAiAgent` يقبل `input` لكن لا شيء في الخادم يقرأ تلميح لغة، فإرسال التلميح وحده يُنتج كودًا يبدو مُصلَحًا ولا يفعل شيئًا.

### مؤجَّل بوعي (مسجَّل حتى لا يُكتشف مرتين)
- **~126 صندوق تنبيه** لم تُحوَّل بعد إلى `Callout` — اتساق بصري لا عيب؛ تحويل تدريجي.
- **`headline` و`confidence` و`disclaimer`** يعيدها الوكيل ولا يقرؤها أحد.
- **121 تحذير لينت** لا تُسقط البناء عمدًا — الأخطاء وحدها تُسقطه، ليبدأ الخط بالصمود اليوم.
- **منح `rls_tester` على `auth.users`** — امتياز اختبار يتجاوز ما يملكه مستخدم حقيقي، من نفس عائلة العيب الذي أعطى نتيجة خضراء كاذبة.

`20260913100000` (وزن التوقّع) · `20260914100000` (المجهول ليس راكدًا) · `20260915100000` (`stakeholders.role_code`) — **طُبِّقت جميعها على الإنتاج في 2026-08-26 بموافقة صريحة.** المواءمة: 146 محلية = 146 remote · معلّقة 0 · يتيمة 0.

**ما تغيّر في الإنتاج، ولا شيء غيره:** دالة `last_verified_client_contact()` · عمود `stakeholders.role_code` بقيد `CHECK` من سبع قيم · فهرس جزئي `stakeholders_opportunity_role_code_idx` · وأعمدة **مُضافة فقط** على ثلاثة views (`sales_forecast.unweighted_deals` · `pipeline_by_stage.no_engagement_history`؛ و`sla_breaches` بنفس أعمدتها ومواضيعها الخمسة). **246 سياسة RLS قبل وبعد، متطابقة حرفًا بحرف** — الإضافة الأمنية الوحيدة هي صلاحية تنفيذ الدالة الجديدة لـ`authenticated` و`service_role`، ولا شيء لـ`anon`.

**الواجهة منشورة الآن** (`3dd0621`، 2026-08-27). الترتيب كان آمنًا في الاتجاهين قصدًا: القراءة تطلب `role_code` وتعيد الطلب بدونه إن غاب، فلم تكن هناك لحظة عطب بين تطبيق الهجرة ونشر الواجهة.

### درسان يستحقان ألّا يُعادا

**١. احتياطي صحيح يُخفي عطبًا حقيقيًا.** تعليق الذكاء الاصطناعي كان ميتًا في الإنتاج منذ شحنه، ولم يظهر ذلك لأن الموجز الحتمي كان يتراجع بشكل سليم إلى «التعليق غير متاح» — وهي نفسها رسالة انقطاع مزوّد. ومحليًا كان CORS يحجب النداء فينتج **نفس الرسالة من سبب مختلف**. اختبار يقول «الصفحة تصمد عند فشل X» لا يخبرك أن X نجح يومًا. **يلزم تأكيد أن المسار يعمل، لا أن فشله آمن فقط.**

**٢. صلاحية تنفيذ الدالة تُفحص على المستدعي.** ملكية الـview تحكم الوصول إلى الجداول فقط. بنيتُ `20260916100000` على العكس فكسرتُ viewين في الإنتاج.

### تصليب أمني — الدالة التي كسرَت viewين قبل أن تُصلَح

`last_verified_client_contact()` كانت `SECURITY DEFINER` **ومتاحة لـPUBLIC** — أي `anon`. المهاجرة الأصلية منحت `authenticated, service_role` ولم تسحب من PUBLIC، وPostgres يمنح التنفيذ لـPUBLIC افتراضيًا. تحقّق حي: POST بلا مصادقة ردّ **200** لا 403.

`20260916100000` سحبت من PUBLIC وanon و**authenticated** — وكان سحب authenticated **خطأً كسر الإنتاج**: صلاحية تنفيذ الدالة داخل view تُفحص على **المستدعي** لا على مالك الـview، فردّ `pipeline_by_stage` و`sla_breaches` بـ42501 لكل مستخدم مسجَّل. الاختبار المحلي لم يكشفه لأن الـharness يمنح `rls_tester` تنفيذًا مباشرًا على كل الدوال — وهو الفخّ الذي كنتُ قد وثّقته في ترويسة الاختبار نفسه ثم وقعتُ فيه.

`20260917100000` هي التصحيح: **authenticated يستعيد التنفيذ**، والدالة تفحص الرؤية بنفسها عبر `can_read_opportunity_record()` — المسند المعتمَد الموجود، بلا تكرار منطق تفويض. المستدعي غير المخوَّل يحصل على `NULL`، وهي نفس إجابة صفقة بلا تواصل ونفس إجابة UUID غير موجود، فلا تصلح الدالة كـoracle.

**قاعدتان لا تُنقضان:** `anon` وPUBLIC يبقيان بلا تنفيذ — لأن فرع `auth.uid() IS NULL` هو المسار الداخلي (cron وEdge Function)، ومنحه لمجهول يفتح الثغرة كاملة. و**لا تكتب اختبار صلاحية عبر `SET ROLE rls_tester`** — اسأل `has_function_privilege()` على الدور الحقيقي، أو اختبر الإجابة تحت `test.uid`.

**`sla_policies` فارغ**، ولذلك فرع `stalled_deal` في `sla_breaches` لا يُنتج صفوفًا الآن — وهذا هو التصحيح نفسه لا عطل: بلا حدّ معتمَد لا يوجد ما يتأخر عنه. تعبئة `sla_policies` قرار عمل، وكانت خارج نطاق التطبيق صراحةً.

### قرارات تستحق ألّا تُعاد مناقشتها

- **«صانع القرار» له مصدر واحد:** `decisionMakerState()` في `src/lib/stakeholder-roles.ts`. أي شاشة جديدة تسأل السؤال تستدعيها ولا تقرأ `contractor_decision_maker` مباشرة. ثلاث حالات: نعم · لا · **لا يمكن تحديده** — والأخيرة لا تُبلَّغ لأحد.
- **لا اقتطاع صامت:** كل ما يغذّي رقمًا مرجعيًا يُقرأ عبر `fetchAllRows()` في `src/lib/fetch-all.ts`. السقف (10,000) موجود، لكن بلوغه يُرجع `complete:false` ويرفع تحذيرًا فوق الأرقام. **إضافة استعلام جديد بـ`.limit()` يغذّي مؤشرًا = إعادة العيب**، ويوجد اختبار يمنع ذلك في `src/lib/pre-apply-hardening.test.ts`.
- **عنصر تفاعلي واحد داخل الآخر = عيب.** هدف النقر في `KpiTile` طبقة `absolute inset-0` شقيقة للمحتوى، لا غلاف حوله. المحتوى `pointer-events-none` وزر الشرح يستعيدها.
- **التحقق البصري كشف ما لم تكشفه 2005 اختبارات:** اللوحة البيضاء، وتداخل الأزرار، والفيض الأفقي — ثلاثتها ظهرت في المتصفح فقط. لا تُنهِ عملًا على هذه الصفحة دون فتحها مسجَّلًا للدخول، بالعربية والإنجليزية، وعلى 375px.

### ما بقي مفتوحًا عمدًا (خارج نطاق هذه الجولة)

توحيد مساعد خط الأنابيب المرجَّح · تقارب «الركود» بين TS وSQL · نقل `stageSla` إلى `sla_policies` · تداخل «رؤى الذكاء» مع «جودة البيانات» · ربط جهات اتصال جديدة من لوحة العلاقات · CORS المحلي لتعليق الذكاء الاصطناعي (يظهر «التعليق غير متاح» محليًا — الحقائق غير متأثرة).

### ملاحظات العميل 2026-08-25 — الست شرائح كلها منفَّذة

المصدر: `~/Downloads/PHC Agent Comments 25-08-2026.pptx`. **صفر migrations** — كل التغييرات واجهة تقرأ أعمدة قائمة، فلا بوابة نشر قاعدة بيانات.

| # | الطلب | ما نُفِّذ |
|---|---|---|
| 1 | الشعار يوحي بخدمة تصميم | `src/routes/auth.tsx` — «وضوحٌ يُصنَع ويُركَّب» |
| 2 | «JIH» أو «منافسة» فقط | `ibx_rtype_short_*` للجدول. **نموذج الإدخال يحتفظ بالأسماء الكاملة عمدًا** — اختصارها يجعل نوعَي المنافسة متطابقين وقت الاختيار |
| 3 | الأعمدة + «تعديل بيانات المشروع» | `IntakeReviewPanel.tsx` — خمسة أعمدة + حوار تحرير يستدعي `updateInboxItem` |
| 4 | شريط مؤشرات جديد | `commercialBookKpis` في `sales-kpis.ts` + `KpiTile` على صفحة الفرص |
| 5 | تحرير «JIH أو منافسة» | حقل `classification` في حوار بيانات العميل → `rfqs.classification` |
| 6 | «المشاريع المُرساة» فارغة | مجموعة مرحلة `awarded` (أربع مراحل) بدل `won` وحدها |

**قرارات تصميم تستحق ألّا تُعاد مناقشتها:**
- التصنيف يُقرأ من **أحدث RFQ**، لا أول صف يعيده PostgREST — مناقصة أُعيد إصدارها تترك السجل القديم مكانه.
- عرض السعر يُعدّ «مُقدَّمًا» عند `submitted` وكل ما بعدها **بما فيه lost وexpired** — تلك نتائج *لـ*تقديم، وقراءتها كـ«لم يُربح فهو معلّق» تُبقي الصفقات المغلقة في طابور الانتظار للأبد.
- **الفرصة بلا RFQ يُنشَأ لها سجل** عند ضبط التصنيف بدل رفض التعديل. كل الأعمدة بعد الربط nullable، فما يُكتب هو ما قاله المستخدم ولا شيء مُختلَق.
- `awarded` **ليست تعريف إيراد**. مؤشرات المال تبقى على `WON_STAGES`.
- المستهدف غير مضبوط في الإنتاج → البلاطة تعرض «—» وتقول السبب، لا صفرًا.

**ثلاثة اختبارات عقد حُدِّثت لأن السلوك تغيّر عمدًا** (لا لتمرير الفحص): `colSpan` صار يُشتق من عدد `<th>` بدل رقم حرفي · شريحة الـnav صارت من قوس الإدخال لا 400 حرف للخلف · `stage-unification` صار يطلب `commercialBookKpis` بدل `resolveCanonicalStage`، لأن الصفحة لم تعد تحسب شيئًا.

**ما يحتاجه المستخدم:** تسجيل دخول على `localhost:5173` للتحقق البصري — لم يُتحقَّق منه بصريًا بعد.

---

### الجلسة السابقة — `main` @ `da8e5ec` عمل الجلسة **مدموج بالكامل — خمسة PRs**:

| PR | الموضوع | الحالة |
|---|---|---|
| **#209** | `actions/cache` 4.3.0 → 6.1.0 (SHA تحقَّقنا أنه وسم v6.1.0 الرسمي) | ✅ مدموج |
| **#217** | أربع ترقيات dev آمنة + **أول `bun.lock` في PR تبعيات** | ✅ مدموج |
| **#215** | إصلاح عنقود الـdrilldown + البلاطة الميتة + حرّاس الأنواع | ✅ مدموج |
| **#182** | فصل المهام — حُدِّث على main، وأُصلح جدول أدوار مكسور داخله | ✅ مدموج |
| **#216** | `dependabot-lockfile.yml` + توثيق الأسباب الجذرية | ✅ هذا الـPR |

**لم تُلمس القاعدة: صفر migrations جديدة، ولا نشر** — بوابة النشر يدوية ولم تُشغَّل.
فرع `feat/phase-6-documents` ما زال غير مدموج والـmigrations 111–113 غير مطبَّقة remote.

---

## 🌐 مقارنة البعيد بالمحلي — `main` (غير مُلتزَم) — 2026-08-25

**المحلي = `origin/main` تمامًا** (0/0). CI وSecurity خضراوان على main. المشاكل في الـPRs والبنية التحتية.

### 🔴 الاكتشاف الأهم: الترقيع الأمني التلقائي معطَّل منذ 26 يوليو

**dependabot لا يكتب `bun.lock` إطلاقًا.** تحقّقنا من ملفات #75 و#135 و#183 —
كلها `package.json` وحده. وكل وظائف CI الخمس تُثبِّت بـ`--frozen-lockfile`، فتفشل
حتمًا. **تصحيح لتشخيص قديم:** الـbacklog كان يقول «قفل معطوب» — خطأ، لا قفل أصلًا.

أُضيف `.github/workflows/dependabot-lockfile.yml` (`bun install --lockfile-only`،
يحلّ ولا ينفّذ postinstall). **الآلية مُثبَتة عمليًا** لا نظريًا: رفعتُ `globals` في
`package.json` وحده → القفل أُعيد توليده → `--frozen-lockfile` قبله.
⚠️ **قيد:** الدفع بـ`GITHUB_TOKEN` لا يُعيد تشغيل CI (سلوك GitHub لمنع الحلقات).

### الـPRs الأربعة — فُحصت تجريبيًا في worktree معزول لا بالتخمين

| PR | الحالة | الحاجز |
|---|---|---|
| **#209** actions/cache | ✅ أخضر بالكامل | لا شيء — جاهز للدمج |
| **#135** dev-deps | ⚠️ 4 من 5 آمنة | `typescript` ^7.0.2 **يُسقط eslint كليًا** (`typescript-eslint` لا يدعم TS 7، upstream #10940). بتثبيته على ^5.8.3 → البوابات الأربع خضراء (مُتحقَّق) |
| **#183** prod-deps | ❌ يكسر الكود | **30 خطأ نوع في 5 ملفات** من 4 قفزات كبرى (react-table 8→9 · recharts 2→3 · lucide 0→1 · react-day-picker 9→10). يحتاج ترحيلًا لا دمجًا |
| **#182** توثيق | ⚠️ متأخر 102 commit | يفشل في `Dependency audit` وحده لأن قفله يسبق overrides الأمان. دمج `main` يكفي |

### 🔴 مسار الـcanary معطَّل — الإنتاج يُنشر بلا فحص صحّة

ثلاث محاولات canary فشلت في 2026-08-24: Cloudflare لا يُصدر `*.workers.dev` preview URL
(**Preview URLs معطَّلة** — إعداد منفصل عن نطاق workers.dev). ثم نُشر الإنتاج مباشرة
(run 32733690720، وظيفة `Deploy production` وحدها). **مسموح بالتصميم** — `canary`
و`production` خياران متوازيان لا بوابة متسلسلة، والحارس هو كتابة `agent.phc-sa.com`.
لكن عمليًا: **كل نشر إنتاج يجري الآن بلا فحص على أصل معزول.** الإصلاح خطوة واحدة في
لوحة Cloudflare. **قرار مفتوح:** هل يصير نجاح الـcanary شرطًا لازمًا؟

### تنظيف

حُذف **30 فرعًا محليًا** مدموجًا بالكامل (`git branch -d`، يرفض غير المدموج فبنيويًا
لا يفقد عملًا). بقي فرعان: فرع #182 النشط، و`feature/intake-opportunity-quotation-merge`
— **ليس عملًا ضائعًا**: PR #155 دُمج بـsquash فالمحتوى في main، لكن git لا يراه مدموجًا بالنسب.

### التحقّق

`bun run verify` أخضر: **1708/1708** (ارتفع 1707→1708 لأن عقد حوكمة النشر يُعدّد ملفات
الـworkflows — والحارس اشتغل: الـworkflow الجديد يمرّ لأنه لا يحوي أمر نشر).

### ما نُفِّذ من التوصيات

- **#217 يحلّ تقسيم #135** — الأربع الآمنة + `bun.lock` (أول PR تبعيات يحمل قفلًا فعلًا).
  #135 يبقى مفتوحًا لترقية TypeScript وحدها، وعليه تعليق يشرح لماذا.
- **#182 حُدِّث على main** — التدقيق صار أخضر. وأثناء الدمج **اكتُشف عيب في الـPR نفسه**:
  الاقتباس كان مُدرَجًا **داخل جدول الأدوار** بين صفَّين، والاقتباس يُنهي الجدول — فكانت
  أدوار `salesperson`/`viewer`/`ceo` ستسقط من الجدول عند العرض. نُقل تحت الجدول.
  تعارض `DECISIONS.md` حُلّ بالإبقاء على الطرفين، وD12 وُضع بترتيبه الزمني.
- **#183 عليه تعليق مفصَّل** بنتيجة الفحص (30 خطأ، جدول لكل قفزة وما تكسره) واقتراح تقسيمه.

### المتبقّي — خارج المستودع أو يحتاج قرارًا

1. **الـworkflow الجديد يحتاج إمّا PAT كـsecret، أو إغلاق/إعادة فتح أي PR من dependabot
   يدويًا** — الدفع بـ`GITHUB_TOKEN` لا يُعيد تشغيل CI. **اختبره على أول PR dependabot قادم**
   (الاثنين 05:00 بتوقيت الرياض) قبل الاعتماد عليه.
2. **تفعيل Preview URLs في Cloudflare** — بدونه يبقى الإنتاج يُنشر بلا فحص canary.
3. **#183:** قرار — تقسيمه إلى أربع ترحيلات، أو إغلاقه. لا شيء فيه أمني عاجل.
   **#135** يبقى مفتوحًا لترقية TypeScript وحدها حتى يدعم typescript-eslint الإصدار 7.
4. **البند الأعلى أثرًا في الـbacklog:** 403 تأكيدًا في 55 ملف اختبار تفحص نص المصدر لا
   السلوك. هذا ما سمح لخطأ #215 بالعيش تحت 1694 اختبارًا أخضر.

---

## 🔎 تدقيق شامل + إصلاح عنقود الـdrilldown — `main` (غير مُلتزَم) — 2026-08-25

**الطلب:** فحص الريبو كاملًا وتحليله وإصلاح ما يُوجد. البوابات الأربع كانت **خضراء
أصلًا** عند البدء (typecheck نظيف · 0 أخطاء lint · 1694 اختبارًا · build) — لذا لم
تكن المشاكل سطحية.

### ⚠️ أهم استنتاج — ولماذا مرّت 1694 اختبارًا فوق خطأ حقيقي

اختبار العقد في `phase-5-ui-wiring.contract.test.ts` كان يفحص **نص المصدر**:

```
expect(s).toContain("routeSearch.owner");
```

السلسلة موجودة فعلًا — **داخل `useMemo` لا يذكرها في مصفوفة اعتمادياته**. الـgrep
لا يستطيع رؤية مصفوفة اعتماديات، فمرّ الاختبار طوال الوقت بينما السلوك مكسور.

**والنمط منهجي لا استثنائي: 55 من 98 ملف اختبار، و403 تأكيدًا، تفحص نص المصدر لا
السلوك.** هذا هو السبب الجذري الذي يستحق قرارًا مستقلًا — لا العيوب الخمسة نفسها.
استبدلت التأكيدين المعنيَّين بـ12 اختبار سلوك على صفوف حقيقية.

### العيوب الخمسة (كلها في عنقود واحد: «كل رقم يشرح نفسه» كان نصف موصول)

1. **الفلاتر القادمة من الرابط تُتجاهَل** — `opportunities.index.tsx` يقرأ
   `owner`/`from`/`to` داخل الـmemo واعتمادياته `[data, search, stage, tier, sort]`.
   عمليًا: تفتح خط أنابيب مندوب من اللوحة ثم مندوبًا آخر بنفس المرحلة → **ترى صفقات
   الأول تحت رابط الثاني**. إسناد ملكية خاطئ في نظام مبيعات.
2. **لا مخرج من الفلترة** — «مسح الفلاتر» يمسح `q/stage/tier` فقط، فيبقى المندوب
   والفترة مطبَّقين والقائمة فارغة بلا سبيل للخروج.
3. **الفلترة غير مرئية** — `describeFilters` و`hasActiveFilters` مستورَدتان ولم
   تُستدعَيا قط. `@typescript-eslint/no-unused-vars: "off"` هو ما أخفى ذلك.
4. **رابط ميت** — بلاطة «نظرة خط المبيعات» في `my-workspace.tsx` تشير إلى
   `/pipeline-overview`، **وهو مسار لم يوجد قط**. الوحيد من الخمسة الذي **كان حيًّا
   فعلًا** — منذ PR #68 (`d93fab6`). الثلاثة الأولى من commit Phase 5 غير المنشور.
5. **إفصاح جودة بيانات محذوف** — `inferredCount` في `command-center.tsx` يُحسب كل
   render ولا يُعرض، رغم أن تعليقه يقول حرفيًا إنه «يُظهَر بدل أن يُدمج صامتًا».

### الأسباب الجذرية — عولجت لا أعراضها

- **`to: string` + `to={to as any}`** هو ما سمح لمسار غير موجود بالمرور من البناء.
  صار `LinkProps["to"]` في `StageDashLink` **وفي القائمة الجانبية** (`AppShell`) —
  وهي المكان الوحيد الذي يمكن أن يمرّ فيه رابط ميت في التنقّل الرئيسي.
  **تحقّقت أن الحارس يعمل:** أعدت المسار المكسور مؤقتًا فرفضه المُصرِّف (TS2322).
- **`validateSearch` كان يُعلن `owner?/from?/to?` على المخرَج** ليُبقي روابط تمرّر
  أربعة حقول تعمل — وهذا ما دفع الصفحة إلى حراسات `routeSearch.owner && ...`
  وسمح لها بالانحراف. صار `SearchSchemaInput` يفصل نوع الإدخال عن المخرَج.

### ⚠️ قرار: تراجعت عن تنظيف الكود الميت آليًا

`tsc --noUnusedLocals` يكشف **~62 تعريفًا ميتًا** (منها استعلاما شبكة `ws-recs`
و`ws-rfqs` **تُنفَّذان ولا تُعرض نتائجهما** — رحلتان مهدرتان لكل فتح صفحة).
جرّبت الحذف الآلي فكسر ملفين: حذف `t` من عبارة تُفكِّك `lang` المستخدَم.
**تراجعت بالكامل** — عبارات التفكيك تخلط المستخدَم بغير المستخدَم، والتنظيف
التجميلي لا يستحق مخاطرة الصحّة. يحتاج مراجعة يدوية، وهو بند backlog لا هدف جلسة.

### ما رُصد ولم يُصلَح (مقصود)

- **`applySearch` كود ميت إنتاجيًا** — تستخدمه اختباراته فقط، والصفحة تعيد تنفيذ
  المنطق. **لم أدمجهما عمدًا:** دلالتاهما تختلفان في الصفوف بلا تاريخ (`applySearch`
  تستبعدها، الصفحة تُبقيها لأن المراحل اللقطية يجب ألا تُضيَّق بفترة). الدمج كان
  سيغيّر السلوك.
- `error-ingest` نقطة عامة تكتب `browser`/`extra` كـJSON **بلا سقف حجم**.
- `config.toml` يصرّح `verify_jwt` لـ`sales-os-api` وحدها (البقية على الافتراضي).
- 28 جدولًا ما زالت قراءتها `is_active_user()` — قرار مُعلَن في
  `20260906100000_hotfix_open_table_reads.sql`، لا سهو.

### الوضع الأمني — سليم فعلًا

لا أسرار مسرَّبة · `.env.local` مُتجاهَل · مفاتيح الخدمة خلف حلّال واحد
(`service-key-resolver`) · كل الدوال تمرّ بـ`resolveCaller` · RLS خضعت لمسح ممنهج
موثّق (الخمسة بـ`USING (true)` أُغلقت). **لم أشغّل** اختبارات القاعدة ولا Playwright:
الأولى تحتاج Docker وستاك Supabase آخر يشغل المنافذ.

### التحقّق

`bun run verify` أخضر بالكامل: typecheck نظيف · 0 أخطاء lint (التحذيرات 116 → 115،
اختفى تحذير `exhaustive-deps` الحقيقي) · **1707/1707 اختبارًا** · build ينجح.

### الخطوة التالية

التغييرات في working tree على `main` مباشرة. **افتح فرعًا والتزم** قبل أي عمل آخر.

---

## 📄 Phase 6 — سجل المستندات / الصور / الموقع — فرع `feat/phase-6-documents` — 2026-08-22

**الفكرة كلها:** migration 109 وصف نفسه بأنه *staging* وقال حرفيًا إن Phase 6
ستستبدل الاعتماد على الدور بقراءة من السجل. هذا هو ذلك الاستبدال.

**`documents` + `document_links`:** الملف الواحد يُخزَّن مرة ويرتبط بعدة سجلات
(نفس الـPDF هو مستند الـRFQ ودليل الفرصة وسجل المشروع). يُحفظ bucket/path ·
الاسم الأصلي · MIME · الحجم · checksum (sha256، **يُترك NULL إن تعذّر** لا
يُختلق) · النوع · العنوان/الملاحظات · من رفع ومتى · من حذف ومتى · `superseded_by`.
**لا signed URL في أي عمود**، والرابط يُصنع عند الضغط (D25).

**⚠️ أهم قرار معماري — ولماذا لم أشتقّ الصلاحية من RLS الكيان:**
الحل «الأنيق» هو دالة SECURITY INVOKER تدع سياسة كل جدول تقرّر. وهو **خطأ هنا**،
وقِسته على الإنتاج: `projects` و`inbox_items` سياستهما `is_active_user()` فقط،
و`contracts` سياستها **`true`**، و`can_view_all_sales_data()` تضم `viewer`
و`system_admin`. الاشتقاق من تلك السياسات كان سيسلّم `viewer` كل عقد وكل BOQ —
عين التوسيع الذي رفضه D24. فالصيغة **اقتران**: مصلحة شخصية في السجل، أو دور
مستندات (قائمة D24 الضيقة) مع وجود السجل. صريحة، ومثبَّتة سلوكيًا ([[D26]]).

**ثغرات أغلقتها الاختبارات العدائية:** ربط مستند لا تقرأه بفرصة تملكها كان سيصير
بدائية قراءة للـbucket كله → سياسة INSERT تشترط **قراءة الطرفين**. وتغيير
`storage_path` لصف تملكه كان سيعيد توجيهه لملف غيرك → **trigger** يجمّد المسار
والـprovenance والـchecksum.

**لا حذف فيزيائي إطلاقًا:** لا سياسة DELETE على أيٍّ من الجدولين. الحذف الناعم
يوقف تقديم البايتات (`storage_object_readable` تشترط `deleted_at IS NULL`)
ويُبقي الصف والكائن والتاريخ.

**Backfill:** يعيد استخدام نتائج migration 110 ولا يشتقّ شيئًا من جديد. نفس
الرفض: لا Drive، لا بريد إلكتروني، لا مسار بلا كائن. الكائن اليتيم **يُسجَّل
بلا ربط ولا يُحذف**. متوقَّع على الإنتاج: **3 مستندات · 2 روابط · 1 يتيم**،
و**لا أحد يفقد وصولًا**.

**الصور ليست نظامًا منفصلًا** — مستند نوعه صورة، نفس الجدول ونفس السياسة، يُعرض
كمعرض بدل صف. **الموقع:** `projects.site_latitude/longitude/site_address` +
`documents.captured_lat/lon` فقط — الصورة لها نقطة التقاط تخصّها بخلاف نقطة
المشروع. لا PostGIS ولا geocoding ولا مزوّد خرائط ([[D27]]).

**Timeline:** فئة `documents` جديدة فوق نفس الـread projection — لا event store.

**🔧 عطل في الهارنس اكتشفته أثناء قياس الأداء:** `rls_tester` لم يكن عضوًا في
`authenticated`، ومعظم سياسات هذا المخطط `TO authenticated`. فالمختبِر لا يطابق
أي سياسة ويرى **صفر صفوف** — أي فحص عزل مثل «أ لا يرى فرصة ب» كان ينجح للسبب
الخاطئ **وسيظل ينجح لو حُذفت السياسة**. ظهر حين أعادت `opportunities` صفر صفوف
لمالكها نفسه. أُضيف `GRANT authenticated TO rls_tester`.

**تحقّق:** 1297 اختبارًا · **113/113 migrations replay** · **142/142 سلوكية**
(منها 16 أمنية عدائية و30 دورة حياة/backfill) · typecheck نظيف · 0 lint errors ·
build ناجح · خطط الاستعلام مقيسة على 400 مستند (الفهرس الجزئي مُستخدَم، 0.05ms).

**⚠️ `types.ts` مُرقَّع يدويًا** لأن 111–113 غير مطبَّقة remote — الكتل مأخوذة
حرفيًا من توليد محلي ومعلَّمة بـ`HAND-SPLICED`. **بعد التطبيق: أعِد التوليد
عاديًا، واحذف العلامة، وأعِد إلحاق الكتلة اليدوية في النهاية.**

**لم يُنفَّذ عمدًا:** لا AI ولا OCR ولا تصنيف (Phase 7+). لا File Manager منفصل.

---

## 🔐 SECURITY HOTFIX — عزل الوصول إلى المرفقات — PR #196 مدموج ومنشور — 2026-08-21

**عطبان مستقلان في المرفقات، وكلاهما كان حيًّا على الإنتاج.**

**الأول — كل مستخدم مسجَّل كان يقرأ كل مرفق.** سياسة التخزين كانت `bucket_id = 'attachments'`
وحدها بلا أي شرط آخر، فأي حساب — بما فيه `viewer` — يقرأ أي BOQ أو عقد أو دليل مرفوع على
فرصة مندوب آخر. استُبدلت بـ owner / role / linked-entity: تقرأ الملف إن رفعته أنت، أو
كان دورك من أدوار التعامل مع المستندات، أو كنت ترى أصلًا الفرصة أو المشروع المرتبط به.
المسارات التي لا تُفهم **تفشل مغلقة**.

**`can_read_attachments()` ليست `can_view_all_sales_data()` عن قصد** — الأخيرة تضم
`system_admin` و`viewer`. إدارة النظام ليست سببًا لقراءة مستندات تجارية ([[D24]]).
مُثبت حيًّا: `system_admin` بالدور وحده = 0.

**الثاني — الرفع كان يخزّن رابطًا ينتهي بدل المسار.** `uploadAttachment()` كانت تُرجع
signed URL عمرها 7 أيام، و**ثلاثة من أربعة مواضع استدعاء** تكتب ذلك الرابط في عمود
أعمال. الرابط يموت بعد أسبوع فيصير الملف غير قابل للفتح — **بصمت**، لأن السجل ما زال
يحمل رابطًا يبدو سليمًا. صفّان في الإنتاج كانا يحملان واحدًا، وأحدهما مؤكَّد ميت (HTTP 400).

**⚠️ الدرس الأهم في هذه الجلسة:** تخزين المسار **لا ينفع وحده**. خمسة مواضع قراءة كانت
تضع العمود مباشرة في `href`؛ مع المسارات تصير روابط ميتة، و**الأدلة المرفوعة حديثًا
كانت ستظهر بلا رابط إطلاقًا** لأن `source_url` صار `null`. لو شُحن نصف الإصلاح لكسر
المرفقات بدل إصلاحها. كلها تمرّ الآن عبر `AttachmentLink` الذي يوقّع **عند الضغط** لا عند
العرض ([[D25]]).

**`resolveAttachmentUrl` تعرف أربعة أشكال:** مسار · رابط تخزيننا (تستخرج المسار وتعيد
التوقيع، وهذا ما يُحيي الروابط الميتة دون تعديل القيمة المخزَّنة) · رابط خارجي (يُعاد كما
هو — رابط Drive ليس مستندًا داخليًا) · قيمة ليست مرجعًا أصلًا (الإنتاج يحمل
`no-reply@raseedinvest.com` في أحد `evidence_url`).

**`upsert: false`** بعد أن كانت `true` — اسم ملف متصادم كان يمسح السابق بلا إشعار.
مُثبت على الإنتاج: رفع ثانٍ لنفس المسار = **409 Duplicate**. الـTTL نزل من 7 أيام إلى
10 دقائق.

**الاسترجاع (migration 110):** يُسترجع المسار فقط إذا استُخرج بلا تخمين **و** وُجد كائن
بهذا الاسم بالضبط. كل ما عداه يذهب إلى `public.document_backfill_report` بسبب مكتوب،
ويُترك كما هو. على الإنتاج: **2 مسترجَع · 2 رابط خارجي · 1 ليس مرجعًا · 1 كائن يتيم**
(يُبلَّغ عنه ولا يُحذف). backfill ساذج كان سيكتب بريدًا إلكترونيًا في عمود مسار تخزين.
الأعمدة القديمة **لم تُعدَّل ولا تُفرَّغ** — التراجع بإسقاط عمودين.

**تحقّق:** 1273 اختبارًا · 110/110 إعادة تشغيل migrations · 95/95 سلوكية · RLS مُثبت
حيًّا على الإنتاج بمعاملة تُلغى (8 حالات: صاحب/غير صاحب/viewer/system_admin/تجاري/مالي/
anon/مسارات مشوّهة) · اختبار رفع معزول مع تنظيف كامل (leftovers = 0) · idempotency
ثلاث مرات = `(2,3)` ثابتة.

**⚠️ لم يُختبر عبر جلسة متصفح مسجَّلة الدخول.** `playwright-smoke` أخضر لكن
**2 passed / 105 skipped** — لا يزال لا يوجد fixture credentials تتجاوز MFA. هذا قيد
قائم منذ عدة جلسات وليس خاصًّا بهذا الإصلاح.

---

## ⚙️ Phase 3 — تنفيذ JIH/المناقصات/الفرص — فرع `feat/phase-3-execution` (لم يُدمج) — 2026-08-18
**أهم ما وجدته عطل حيّ لا ميزة ناقصة:** خريطة انتقالات المبيعات في الخادم كانت تنقصها `jih_bafo` و`contract_signed` بينما العميل يعرضهما — فمرحلتان من دورة الحياة الكنسية تعطيان **409 عند الضغط**. و**نفس العطل** سبق اكتشافه في خرائط المناقصات وله اختبار يقارن النسختين؛ خريطتا المبيعات لم تنالا الحراسة. أُصلح وأُضيف الحارس ([[D19]]).

**البقية:** `tender_subtype` على المناقصات (كان يُفقد بعد الاستقبال) · المقاول الفائز بتاريخه ودليله · رابط عكسي `source_tender_id` + **فهرس فريد جزئي** يمنع تحويل المناقصة مرتين · `commercial_handoff_status` بتسع حالات مستقلة عن المرحلة (المبيعات تحرّك ثلاثاً) · فصل احتمالية الذكاء عن تقدير الإنسان ([[D20]]).

**لم أُعِد بناء بوابات المراحل الحساسة** — كانت مفروضة على الخادم أصلاً في `validateSalesStage`؛ تحققت منها بالاختبارات فقط.

**تحقّق:** 880 اختباراً (+59) · الـmigration مختبَرة سلوكياً على تسع حالات (رابط عكسي، حمل النوع الفرعي، رفض التكرار، الفهرس الجزئي، قيود الحالات، مدى الاحتمالية، وعدم مساس التقدير البشري بدرجة الذكاء) · **غير مطبَّقة remote**.

**⚠️ `types.ts` مُعدَّل يدوياً مجدداً** لأعمدة Phase 3 — أعِد توليده بعد التطبيق، **وأعِد إلحاق كتلة الأنواع المكتوبة يدوياً في نهايته** (ضاعت مرتين حتى الآن، و`typecheck` هو ما كشفها في المرتين).

---

## 🚪 Phase 2 — استقبال المبيعات + بوابة مراجعة الفرص — فرع `feat/phase-2-intake-and-opportunity-review` (لم يُدمج) — 2026-08-18
تنفيذ Phase 2 من PRD 2026-08-12. **لا merge ولا deploy ولا migration remote.**

**التغيير الجوهري:** حفظ نموذج الاستقبال **لم يعد يحوّل**. كان يستدعي التحويل لحظة الحفظ ([[D10]]/[[D11]]) فلا شيء يُراجَع قبل دخول الأنبوب. الآن يقف عند `pending_review`، و**نفس دوال التحويل** تعمل عند الاعتماد ([[D17]]). لم يُعَد بناء شيء.

**البوابة:** أربعة قرارات (اعتماد/طلب معلومات/مراقبة/رفض) · مدير المبيعات **أو** التطوير، أيٌّ منهما وحده · `system_admin` وحده لا يعتمد — مفروض في القاعدة عبر `protect_intake_review` لا في الواجهة.

**⚠️ عيب اكتشفه الاختبار السلوكي قبل الالتزام:** بوابة الصلاحية كانت تسبق استثناء إعادة الإرسال، فما كان المندوب يستطيع إعادة إرسال طلبه بعد أن طُلبت منه معلومات — كان يحتاج مديرًا ليفعلها عنه. أُعيد ترتيب الشرطين. **اختبار على Postgres مؤقت في Docker هو ما كشفه، لا typecheck ولا lint ولا القراءة.**

**قرار مهم ([[D18]]):** نقص البيانات واقتراح النوع بقواعد حتمية لا بنموذج — «هل وصل الـBOQ؟» حقيقة على السجل، والنموذج يجعلها أبطأ وغير قابلة للاختبار.

**ما لم يُنفَّذ من §14 عمدًا:** استخراج الحقول من PDF/Excel، واستخراج الموعد من نص حر، وملاحظة التأهيل النصية. كلها تحتاج وكيلًا جديدًا في `AGENT_REGISTRY` **ونشر Edge Function** — والنشر محظور في هذه المرحلة. بناء وكيل غير قابل للنشر كان سينتج نصف شيء.

**تحقّق:** 821 اختبارًا (+44) · typecheck و lint و build خضراء · الـmigration additive ومختبَرة سلوكيًا (9 حالات) على Postgres مؤقت بلا منافذ منشورة.

**⚠️ `src/integrations/supabase/types.ts` عُدِّل يدويًا** لأعمدة Phase 2 — الملف مولَّد، والـmigration غير مطبَّقة remote فلا يستطيع `gen types` رؤيتها. **أعِد توليده بعد التطبيق واحذف التعليق التحذيري.**

---

## 🧭 Phase 1 — تنظيف بنية المبيعات + المرحلة الكنسية + حوكمة المسؤول — فرع `feat/phase-1-sales-ia-and-governance` (لم يُدمج) — 2026-08-12
تنفيذ Phase 1 من PRD 2026-08-12 بعد Phase 0. **لا merge ولا deploy ولا migration remote.**

**التنقّل:** Sales = أربع وجهات (Inbox · Opportunities · Tenders · Awarded Projects) ومجموعة Home جديدة. خرجت `quotations`/`follow-ups`/`targets`/`award-queue`/`tender-conversion` من التنقّل **مع بقاء مساراتها وبياناتها**، وتبقى في ⌘K (وهو ما جعل إصلاح البحث في 2026-08-10 شرطًا مسبقًا عمليًا لهذه الخطوة). `ai-agents`/`agent-activity` صارتا AI Configuration/AI Audit تحت Admin. حُذف `IntakeHubTabs` نهائيًا.

**المرحلة الكنسية:** `my-workspace` كان آخر سطح يقرّر من `stage` القديم — أربعة فلاتر. **القرار التقني المهم:** لم تُستبدل باستعلام `sales_stage` على الخادم، لأن العمود nullable والصفوف القديمة تحمل القيمة القديمة فقط؛ استبدال ساذج كان سيُسقط صفوف won/lost صامتًا. الفلترة تمرّ عبر `resolveCanonicalStage` في العميل، والاستعلامات محدودة بـ`owner_id`. `stage` و`pipeline_step` باقيان deprecated بنص صريح في `stage-canonical.ts`.

**الحوكمة (P0، [[D15]]):** `system_admin` أُزيل من الخطوات الأربع لـBAFO ومن `canEditTotalValue`، في `roles.ts` **وفي القاعدة**. الـmigration `20260812100000` additive بالكامل (`CREATE OR REPLACE` فقط) و**لم تُطبَّق remote**. اختُبرت سلوكيًا على Postgres مؤقت في Docker بلا منافذ منشورة (لم يُمس ستاك Nalecce-Event): admin وحده **مرفوض** في الخطوات 1 و2 و4 برسائل صريحة · bd_manager ينجح · **admin+finance ينجح ويُسجَّل باسمه** · `can_edit_total_value` = f/t/t.

**⚠️ عيب أدخلته وأصلحته قبل الالتزام:** مُحدِّد `useRouterState` كان يعيد `Map` جديدة كل نداء — بلا هوية ثابتة، وهو سبب معروف لحلقة إعادة تصيير. صار يعيد قيمة أوليّة (`stage` كنص). يستحق التسجيل لأن `typecheck` و`lint` والاختبارات كلها كانت خضراء وهو موجود.

**الاختبارات 731 → 777.** أُعيدت صياغة خمسة كانت تثبّت السلوك القديم (أربعة تؤكّد مرور `system_admin` في BAFO، وواحد يشترط `/quotations` في الشريط الجانبي) — نفس درس [[D14]] وقع مرتين في أسبوع. أُضيف اختبار خاصية: لا مجموعة أدوار من `system_admin` وحده تجتاز أي بوابة، وإضافته فوق دور تجاري لا تغيّر شيئًا.

**⚠️ لم يكتمل:** التحقق البصري في المتصفح للصفحات المحمية. أداة المتصفح كانت تسقط إلى `about:blank` بعد كل تحويل، واستهلكت أربعة رموز مصادقة بلا نتيجة. **التنقّل الجديد وRTL لم يُريا بالعين بعد** — مُغطّيان باختبارات عقد فقط. يجب فحصهما قبل الدمج.

---

## 🚨 نشر + إصلاح عاجل لـCSP — PR #184 و#185 (مدموجان ومنشوران) — 2026-08-10
دُمج فحص QA (#184) ونُشر تلقائيًا على Cloudflare (`4a6d03e`). **التحقق بعد النشر كشف انحدارًا فوريًا:** CSP المفروضة حديثًا حجبت `static.cloudflareinsights.com/beacon.min.js`.

**لماذا لم يُكتشف قبل النشر:** Cloudflare تحقن beacon تحليلات الويب **عند الحافة، بعد** أن يُرجع الـWorker الاستجابة. ليس تبعية للتطبيق، ولا يظهر في المصدر، ولا يُحمَّل في التطوير المحلي ولا في CI — فلا يمكن لأي اختبار سابق للنشر أن يراه. **التطبيق ظل يعمل بالكامل وتوقفت التحليلات وحدها**، وهو انحدار صامت لا يكشفه إلا فتح الموقع المنشور وقراءة الكونسول.

**الإصلاح (#185، `fcbc8dd`):** إدخالان لازمان معًا — `script-src` لـ`static.cloudflareinsights.com` (مصدر السكربت) و`connect-src` لـ`cloudflareinsights.com` (نقطة إرسال RUM). اختبار العقد يثبّت الاثنين مع تعليق يشرح تعذّر اكتشافهما محليًا.

**التحقق النهائي على الإنتاج:** صفر حجب CSP · صفر أخطاء كونسول · الـbeacon يُحمَّل فعلًا (`performance.getEntriesByType('resource')`) · رسالة الخطأ بالعربية والتنبيه يسارًا · حراسة المسارات سليمة (`/command-center`, `/boq`, `/rfq-jih` ← `/auth?next=`).

**قاعدة للمستقبل:** عند فرض CSP لأول مرة، افحص الإنتاج مباشرة بعد النشر. أي مورد تحقنه منصة الاستضافة عند الحافة غير مرئي لكل ما يسبقه.

---

## 🔎 فحص QA حي شامل + إصلاح ثمانية عيوب — فرع `fix/qa-findings-2026-08-10` (لم يُدمج) — 2026-08-10
فحص متصفح لكل المسارات (26 مسارًا محميًا + 6 عامة + 3 صفحات تفاصيل) بحساب `system_admin` على قاعدة الإنتاج، **قراءة فقط بلا أي كتابة**، ثم إصلاح كل ما ظهر.

**العيب الأخطر — البحث الشامل (⌘K) لا يعيد الفرص ولا المشاريع ولا جهات الاتصال.** الجذر ليس في الاستعلام: الخادم كان يجد النتائج. النافذة تمرّر `value={`result-${uuid}`}` لكل عنصر، و`cmdk` تفلتر محليًا بمطابقة النص المكتوب مع تلك القيمة — والـUUID لا يحوي إلا أحرف hex. لذلك `acc` طابقت بالمصادفة (كل حروفها hex) بينما `MURABBA` و`Janadriya` و`ajwad` لم تطابق. **ونفس الجذر أنتج عيبًا ثانيًا:** شرط رسالة "لا نتائج" كان `results.length === 0`، والنتائج موجودة لكن مخفية — فلا نتائج ولا رسالة، نافذة فارغة تمامًا. أُطفئ فلتر `cmdk`، ونُقل المنطق إلى `src/lib/command-search.ts` ليُختبر وحدويًا، وأُضيفت جهات الاتصال (برابط عميق `‎/contacts?q=` لأنها بلا صفحة تفاصيل).

**الشاشة البيضاء على `/boq` و`/rfq-jih`.** المساران متقاعدان ويحوّلان إلى تبويبات `/quotations`. الفحص عزل الفرق: `‎/quotations?tab=boq` مباشرةً يعمل، والتحويل هو ما ينكسر. السبب أن `throw redirect` من `beforeLoad` تحت `_authenticated` (وهو `ssr: false`) يحدث أثناء الـhydration فيترك شجرة Suspense غير محلولة. الحل: التحويل من المكوّن عبر `<Navigate>` — النمط المستخدم أصلًا في `src/routes/index.tsx` **للسبب نفسه وموثَّق بتعليق فيه**. التبويب داخل التطبيق لا يمرّ بهذا المسار، لذلك بقي مخفيًا عن كل الاختبارات والاستخدام اليومي؛ يصيب فقط من يفتح رابطًا محفوظًا.

**⚠️ اختبار كان يحرس العيب.** `phase2-page-consolidation.contract.test.ts` يؤكّد حرفيًا `beforeLoad: () => { throw redirect(...) }` — أي أنه يثبّت الآلية المعطوبة ويُفشل إصلاحها. أُعيدت صياغته ليؤكّد السلوك (التحويل يصل للتبويب الصحيح) وسُجّل القرار في [[D14]]. **درس: اختبار العقد يثبّت العقد لا التنفيذ.**

**الباقي:** رسائل أخطاء المصادقة صارت ثنائية اللغة عبر `src/lib/auth-error-messages.ts` (4 شاشات، ولا تسرّب نص المزوّد الخام للأخطاء غير المعروفة) · ~60 مفتاح ترجمة لـ`agent-activity`/`ai-agents`/`data-import` (المقياس على الأولى: 196 لاتينية/97 عربية ← 140/182، والمتبقي بيانات لا واجهة) · **CSP صارت مفروضة** بعد اكتشاف أنها كانت `Report-Only` **وبلا `report-uri`** أي بلا أثر إطلاقًا ([[D13]]) · نص فراغ خاص بسجل واحد بدل نص القائمة · التنبيهات تتبع الاتجاه فلا تغطي الشعار.

**سُحبت ملاحظتان بعد التحقق:** خطأ hydration الظاهر على كل صفحة محليًا سببه سمات `data-tsd-source` من إضافة التطوير — الإنتاج يسجّل **صفر** أخطاء كونسول · و"تبويبات عروض الأسعار غير قابلة للحفظ كرابط" كانت خطأ قياس مني: قرأت `location.pathname` دون `location.search`، والتبويبات تحدّث `?tab=` فعلًا.

**تحقّق:** `typecheck` نظيف · `lint` 0 أخطاء · `bun test` **731/731** (+36) · `build` ناجح · تحقّق حي بالمتصفح من كل إصلاح (البحث على مصفوفة الاستعلامات الأصلية، `/boq` و`/rfq-jih` تصيّران 941 و1438 حرفًا بصفر أخطاء، التنبيه العربي يسارًا والإنجليزي يمينًا) · **لا migrations ولا Edge Functions ولا نشر** · الفرع لم يُدمج وينتظر مراجعتك.

---

## 🧪 فحص متصفح حي لتدفق الإدخال الموحَّد (/qa) — PR #175 (مدموج ومنشور) — 2026-08-05
أول فحص متصفح فعلي بعد أربعة PRs من تغيير السلوك. **بيئة محلية كاملة**: أُوقفت حاويات مشروع "mo" بإذن المستخدم (وأُعيدت لاحقًا مطابقةً سطرًا بسطر للقطة أُخذت مسبقًا — 11 تعمل و`edge_runtime` متوقفة)، ثم `supabase start` + خادم التطوير + حساب `salesperson` محلي.

**ما نجح (التوجيه كله سليم):** `jih`+اسم ← فرصة عند `rfq_received` وRFQ **مربوط** وشركة وجهة اتصال ومتابعة ونشاط، والانتقال لصفحة الفرصة · `tender`+اسم ← مناقصة عند `tender_identified` **بلا فرصة** (§3/§27) والانتقال للوحة · بلا نوع/اسم ← يبقى `unclassified` بالاستقبال · حقل الدليل يقبل رابطًا ملصوقًا · **لا مشروع إنتاج يُنشأ عند الإدخال**. شكوى فيصل انتهت فعليًا.

**🔴 لكن ثلاثة حقول تعرض `—` على الصفحة نفسها — وكل فحوص قاعدة البيانات نجحت:**
1. **`rfqs.classification` لا يُضبط إطلاقًا** — حقل "JIH أو Tender" بصفحة الفرصة يقرأ هذا العمود، فأهم قرار بالنظام لا يظهر على السجل الناتج. `createRfq` كانت تقبل المعطى أصلًا؛ `createRfqWithOpportunity` لم تمرره.
2. **لوحة Client Details فارغة** — جهة الاتصال تُنشأ وتُربط بالـRFQ (`rfqs.contact_id`)، لكن اللوحة تقرأ جدول **`stakeholders`** لا `contacts`، ولا شيء يكتب صف stakeholder. الاسم والرقم والإيميل كلها `—` والبيانات على بُعد جدول واحد.
3. **`supabase/seed.sql` يضبط `stage` بلا `sales_stage`** — الفرص الست التجريبية تصير NULL وغير مرئية لكل لوحات JIH. **نفس فئة الخلل التي عالجها [[D6]]** — أُصلح كود التطبيق وفات هذا الملف. (بيانات تجريبية فقط، لا تُشغَّل على الإنتاج.)

**تحقّق بعد الإصلاح** بإعادة التدفق بالمتصفح: `—` صارت **Ahmed Verify** · **0555123456** · **JIH · RFQ-2026-0003**. تعديل الـseed تُحقِّق بتشغيل الـINSERT داخل معاملة مُتراجَع عنها (6 صفوف، كلها تحمل `sales_stage`).

**⚠️ الدرس المنهجي — لماذا فات كل هذا:** شُحنت PRs #169–#172 على `typecheck` نظيف و**672 اختبارًا ناجحًا** وCI أخضر بالكامل، وكلها كانت عمياء عن الثلاثة. السبب أن كل واحد منها **رابط لم يُوصل، لا قيمة خاطئة**: السجلات موجودة وصحيحة كل على حدة، لكنها غير موصولة بما تقرأه الصفحة. اختبار يقول "جهة الاتصال أُنشئت" ينجح. لا يكتشفها إلا فتح الصفحة. **فحص المتصفح يسبق الشحن لا يتبعه** — خصوصًا لتغييرات الواجهة.

**تحقّق:** `typecheck` نظيف · `lint` 0 أخطاء · `bun test src` **676/676** (+4، منها اختبار يثبّت ارتباط لوحة Client Details بجدول `stakeholders` حتى لا ينفصلا) · `build` ناجح · **لا migrations ولا Edge Functions** · Cloudflare Worker نُشر من `9e87b46`، الإنتاج HTTP 200.

---

## 🧹 حذف بيانات UAT من الإنتاج — 2026-08-05 (تنفيذ مباشر بموافقة صريحة)
تعديل بيانات على الإنتاج، بموافقة المستخدم. **تقييم أثر كامل (قراءة فقط) قبل أي حذف.**

**المحذوف (17 سجلًا):** 3 فرص `[UAT-DEMO-SALES-ACTION-QUEUE]` (+ ما تتالى عنها: عرض سعر، 3 متابعات، 3 اعتمادات، 3 أنشطة، عنصرا milestone، مناقشتان) · RFQ · مناقصة · مشروع · شركة · جهة اتصال — كلها موسومة بـ`UAT-DEMO`. تحقَّقت قبل الحذف أن **صفر** سجلات حقيقية تشير إليها.

**⚠️ لم تُحذف حسابات `PW *` — وهذا مقصود.** اكتشفت أثناء التقييم أنها **ليست بيانات مهملة بل بنية تحتية حيّة للـCI**: عشرة حسابات fixtures لاختبارات Playwright، موثَّقة في `docs/playwright-test-setup.md`، ومربوطة عبر GitHub Secrets (`TEST_*_EMAIL`) بوظيفة `playwright-smoke` في `.github/workflows/ci.yml` — التي تعمل على **كل PR** (وكانت خضراء على كل PRs اليوم). تُستخدم فعليًا في `tests/e2e/{auth-guards,data-import,follow-ups-actions}.e2e.ts` و`tests/e2e/fixtures/roles.ts`. حذفها يكسر CI فورًا على كل PR لاحق. **تصحيح لتقريري السابق:** وصفتها بـ"حسابات اختبار" وأدرجت حذفها كقرار معلَّق دون التحقق من كونها مستخدَمة — كان ذلك ناقصًا.

**درسٌ من التنفيذ — جدولان لا يتتاليان:** `opportunity_flags` و`stage_transition_history` يستخدمان أعمدة polymorphic (`linked_record_type`/`record_id`) **بلا قيد FK**، فلم يُحذف شيء منهما تلقائيًا. بقي **11 صفًا يتيمًا** (10 flags + 1 transition) تشير إلى فرص محذوفة — كانت ستظهر كبنود عمل على سجلات غير موجودة. نُظِّفت في معاملة ثانية، وتُحقِّق أن الأيتام = صفر.

**سلامة سجل التدقيق:** `audit_log.actor_id` قاعدته `SET NULL` (لا CASCADE) و`entity_id` ليس FK إطلاقًا — فالـ179 صفًا في `audit_log` **بقيت كاملة**، بما فيها سجلات إنشاء وحذف السجلات المحذوفة.

**فحص FK — ملاحظة منهجية:** استعلام `information_schema` أعاد صفرًا كاذبًا (لا صفوف)؛ اكتشفته بفحص عقلانية وأعدته عبر `pg_catalog`، فظهرت الحقيقة: 26 CASCADE · 86 SET NULL · **7 NO ACTION حاجبة** (6 أعمدة في `bafo_requests` + `import_split_proposals.reviewed_by`، كلها → `auth.users`). لا يشير أي منها لحساب `PW`، فلم تكن حاجبة فعليًا. **استخدم `pg_catalog` لا `information_schema` لفحص قيود هذا المشروع.**

**الحالة بعد الحذف:** فرصة واحدة · 5 RFQ · صفر مناقصات · 151 شركة · 30 جهة اتصال · 36 مشروعًا · 13 حسابًا · 8 flags · 179 صف تدقيق.

**🔎 ملاحظة ميدانية مهمة:** النظام قيد الاستخدام فعليًا اليوم — أُنشئت 3 RFQ جديدة (`RFQ-2026-0002/0003/0004`) ومشروعان وعنصرا استقبال. **الثلاثة غير مرتبطة بأي فرصة** (`opportunity_id IS NULL`) — لكن جميعها أُنشئت **قبل** نشر إصلاح PR #171 (10:05:45 UTC): 06:35 · 07:04 · 09:51. أي أن السبب هو الكود القديم، لا خلل في الإصلاح. **لم تقع أي عملية تحويل بعد النشر بعد** — فلا يوجد دليل ميداني على نجاح الإصلاح حتى الآن، ويحتاج تأكيدًا من أول تحويل قادم.

---

## 🔁 تدفق الاستقبال: التحويل يُنتج فرصة، ثم نموذج واحد يوجّه نفسه — PR #171 و#172 (مدموجان ومنشوران) — 2026-08-05
جولة ثانية وثالثة من ملاحظات فيصل الميدانية على نفس التدفق.

### PR #171 (`27131bd`) — التحويل يُنتج فرصة، ومشروع الإنتاج يُؤجَّل
فيصل: "بعد التصنيف والتحويل تتحول لصفحة الـproject… وهذه الخطوة يجب أن تكون آخر شيء بعد التوقيع".

**السبب الجذري:** `convertInboxToRfq` كانت تستدعي `createRfq` **وتتوقف** — فالتحويل يُنتج صف RFQ ولا شيء غيره: لا فرصة، فلا شيء يظهر في Pipeline، ولا سجل قابل للتمرحل. الشيء الوحيد المرئي بعدها هو المشروع الذي أجبرته النافذة على إنشائه.

**ضرر ثانٍ لم يكن ظاهرًا:** trigger `create_project_from_won_opportunity` مشروط بـ`WHEN NEW.project_id IS NULL` — ففرصة أُعطيت مشروعًا عند الاستقبال **لا تحصل أبدًا على مشروعها الصحيح بعد الترسية**. إنشاء المشروع مبكرًا لم يكن خطوة زائدة، بل كان يُعطِّل الخطوة الصحيحة لاحقًا.

**الإصلاح:** `convertInboxToRfq` تمرّ عبر `createRfqWithOpportunity` (فرصة + RFQ مربوط + جهة اتصال + شركة + متابعة + نشاط)، وعنصر الاستقبال يُشير إلى **الفرصة**، والواجهة تنتقل إليها. **حُذف "إنشاء مشروع جديد"** من نافذة التحويل نهائيًا؛ بقي ربط اختياري بمشروع **قائم** لحالة §39. حُذفت `createProjectFromInboxItem` و`linkCompanyByName` (من دفعة #169) — الحل الأعمق ألغى حاجتهما.

### PR #172 (`3b65ebd`) — نموذج إدخال واحد يوجّه نفسه
طلب المستخدم صراحةً: نموذج واحد فقط، التصنيف داخله، وكل مسار يكمل مراحله — وحذف نموذج "New RFQ" المنفصل.

`NewIntakeDialog` صار النموذج الوحيد، مُركَّبًا في ترويسة `AppShell` (يُفتح من أي صفحة) وفي صفحة الاستقبال **بنفس المكوّن**. عند الحفظ: `jih`+اسم ← فرصة في Pipeline والانتقال إليها · `tender`+اسم ← لوحة المناقصات **بلا فرصة** (§3/§27) · بلا نوع/اسم ← يبقى للفرز اليدوي. **§25 كلها خلف حفظة واحدة.**

**حُذف `NewRfqDialog.tsx`** ومفاتيحه — كنت بنيته في #169 استجابةً لـ§6/§24، لكن نموذج الاستقبال يحمل كل حقول §24 وأكثر، وشرط §6 تحقّق بتركيب النموذج الواحد في الترويسة. نموذجان على نفس الأرض كان الخيار الأسوأ.

**تحقّق:** `typecheck` نظيف · `lint` 0 أخطاء · `bun test src` **672/672** · `build` ناجح · **لا migrations ولا Edge Functions** في الدفعتين — نشر Cloudflare تلقائي عند الدمج، تحقَّقت أن SHA كل نشر يطابق دمجه. القرارات: **D10** و**D11**.

---

## 🚀 سجل النشر — PR #169 (مدموج ومنشور) — 2026-08-05
| العنصر | القيمة |
|---|---|
| Merge commit | `488098c` |
| Project ref | `lrfdtoexyeghrzynapyn` |
| Edge Function | `sales-os-api` **v40 → v41** (الوحيدة المنشورة — لم تُلمس `ai-orchestrator` v27 ولا `import-pipeline` v33 ولا `error-ingest` v10) |
| Migrations | **صفر** — لا `db push`، لا بوابة قاعدة بيانات |
| Cloudflare Worker | نُشر تلقائيًا من `488098c` (تأكَّدت أن الـSHA يطابق الدمج) |
| توقيت | 2026-08-05 |

**تحقّق ما بعد النشر:** `agent.phc-sa.com` يستجيب HTTP 200. استدعاء غير مصادَق لـ`sales-os-api` يُرجع **خطأ منظَّمًا** (`401 UNAUTHORIZED_NO_AUTH_HEADER`) لا انهيار boot — أي أن الدالة أقلعت وطبقة المصادقة تعمل. CI أخضر بالكامل (typecheck-build · playwright-smoke · CodeQL · Secret scan · migrations/pgTAP) عدا "Dependency audit" الفاشل مسبقًا على `main` منذ #166 والفرع لم يمسّ `package.json`/`bun.lock`.

**تنبيه ملاحَظ أثناء النشر (غير حاجب):** `WARNING: Functions using fallback import map: sales-os-api` — الـCLI صار يوصي بـ`deno.json` لكل دالة بدل `--import-map`. `supabase/functions/deno.json` أُضيف في PR #165 للتطوير المحلي؛ يستحق مراجعة أن كل دالة تعلن تبعياتها بنفسها قبل أن يُزال الـfallback من الـCLI. بند backlog.

---

## 🔬 تدقيق حي على الإنتاج + إصلاح ربط المراحل والتواريخ — PR #169 (مدموج ومنشور) — 2026-08-05
طلب المستخدم التحقق من مطابقة النظام لمواصفة إعادة تصميم لوحة المبيعات (46 قسمًا)، ثم **فحصًا حيًّا** قبل التقرير النهائي.

**طريقة الفحص الحي:** استعلامات قراءة فقط على الإنتاج (`lrfdtoexyeghrzynapyn`) عبر Management API (`read_only:true`) — لا `psql` مثبَّت، لا `.env` بالمستودع، ومنفذا 54321/54322 يشغلهما مشروع Supabase محلي آخر ("mo")، فتجنَّبت لمسه. **لم يُجرَ فحص متصفح** لهذا السبب — والبيانات الحية أعطت أدلة أقوى على أي حال.

**الاكتشاف الأهم — النظام مبني لكنه فارغ:** 4 فرص (3 منها `[UAT-DEMO-*]` ← فرصة حقيقية واحدة)، مناقصة واحدة، 3 RFQ، عرض سعر واحد، **صفر** عقود/BOQ/`award_evidence`، **صفر** فرص `won`. بالمقابل بيانات CRM منقولة فعلًا (151 شركة، 35 مشروعًا، 31 جهة اتصال، 18 دفعة استيراد / 1675 صفًا). **قائمة عروض الأسعار الرئيسية لم تُنقل بعد** — أي إعادة تصميم للوحة ستُبنى فوق لا شيء. كذلك: 13 حسابًا منها 10 حسابات اختبار `PW *` ← 3 مستخدمين حقيقيين. **تصحيح للـbacklog:** Faisal Abdulkadhar لديه حساب فعّال منذ 2026-07-27؛ Abdelrahman فقط هو الغائب.

**لوحة الهدف تعرض صفرًا اليوم:** لا صف هدف سنوي 2026، ولا شهري لأغسطس (الموجود يوليو فقط، 120,000)، وصفر فرص `won`. استعلام `command-center.tsx` يبحث سنوي ثم يسقط لشهري الشهر الحالي — كلاهما فارغ. غياب بيانات + غياب fallback، لا خطأ برمجي.

**أُصلح بهذه الدفعة (كود فقط، بلا أي تعديل على بيانات الإنتاج):**
1. **`contract_signed` كانت تختفي من Award & Contract Queue** — `award-queue.tsx` كان يسرد `["verbally_awarded","contract_received","won"]` مباشرة ولم يُحدَّث عند إضافة المرحلة (migration `20260716100000`). القائمة نُقلت إلى `AWARD_QUEUE_STAGES` في `dashboard-helpers.ts` مع دالة `awardQueueMissingStages()` واختبار يقارنها بـ`SALES_STAGES` — أي مرحلة جديدة تُضاف مستقبلًا تُسقط الاختبار بدل أن تُخفي صفقة. أُضيف تبويب "Contract signed".
2. **`sales_stage` يبقى NULL في مسارَي إنشاء من 5** — `createOpportunityForCompany` (زر New Opportunity بصفحة الحساب) و`convert_lead_to_opportunity`. الخلل صامت لأن **مسار الكتابة يعامل NULL كـ`jih`** (`sales_stage ?? "jih"`) بينما **مسار القراءة يستبعده كليًا** (كل اللوحات تفلتر `.in("sales_stage",[...])`) — فالسجل قابل للعمل وغير قابل للعدّ في آنٍ واحد. ضُبط الاثنان على `rfq_received` (مدخل الـenum الحقيقي — **عمدًا لا `jih`** حتى لا نلفّق تقدُّمًا)، مع contract test يفحص جسم كل `INSERT` في المواقع الخمسة.
3. **لا تحقق من حدود التواريخ** — سجل حي: `rfqs.response_due_date = '275760-07-29'` على `RFQ-2026-0001` (حد تاريخ JavaScript، من تجاوز خانة السنة بحقل `<input type="date">`). استعلامات الإلحاح تفلتر `.lte(due_date, +7d)` فالسجل **مستبعَد للأبد** — لا يظهر عاجلًا ولا متأخرًا. أُضيف `src/lib/date-bounds.ts` (تحقق نقي + رسائل i18n بالعربية والإنجليزية) ورُبط مركزيًا بـ`ActionDialog`: `min`/`max` أصليان على الحقل + إعادة فحص عند الإرسال (اللصق يتجاوز الأول).

**تحضير بلا تغيير سلوك:** `src/lib/stage-canonical.ts` — قاموس canonical واحد (= `sales_stage`)، `resolveCanonicalStage()` يُرجع المرحلة **ومصدرها** (`sales_stage` / `legacy_terminal` / `inferred`) حتى لا تُخلط أرقام مؤكَّدة بأخرى مستنتَجة، و`groupByCanonicalStage()` جاهزة ليتحوّل إليها `command-center`/`reports` لاحقًا. **لا يستورده أي route بعد** — واختبار يثبت ذلك. الدليل الحي على التباعد: فرصة `verbally_awarded` تحمل `stage='quotation'`، أي أن لوحة الإدارة تصنّفها اليوم تحت "عرض سعر".

**تدقيقان موثَّقان (تخطيط فقط، لا تنفيذ):**
- `docs/migration/sales-stage-backfill-plan.md` — الصفّان NULL كلاهما سجل UAT، فالـbackfill غير عاجل؛ مع SQL جاهز لخيارَي الحذف/التعبئة، ثم `SET DEFAULT` + `NOT NULL` كتشديد لاحق. يشمل أيضًا CHECK constraint مقترح لتواريخ الـRFQ — **مؤجَّل لأن الصف التالف يجب إصلاحه أولًا، وهو بيانات تجارية حقيقية تحتاج موافقة**.
- `docs/migration/automation-idempotency-audit.md` — **التوصية: لا تُجدول `run_automations` بـpg_cron بحالته الحالية.** الـdedup فحص-ثم-إدراج بلا أي unique constraint (سباق TOCTOU)، ويقتصر على الحالات النشطة فقط — فالشرط المستمر يُعاد رفعه بعد إغلاق البند يدويًا. **الأمر يحدث فعلًا بالإنتاج**: سجلّان يحملان بندين بنفس `queue_action_type` (completed + نشط). الشروط القائمة اليوم (4 متابعات متأخرة + 3 اعتمادات معلَّقة + 2 بلا next_action) تعني ~270 بندًا شهريًا من الضجيج بجدولة يومية، مقابل 12 بندًا مفتوحًا حاليًا. الحل المقترح: unique partial index ثم dedup على "بصمة الشرط" لا على نوعه فقط.

**تحقّق:** `bun run typecheck` نظيف · `lint` 0 أخطاء (98 تحذيرًا كلها سابقة الوجود) · `bun test src` **637/637** (+63 اختبارًا جديدًا) · `deno check` نظيف على `pipeline.ts` · `bun run build` ناجح. **لا migrations بهذه الدفعة.** **لم تُعدَّل أي بيانات إنتاج.**

**التالي المقترح:** جدولة `run_automations` بعد الخطوتين 1 و2 من تقرير الـidempotency · إضافة قاعدتَي تذكير موعد التقديم (7/5/3/1/0) ومراجعة الـ90 يومًا · إتاحة هدف سنوي على مستوى الشركة + fallback · ثم تحويل قراءات `command-center`/`reports` إلى `stage-canonical` (دفعة منفصلة).

**قرارات تحتاج المستخدم:** (أ) هل `rfq_received` هي الدلالة الصحيحة لفرصة تبدأ من صفحة حساب أو من تحويل Lead، أم `jih`؟ (ب) الموعد الصحيح لـ`RFQ-2026-0001` غير قابل للاستنتاج من السجل — يحتاج من أنشأه في 2026-07-29. (ج) حذف سجلات `[UAT-DEMO-*]` وحسابات `PW *` من الإنتاج.

---

## Current Branch / Last Commit
`main` @ الدمج `9e87b46` (PR #175، مدموج ومنشور — واجهة فقط). قبله PR #172 (`3b65ebd`) وPR #171 (`27131bd`)، كلاهما واجهة فقط؛ وPR #169 (`488098c`) وهو **آخر نشر لـEdge Function**: `sales-os-api` v41. **صفر migrations معلَّقة** (97 مطبَّقة، تحقَّقنا عبر `migration list --linked`). لا مهمة نشطة معلَّقة حاليًا.

## ➕ إضافة "إنشاء جديد" مباشر لحقلي المشروع والشركة بنافذة تحويل RFQ — PR #167 (مدموج ومنشور) — 2026-08-04
طلب المستخدم: عند تحويل عنصر بصندوق الاستقبال مصنَّف كـ"طلب عرض سعر" (RFQ)، إضافة إمكانية إنشاء مشروع/شركة جديدة مباشرة إذا لم تكن موجودة بالقائمة. الآلية (`onCreateNew`/`createLabel`) كانت موجودة أصلًا بمكوّن `ActionDialog` ومُستخدَمة فعليًا بنفس الشكل بمنتقي الشركة بصفحة Contacts — لم أبنِ آلية جديدة، فقط ربطتها بحقلي `projectId`/`companyId` بفرع تصنيف "rfq"، مع نافذتين متداخلتين صغيرتين لإنشاء كل سجل (`createProject`/`createCompany` الموجودتان أصلًا). مفتاح `wf_add_new_project` كان معرَّفًا بملف i18n بلا أي نقطة استخدام قبل هذا.

**تحقّق:** `typecheck`/`lint` نظيفة، `bun test src` 574/574. لا migrations. **لم يُجرَ فحص متصفح حي** — Supabase المحلي كان متوقفًا بعد جلسة الـQA السابقة، وتجنَّبت إعادة إيقاف حاويات مشروع "mo" غير المرتبط مرة أخرى لتغيير صغير يطابق نمطًا مثبَتًا فعليًا حرفيًا بمكان آخر بالكود.

## 🔍 اختبار شامل بالمتصفح الحقيقي لكل النظام (/qa) — PR #165 (مدموج ومنشور) — 2026-08-04
طلب المستخدم "افتح المتصفح وقم بعمل اختبار كامل لجميع النظام". أعدت تشغيل Supabase المحلي (بعد إيقاف حاويات Docker لمشروع آخر غير مرتبط "mo" مؤقتًا بموافقة المستخدم — أُعيدت لاحقًا لحالة سليمة، بما فيها إصلاح مشكلة شبكة Docker غير متوقعة نتجت عن إعادة التشغيل)، واختبرت رحلة مستخدم كاملة: تسجيل الدخول، New Intake ← تصنيف ← تحويل (RFQ برقم تلقائي)، صفحة الفرصة، كل لوحات AI الست، Job Pipeline، Budget، Accounts، Reports.

**4 مشاكل حقيقية اكتُشفت وأُصلحت:**
1. **خلل حرج بالتطوير المحلي**: `ai-orchestrator` محليًا كان يتعطل بالكامل عند أي استدعاء ("Relative import path 'zod' not prefixed...") — **100% من ميزات AI بالنظام كانت غير قابلة للاختبار محليًا إطلاقًا** قبل هذا الإصلاح. لا علاقة له بالإنتاج (النشر الفعلي يمرر `--import-map` صراحة). الإصلاح: `supabase/functions/deno.json` جديد (البديل الحديث الموصى به بدل الفلاغ المهجور).
2. **رسائل خطأ AI عامة غير مفيدة**: `supabase.functions.invoke()` لا يقرأ محتوى JSON عند استجابة غير 2xx، فتظهر رسالة SDK عامة بدل السبب الفعلي. الدالة الصحيحة (`runAiAgent()` في `ai-orchestrator-actions.ts`) كانت موجودة أصلًا وتُعالج هذا بشكل صحيح لكنها غير مستخدَمة بأي مكان — رُحِّلت كل الاستدعاءات التسعة إليها. تحقَّقت قبل/بعد بخطأ 403 حقيقي: من "Edge Function returned a non-2xx status code" إلى "You do not have access to this record."
3. **تحذير وصولية (a11y)** في كل `ActionDialog` تقريبًا بلا `description` — أُصلح مركزيًا بمكان واحد (fallback مخفي بصريًا).
4. **تسمية قديمة**: صفحة Projects كانت لا تزال تعرض "CRM" كـeyebrow رغم انتقالها لقسم Production هذا الأسبوع (PR #160).

**فُحص واستُبعد (ليس خللًا حقيقيًا):** تحذير hydration في الكونسول عند كل تحميل صفحة — تأكَّدت عبر فحص `node_modules` أنه مُصدَر من إضافة `@tanstack/devtools-vite` (أداة تطوير فقط، غير موجودة بالإنتاج). وخلل ظاهري "البطاقة تُضاف بعمود Kanban خاطئ" تبيَّن أنه خطأ باجتياز DOM بسكربت الاختبار الخاص بي (صعدت مستوى أصل زائد بالخطأ)، وليس بالتطبيق — تحقَّقت بإعادة الاجتياز الصحيح.

**تحقّق:** `typecheck`/`lint` نظيفة (0 أخطاء)، `bun test src` 574/574. لا migrations. تحقَّقت مباشرة بمتصفح حقيقي أن كل لوحات AI الست (RFQ/Tender/Account risk، Job Notes، Budget Variance، Report Insights) تصل الآن للـorchestrator وتُظهر رسائل صحيحة بدل 503 خام أو رسائل عامة. بوابة MFA تعمل بشكل صحيح لـsystem_admin (سلوك أمني متوقَّع، لم أختبر إعدادات Admin أبعد من ذلك محليًا لعدم توفر TOTP enrollment بالبيئة المحلية).

## 🤖 توسيع تغطية AI عبر النظام — PR #163 (مدموج، منشور بالكامل بما فيها Edge Functions) — 2026-08-04
طلب المستخدم فحص "وضع AI في النظام وكل الصفحات وكيف نحسنه" — تحقَّقتُ من الكود الفعلي (لا التوثيق) لكل نقاط استدعاء `ai-orchestrator`، وقدَّمت تقريرًا بالوضع الحالي + توصيات، ثم نفَّذتها بالكامل بعد موافقة المستخدم (على دفعتين متتاليتين، نفس PR):

**الدفعة الأولى:**
1. **إصلاح خلل حقيقي مكتشَف**: "Draft Follow-up" في My Workspace (كلا التصميمين) كان معطَّلاً تمامًا منذ إطلاقه — الطلب يرسل `agentKey` بدل `agent` المطلوب و`entityType: "opportunity"` (مفرد) بدل `"opportunities"` — مخطط `.strict()` يرفض الطلب فورًا. أُصلح.
2. **3 وكلاء AI جدد**: `rfq_tender_risk` (لاحقًا أُعيدت تسميته)، `project_job_notes` (زر ✨ على بطاقات Job Pipeline، "تطبيق كملاحظة" يكتب في `project_jobs.ai_notes`)، `project_budget_variance` (تبويب Budget).
3. **توحيد صفحة Agent Activity**: كانت أرقام KPI الرئيسية تُحسَب فقط من النظام القديم (`ai_agent_runs`)، فتُخفي عمليًا كل نشاط الـ17 وكيلًا الجدد. أضفتُ شريط KPI ثانٍ واضح للنظام الجديد (`ai_agent_outputs`) بدل دمجهما برقم واحد مضلِّل (المفهومان الإحصائيان مختلفان فعليًا).

**الدفعة الثانية (بعد طلب "نفذها" على الفجوات المتبقية: Quotations/Reports/Accounts):**
4. **أعدتُ تسمية `rfq_tender_risk` → `commercial_risk_assessment`** (آمن قبل الدمج، لا بيانات إنتاج بعد تحت المفتاح القديم) ووسَّعت نطاقه ليشمل `quotations` (نفس شكل "مخاطر الصفقة") و`companies/accounts` (فرع مختلف بالكامل في context loader: "صحة العلاقة" — لا تواصل حديث، لا فرص مفتوحة رغم علاقة نشطة، `next_action` مفقود). رُبط بزر لكل صف في `QuotationsPanel.tsx` ولوحة داخل `accounts.$id.tsx`.
5. **وكيل جديد `sales_report_insights`** لصفحة Reports — يحلِّل نفس أرقام الصفحة (معدل الفوز، الأنابيب حسب المرحلة، قمع العروض، أسباب الخسارة) بنفس معادلة `computeQuotationWinRatePct` تمامًا حتى لا تتعارض أرقام AI مع الشاشة.
6. **اكتشاف خلل ثانٍ حقيقي أثناء البناء**: زر "Scan Pipeline" (`project_radar`) في Agent Activity كان معطَّلاً منذ إطلاقه — يرسل `entityId: "pipeline"` وهو نص وليس UUID، بينما عمود `ai_agent_outputs.entity_id` نوعه `uuid` صارم ومخطط الطلب يفرض `.uuid()`. أُصلح باستخدام UUID الصفري (`00000000-0000-0000-0000-000000000000`) كقيمة "لا يوجد سجل محدد" صريحة — نفس الحل طُبِّق على `sales_report_insights` الجديد، ووُثِّق كنمط قياسي لأي وكيل مستقبلي بلا سجل واحد.

**النتيجة**: 18 وكيل AI إجمالاً، **كل صفحة رئيسية بالنظام لديها نقطة تماس AI واحدة على الأقل الآن**. `docs/ai-orchestrator.md` حُدِّث بالكامل (قسم جديد "Sentinel entity IDs" يوثِّق نمط الحل).

**تحقّق**: `deno check` نظيف على كل ملفات Edge Function المعدَّلة، `bun test src` 574/574، `typecheck`/`lint` نظيفة (0 أخطاء). لا migrations بهذه الدفعة (`ai_agent_outputs.agent_key`/`entity_type` أعمدة `text` بلا `CHECK` — الفرض بالكامل على مستوى Zod/guardrails). **نُشرت Edge Functions فعليًا** (`ai-orchestrator` v26→v27، `sales-os-api` v39→v40) بعد الدمج، بموافقة صريحة من المستخدم — تحقَّقت عبر `supabase functions list` وfetch مباشر (استجابة خطأ منظَّمة، لا انهيار). لم يُجرَ فحص متصفح حي — Docker المحلي كان مشغولاً بمشروع آخر غير مرتبط.

---

## 📋 لوحة مشاريع Production + تنظيف Lead & Tender Inbox — PR #160 + #161 (كلاهما مدموج ومنشور) — 2026-08-03/04

### ✅ PR #160 — مدموج، migrations مطبَّقة على الإنتاج، Cloudflare Worker منشور
طلب المستخدم سلسلة تعديلات على تدفق المشاريع/الفرص/الاستقبال:
1. **إعادة هيكلة صفحة المشروع كـ dashboard**: `project_number` تلقائي (`PRJ-YYYY-NNNN`، trigger + backfill)، صورة غلاف (bucket خاص، `cover_image_path` مُعاد توقيعه عند كل قراءة لا URL دائم)، **Job Pipeline** مرن (Kanban بـ`@dnd-kit`، مراحل يضيفها/يحذفها/يعيد تسميتها المستخدم يدويًا — وليس enum ثابت، بناءً على طلب صريح: "خليها مرنة... يدويًا أو AI لاحقًا")، **Budget** (بنود يدوية، صلاحية كتابة = نفس أدوار `can_edit_total_value`).
2. **نقل قسم المشاريع من "المبيعات" إلى "الإنتاج"** (`navgroup_production` جديد في `AppShell.tsx`) — الرابط الوحيد مع المبيعات: trigger `create_project_from_won_opportunity` (`BEFORE UPDATE OF stage`) يُنشئ مشروعًا تلقائيًا فقط عند إغلاق الفرصة كـ"win"، تحقَّق أن فوز فرصة ثانية على نفس `project_id` (حالة متعدد مقاولين) **لا** يُنشئ مشروعًا مكررًا.
3. **إصلاح خلل توجيه سابق خطير**: `/projects/$id` كانت غير قابلة للوصول إطلاقًا (تعشيش خاطئ بسبب تسمية `projects.tsx` بدل `projects.index.tsx` — نفس نمط TanStack Router المعروف بالمستودع) — أُصلح بإعادة التسمية، تأكَّدتُ عبر فحص طلبات الشبكة أن الاستعلام الصحيح يعمل الآن.
4. **Discussion على الفرص أصبح قابلاً للتعديل/الحذف** (كان سجلاً غير قابل للتغيير سابقًا) + إضافة "منشن" (@mention) لشخص مع غرض (مراجعة/موافقة/اعتماد) — يُعاد استخدام جدول `approvals` كآلية إشعار موجودة أصلًا (`assigned_approver`)، لا بنية تحتية إشعارات جديدة.
5. **صندوق Client Details على صفحة الفرصة أصبح قابلاً للتعديل** (`upsertClientDetails`)، وصفوف Follow-up أصبحت قابلة للحذف (`RecordLifecycleMenu`).
6. **JIH من New Intake يُنشئ الفرصة فورًا** (`createJihRequestWithOpportunity` وقتها — لاحقًا حُذفت بالكامل في PR #161، انظر أدناه) بدل الانتظار لتحويل يدوي لاحق.
7. **زر "New Opportunity" على صفحة Account** (`createOpportunityForCompany`, `flow_type: "manual"`) — حساب موجود بالـCRM لا يحتاج المرور بالاستقبال لبدء صفقة جديدة.
8. **`project_number` في Inbox (`inbox_items`) أصبح تلقائيًا** (`INT-YYYY-NNNN`، حقل نصي يدوي كان يُدخله المستخدم سابقًا — حُذف من نموذج New Intake).

**4 migrations** (`20260803100000`…`20260803130000`) طُبِّقت على الإنتاج (`lrfdtoexyeghrzynapyn`) عبر `supabase db push --linked` بلا أخطاء — تحقَّقتُ أن `migration list --linked` أصبحت `local == remote` لكل الأربعة. `main` دُمج (merge commit `078484b`)، Cloudflare Worker نُشر تلقائيًا (workflow منفصل يعمل عند merge إلى main، وهذا **لا** يخالف حوكمة `deployment-governance.md` لأنه يخص الواجهة فقط لا الـmigrations/Edge Functions التي تبقى يدوية). CI أخضر بالكامل (CodeQL/secret-scan/migrations-pgTAP/playwright-smoke/typecheck-build).

**⚠️ ملاحظة غير مرتبطة اكتُشفت بعد الدمج:** فحص "Dependency audit" الأمني بدأ بالفشل — لكنه **مسبق الوجود وغير مرتبط بهذه الدفعة** (كان فاشلاً على `main` قبل هذا الدمج أيضًا): 3 ثغرات عالية في تبعيات dev tooling فقط (`fast-uri`/`ip-address`/`brace-expansion` عبر `eslint` و`@modelcontextprotocol/sdk`)، ليست كود تشغيل. يحتاج PR منفصل صغير (`bun update` على تلك التبعيات تحديدًا).

### ✅ PR #161 — مدموج (`71de821`)، منشور (Cloudflare Worker)
طلب المستخدم حذف زر "طلب جديد" (Request Type picker → JIH/Tender) من صفحة Lead & Tender Inbox، والإبقاء على "إدخال جديد" فقط. تأكَّدتُ أن إنشاء JIH/Tender يبقى متاحًا بالكامل عبر المسار الموجود أصلًا (إدخال جديد ← تصنيف ← تحويل → `convertInboxToRfq`/`convertInboxToTender`) — لا فقدان وظيفة. حذفتُ أيضًا `createJihRequestWithOpportunity` (لم يعد له أي مستدعٍ) ومفاتيح i18n اليتيمة المرتبطة. `bun run typecheck`/`lint`(0 أخطاء)/`bun test src` (574/574) كلها نظيفة. **لم يُجرَ فحص متصفح حي** — Docker المحلي لمشروع Supabase الخاص بهذا المستودع كان متوقفًا وحاويات مشروع آخر غير مرتبط ("mo") تشغل نفس المنافذ، فتجنَّبت لمسها بلا إذن. لا migrations لهذه الدفعة — دمج بسيط ثم نشر Cloudflare تلقائي، بلا حاجة لبوابة db push. الفرع كان متأخرًا commit واحد عن main عند محاولة الدمج الأولى — حُدِّث ودُفع، ثم انتظرتُ اكتمال CI من جديد قبل الدمج الفعلي.

---

## 🔒 تدقيق أمني شامل على كل مستويات النظام (/cso) — PR #152 — 2026-07-28
طلب المستخدم فحص أمان النظام بالكامل (الكود، قاعدة البيانات، CI/CD، سلسلة التبعيات، أمان الذكاء الاصطناعي) واكتشاف المشاكل وإصلاحها بالكامل. استُخدمت منهجية `/cso` (14 مرحلة: أرشيف الأسرار، سلسلة التبعيات، أمان CI/CD، البنية التحتية، الويبهوكس، أمان LLM، OWASP Top 10، STRIDE...).

**فُحص ووُجد سليمًا (بلا أي إجراء):**
- لا أسرار/مفاتيح في تاريخ git أو ملفات `.env` المُتتبَّعة.
- **كل** جدول في `public` لديه RLS مُفعَّل — صفر استثناءات.
- لا سياسة `USING(true)` غير مقيَّدة على جدول يحوي بيانات حسّاسة — الجدولان الوحيدان بهذا النمط (`opportunity_milestones`، `vendors`) يحويان بيانات غير حسّاسة فقط بتصميم مقصود (تأكَّدتُ من `vendors` تحديدًا: البيانات الحسّاسة فعليًا — الأسعار المرجعية والتقييم الداخلي — منقولة لجدول `vendors_private` بصلاحية pipeline-operator فقط منذ إصلاح 2026-07-19).
- **كل** دالة `SECURITY DEFINER` تُثبِّت `search_path` — صفر استثناءات، لا ثغرة "schema-shadowing".
- CORS مقيَّد بـ `CORS_ALLOWED_ORIGIN`، لا wildcard.
- لا `pull_request_target`، لا حقن أوامر عبر `${{ github.event.* }}`، لا أسرار تُطبَع في سجلات CI.
- **كل** الوكلاء الـ14 (بُناة الـ prompts) يُغلِّفون أي سياق من المستخدم عبر `delimitUntrustedContext` باستمرار — لا ثغرة حقن أوامر (prompt injection).
- لا نقاط استقبال webhook مكشوفة، لا تعطيل لتحقق TLS.

**أُصلح:**
1. **3 ثغرات في التبعيات** (`@babel/core` قراءة ملفات، `@hono/node-server` path traversal، `esbuild` قراءة ملفات) — عبر `overrides` مستهدفة في `package.json` (بنفس نمط إصلاحي postcss/brace-expansion السابقين)، **وليس** `bun update` عام (جرَّبته أولًا ثم تراجعت — كان يُحرِّك 27 حزمة إنتاجية غير مرتبطة كـ React/TanStack/Supabase-js بلا داعٍ). `bun audit` الآن نظيف تمامًا (0 ثغرات، كان 3).
2. **تثبيت كل GitHub Actions** (الطرف الثالث والأول معًا) بـ commit SHA كامل بدل tag فقط، عبر كل ملفات الـ workflows الخمسة — كانت tag مخترَقة تعني اختراق CI مباشرة.
3. **أُضيف `.github/CODEOWNERS`** يفرض مراجعة على تغييرات `.github/` و`docs/security/`.
4. **تحديث `docs/security/security-baseline.md`**: الاستثناء الموثَّق لـ `vendors_public` كان قديمًا (تم إصلاحه فعليًا قبل أكثر من أسبوع) — حُدِّث ليعكس الوضع الحالي.
5. **تحديث `docs/KNOWN_ISSUES.md`**: بند `data_cleanup`/`contact_mapping`/`relationship_resolver` كان قديمًا (أُصلح اليوم فعليًا في PR #148) — أُعلِّم كمُصلَح.

**تحقّق:** `bun run verify` نظيف، `deno check` نظيف، `bun audit` 0 ثغرات، 581/581 اختبار ناجح، تأكَّدتُ أن تغيير التبعيات لم يمسّ أي حزمة إنتاجية (react/supabase-js/tanstack-router/radix-ui). لا تغييرات RLS/migrations في هذه الدفعة. CI أخضر بالكامل، دُمج، ونُشر Cloudflare Worker تلقائيًا (تأكَّدتُ أن الأفعال المثبَّتة بـ SHA تعمل فعليًا في سجل التشغيل).

---

## 🩹 إصلاح: قائمة الفريق بإعدادات المسؤول كانت تُخفي الحسابات المعلَّقة/المحذوفة (PR #147) — 2026-07-28
بلاغ دعم حقيقي: المستخدم علَّق حساب "فيصل" ثم لم يجده لاستعادته. السبب: `listTeam()` كانت تُصفّي بـ`.eq("status", "active")` — أي حساب يُعلَّق أو يُحذف يختفي من الجدول بالكامل، رغم أن زر "تفعيل" وتسمية "محذوف" كانا مبنيَّين وصحيحين فعليًا في `admin-settings.tsx` (السطر لم يكن يصل إليهما إطلاقًا). تحقّقتُ مباشرة من الإنتاج: حساب فيصل (`fisal@phc-sa.com`) سليم بحالة `suspended`، ليس محذوفًا أو مفقودًا.

**الإصلاح:** `listTeam()` تستبعد الآن `pending_approval` فقط (له لوحة اعتماد/رفض منفصلة أصلًا) بدل تضمين `active` فقط — فتظهر الحسابات النشطة والمعلَّقة والمحذوفة معًا. أضفتُ أيضًا تعطيل أزرار تبديل الأدوار لحساب `deleted` (حالة نهائية بلا مسار استعادة) — حالة جديدة الظهور الآن بعد ظهور تلك الصفوف أصلًا. لا migration — إصلاح طبقة تطبيق بحت.

## 🤖 توسيع ظهور الذكاء الاصطناعي (PR #148) — 2026-07-28
تنفيذ ثلاثة بنود من خارطة الطريق المؤجَّلة (امتداد مواصفة "مدير تطوير الأعمال" 2026-07-27):

1. **ربط `data_cleanup` و`contact_mapping`** — وكيلان مبنيّان ومُختبَران بالكامل بلا أي نقطة استدعاء بالواجهة (موثَّق في `docs/ai-orchestrator.md` قسم "Later agents"). أُضيف قسم "Data Quality & Contact Mapping" بصفحة تفاصيل دفعة الاستيراد، مع إجراءات فعلية على مخرجاتهما: تطبيق تصحيح حقل، تعليم صف كمكرر، قبول رابط جهة اتصال↔شركة مقترَح.
2. **اكتشاف وإصلاح خلل حقيقي في `relationship_resolver`**: زر "Accept" كان كودًا ميتًا — يقرأ حقل `link.source_row_id` الذي لا يُرجعه مخطط مخرجات الوكيل (Zod schema) إطلاقًا، فالكتابة لم تكن تُنفَّذ أبدًا رغم أن الواجهة تُظهر "saved". حتى لو عملت، كانت ستُخزَّن كملاحظة JSON في `raw_data` بدل جدول `import_candidate_links` المخصَّص لذلك أصلًا. استُبدل بدالة `acceptResolvedLink()`: تُحاول أولًا حل طرفي الرابط إلى صفَّي `import_record_candidates` حقيقيَّين وإدراج سجل مُهيكَل، وإن تعذَّر (مثلًا: كيان ناتج عن تقسيم لا يملك مرشَّحًا بعد، أو نوع علاقة خارج مفردات قيد التحقق بالجدول) تحفظه كملاحظة موسومة بوضوح — لا صمتًا كالسابق. روابط `contact_mapping` المقترَحة (جهة اتصال↔شركة) تُعيد استخدام نفس المسار.
3. **`opportunity_evaluation` لم يكن له زر تشغيل إطلاقًا** بكامل التطبيق (كان موجودًا فقط ضمن `REVIEWABLE_AGENT_KEYS`). أُضيف زر بصفحة تفاصيل الفرصة بجانب `risk_finance` الموجود، وكلاهما الآن يعرض حالة مراجعة آخر مخرج محفوظ (`ai_agent_outputs`) في السياق مباشرة مع أزرار اعتماد/رفض — بإعادة استخدام إجراء `review_ai_agent_output` الموجود أصلًا في `sales-os-api` (بُني 2026-07-22، كان الوصول إليه سابقًا فقط عبر تبويب "AI Outputs" العام بصفحة `agent-activity.tsx` المنفصلة) لا آلية جديدة.

**تحقّق:** `bun run verify` نظيف، 18 اختبار عقد جديد، 581/581 اختبار ناجح. لا migrations — تغيير طبقة تطبيق بحت. CI أخضر بالكامل، دُمج، ونُشر Cloudflare Worker تلقائيًا.

---

## ✅ سلسلة اعتماد BAFO / الخصومات التجارية (PR #145) — 2026-07-27
المستخدم أرسل مستند متطلبات ضخم (16 قسمًا) بعنوان "دور مدير تطوير الأعمال داخل النظام" يصف السلوك الكامل المطلوب لدور `bd_manager`: إدارة دورة حياة الفرصة، رؤية بيانات على مستوى الفريق، لوحة تحليلات BD مستقلة (16 مؤشرًا)، تصنيف A/B/C، إدارة أصحاب المصلحة، صلاحيات RFQ/المناقصات، سلسلة اعتماد BAFO رسمية من 5 خطوات، عملية الفوز والتسليم بقائمة تحقق من 12 مستندًا، وقائمة صريحة بما لا يجوز لـ bd_manager فعله.

نظرًا لضخامة المواصفة، طُرح سؤالان توضيحيان حاسمان قبل البدء (أُجيبا):
1. **نموذج الرؤية**: الإبقاء على النموذج المسطّح الحالي (بلا هرمية فريق/مدير) — أي bd_manager يرى كل بيانات المبيعات على مستوى الشركة، تمامًا كما بُني في PR #143. لا حاجة لسكيما "من يتبع من".
2. **نطاق البناء الآن**: من بين كل الميزات الكبيرة الجديدة (لوحة تحليلات BD، سلسلة اعتماد BAFO/الخصومات، تتبع المنافسين + قائمة تحقق التسليم)، اختار المستخدم **سلسلة اعتماد BAFO/الخصومات التجارية فقط**. لوحة BD وتتبع المنافسين وقائمة التسليم مؤجَّلة صراحةً وخارج نطاق هذه الدفعة.

**التنفيذ الكامل (2 migrations + كود):**
- **دور جديد `estimation_manager`** (migration منفصلة، بنفس قاعدة enum-add-value المتبعة دائمًا في هذا المستودع) — لم يكن لـ"مدير التقدير" دور موجود أصلًا في السلسلة.
- **جدول `bafo_requests`** بأعمدة ثابتة مسمّاة لكل خطوة (نفس نمط `opportunity_milestones` — أعمدة ثابتة لعملية عمل معروفة ثابتة، لا محرك سير عمل عام): 4 خطوات بالترتيب الإلزامي: مراجعة تجارية (bd_manager/sales_manager) ← اعتماد التكلفة (estimation_manager) ← مراجعة مالية (finance_manager) ← الاعتماد النهائي (تنفيذي: managing_director/general_manager/ceo). `system_admin` يمكنه التصرف في أي خطوة (استثناء إداري، كما في كل بوابات الاعتماد الأخرى بالنظام).
- **فرض الترتيب والصلاحية على مستوى الخادم**: trigger واحد (`protect_bafo_step_transitions`) يتحقق من الدور المطلوب لكل خطوة **و** أن الخطوة السابقة معتمدة بالفعل قبل السماح بأي خطوة لاحقة — لا يمكن تجاوز الترتيب حتى عبر استدعاء مباشر لقاعدة البيانات.
- **منع إرسال BAFO للعميل قبل اكتمال الاعتماد**: عمود `sent_to_client_at` لا يمكن ضبطه إلا بعد أن تصبح حالة الطلب الإجمالية `approved` (أي بعد الخطوة الرابعة) — trigger يرفض المحاولة قبل ذلك برسالة خطأ صريحة.
- **تسجيل تدقيقي (audit_log)** لكل قرار خطوة ولحظة الإرسال للعميل.
- **الواجهة**: `BafoPanel.tsx` جديد ضمن تبويب "القرار" بصفحة تفاصيل الفرصة — طلب BAFO جديد (القيمة المقترحة، نسبة الخصم، شروط الدفع، المبرر)، عرض الخطوات الأربع لكل طلب مع أزرار موافقة/رفض مقيَّدة بالدور ومقيَّدة بأن الخطوة السابقة معتمدة، وزر "تم الإرسال للعميل" يظهر فقط بعد الاعتماد الكامل.

**تحقّق ونشر:** `bun run verify` (typecheck+lint+test+build) نظيف، 26 اختبار عقد جديد (migrations + واجهة)، `supabase test db` (pgTAP) 45/45 ناجح محليًا قبل الدمج. CI أخضر بالكامل (typecheck-build, playwright-smoke, Supabase migrations/db tests, CodeQL, secret scan, dependency audit). migration preflight نظيف (لا أخطاء lint، فقط الـ2 migrations المتوقَّعة معلَّقة)، dry-run طابق التوقع تمامًا، ودُفعت الـ2 migrations للإنتاج بعد موافقة صريحة من المستخدم. تحقّق ما بعد النشر: migration list متطابق بالكامل (0 معلَّق)، `db lint` نظيف، `estimation_manager` مؤكَّد في enum الإنتاج، جدول `bafo_requests` وسياساته الثلاث و trigger-ين مؤكَّدون حيّون مباشرة عبر استعلامات SQL. Cloudflare Worker نُشر تلقائيًا عند الدمج (كالمعتاد).

---

## 🔐 عزل بيانات المبيعات + دور مالي + ترقيم RFQ + حذف الحساب (PR #143) — 2026-07-27
المستخدم أرسل مستند متطلبات كامل ("متطلبات الصلاحيات وعزل بيانات المبيعات") بسبعة أقسام: عزل بيانات المندوب، صلاحيات لوحة المعلومات، حقول RFQ جديدة، ترقيم RFQ تلقائي، صلاحية Total Value، تعليق/حذف الحسابات، وفرض الصلاحيات على مستوى الخادم. تنفيذ مباشر بعد سؤالين توضيحيين حاسمين للمعمارية (أُجيبا قبل البدء):

1. **دور "مدير مالي" غير موجود إطلاقًا في النظام** — قرار المستخدم: إضافته كدور جديد (`finance_manager`) بدل إعادة استخدام دور موجود.
2. **تعارض بين عزل البيانات ومنع تكرار الشركات** — النظام يعتمد على رؤية كل الشركات/جهات الاتصال لمنع إدخال نفس الشركة مرتين. قرار المستخدم: عزل الفرص/RFQs/المناقصات/عروض الأسعار/المتابعات فقط؛ الشركات وجهات الاتصال تبقى مشتركة.

**التنفيذ الكامل (5 migrations + كود):**
- **عزل البيانات**: دالة RLS جديدة `can_view_all_sales_data()` — كل الأدوار الإدارية (system_admin/تنفيذي/sales_manager/bd_manager/sales_ops/finance_manager) ترى كل شيء (لا يوجد مفهوم "إدارة/قسم" في السكيما أصلًا)، بينما `viewer` أُبقي أيضًا (كان يرى كل شيء مسبقًا، والمواصفة لا تستهدفه). **المندوب (salesperson) هو الدور الوحيد المتأثر فعليًا** — يرى فقط سجلاته الخاصة في opportunities/rfqs/tenders/quotations/follow_ups.
- **صفحة /command-center**: حارس مسار جديد يُعيد توجيه مندوب "خالص" (بلا أي دور إداري إضافي — الأدوار تراكمية) إلى `/my-workspace`، دون التأثير على تعيين `viewer` الحالي لنفس الصفحة.
- **فورم RFQ جديد**: أُضيفت المدينة، تصنيف الطلب (JIH/مناقصة/آخر مع نص حر)، تاريخ استلام الطلب (كان موجودًا بالسكيما لكن غير معروض)، تعيين مندوب مسؤول (للمدراء فقط).
- **ترقيم RFQ تلقائي**: صيغة `RFQ-YYYY-####` عبر trigger + sequence، قيد تفرّد (UNIQUE)، التعديل اليدوي مقتصر على sales_manager (= "مدير الحسابات" بمصطلح النظام الحالي)/bd_manager/system_admin — القيمة غير المصرَّح بها تُهمَل بصمت (لا يفشل الإدخال)، والتعديل المصرَّح به يُسجَّل في audit_log.
- **صلاحية Total Value**: قاصرة على finance_manager/bd_manager/system_admin — على مستوى الواجهة (الحقل لا يظهر لغيرهم) وعلى مستوى قاعدة البيانات (trigger يرفض القيمة من أي شخص آخر).
- **تعليق مقابل حذف الحساب**: كلاهما الآن يتطلب تأكيدًا (التعليق لم يكن يطلب تأكيدًا سابقًا!). الحذف إجراء منفصل تمامًا: system_admin فقط، حالة `deleted` جديدة (نفس أثر منع تسجيل الدخول مثل التعليق)، حذف منطقي بحت (لا يُمس أي سجل CRM)، مع تحذير معلوماتي (لا حظر) بعدد السجلات النشطة المملوكة للحساب.

**اكتُشف وأُصلح أثناء CI**: فحص pgTAP (`supabase/tests/rls_role_matrix.test.sql`) كشف أنني نسيت `viewer` من `can_view_all_sales_data()` في المحاولة الأولى — أُصلح فورًا قبل الدمج، 45/45 اختبار pgTAP ناجح.

**تحقّق ونشر:** migration list متطابق (0 معلَّق)، `db lint` نظيف، السياسات/الـ triggers/الأعمدة الجديدة مؤكَّدة حيّة على الإنتاج مباشرة. حساب moalagab@phc-sa.com غير متأثر (system_admin ضمن can_view_all_sales_data). الموقع سليم.

---

## 📥 إصلاح Data Import — فقدان صامت للبيانات + صلاحيات system_admin (PR #140/#141) — 2026-07-27
طلب المستخدم مراجعة شاملة لصفحة استيراد البيانات وإصلاح كل مشاكلها، مع التركيز على معالجة كل البيانات المرفوعة حتى بلا أعمدة مطابِقة مسبقًا، بالإضافة لخطأ محدَّد: `Edge Function returned a non-2xx status code: system_admin cannot commit imports`.

**PR #140 — صلاحيات commit للـ system_admin:** الخطأ لم يكن عطلاً بل نفس مبدأ فصل السلطة الذي طبّقناه للتو في RBAC، لكنه تعارض مباشرة مع كون حساب المستخدم أصبح system_admin+salesperson فقط. سألت المستخدم: سمح صراحة لـ system_admin بعمل commit/approve/rollback للاستيراد أيضًا (بدل اضطراره لمنح نفسه دورًا تجاريًا كل مرة). `APPROVE_COMMIT_ROLES` (في كل من الـ Edge Function والواجهة) أصبحت تشمل system_admin، وحُذف الفحص الميت "system_admin ممنوع صراحة".

**PR #141 — فحص شامل + إصلاح فقدان البيانات (الطلب الأساسي):** تحقيق كامل (subagent بحثي + قراءة مباشرة) كشف: أي عمود في ملف الاستيراد لا يُطابِق حقلًا معروفًا كان **يُفقَد صمتًا بالكامل** — (أ) التدفّق التلقائي (Upload & Auto-Import) كان يستبعد اقتراح AI بحفظه كـ"Additional Data" صراحةً قبل الحفظ؛ (ب) حتى الاختيار اليدوي لـ"Additional Data" كان يُكتب بمفتاح `__extra::{عمود}` لا يُفكِّكه أي كود لاحقًا (تعليق يشير لدالة `collectExtraData()` **غير موجودة إطلاقًا**)، فيفشل إدراج الصف كاملًا عند `commit_candidates`؛ (ج) 3 جداول فقط من أصل 10 كيانات قابلة للاستيراد لديها عمود `extra_data` أصلًا لاستقبال هذه البيانات.

**الإصلاح الكامل:**
1. `commit_candidates` يُفكِّك مفاتيح `__extra::` إلى كائن `extra_data` متداخل بدل تركها أعمدة مسطَّحة مكسورة.
2. Migration `20260727140000`: عمود `extra_data jsonb` + GIN index لكل الجداول العشرة (أضيف لـ 7: opportunities, projects, quotations, follow_ups, boqs, rfqs, tenders).
3. التدفّق التلقائي لم يعد يستبعد اقتراحات extra_data؛ + احتياط دفاعي مزدوج (عمود لم يقترح له AI شيئًا → extra_data تلقائيًا؛ فشل استدعاء AI بالكامل → كل الأعمدة → extra_data) — لا يمكن لأي عمود أن يُفقَد صمتًا بعد الآن.
4. Migration `20260727150000`: إصلاح ثغرة كامنة منفصلة — `import_batches_target_entity_check` كان يسمح بـ6 من أصل 10 أنواع فقط (rfqs/tenders/follow_ups/quotations مفقودة) — أي دفعة تستهدف أحدها كانت تفشل عند الإنشاء مباشرة.
5. تحسين سلاسة التدفّق التلقائي: يستدعي الآن `generate_candidates` تلقائيًا بعد dry-run فيهبط المستخدم مباشرة على تبويب Candidates جاهزًا للمراجعة، بدل الحاجة لضغطة "Analyze & Distribute" يدوية.
6. `docs/ai-orchestrator.md` كان يوثِّق 3 من أصل 14 وكيل AI فقط — أُضيف جدول مرجعي للـ11 الباقين، مع تنبيه أن وكيلين (`data_cleanup`, `contact_mapping`) مبنيّان ومُختبَران بالكامل لكن بلا أي واجهة تستدعيهما — فرصة مستقبلية موثَّقة، وليست تجاهلًا صامتًا.

**نشر إلى الإنتاج:**
- Migrations: preflight → dry-run → push، تحقّق كامل (`extra_data` موجود على 10 جداول، CHECK constraint يشمل 10 أنواع، lint نظيف).
- **Edge Function**: `import-pipeline` أُعيد نشرها صراحةً (`supabase functions deploy import-pipeline --project-ref lrfdtoexyeghrzynapyn`) — v33، `lrfdtoexyeghrzynapyn`، من commit `3e90dee`. (Edge Functions لا تُنشَر تلقائيًا عند merge حسب `docs/deployment-governance.md`.)
- فحص صحة: `agent.phc-sa.com/auth` → 307، `/` → 200، `/data-import` → 200.

**متبقٍّ (فرصة مستقبلية موثَّقة، ليست عطلًا):** ربط `data_cleanup`/`contact_mapping` بواجهة مستخدم؛ توحيد مخرجات `relationship_resolver` مع جدول `import_candidate_links` بدل `raw_data.__relationship_hints`. راجع `tasks/backlog.md`.

---

## 🔒 إصلاح جذري لحادثة self-revoke المتكرِّرة (PR #138) — 2026-07-27
المستخدم أبلغ أنه عند اختيار دور مدير المبيعات أو المدير العام أو التنفيذي (بعد أن جرّبها بنفسه للاستكشاف) ثم محاولة سحبه من نفسه، يظهر "لا يمكن سحب الدور منك" — **الحادثة الرابعة** لنفس المشكلة (بعد 20260713130000، 20260721100000، 20260727110000 اليوم نفسه). فحص `user_roles` كشف الحساب يحمل حينها `ceo`+`sales_manager`+`general_manager`+`system_admin`+`salesperson` معًا.

**السبب الجذري (لأول مرة يُصلَح لا يُعالَج مؤقتًا):** `protect_last_manager()` كانت تمنع سحب أي دور من نفس القائمة `['system_admin','managing_director','general_manager','ceo','sales_manager']` من صاحب الحساب نفسه — تخلط بين حمايتين مختلفتين: (أ) منع قفل الإدارة (فقدان `system_admin` = لا أحد يصل لـ admin-settings) و(ب) نظافة سلطة الموافقة التجارية (تصميم موثَّق: فصل `system_admin` عن السلطة التجارية). سحب دورك التجاري الخاص بنفسك هو بالضبط الإجراء الذاتي الصحيح لتطبيق الفصل (ب) — منعه هو سبب الحادثة المتكرِّرة، لا حماية حقيقية.

**الإصلاح:** migration `20260727130000` تُضيّق حماية self-revoke على `system_admin` فقط؛ فحص "لا تُسحَب آخر مدير تجاري في النظام" (منفصل تمامًا) بقي كما هو. حُدِّث `admin-settings.tsx` ليتطابق (الزر لم يعد مُعطَّلًا عند محاولة سحب دور تجاري من نفسك، فقط عند `system_admin`). حساب moalagab@phc-sa.com الآن `{salesperson, system_admin}` فقط — بموجب طلبه الصريح.

**تحقّق ما بعد التطبيق:** `pg_get_functiondef` على الإنتاج يؤكد التعريف الجديد حيّ؛ `user_roles` يعكس الحالة المطلوبة؛ migration list/lint نظيفان؛ الموقع سليم. **هذا يُغلق الحادثة نهائيًا — لن تحتاج migration يدوية مستقبلًا لنفس السبب.**

## 🐛 دفعة إصلاحات شاملة — 2026-07-27
نُفِّذت بعد طلب صريح من المستخدم بحل 9 مشاكل مُبلَّغة (خطأ AI Draft، Agent Activity، حقول creatable-select مفقودة، صفحات Projects/Reference Library "فارغة"، توافق الجوال، وقفل RBAC) + كل الأشياء المؤجَّلة (ثغرة brace-expansion). تنفيذ مباشر بموافقة شاملة مسبقة من المستخدم ("خذ جميع الموافقات التي تحتاجها")، بدون توقف للمراجعة.

**PR #134** (فرع `fix/2026-07-27-batch-fixes`، مدموج):
1. **خطأ "تعذّر إنشاء المسودة"**: زر AI Draft في متابعات My Day كان يرسل قيم `channel` غير مدعومة (`call`/`meeting`/`site_visit`) لوكيل `smart_followup_draft` الذي يقبل فقط `email`/`whatsapp`/`internal_note` → HTTP 400. أُضيفت `normalizeFollowUpChannel()` في `dashboard-helpers.ts`.
2. **Agent Activity "لم يعمل بعد" دائمًا**: كانت لوحة القيادة وصفحة Agent Activity تقرآن من جدول `agent_runs` القديم المهجور (لا أحد يكتب إليه منذ إعادة بناء AI foundation في Phase 5)؛ أُعيد التوجيه إلى `ai_agent_runs` (البيانات الحقيقية موجودة فيه: 13 صفًا).
3. **حقول "إضافة جديد" مفقودة**: `NewEntryDialog` (الفورم الموحَّد من Phase 2) لم يكن مبنيًا على `ActionDialog` فورث قدرة `onCreateNew` — أُضيفت له مباشرة، ورُبطت بحقلي الشركة والمشروع في نوع RFQ، وحقل المشروع في فورم "مناقصة جديدة" (tenders.tsx)، وحقل الشركة في RfqJihPanel وفورم "جهة اتصال جديدة" (contacts.tsx).
4. **صفحات Projects/Reference Library "فارغة"**: تحقَّقنا من بيانات الإنتاج الفعلية — حقول `verification_status`/`signage_package_status`/`source_confidence` موجودة في كل المشاريع تقريبًا (35/35) لكنها لم تكن تظهر إلا في صفحة التفاصيل؛ أُضيفت لبطاقات القائمة. مكتبة المراجع لم تعد تعرض شرطات "—" لحقول فارغة في كل سجل حاليًا (sign_types، project_value).
5. **قفل RBAC**: منح `sales_manager` لحساب `moalagab@phc-sa.com` كرَّر نفس حادثة 2026-07-13/2026-07-21 (self-revoke guard يمنع صاحب الحساب من إزالة دوره الإداري بنفسه) — migration جديدة تُزيل `sales_manager` بنفس نمط الـ migrations السابقة.
6. **توافق الجوال**: `award-queue.tsx`/`tenders.tsx` كانتا تستخدمان `overflow-hidden` على جداول (يقصّ الأعمدة بدل تمرير أفقي) بدل `overflow-x-auto`؛ حوار "RFQ سريع" في my-workspace.tsx كان شبكة عمودين ثابتة داخل dialog بلا احتياط للجوال؛ صف KPI في targets.tsx غير متسق مع بقية التطبيق. الفحص الشامل غطّى كل الملفات المُنشأة بعد فحص 2026-07-14 السابق (37 ملفًا).
7. **ثغرة brace-expansion (GHSA-mh99-v99m-4gvg)**: أُصلحت فعليًا عبر ترقية `eslint` إلى `^10.8.0` (المحاولة السابقة بـ override كسرت lint بالكامل). تحقَّقنا: `brace-expansion@5.0.8` (مُرقَّع) عبر `bun pm ls --all`، و`bun audit` نظيف. فحص "Dependency audit" في CI **أصبح أخضر لأول مرة هذه الجلسة**. قرار مهم: أُبقيت قواعد `eslint-plugin-react-hooks@7.x` الجديدة ("React Compiler readiness" — purity، set-state-in-effect، إلخ) معطَّلة عمدًا لأنها نطاق منفصل تمامًا (~19 خطأ عبر ~15 ملفًا)، ليست جزءًا من إصلاح الثغرة.

**PR #136** (فرع `fix/2026-07-27-ai-agent-runs-policy-regression`، مدموج — **تصحيح ذاتي فوري**):
بعد تطبيق migration البند 2 أعلاه على الإنتاج، تحقَّقنا يدويًا من `pg_policies` فوجدنا **سياستين** على `ai_agent_runs` بدل واحدة — اكتشفنا أن الجدول كان له فعليًا سياسة SELECT من قبل (`ai_agent_runs_readable`، مُشدَّدة بـ`is_active_user()` منذ 2026-07-13) لم يلتقطها الفحص الأول لأنها أُنشئت عبر حلقة `DO $$ ... FOREACH tbl ...` ديناميكية (لا نص حرفي "ai_agent_runs" بجانب "CREATE POLICY"). السياسة الجديدة (`USING (true)` بلا شرط) اجتمعت مع القديمة (Postgres يجمع السياسات permissive بـ OR) فسمحت مؤقتًا لمستخدمين معلَّقين/بانتظار الموافقة بقراءة الجدول. تم رصد هذا **فورًا** (خلال دقائق من النشر) وإصلاحه بـ migration تصحيحية تحذف السياسة الزائدة فقط.

**التحقّق النهائي بعد كل الدفعات:**
- `supabase migration list --linked`: تطابق Local/Remote كامل (81 migration).
- `supabase db lint --linked --level warning`: نظيف.
- `pg_policies` على `ai_agent_runs`: سياسة واحدة فقط (`is_active_user()`-gated) — الحالة الصحيحة المقصودة.
- `user_roles` لـ moalagab@phc-sa.com: `{salesperson, system_admin}` فقط — لا `sales_manager`.
- فحص صحة مباشر: `agent.phc-sa.com/auth` → 307، `/` → 200.
- الواجهة نُشرت تلقائيًا مرتين (لكل PR) عبر `deploy-cloudflare.yml` — تأكَّدنا عبر `gh run list`.

**لم يُنفَّذ (محظور فعليًا، ليس قرار تجاهل):**
- بيانات Faisal وAbdelrahman لأهداف المبيعات — تحقَّقنا مباشرة من `public.profiles`: **لا حساب لأي منهما في النظام حاليًا** (فقط Marie، Mohammed/moalagab، وحسابات Playwright الاختبارية). لا يوجد `user_id` لربط هدف به — يحتاج إنشاء الحسابين أولًا (قرار عمل خارج نطاق الكود).
- QA تفاعلي عبر متصفح حقيقي — لا تزال أداة المتصفح غير متاحة في هذه الجلسة (نفس القيد من الجلسة السابقة). كل الإصلاحات تحقَّقت عبر: فحص الكود/الأنماط الثابتة، بيانات إنتاج حقيقية عبر `supabase db query --linked` (قراءة فقط)، واختبارات `bun test` الجديدة.

---

## 🚀 تقرير النشر إلى الإنتاج — 2026-07-26 ~20:15 UTC
نُفِّذ بعد طلب صريح من المستخدم ("انشر و deploy جميع التغييرات اللي تمت").

**اكتشاف مهم قبل البدء:** `deploy-cloudflare.yml` يحتوي `on: push: branches: [main]` — الواجهة الأمامية (Cloudflare Worker) **تُنشَر تلقائيًا عند كل merge إلى main**، وهذا لا يخالف `docs/deployment-governance.md` (الذي يمنع auto-deploy لـ migrations/Edge Functions/secrets فقط، وليس الواجهة). تأكَّد عبر `gh run list --workflow=deploy-cloudflare.yml`: كل الدمجات الستة اليوم (Phase 1-5 + تحديث التوثيق) نُشرت تلقائيًا بنجاح فور الدمج — **الواجهة كانت منشورة بالفعل قبل هذا الطلب**.

**المتبقي فعليًا: 4 migrations معلَّقة** (migrations لا تُنشَر تلقائيًا حسب نفس الحوكمة). نُفِّذت بالترتيب الكامل من `docs/deployment-governance.md`:
1. Migration preflight (GitHub Actions run [30218558200](https://github.com/mophc-sa/phc-command-center/actions/runs/30218558200)) — ناجح، 4 migrations معلّقة فقط، `db lint --linked` نظيف قبل التطبيق.
2. `supabase db push --linked --dry-run` — تأكيد القائمة المتوقَّعة بالضبط (4 ملفات، لا شيء إضافي).
3. `supabase db push --linked` — تطبيق فعلي، نجاح كامل.

**Migrations المطبَّقة على `lrfdtoexyeghrzynapyn`:**
| Migration | المحتوى | المخاطرة |
|---|---|---|
| `20260726100000_document_leads_source_owner_id.sql` | توثيقية بحتة (`COMMENT ON COLUMN`) | صفر |
| `20260726110000_inbox_items_intake_fields.sql` | 5 أنواع ENUM + 7 أعمدة جديدة قابلة للـ NULL على `inbox_items` | إضافية بحتة |
| `20260726120000_contacts_confidence_level.sql` | نوع ENUM جديد + عمود جديد + تعبئة تلقائية (backfill) من `confidence_score` | إضافية، `UPDATE` وحيد على عمود جديد فقط |
| `20260726130000_opportunity_milestone_checklist.sql` | جدول جديد `opportunity_milestones` + عمود `opportunities.technical_notes` | إضافية بحتة |

**تحقّق ما بعد التطبيق:**
- `supabase migration list --linked`: تطابق Local/Remote كامل لكل الـ 78 migration.
- `supabase db lint --linked --level warning`: نظيف، بلا أخطاء.
- تحقّق مباشر (قراءة فقط) عبر `supabase db query --linked`: الجدول والأعمدة الجديدة موجودة فعليًا؛ توزيع `confidence_level` على جهات الاتصال الثلاثين الحالية = NULL بالكامل (متوقَّع ومنطقي — لا أحد منهم كان له `confidence_score` أصلًا).
- فحص صحة الموقع المباشر: `https://agent.phc-sa.com/auth` → 307 (سليم)، `https://agent.phc-sa.com/` → 200 (سليم).
- **لا Edge Functions تأثرت** — لا شيء في `supabase/functions/` تغيّر خلال Phase 1-5، فلا حاجة لإعادة نشرها.

**مسار التراجع (Rollback):** لا يوجد down-migration جاهزة (سياسة هذا المستودع). التراجع اليدوي إن لزم:
- `20260726100000`: `COMMENT ON COLUMN public.leads.source IS NULL; COMMENT ON COLUMN public.leads.owner_id IS NULL;` (استعادة الحالة السابقة، بلا مخاطرة).
- `20260726110000`: `ALTER TABLE public.inbox_items DROP COLUMN client_type, DROP COLUMN project_type, ...` (كل الأعمدة السبعة) ثم `DROP TYPE` للأنواع الخمسة — آمن لأن لا كود حاليًا (بعد هذا النشر) يعتمد على غيابها إلا الواجهة الجديدة نفسها (ستفشل الكتابة لهذه الحقول فقط، لا كسر عام).
- `20260726120000`: `ALTER TABLE public.contacts DROP COLUMN confidence_level;` ثم `DROP TYPE public.contact_confidence_level;` — `confidence_score` الأصلي لم يُمَس، صفر فقدان بيانات.
- `20260726130000`: `DROP TABLE public.opportunity_milestones;` (يُسقط كل الـ CASCADE من `opportunities` تلقائيًا لأن العلاقة بالاتجاه الصحيح)، ثم `ALTER TABLE public.opportunities DROP COLUMN technical_notes;` ثم `DROP TYPE public.opportunity_milestone;`.
- **لا تُنفَّذ أي من عمليات التراجع أعلاه إلا بموافقة صريحة منفصلة** — كلها آمنة نظريًا لكنها تدميرية (DROP)، ولا داعي لها ما لم يظهر عطل فعلي.

---

## Current Branch
`main` — كل شيء مدموج. لا فرع عمل نشط حاليًا.

## Last Commit
`7fda781`/`4ce4248` — feat: sales data isolation, RFQ fields, Total Value protection, account delete (#143) — مدمج على main ومنشور للإنتاج (5 migrations).

## Current Goal
**لا يوجد — دورة الـ 5 مراحل (Phase 1-5) من طلب العميل الشامل مكتملة بالكامل: مصمَّمة، منفَّذة، مراجَعة، مدموجة.** ابدأ الجلسة القادمة بتحديد هدف جديد في `tasks/current.md`. ملخص المراحل الخمس (كل التفاصيل في `docs/CHANGELOG.md` وPRs #127-#131):
- **Phase 1** (PR #127): إصلاحات UX سريعة — حقول Intake جديدة، `contacts.confidence_level`، creatable-select، رسائل توضيحية، حذف Recent من الشريط الجانبي.
- **Phase 2** (PR #128): حوار "New Entry" موحَّد (5 نماذج → واحد بمصنِّف نوع) + إلغاء صفحتي RFQ & JIH Board وBOQ Center (أصبحتا تبويبين داخل Quotations، والروابط القديمة redirect لا حذف).
- **Phase 3** (PR #129): مندوبو المبيعات يهبطون على `/my-workspace` (لوحتهم الشخصية، كانت موجودة أصلًا) بدل `/command-center`؛ بطاقة "Team Target" مجمَّعة جديدة للإدارة.
- **Phase 4** (PR #130): ميزة جديدة بالكامل — جدول `opportunity_milestones` (7 عناصر ثابتة) + `opportunities.technical_notes`، بلوحتين جديدتين في صفحة الفرصة.
- **Phase 5** (PR #131): اكتُشف أن نموذج البيانات يدعم أصلًا عدّة مقاولين/فرص على نفس المشروع (`opportunities.project_id` + `main_contractor_id` منفصلان) — أُضيف عرض اسم المقاول + حالة الباكج + حالة BOQ لكل فرصة مرتبطة في صفحة تفاصيل المشروع.

**تنفيذ بلا subagents:** الـ subagent الأول في Phase 1 توقف بسبب "monthly spend limit" — المستخدم طلب إكمال كل شيء (Phase 1 تكملةً، ثم Phase 2-5 بالكامل) تنفيذًا مباشرًا بدون subagents وبدون توقف للمراجعة بين الخطوات ("لا ترجع لي في كل مرة... نفذ الان"). كل مرحلة: commit على فرع منفصل → push → PR → انتظار CI → مراجعة ذاتية للـ diff الكامل → دمج → المرحلة التالية.

**فحوصات وظيفية/QA تفاعلي:** مؤجَّلة لكل المراحل الخمس — لا توجد أداة متصفح في هذه الجلسة. Migrations الجديدة (Phase 4) لم تُنشَر للإنتاج بعد (بانتظار البوابة المعتادة).

## Completed (2026-07-26) — Phase 1: إصلاحات UX سريعة (spec → plan → تنفيذ)
طُلبت تعديلات شاملة من العميل (لقطات شاشة معلَّقة + نص عربي)، عولجت عبر `superpowers:brainstorming` (اكتشفت تناقضًا بين النص واللقطات حُلّ بسؤال المستخدم، واكتُشف أن نظامي Intake منفصلين — `lead-tender-inbox`/`discovery` — موجودان أصلًا) ثم `superpowers:writing-plans` (خطة من 10 مهام). التنفيذ بدأ بـ subagent-driven-development لكن **الـ subagent الأول توقف بسبب "monthly spend limit"** — المستخدم اختار إكمال التنفيذ مباشرة (بدون subagents) لبقية المهام.
- **9 مهام مُنفَّذة ومُلتزَمة** (commits `5a50f04`..`a309579` على `fix/phase1-quick-ux-fixes`): حقول Intake جديدة (Client Type/Project Type/Project Number/RFQ From/Date Received + Scope/Location كقوائم منسدلة)، `contacts.confidence_level` (High/Medium/Low يحل محل رقم مئوي)، قدرة "creatable select" جديدة في `ActionDialog` + تفعيلها في منتقي مشروع RFQ، رسائل توضيحية بعد الإنشاء، لوحة View Details على بطاقات RFQ، حذف قسم Recent من الشريط الجانبي.
- **⚠️ اكتشاف جانبي أثناء العمل (غير مرتبط بـ Phase 1، أُصلح بموافقة المستخدم في commit منفصل `052024a`):** صفحة Vendors كانت تكتب `reference_prices`/`internal_rating` مباشرة في `vendors` رغم أن migration من أسبوع (`20260719120000`) نقلتهما إلى `vendors_private` — كان سيفشل حفظ أي مورّد جديد بقيمة في أحدهما. اكتُشف فقط لأن `types.ts` الملتزم كان قديمًا (لم يُعاد توليده منذ ذلك الـ migration). أُصلح بـ `upsertVendorPrivateData()` جديدة + قصر الحقلين على المديرين في النموذج.
- **تحقّق كامل:** `bun run verify` نظيف، `bun run test:db` 45/45 pgTAP، `supabase db lint --local` بلا أخطاء. لم تُنشَر أي migration للإنتاج (توثيقية/إضافية بحتة، بانتظار البوابة المعتادة).
- **درسان تقنيان مهمان لهذه الجلسة:** (1) `supabase gen types typescript --local` يطبع سطر "Connecting to db 5432" على stdout — يجب فلترته (`grep -v "^Connecting to db"`) قبل الحفظ في `types.ts` وإلا يفسد الملف. (2) `types.ts` يحتوي كتلة أنواع مُضافة يدويًا آخر الملف (`ImportSplitProposal`/`AiAgentOutput`/`AiAgentCallResult`، معلَّمة "not yet in auto-generated schema") — أي إعادة توليد كاملة يجب أن تُبقي هذه الكتلة (خذها من git history إن أُعيد التوليد لاحقًا).

## Completed (2026-07-26) — فحص شامل للنظام + معالجة الفجوات المفتوحة
طُلب فحص شامل ("ما ينقص النظام؟")، ثم معالجة كل ما ظهر بالترتيب حسب الأهمية. القرارات الحقيقية (D1/D2 أدناه، ملفات Docker، دمج dependabot) طُلبت من المستخدم صراحة عبر أسئلة موجَّهة قبل التنفيذ — لم تُفترَض.
- **بق مُصلَح:** 4 ملفات contract test فاشلة (`ai-orchestrator.contract.test.ts`, `ai-orchestrator-hardening.contract.test.ts`, وملفان آخران متأثران بنفس الجذر) — السبب: `readdirSync(migrationsDir).find(f => f.includes("ai_orchestrator"))` يطابق 3 ملفات migration مختلفة، وترتيب `readdirSync` غير مضمون فيختار الملف الخطأ. أُصلح باستبدال المسار الصريح الكامل (نفس نمط `ai-orchestrator-idempotency-fingerprint.contract.test.ts` الصحيح أصلًا). `bun test src`: 438/438 ناجحة. `bun run verify`: نظيف بالكامل.
- **D1 (قرار مستخدم):** توسيع مطابقة التكرار العربية في `import-dedup.ts::compareSignals()` لتقارن `main_contractor` أيضًا (كانت معرَّفة في `DedupSignals` وممرَّرة من `import-pipeline/index.ts` لكن غير مقارَنة أبدًا — فجوة صامتة). اختبار جديد مضاف. التفاصيل والسبب في `docs/DECISIONS.md` (2026-07-26).
- **D2 (قرار مستخدم):** `leads.source = 'import'` قيمة رسمية الآن، وترك `owner_id` فارغًا عند إنشاء leads من الخادم مقصود — موثَّق في تعليقات `_shared/leads.ts` وmigration جديدة توثيقية بحتة (`20260726100000_document_leads_source_owner_id.sql`، `COMMENT ON COLUMN` فقط) **لم تُنشَر بعد** (بانتظار بوابة الموافقة المعتادة — لا تنشرها بدون موافقة صريحة منفصلة).
- **تنظيف:** حُذفت `.handoff/rbac-hardening-sprint8-*` (قديمة، مؤكَّدة غير منطبقة سابقًا). أُزيل worktree `d1-normalize-company-name` المحلي بعد تأكيد أنه مدموج بالكامل وملفاته غير المتتبَّعة مطابقة حرفيًا لنسخة main. صُحِّحت ملاحظة قديمة خاطئة في `docs/ROADMAP.md` (ملفات Docker كانت مُلتزَمة بالفعل منذ PR #113، وليست فجوة).
- **Dependabot:** دُمجت 3 PRs آمنة (#72 upload-artifact، #73 gitleaks-action، #74 checkout) بعد `gh pr update-branch` + CI أخضر بالكامل. PR #75/#76 (dependency bumps) **لم تُدمَجا** — `bun install --frozen-lockfile` يفشل عليهما (lockfile الذي أنشأه dependabot لا يطابق ما يحسبه bun)، ولا تُصلحان الاكتشاف التالي أصلًا.
- **⚠️ اكتشاف جديد أثناء الفحص (غير مُصلَح — أولوية عالية):** `bun audit` يطبع gzip خامًا غير مقروء بدل تقرير (bug في bun 1.3.14 نفسه، محليًا وفي CI)، مما أخفى ثغرتين **high** حقيقيتين موجودتين على main حاليًا: `brace-expansion` (عبر eslint) وpostcss (عبر vite) — كلاهما devDependency انتقالية لا تُشحَن للإنتاج، لكن فحص "Dependency audit" في CI أحمر على main نفسه بسببهما الآن. تفاصيل كاملة + خطة إصلاح مقترحة في `docs/KNOWN_ISSUES.md`.

## 🚀 تقرير النشر إلى الإنتاج — 2026-07-23 ~13:35 UTC
نُفِّذ بعد موافقة صريحة من المستخدم وتحقّق نظيف من الـ migration preflight (GitHub Actions run [30011068082](https://github.com/mophc-sa/phc-command-center/actions/runs/30011068082) — ناجح، migration واحدة معلّقة فقط، لا أخطاء schema).

**Migration:**
- `20260723120000_extend_delete_allowlist_import_batches.sql` — مُطبَّقة على `lrfdtoexyeghrzynapyn` عبر `supabase db push --linked`.
- تحقّق ما بعد التطبيق: `supabase migration list --linked` يُظهر تطابق Local/Remote الكامل، و`supabase db lint --linked` نظيف.

**Edge Functions (فقط اللتان تغيّرتا — لم يُنشر غيرهما):**
| Function | نسخة قبل | نسخة بعد | فحص صحة |
|---|---|---|---|
| `import-pipeline` | 31 | **32** | `curl` غير مصادَق → 401 (صحي) |
| `sales-os-api` | 38 | **39** | `curl` غير مصادَق → 401 (صحي) |
| `ai-orchestrator` | 26 | 26 (بلا تغيير، مؤكَّد) | — |
| `error-ingest` | 10 | 10 (بلا تغيير، مؤكَّد) | — |

**مسار التراجع (Rollback):** إن لزم التراجع عن الدوال، أعد نشر الإصدار السابق عبر Supabase Dashboard (Functions → Deployments → السحب لنسخة 31/38) أو `git checkout` للـ commit السابق ثم `supabase functions deploy`. للـ migration: لا يوجد down-migration جاهزة — التراجع اليدوي هو `CREATE OR REPLACE FUNCTION execute_approved_record_delete` بإعادة النسخة السابقة من commit `9a79e6c^` (قبل D5)، لا `db reset`/`migration repair` مطلقًا حسب سياسة الأمان.

**غير المُنفَّذ عمدًا (يحتاج تنفيذ يدوي):** الفحوصات الوظيفية (قسم 3 في قائمة التحقق) وUAT (قسم 6) — كلاهما يستلزم كتابة بيانات اختبار حقيقية إلى CRM الحي، وهذا يحتاج موافقة صريحة منفصلة حسب "Safety Rules" في deployment-governance.md ("import/commit CRM data without approval"). قائمة التحقق الكاملة محفوظة في Obsidian: `1. PROJECTS/PHC/PHC Command Center — Post-Deploy Checklist (Jul 23 2026).md`.

## Completed (أحدث دفعة) — إغلاق الفجوات المتبقية من مراجعات fresh-eyes
- **D4 (PR #118)**: أُضيف اختبار انحدار (`security-baseline.contract.test.ts`، commit `71dde38`) يقفل حذف `/team.tsx` وحماية `admin-settings.tsx` — تحقّق عبر negative control (إعادة إنشاء team.tsx مؤقتًا، تأكيد فشل الاختبار، ثم إزالته وتأكيد نجاحه).
- **D2 (PR #119)**: تشغيل فعلي (live smoke test) لكلا مساري `insertLeadServerSide` على Supabase محلي حقيقي (وليس source-contract فقط):
  - `run_protenders_ingest`: تأكيد أن try/catch (من إصلاح المراجعة السابقة) يعزل الصفوف الفاشلة صحيحًا، leads_created/leads_failed دقيقة، lead_stage='detected'، source='protenders'، audit_log مسجَّل.
  - `commit_candidates` (مسار leads): تأكيد أن الحقل الكامل (بما فيه research_notes، إصلاح المراجعة السابقة) يُمرَّر كاملًا، وaudit_log مسجَّل.
  - نُشرت كتعليق متابعة على PR #119.
- **D5 (PR #120)**: تشغيل فعلي كامل لتدفق الحذف المحكوم (request_delete→decide_approval→execute_delete) لسيناريوهين:
  - المسار السعيد: cascade ذري كامل (batch/files/rows→0)، فصل الأدوار الثلاثي مؤكَّد (sales_manager مرفوض من التنفيذ)، audit_log صحيح.
  - المسار المحروس: دفعة بها import_record_links ملتزمة → execute_delete يرفض بالضبط برسالة الخطأ المتوقعة من إصلاح المراجعة، والبيانات تبقى سليمة، execution_status='skipped'.
  - نُشرت كتعليق متابعة على PR #120.
- ملاحظة بنية تحتية مكتشفة: edge runtime المحلي (`supabase_edge_runtime_lrfdtoexyeghrzynapyn`) مربوط bind-mount بمجلد `supabase/functions` الخاص بـ worktree D1 فقط (أول واحد شُغِّل فيه `supabase start`) — لاختبار كود Edge Function من فرع آخر، يلزم نسخ الملفات مؤقتًا إلى D1 ثم `docker restart` (الـ runtime يخزّن الكود المُصرَّف ولا يعيد التحميل تلقائيًا). أُعيد D1 لحالته النظيفة بعد الاختبار.

## Completed (أحدث دفعة) — جولة مراجعة PR مستقلة (fresh-eyes review)
بعد فتح كل الـ 6 PRs، طلب المستخدم مراجعة مستقلة (subagent بلا أي سياق سابق عن كيفية بناء كل PR) لكل واحد، ونُشرت كتعليقات مراجعة فعلية على GitHub (`gh pr review --comment`). النتائج:
- **PR #116 (D1)**: ✅ Approve. لا ملاحظات Critical/Important. ملاحظتان Minor (توسّع مطابقة الأسماء العربية ليشمل project_name/contractor_name أيضًا — يستحق تأكيد منتج؛ فرق سطر واحد في عدّ الأسطر بوصف الـ PR).
- **PR #117 (D3)**: ✅ Approve with comments. لا ملاحظات Critical/Important. الفحص اليدوي عبر المتصفح لا يزال غير منجز (Chrome extension).
- **PR #118 (D4)**: ⚠️ Approve with comments. لا ملاحظات Critical/Important. يُنصَح بإضافة اختبار انحدار للحماية الأمنية (غير موجود حاليًا).
- **PR #119 (D2)**: ⚠️ Approve with comments. **وجدت Important حقيقي**: حلقة إدراج leads في run_protenders_ingest لم يكن لها try/catch — فشل صف واحد وسط 5 كان سيُسقط سجل التدقيق الكامل للدفعة ويُرجع 500 دون تسجيل ما نجح. **أُصلح فورًا** (commit `247feb1`): كل إدراج الآن محاط بـ try/catch، والاستجابة تُبلغ leads_created/leads_failed الفعليين بدل افتراض نجاح الكل. تحقّق typecheck/deno check/الاختبار القائم بعد الإصلاح.
- **PR #120 (D5)**: ⚠️ Approve with comments. **وجدت Important حقيقي**: تعليق الـ migration يدّعي "كل جدول يشير لـ import_batches لديه ON DELETE CASCADE" — خطأ؛ 4 أعمدة (على جداول CRM حية: import_source_profiles، account_interactions، quotation_updates، sales_actuals_monthly) هي ON DELETE SET NULL. تحقّقتُ بنفسي: **لا يوجد أي كود تطبيق يكتب على هذه الأعمدة الأربعة حاليًا** (grep شامل نظيف) — أثر أمني حالي = صفر، مجرد schema غير مُفعَّل لميزة لم تُبنَ بعد. **أُصلح** (commit `9a79e6c`): تصحيح التعليق فقط + ملاحظة لمراجعة الحارس (guard) إذا بدأت ميزة مستقبلية بملء هذه الأعمدة خارج مسار import_record_links.
- **PR #121 (D6)**: ✅ Approve with comments. لا ملاحظات Critical/Important — تحقّق المراجع المستقل من كل قيمة KPI سطرًا بسطر (بما فيها إعادة التحقق من إصلاح عمود stage الحرج) وأكّد صحتها. **وجدت Minor**: computeQuotationWinRatePct بلا اختبار وحدة مباشر لمعامل emptyValue (السلوك الوحيد الجديد في الدالة). **أُصلح** (commit `877db1a`): 3 حالات اختبار جديدة (61/61 ناجحة). الفحص اليدوي عبر المتصفح لا يزال غير منجز — **مُوصى به بقوة نظرًا لتأثير الـ PR على أرقام حقيقية**، وليس مجرد شكلية.

## Completed (الدفعة السابقة — بناء الـ 6 PRs)
- **PR #121**: توحيد KPI (Pathfinder D6) — لم يكن finding مؤكدًا، اكتُشف عبر `/investigate` هذه الجلسة: my-workspace.tsx يعرض رقمًا مختلفًا لنفس بطاقة KPI حسب دور المستخدم. اكتُشف bug إضافي أثناء التنفيذ (عمود stage مفقود من الاستعلام).
- **PR #120**: توحيد حذف import batches (Pathfinder D5) — الأعمق بحثًا. يتضمّن migration جديدة (لم تُنشر بعد — النشر منفصل وبوابة موافقة).
- **PR #119**: helper مشترك لإنشاء leads من الخادم (Pathfinder D2).
- **PR #118**: حذف صفحة `/team` غير المحمية (Pathfinder D4، أولوية أمنية).
- **PR #117**: نقل زر Scan Pipeline (Pathfinder D3).
- **PR #116**: توحيد company-name normalization (Pathfinder D1).
- PR #115/#114/#112/#113: migration preflight، AI Agent Outputs Review UI، RBAC + Docker محلي.
- **Pathfinder** (مسح معماري كامل، 2026-07-22): كل البنود الستة (D1–D6) الآن مُنفَّذة عبر PRs مفتوحة، ومراجَعة مستقلة مرتين. التفاصيل الأصلية في `PATHFINDER-2026-07-22/`.

## In Progress
- ⚠️ push إلى GitHub يحتاج حساب `gh` النشط = `mophc-sa` (وليس `moalagab`) — تم التبديل عبر `gh auth switch --user mophc-sa`، يبقى نشطًا ما لم يُبدَّل.
- متبقٍ (غير عاجل — قرار 2026-07-23): فحوصات وظيفية + UAT على الإنتاج — انظر `docs/DECISIONS.md`.
- ✅ (مكتمل 2026-07-27) عزل بيانات المبيعات + دور مالي + ترقيم RFQ + حذف الحساب — انظر تقرير الدفعة أعلاه.
- ✅ (مكتمل 2026-07-27) إصلاح Data Import (فقدان صامت للبيانات + صلاحيات system_admin) — PR #140/#141.
- ✅ (مكتمل 2026-07-27) ثغرة `brace-expansion` أُصلحت فعليًا عبر ترقية eslint 10.x.
- ✅ (مكتمل 2026-07-27) دفعة الإصلاحات التسعة المُبلَّغة من المستخدم (AI Draft، Agent Activity، creatable-select، Projects/Reference Library، RBAC، الجوال).
- **مهم لأي جلسة قادمة تلمس RLS**: `bun run verify` **لا** يشمل pgTAP (`supabase test db`) — اكتُشف هذه الجلسة أن migration عزل البيانات مرّت بكل فحوصات `bun run verify` لكن كسرت 2 من 45 اختبار pgTAP في CI (نسيان دور `viewer`). شغّل `supabase test db` محليًا أيضًا قبل أي push يمسّ RLS.
- فحوصات وظيفية/QA تفاعلي يدوي (لا توجد أداة متصفح في الجلسات الأخيرة) — يستحق جلسة QA مخصَّصة، خصوصًا الآن مع تغييرات RLS/عزل البيانات الجديدة (تحقّق يدوي بحساب مندوب مبيعات حقيقي موصى به بقوة).

## Next Task
- QA تفاعلي يدوي شامل عبر متصفح حقيقي — لم يُنفَّذ بعد، لا توجد أداة متصفح متاحة حتى الآن. **أولوية أعلى الآن** بسبب تغييرات عزل البيانات الحيّة.
- فرصتان موثَّقتان من فحص Data Import: ربط وكيلَي AI `data_cleanup`/`contact_mapping` بواجهة مستخدم؛ توحيد `relationship_resolver` مع `import_candidate_links`. راجع `tasks/backlog.md`.
- بيانات: تعيين أهداف فعلية لـ Faisal وAbdelrahman (10M لكل) في `sales_targets` — **محظور فعليًا**: تحقَّقنا مباشرة من `public.profiles` في الإنتاج (2026-07-27) ولا حساب لأي منهما في النظام حاليًا. يحتاج إنشاء/دعوة الحسابين أولًا (قرار عمل، ليس مهمة كود) قبل إمكانية التنفيذ.
- طبيعي: اختر بند جديد من `tasks/backlog.md` وانقله إلى `tasks/current.md` عند بدء الجلسة القادمة.

## Files Modified (شجرة العمل الآن)
- لا شيء غير مدموج — كل فروع Phase 1-5 دُمجت ({fix/phase1-quick-ux-fixes, feat/phase2-unified-entry-point, feat/phase3-role-dashboards, feat/phase4-milestone-checklist, feat/phase5-multi-contractor-monitoring} حُذفت بعد الدمج).
- `.claude/` (untracked)
- `PATHFINDER-2026-07-22/` (untracked — نتائج المسح المعماري)
- `docs/superpowers/plans/2026-07-22-company-name-normalization-unification.md`، `2026-07-22-scan-pipeline-relocation.md`، `2026-07-23-remove-team-page.md`، `2026-07-23-shared-lead-insert-helper.md`، `2026-07-23-import-batch-delete-unification.md`، `2026-07-23-dashboard-kpi-consistency.md` (untracked — من قبل جلسة Phase 1، لا تزال غير مُلتزَمة)

## Pending Decisions
- لا يوجد حاليًا — كل غموض Phase 1-5 حُسم عبر أسئلة للمستخدم أثناء البرينستورمنغ (انظر spec) أو بقرار تنفيذ مباشر صريح من المستخدم. القرارات المعلَّقة من الجلسات السابقة (D1/D2/Docker/rbac-hardening) كلها محسومة.
- بيانات: تعيين أهداف فعلية لـ Faisal وAbdelrahman (10M لكل منهم) في `sales_targets` — لم تُنفَّذ، تحتاج تأكيد هوية المستخدمين الفعليين أولًا (انظر `tasks/backlog.md`).

## Risks
- بيانات CRM حية: أي التزام/نشر يمرّ ببوابة موافقة (انظر deployment-governance.md).
- المشروع مربوط بـ Lovable — لا تُعِد كتابة تاريخ Git المدفوع (force-push/rebase/amend).
- فحص "Dependency audit" في CI أحمر على main حاليًا (انظر `docs/KNOWN_ISSUES.md`) — لا تفترض أنه أخضر عند فتح PR جديد.

## Commands
```bash
bun run dev            # تشغيل محلي
bun run verify         # typecheck + lint + test + build (البوابة قبل PR)
bun run test:e2e       # Playwright
supabase start && bun run test:db && supabase stop --no-backup   # اختبارات DB
```

## Notes
- Production Supabase: `lrfdtoexyeghrzynapyn` · Legacy (لا تلمسه): `xpoduufwoklvsbuhywsv`.
- Production Worker: `mophc-sa-phc-command-center` على `agent.phc-sa.com`.


## 2026-09-07 — فصل حسابات الاختبار بدون ترقية

أضيف Isolated Readiness: قاعدة Supabase مؤقتة داخل GitHub Actions، 13 حسابًا و5 عوامل MFA. لا أسرار إنتاج أو مشروع مدفوع. التحقق السحابي ونقل بوابات النشر ما زالا مطلوبين قبل تعطيل حسابات الإنتاج. راجع docs/isolated-readiness.md.

الفحص المعزول كشف 403 على notifications في القاعدة الجديدة: أضيفت مهاجرة 20260928130000 بمنح SELECT فقط، مع اختبارات عزل المستلم ومنع الحساب الموقوف. المهاجرة غير منشورة على الإنتاج.

التحقق التالي نجح في 74/75 اختبارًا وكشف أن لوحة القيادة تستدعي sales_report_insights تلقائيًا لدور viewer رغم رفض الخادم له. صارت الواجهة تشترط canManageSalesPipeline نفسها، مع مفتاح تخزين مؤقت خاص بالمستخدم والأدوار.

نقل فحوص الأدوار وMFA إلى قاعدة مؤقتة داخل GitHub Actions؛ Production Readiness يعتمد نجاحها ثم يفحص الدخول العام وحماية الصفحات على الموقع المنشور دون TEST_* secrets. لا تغيير لبوابة هوية canary أو الموافقة على النشر. تعطيل حسابات الإنتاج ينتظر نجاح المسار البديل على main.
