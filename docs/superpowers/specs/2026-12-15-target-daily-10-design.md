# Target Accounts — Daily 10 first (plan v2, 2026-12-15)

## Decisions (Mo, 2026-12-15, AskUserQuestion)
- **D1 Start with the Daily 10** as the 2-week test instrument. Full cards and the research agent only after the test passes.
- **D2 Marie + Faisal.** Abdelrahman's 53 November leads are reassigned to them; whoever already has a relationship with a company keeps it.
- **D3 Research agent:** company and project names only, never a person's name. LinkedIn = prefilled search link, the rep pastes the URL. Every field cites its source; a person applies it.
- **D4 Sources:** two Google Sheets (both built 2026-12-14 from AI research chats, each with tabs المشاريع / دليل الشركات / جهات الاتصال):
  - `1Cf-CJkR…` "تحديد فرص المقاولين والمشاريع | المحادثة الثانية": 40 projects.
  - `1IiNTSJj…` "مشاريع وفرص اللوحات والإرشاد | 14 ديسمبر 2026": 36 projects (Qiddiya, Diriyah).
  - Overlap exists (e.g. Diriyah Opera House is in both).

## Evidence that shaped this
- November `targets-2026-11`: 109 leads, 224 follow-ups → **0 completed, 0 converted**. 77 of the 109 had a mobile on file, so the obstacle was not missing numbers.
- Logins: Abdelrahman 2026-09-30, Faisal 2026-12-03, Marie 2026-12-14 (0 activities by her since 11-15).
- New sheets: mobile numbers are almost all "غير متحقق"; many key persons are "اطلب مسؤول مشتريات الحزمة". **The callable number today is the company switchboard.** Contract values are whole-package values ("لا تخص اللوحات").
- Fable 5.2: the plan as first drafted re-ran November with more features; riskiest assumption = reps open the system daily. Orchestrator has no tool loop (`_shared/ai-providers.ts`), so a web-research agent needs new plumbing. `leads` has no company/project/contact FK (November used `extra_data.company_id`).

## v1 scope (this build)

```
 Google Sheets (2) ──export CSV──▶ scripts/targets/import.ts ──SQL tx──▶ companies / contacts / leads
                                       (tag targets-2026-12, dedupe, owner rule)       │
 November leads (109) ── reassign Abdelrahman → Marie/Faisal ─────────────────────────┤
                                                                                       ▼
 pg_cron 05:00 Riyadh Sun–Thu ─▶ target_daily_build(day) ─▶ target_daily_picks (frozen snapshot)
                                   rollover first, then target_priority() order          │
                                                                                         ▼
 My Workspace: "Today's 10" panel ─ one tap ─▶ target_pick_close(pick, outcome, note, next_date)
                                                 ├─ activity logged on the company
                                                 ├─ lead.next_touch_on
                                                 └─ pick.outcome / closed_at
 Sales Management: per rep  picks · closed · % · meetings  (Mo's weekly read)
```

### 1. Migration `2026121510xxxx_target_daily.sql`
- `leads.company_id uuid references companies` (the contractor = buyer of the signage package), `leads.contact_id uuid references contacts`, `leads.next_touch_on date`. Backfill `company_id` from `extra_data->>'company_id'` for the 109.
- `companies.phone text`.
- `target_daily_picks`: id, owner_id, pick_date (Riyadh), lead_id, rank 1–10, reason jsonb (score parts), rolled_over bool, outcome enum (`spoke`, `no_answer`, `meeting_booked`, `sent_info`, `wrong_contact`, `not_relevant`), note, next_touch_on, closed_at, closed_by. Unique (owner_id, pick_date, lead_id). RLS: owner sees own; sales_manager / bd_manager / MD / GM / CEO see all; writes only through the RPC.
- `target_priority(lead_id)` returns `(score int, parts jsonb, confidence text)`, deterministic, constants in the function (no weights table):
  - timing 35, and a gate: completed / handed over → excluded; under ~30% completion or stage design/excavation → parked (`next_touch_on` = revisit). Unknown completion = 0 points + confidence `low`, not a penalty.
  - relationship 25: won with PHC before 15 · existing/previous client 5 · quoted before 5.
  - value 20 on a log scale of the package value when known (giga packages must not swamp everything).
  - buyer identified 10: contractor named (not "غير متحقق").
  - manual tier 10: company A/B/C (`companies.extra_data.target_tier`, Marie/Mo set it).
  - `do_not_target` company → excluded.
