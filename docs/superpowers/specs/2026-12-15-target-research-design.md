# Target research ("باحث العملاء") — design

2026-12-15 · branch `feat/target-research` (on `feat/target-daily-10`, PR #461) · status: design v2 after Fable 5.2 review, approved in direction by Mo

The Daily 10 ranks the accounts we already have. This adds the system finding new ones: news, project-news sites and Google, every working day, into the Discovery review queue. A person accepts a find before it can reach anyone's Daily 10.

## Decisions (Mo, 2026-12-15)

| # | Decision |
|---|---|
| R1 | The search runs **inside the system, on a schedule** (Google News and Apify), not as sessions on Mo's Mac. agent-reach stays a local tool for on-demand deep dives. |
| R2 | **Companies and projects only.** No LinkedIn scraping, no person profiles; D3 stands. |
| R3 | **Spend cap $150 a month** for Apify and the AI extraction together; the search stops itself at the cap. |
| R4 | Built **after the Daily 10 is deployed, without waiting for its two-week gate** (amends D1 for the research part only). |
| R5 | Discovery is fixed in the same change, because it becomes the review queue: one score, sorted, evidence shown, accept/reject. |
| R6 | **Apify from the start** (Mo, against Fable's advice to start on Google News alone). Its spend sits inside the same $150 cap. |

## What the Fable 5.2 review changed (v1 → v2)

1. **Timing.** An award is 12–24 months before signage is bought. A `too_early` find is no longer discarded: it becomes a lead held with `next_touch_on` = award date + an offset by project type, so it returns when the timing is right. Accept requires a stage and a contractor. "افتتاح مول قريبًا" is dropped (too late).
2. **Review load is the limit, not money.** At most **5 new research leads a day**, highest confidence first. Lead creation pauses while more than **25** research leads wait for review. A `detected` lead nobody reviews in 30 days is archived.
3. **Dedupe.** Items are deduped on a normalised title hash before any AI call (one story, ten publishers). `normalize_project_key` folds Arabic (أإآ→ا, ة→ه, ى→ي, drops "مشروع") as well as English filler. "Possible duplicate" uses `pg_trgm` similarity against open leads **and** open opportunities, never an automatic merge.
4. **Headlines carry little.** Google News RSS gives a title, not a snippet. v1 extracts only `relevant`, `reason_code`, `project_name`, `owner_company`, `contractor_company`, `stage`, `city`, `confidence`. No `completion_pct`, no `value_text`.
5. **Time.** The collector is split: `mode=fetch` once a night, `mode=classify` every 15 minutes for two hours, newest first. Items are claimed with `FOR UPDATE SKIP LOCKED` so overlapping runs never double-spend.
6. **Own AI quota.** Service calls are billed today as `mailbox` (info@'s 300 a day, `ai-orchestrator/index.ts:473`). Research gets its own `research` usage kind (200 calls a day), so it cannot starve mail triage. It keeps the existing service identity: a separate profile would mean a new account, which only Mo can create.
7. **AI half of the cap.** The orchestrator records tokens, not dollars. The collector books a fixed per-call estimate to `research_runs` before each call and re-checks the cap every 10 items. Apify's own monthly account limit is the hard backstop.
8. **Outages.** Copied from `info-pass.ts`: `AI_NOT_CONFIGURED` (HTTP 200), 429, 5xx and timeouts spend no attempt and set a backoff; a bad item spends one. `pg_net` does not retry: the `when:7d` window overlap is the recovery. A failed source never blocks the others.
9. **Queries.** Owners are paired with a contract term (not bare "NEOM"). Client queries rotate weekly; at most 40 fetches a run. Added sources and owners below.
10. **Apify kept (R6).** Fable advised deferring it; Mo chose to include it. **Deferred:** `research_queries.created_by`, the per-query report screen (a SQL view for month one), and the "reached a Daily 10 / meetings" attribution.
11. **Injection.** A matched company is a **suggestion** that Accept confirms; the AI never sets `company_id` (it carries the 25-point relationship score). The collector never fetches article URLs.

## Flow

```
pg_cron 00:30 UTC Sun–Thu ── research-collect mode=fetch  (no AI)
   │ budget check → due queries (≤ 40) → Google News RSS + Apify google-search (reserve → run → settle)
   │ new items: unique normalised URL AND unique title hash → research_items 'new'
   ▼
pg_cron every 15 min 00:45–02:45 UTC ── research-collect mode=classify
   │ stop if: cap reached | 5 research leads today | > 25 waiting review
   │ claim newest 'new' items (FOR UPDATE SKIP LOCKED), stop at 120 s
   │ book estimate → POST ai-orchestrator agent=target_research (usage kind 'research')
   │ outage → no attempt spent, backoff     bad item → attempts+1
   └─ rpc research_ingest(item, result)
   ▼
research_ingest  (SQL, service_role only)
   ├─ not relevant             → item 'irrelevant' (reason kept for source quality)
   ├─ exact lead key match      → evidence on that lead, item 'merged'
   └─ new                       → lead 'detected', source 'research:news' | 'research:google',
                                  too_early → next_touch_on set, possible duplicate + company suggestion stored
   ▼
Discovery "New": sorted by priority, evidence links, possible duplicate, suggested company
   ├─ Accept (needs stage + contractor; confirms or clears the company) → 'research'
   └─ Reject → reason code          30 days unreviewed → archived
```

The AI step stays behind `ai-orchestrator` (CLAUDE.md): `research-collect` is a collector, as `outlook-sync` is for info@. The agent sees one item's title, publisher and date. It has no tools and fetches nothing.

## Pieces

### 1. Migration

- `research_settings` (one row): `monthly_cap_usd` 150, `daily_lead_cap` 5, `review_backlog_max` 25, `fetch_cap` 40, `ai_call_estimate_usd`, `active`.
- `research_queries`: `kind` (`news_rss` | `google_search`), `query`, `lang`, `rotation` (`daily` | `weekly`), `active`, `last_run_at`.
- `research_runs` (spend ledger): `month`, `provider` (`ai` | `apify`), `reserved_usd`, `cost_usd`, `status`, `items`, `query_id`. `research_reserve()` takes an advisory lock and refuses below $1 remaining.
- `research_items`: `url` (unique, normalised), `title_hash` (unique), `title`, `publisher_host`, `published_at`, `query_id`, `status` (`new` | `irrelevant` | `merged` | `lead` | `failed`), `reason_code`, `lead_id`, `attempts`, `retry_after`.
- `source_registry` rows `research:news` and `research:google` (`approved_for_agent_use = true`); Mo's `db push` is the approval, recorded in DECISIONS.
- `target_pick_owner(_company, _contractor_text)`: the import's `pg_temp.td_pick_owner` promoted, one owner rule for both.
- `normalize_project_key(_name)` with Arabic folding; `pg_trgm` index for "possible duplicate".
- `research_ingest(_item_id, _result jsonb)`, SECURITY DEFINER, service_role only; re-validates enums and lengths.
- `reserve_ai_usage` gets the `research` kind.
- `lead_priorities(_ids uuid[])` (done locally).
- Archive job for `detected` research leads older than 30 days; pg_cron entries guarded like `target-daily-10`.

### 2. Collector `supabase/functions/research-collect`

- `_shared/research-rss.ts` (done, ported from Mo HQ): capped reader, decodes once, http(s) links only. Google News `hl=ar&gl=SA` / `hl=en&gl=SA`, `when:7d`.
- Outage/backoff copied from `outlook-sync/info-pass.ts`.
- Spend and runs are in `research_runs`; the function logs counts and codes only. The scheduler key is the existing Vault `outlook_sync_key`, so no new collector secret.
- Port of Mo HQ `fleet/apify.ts` (reserve → run with `maxTotalChargeUsd` → settle), `APIFY_TOKEN` as a Supabase secret Mo sets, never logged.

### 3. Agent `target_research` (`serviceCallable: true`, usage kind `research`)

Strict output, **no person fields**:

```
relevant: boolean
reason_code: ok | not_ksa | not_a_project | no_fitout_scope | completed | too_early | duplicate_story
project_name, owner_company, contractor_company, city: string | null (≤ 160)
stage: project_stage | null      confidence: high | medium | low
```

The prompt says companies only, ignore people. The headline is untrusted data: no tools, schema-bound, re-validated in SQL. Evidence kept is title, URL, publisher, date, never a quote.

### 4. Discovery

- One score: the Daily 10 priority with its reasons (done locally).
- Sorted by priority (done locally). A "Research" filter.
- Evidence links, "possible duplicate of …", suggested company.
- **Accept** (needs stage + contractor; confirms or clears the suggested company) and **Reject** with a reason code (`not_signage`, `duplicate`, `not_ksa`, `too_small`, `other` + text).

### 5. Measuring it

A SQL view per source and per query for the last 4 weeks: items, relevant %, accepted %. A query with no accepted find in 4 weeks is switched off.

## Seed queries (editable rows; Mo approves before the first run)

- **Award, Arabic:** "ترسية عقد" فندق الرياض · "ترسية عقد" مستشفى · "توقيع عقد" تنفيذ برج · "ترسية" مشروع مول (Jeddah, Dammam, Makkah, Madinah variants) · بدء أعمال التشطيبات.
- **Award, English:** "main contract" awarded Riyadh hotel · "contract awarded" Saudi mall · "fit-out contract" Saudi Arabia · "main contractor" Saudi tower.
- **Owners, each with "awarded" / "ترسية":** ROSHN · Diriyah Company · Qiddiya · Red Sea Global · NEOM · KAFD · King Salman Park · Expo 2030 Riyadh · Jeddah Central · Masar Makkah · Rua Al Madinah · Saudi Downtown Company · RCU AlUla · New Murabba · SEVEN · Sports Boulevard · NHC · Matarat · RCRC.
- **Hotel signings** (state an opening year): "hotel management agreement" Saudi · "توقيع اتفاقية إدارة فندق".
- **Contractors, with "wins" / "ترسية":** main and fit-out contractors from our companies table.
- **Our clients** (weekly rotation): companies with a won deal.
- **Sites via `site:`:** constructionweekonline.com · zawya.com · argaam.com · mubasher.info · maaal.com · aleqt.com · hoteliermiddleeast.com · saudiprojects.net · spa.gov.sa · arabnews.com · saudigazette.com.sa · meed.com (headlines only, paywalled).

## Tests

- **Deno:** RSS reader (done); title-hash dedupe; classify stops at the lead cap, the backlog cap, the money cap and 120 s; outage spends no attempt; agent schema refuses person fields.
- **pgTAP:** `research_ingest` (new → `detected`; same key → merged; similar name → flagged, not merged; too_early → `next_touch_on`; company only suggested; service_role only); cap; Arabic folding; `lead_priorities`; a `detected` lead never reaches the Daily 10 (in #461).
- **Bun:** Discovery sort and hold labels (done); accept needs stage and contractor; reject reason codes.

## Release (each step Mo's approval)

1. `db push`.
2. Mo sets `APIFY_TOKEN` in Supabase (the collector reuses the Vault scheduler key).
3. Deploy `research-collect` and `ai-orchestrator`.
4. Deploy the frontend.
5. Mo reviews the seeded `research_queries` rows, then sets `research_settings.active = true`; first run watched.

## Not in scope

- LinkedIn of any kind beyond the existing search link. Person names or contacts from research.
- Fetching article pages. Etimad and paid portals (BNC, MEED paywall).
- Google Maps enrichment of a contractor's phone and website (companies only, after accept): next step.
- Auto-accept, and any email or message to anyone.
