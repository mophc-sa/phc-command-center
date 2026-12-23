# AI agent charter — how every agent works (Mo, 2026-12-23)

The goal is to lower each person's daily load (finance, sales, management, every team), never to add tasks they must chase. This page maps each rule Mo set to what the system does today.

| Rule | Status | Where |
|---|---|---|
| Lead with the most important result; no repetition or filler | **Done** (prompt) | `WORKING_STANDARD` in `_shared/ai-prompts.ts`, in every agent's system prompt (test: `ai-prompts.test.ts`) |
| Say what needs a human action; urgent vs routine | **Done** (prompt) — wording only | same |
| Separate fact / forecast / suggestion | **Done** (prompt) | same |
| Never guess; say what is missing; no invented sources or links | **Done** (prompt) | same; agents have **no web access** |
| Cite sources for claims | **Partly** — only agents whose schema has a source field (`source_refs`), cited ids not shown to the agent are dropped by the server | `stripUncitedSources` |
| Do not just agree; flag a mistake or a better option | **Done** (prompt) | same |
| Compare options and recommend one | **Done** (prompt) | same |
| Say plainly when a task could not be completed | **Done** (prompt) | same |
| A task is done only when verified | **By design**: agents only propose; people confirm; the server writes through RPCs. No agent claims completion | base instructions + guardrail scanner |
| Research and read-only analysis, drafts, summaries, suggestions without asking | **Done** inside each agent's role and access checks | `AGENT_REGISTRY` |
| Batch non-urgent updates; tell urgent ones at once | **Done for finance** (`/finance` "Needs you today": urgent items as rows, routine ones grouped in one line; reads existing data, creates no tasks or notifications). **Sales already has** My Day + the daily automations. Not built: one cross-role brief, push for urgent. `daily_email_brief` batches email; `project_radar` is on demand. No cross-agent digest or urgent push | proposal below |
| Do not duplicate scheduled work that already exists | **Respected in the finance view** (inventory 2026-12-23: sales automations run daily at 04:00 UTC and raise risk flags such as overdue follow-ups; collections escalation 05:30; supplier overdue 05:15; meetings, outlook, research jobs). The new panel only reads. Still open for any future proactive job: Existing cron jobs: collections escalation, supplier overdue, meetings, outlook sync, target research. A new proactive job must be checked against them first | proposal below |
| Track project progress, next steps, deadlines, probable delays | **Partly**: `project_radar`, `project_job_notes`, `project_budget_variance`. No agent watches deadlines continuously | proposal below |
| Reliable external/web sources with links | **Not built.** Needs an approved search tool behind `ai-orchestrator` (never from the browser) | proposal below |
| Learn from corrections and preferences | **Built (2026-12-23), explicit not silent:** each person keeps up to 10 standing preferences in Settings; the orchestrator adds them to that person's own requests (wording, order, length only; cannot override rules). Decisions on outputs feed a per-person acceptance read (`ai_feedback_stats`). The finance tag suggester now records apply/dismiss. Not learned: anything from private content without the person writing it | proposal below |
| Suggest updating instructions when goals change; suggest new responsibilities | **First rules built**: Settings shows, from the person's own last 90 days, "you rejected most of agent X: add a preference" and "you accept most of agent Y: use it more" (needs 5 decided outputs). No change-of-goals detection | proposal below |

## Proposed builds (each needs Mo's go-ahead; none started)

1. **One daily brief per person** (extend `daily_email_brief`): one message, important first, urgent items flagged, non-urgent grouped. A separate urgent path only for overdue collections, a deadline within 48 hours, or a blocked approval. Before adding any job, list the existing cron jobs above and the notifications they already send, and skip what is covered.
2. **Preference memory per user**: a small table of the person's accepted/rejected/edited outputs and stated preferences, read by the prompt as context ("this person always rejects X"). The person can see and delete it. Nothing is learned silently from private content.
3. **Weekly "what I could take off you" note**: counts of what the person keeps doing by hand that an agent already drafts well (from acceptance rates), as a suggestion only.
4. **Web research tool** (optional): a server-side search step with a source allow-list, returning links the agent must cite; anything not from CONTEXT or a cited link is labelled as unverified.

Limits to know: the prompt rules shape wording, they cannot force a model to obey; the check is the review step and the acceptance rate per agent, which nobody has measured yet.