- `target_daily_build(_day date)`: per owner in {Marie, Faisal}: unclosed picks from earlier days roll over first (keep their rank order), then fill to 10 by score among leads not touched in 14 days, not parked, not converted/rejected, `next_touch_on <= _day` or null. Idempotent per (owner, day). pg_cron `target-daily-10` at 02:00 UTC Sun–Thu.
- `target_pick_close(_pick_id, _outcome, _note, _next_touch_on)`: caller must own the pick (or be a manager); inserts an activity on the company (type call/meeting by outcome), sets lead `next_touch_on`, closes the pick. Second close = no-op error `already_closed`.
- `target_daily_summary(_from, _to)`: per owner: picks, closed, closed %, meetings, rolled over.

### 2. Import script `scripts/targets/import.ts` (Bun, local, like the price-book loader)
- Input: CSV export of the three tabs of each sheet (Mo or I export; no Sheets API — matches the SharePoint-bridge decision).
- Emits one SQL transaction file; nothing touches production until Mo runs it (same flow as `load-parts`).
- Mapping (Mo's card fields): project → `leads.project_name`; contractor → company (match by website domain, then normalised name) + `leads.company_id`; owner → `leads.extra_data.owner_name`; key person → contact (only if not "غير متحقق"); mobile → `contacts.phone` **only when verified**; LinkedIn → `contacts.linkedin`; company phone → `companies.phone`; website → `companies.website`; photos → `extra_data.photo_urls` (links only, no upload in v1); completion → `extra_data.completion` {value, as_of, source}; location → `leads.location`; next action / missing data / sources → `leads.research_notes` + `extra_data.sources`.
- Dedupe across the two sheets and against existing leads by `dedupe_key`; duplicates merge sources, never create a second lead.
- Owner rule: company with an existing account owner (or an opportunity owner among Marie/Faisal) → that person; else alternate by score so both get a similar total.
- Tag `targets-2026-12`; undo = delete by tag (leads cannot be deleted by the app; the script's undo runs as service role, like November's).

### 3. Data changes (with Mo's approval at run time)
- Reassign Abdelrahman's 53 November leads (D2).
- The 225 overdue November follow-ups: cancel with note "superseded by Daily 10" (proposed; asked separately because it changes history).

### 4. UI
- `TargetDailyPanel` at the top of My Workspace for Marie and Faisal: 10 rows (project · contractor · switchboard / mobile · score chip with "why" · rolled-over badge). Row opens a read-only card drawer (all Mo's fields, sources linked, LinkedIn search link prefilled with company + "procurement"). One tap → outcome menu → optional note → next date → done.
- Sales Management → new "Daily 10" line per rep for the week.
- USER_GUIDE: My Workspace, Sales Management, section 10 (limits), footer.

### 5. Tests
- pgTAP `target_daily.test.sql`: score gate (completed excluded, parked, do_not_target), unknown completion ≠ penalty, build fills 10, rollover first, idempotent rebuild, owner-only close, double close, RLS (rep cannot see the other rep's picks; salesperson without the lead gets nothing), summary math.
- Vitest: panel states (empty day, all closed, rolled-over), outcome menu.
- Import script: unit tests for mapping/dedupe/"غير متحقق" handling on fixture rows (no real names in fixtures).

### Gate after 2 weeks (Mo reads it Thursday)
Pass: ≥60% of picks closed with an outcome on ≥7 of 10 working days, ≥3 meetings per rep. Under 30%: stop building; it is a management/incentive problem. Pass → phase 2.

## Engineering review (2026-12-15) — changes applied to v1
1. **The import runs as a person, not as an agent source.** `lead_guard` refuses an insert with `auth.uid()` NULL unless the source is approved for agent use, and on production no source is (checked 2026-12-15, `'import'` included). November ran with JWT claims set to a person; `import.ts --as <email>` does the same, so the leads are a person's entry with `source='import'`. *(Corrected 2026-12-15: the first draft said the `import` source was approved.)*
2. **Owners are data, not constants.** `target_daily_owners(owner_id, daily_count, active)` seeded with Marie and Faisal by email lookup (profiles are provisioned by email; UUIDs differ per environment). Abdelrahman is simply not in it.
3. **"Touched" comes from activities, not a new column.** A lead counts as touched when its company has an activity in the last 14 days, whoever logged it and from wherever. Drop `leads.last_touched_at`; keep `leads.next_touch_on`.
4. **Day = `riyadh_date(now())`** (`20261006100000_daily_task_completion.sql:66`). Cron `0 2 * * 0-4` (05:00 Riyadh, Sun–Thu).
5. **Joint ventures.** "تحالف السيف + مدماك + CSCEC" is not one company. `leads.company_id` is set only for a single named contractor; a JV keeps the text in `main_contractor_guess` and still scores "buyer identified".
6. **Score honesty.** Completion is "غير منشورة" on most new rows, so timing is mostly unknown and the ranking leans on relationship and value at first. The card shows `confidence: low` and the missing fields rather than a confident number.
7. **Close is race-safe.** `target_pick_close` locks the pick `FOR UPDATE`; a second tap returns `already_closed`; a manager may close on a rep's behalf (recorded in `closed_by`).
8. **Rollover is visible, not capped away.** If 10 picks are still open, no new ones are added that day; the panel and Mo's line show "N rolled over". That is the adoption signal.
9. **Cron failure is visible.** No picks for today → the panel says the list was not built, and managers get "Build today's list" (same function, idempotent). Zero eligible leads → empty state naming why (all parked / all touched).
10. **Personal data.** Mobiles only when the sheet marks them verified; each personal field keeps its source URL and date in `extra_data.sources`; nothing personal goes to an AI provider in v1 (no AI in v1 at all).
11. **Tests live in `supabase/tests/*.test.sql`** (pgTAP, existing layout) and Vitest next to the component.

Failure map:

| Failure | Trigger | Handled by | User sees |
|---|---|---|---|
| Cron did not run | pg_cron down / function error | `build_now` for managers; summary shows 0 picks | "Today's list was not built" |
| Double tap | network retry | row lock + `already_closed` | first result kept |
| Lead converted/rejected after pick | another page | close still allowed; next build skips it | badge "converted" |
| Owner inactive | row `active=false` | build skips | — |
| Import duplicate | same project in both sheets | dedupe_key merge | one lead, merged sources |
| Import run twice | operator | tag + upsert by dedupe_key | no duplicates |

## Phase 2 (after the gate, not in v1)
- Full card page with edits, photo uploads (`document_links` entity `lead`), company tier editing.
- `target_research` agent in `ai-orchestrator`: on demand, company/project names only, Google News RSS + a PHC project-news list + provider web search; needs a tool-loop path in `_shared/ai-providers.ts` and per-lead caps (≤5 searches, ≤3 fetches), daily and monthly budget, fail closed. Output = field proposals with source URLs into `field_provenance`; a person applies.
- Market radar for new targets (Google News RSS + GDELT, PHC keywords) feeding `/discovery`.

## NOT in scope
Google Sheets API sync · LinkedIn scraping · person-name search · automated messages (only a human click sends) · ML scoring · weights table.

## Open
- Cancel the 225 overdue November follow-ups? (proposed yes)
- 10 a day for Faisal too, or Marie only? (plan: both, constant)
