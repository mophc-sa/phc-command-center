# PHC Command Center — User Guide
### دليل استخدام النظام

> **What this document is.** A complete walkthrough of how work flows through the system,
> from the moment an enquiry arrives to the moment a project is awarded and handed over —
> and what each role is expected to do at each step.
>
> Everything here describes the system **as it actually behaves today**, verified against
> the code and the production database on 2026-08-05. Where the system does not yet do
> something, it says so in [Section 10 — Current Limitations](#10-current-limitations).

---

## Table of contents

1. [The one-minute mental model](#1-the-one-minute-mental-model)
2. [Roles — who can do what](#2-roles--who-can-do-what)
3. [Signing in](#3-signing-in)
4. [The master workflow](#4-the-master-workflow)
5. [Step by step, stage by stage](#5-step-by-step-stage-by-stage)
6. [The Tender track and conversion to JIH](#6-the-tender-track-and-conversion-to-jih)
7. [Page-by-page guide](#7-page-by-page-guide)
8. [Your daily routine by role](#8-your-daily-routine-by-role)
9. [Rules the system enforces](#9-rules-the-system-enforces)
10. [Current limitations](#10-current-limitations)

---

## 1. The one-minute mental model

PHC sells signage packages into construction projects. An enquiry can reach us in one of
two commercial situations, and **the system keeps these two on separate tracks**:

| | **JIH — Job In Hand** | **Tender** |
|---|---|---|
| Situation | The contractor **already has** the project | The contractor is **still bidding** for it |
| Our odds | High — the package is real | Low until the main contract is awarded |
| Lives in | `Opportunities` | `Tender Monitor` |
| Priority | **Higher.** Work these first | Monitor, don't chase |
| Goal | Drive to **Awarded** | Find out who won, then convert to JIH |

Everything else in the system exists to serve that: get enquiries in cleanly, classify
them onto the right track, move JIH opportunities forward one gated step at a time, and
keep tenders from going stale.

**Three ideas worth internalising:**

- **A project is not an opportunity.** One master project (e.g. *KAFD Station A07*) can
  carry several opportunities — one per bidding contractor — each with its own value,
  stage, and quotation history. When the main contract is awarded, only one of them
  becomes the live JIH.
- **Nothing important happens without a record.** Stage moves, approvals, deletions, and
  value changes are all written to history. There is no silent edit.
- **The system asks you for the *next action*, not just the status.** A record with a
  stage but no next action will start nagging you.

---

## 2. Roles — who can do what

There are 11 roles. **A user can hold more than one** — permissions are additive.

| Role | Arabic | Core job |
|---|---|---|
| `system_admin` | مسؤول النظام | Platform, users, imports. **No commercial authority.** |
| `managing_director` | العضو المنتدب | Final commercial sign-off |
| `general_manager` | المدير العام | Final commercial sign-off |
| `sales_manager` | مدير المبيعات | Owns the pipeline, approves stage moves |
| `bd_manager` | مدير التطوير | Business development, commercial review |
| `sales_ops` | عمليات المبيعات | Data quality, pipeline hygiene |
| `finance_manager` | المدير المالي | Values, margins, finance approval |
| `estimation_manager` | مدير التقدير | Cost approval on discounts |
| `salesperson` | مندوب مبيعات | Owns their own deals end to end |
| `viewer` | مطّلع | Read only |
| `ceo` | — | Legacy. Kept only for existing data |

> **Finance and Estimation are one person at PHC — Ahmed Zaid.** The system keeps them
> as separate roles because they answer different questions ("is this above our cost?"
> versus "does this fit our margin?"), and one person can answer both. So the BAFO chain
> below is four steps but **three people**: requester → Zaid (two steps) → executive.

### The permissions that matter day to day

| Action | Who |
|---|---|
| Create records (leads, contacts, RFQs, opportunities, follow-ups) | Everyone except `viewer` and `system_admin` |
| **See other people's deals** | Everyone **except `salesperson`** — a salesperson sees only their own |
| Move an opportunity to Verbally Awarded / Contract Received / Won | `sales_manager` + executives. Others may only **request** it |
| Edit **Total Value** | `finance_manager`, `bd_manager` **only** |
| Edit the **RFQ / project number** | `sales_manager` **only** (`system_admin` for repairs). `bd_manager` lost this on **2026-10-19** at the manager's request |
| Edit a deal's **inputs** — client details, contact person and job title, relationships, next action, win probability | The deal's **owner** + `sales_manager`, `bd_manager`, `sales_ops` and executives (since **2026-10-19**; before, the owner could not) |
| Post a **project update** | Same people as above |
| Record a **sample or drawing step** | Everyone who can see the deal, except `viewer` and `system_admin` |
| **Approve or decline a sample request** | `sales_manager` + executives (since **2026-10-22**) |
| Use **Discussion** on an opportunity | `general_manager`, `sales_manager`, `bd_manager`, `system_admin` |
| Assign an owner to a deal **that already has one** | `sales_manager` + executives |
| Assign an owner to a deal **with no owner** | `sales_manager` + executives + `bd_manager` + `sales_ops` |
| Execute a delete | `system_admin`, `bd_manager` — **and only after someone else approved it** |
| **BAFO / discount approval (4 steps)** | Each step needs its own business role. **`system_admin` alone can decide none of them** |
| Review AI output | `system_admin` + commercial managers |

> **Note the deliberate split:** `system_admin` can run the platform but **cannot approve a
> commercial decision**. A commercial manager can approve deals but cannot administer the
> platform. This separation is intentional — don't work around it by stacking roles.
>
> Since **2026-08-12** this holds in the database, not only in the interface. `system_admin`
> previously carried an override on all four BAFO steps and on Total Value, so a single
> administrator could approve an entire discount alone. If you hold `system_admin` **and** a
> business role, the authority comes from the business role — and the audit trail records it
> that way.

---

## 3. Signing in

1. Go to the app URL and sign in with your work email.
2. **If you hold `general_manager`, `finance_manager`, `sales_manager`, `system_admin`, or
   `managing_director`, two-factor authentication (TOTP) is mandatory.** On first sign-in
   you'll be sent to MFA setup — scan the QR code with an authenticator app. Every session
   after that requires a code.
3. These same five roles are **signed out automatically after 30 minutes of inactivity.**
4. A new account starts as *pending approval* and cannot see anything until an admin
   activates it.

**Where you land depends on your role:**

- `salesperson` → **My Workspace** (`/my-workspace`) — your personal targets and deals
- General manager / executives, sales manager, finance manager → **Command Center** (`/command-center`) — the company report
- `viewer` and other roles → **My Workspace**

Since 2026-11-17 the Command Center is **management only**: anyone else who types its URL is sent to My Workspace.

**Language:** use the toggle in the top bar to switch between English and العربية. The
entire interface, including right-to-left layout, switches with it.

**Colour on a card means something.** Each KPI carries a coloured icon and a coloured
edge, and the four are a vocabulary rather than decoration: **amber** is money, **green** is
an outcome already banked, **blue** is a count or a rate, and **red** is exposure or loss.
The page itself stays the same warm neutral it always was — the colour is inside the cards,
the charts and the figures, nowhere else.

**A green or red change pill appears only where there is something to compare to.** Most
tiles here measure current state, and yesterday's state was never recorded, so most tiles
carry no pill at all — that is the honest answer, not a missing feature. Where a pill does
appear, the arrow shows which way the number moved and the colour says whether that is
welcome: more opportunities is green, more losses is red, and the same arrow can be either.

**Digits stay Western in both languages.** Arabic shows `63,407,478`, not `٦٣٬٤٠٧٬٤٧٨` —
month names, weekday names and currency names are still Arabic, only the numerals are not.
This is deliberate: every document you reconcile a figure against — the ERP, a supplier
quotation, a bank statement, a BOQ line — is written in Western digits, and a number you have
to transliterate before you can compare is a number you will not check. Dates are Gregorian on
both sides of the toggle, so the two languages never name different days for one record.

---

## 4. The master workflow

```mermaid
flowchart TD
    A["➕ New Entry<br/>one form, on every page"] --> B{"Project Type<br/>set on the form?"}

    B -->|"JIH — contractor<br/>already has the job"| D["🟠 JIH TRACK<br/>opportunity + linked RFQ<br/>+ company + contact<br/>+ follow-up + activity"]
    B -->|"Tender — contractor<br/>still bidding"| E["🔵 TENDER TRACK<br/>tender created<br/>(no opportunity yet)"]
    B -->|"not set, or no<br/>project name"| I["📥 Inbox<br/>unclassified"]

    I --> B2{"Manual classify"}
    B2 -->|RFQ| D
    B2 -->|Tender| E
    B2 -->|Company| C1["Create Account"]
    B2 -->|Contact| C2["Create Contact"]
    B2 -->|Project| C3["Create Project"]
    B2 -->|Incomplete| C4["Send to Missing Data"]
    B2 -->|Duplicate| C5["Mark Duplicate"]

    D --> D1["rfq_received"]
    D1 --> D2["jih"]
    D2 --> D3["jih_bafo"]
    D2 --> D4["under_negotiation"]
    D3 --> D4
    D4 --> D5["🔒 verbally_awarded"]
    D2 --> D5
    D3 --> D5
    D5 --> D6["🔒 contract_received"]
    D6 --> D7["contract_signed"]
    D7 --> D8["🔒 won = AWARDED"]
    D6 --> D8
    D8 --> D9["📦 Production project<br/>created automatically"]

    E --> E1["tender_identified"]
    E1 --> E2["tender_under_process"]
    E2 --> E3["tender_bafo"]
    E2 --> E4["award_negotiation"]
    E3 --> E4
    E2 --> E5["awarded_to_contractor"]
    E4 --> E5
    E5 --> E6["converted_to_jih"]
    E6 --> D2

    D1 --> X["lost / on_hold"]
    D2 --> X
    D3 --> X
    D4 --> X
    E1 --> Y["tender_lost_or_archived"]
    E2 --> Y

    style A fill:#f59e0b,color:#000
    style D fill:#f59e0b,color:#000
    style E fill:#3b82f6,color:#fff
    style D8 fill:#16a34a,color:#fff
    style D9 fill:#16a34a,color:#fff
    style D5 fill:#fbbf24,color:#000
    style D6 fill:#14b8a6,color:#fff
```

🔒 = **gated stage.** A salesperson can only *request* it; a commercial manager approves.

**Two things worth reading off that diagram:**

- **The form routes itself.** Setting Project Type and a project name is the whole of
  classification — there is no separate step for a routable entry. The Inbox and its manual
  classify exist for what genuinely can't be routed.
- **The Production project appears at the end, not the start.** It is created automatically
  when an opportunity reaches `won`. Nothing you do at intake creates one, and nothing should.

---

## 5. Step by step, stage by stage

### Step 1 — One form, from anywhere

**Button:** **+ New Entry** in the top bar. It is on every page — you never have to navigate
somewhere first to start.

This is the only entry form in the system. Everything arrives through it: an RFQ, a tender,
a market rumour, a half-captured lead. Fill in what you know — you do **not** need everything
up front. The system gives the request its **Project Code** automatically — **`FA-26-0015`**:
the code of the person entering it, the year, the sequence. Don't type one.

**Two fields decide where it goes:**

| Field | Effect |
|---|---|
| **Project Type** = JIH | Straight onto the JIH track |
| **Project Type** = Tender | Straight onto the Tender track |
| **Project** (name) | Required alongside the type — a type with nothing attached isn't enough to route on |

Everything else is optional and can be filled in later.

> **The single most consequential decision in the system is JIH vs Tender.** Ask one question:
> *does this contractor already have the project?* Yes → **JIH**. No, they're still bidding →
> **Tender**.

**Other useful fields at intake:** Source · Client type · RFQ from · Scope · Location ·
Deadline · **Evidence** (paste the email link, or attach a file — both work) · Assigned owner ·
**Job title** of the contact person (since 2026-10-19 — it follows the contact onto the deal page) ·
**Site stage** and **Project completion %** — where the building stands and how far along it is.

**Site stage (2026-10-22).** One closed list, in the order a building goes: *Planning · Design ·
Main contract in tender · Main contract awarded · Excavation · Structure · MEP & finishing ·
Handover · Completed*, plus *Under construction (phase not given)* for when you only know it is
being built. Leave it blank if nobody said. It goes onto the deal when the request is approved,
and from then on it moves through **Project updates** on the deal page, like the %.

**Autofill in blue (2026-10-19).** Type a company the system already knows and the empty
contact fields fill themselves from that company's last request: contact name, job title,
phone, email, client type, main contractor and consultant. Those fields show **in blue with a
Confirm button**. Press **Confirm** if the value is still right, or just change it. The form
will not save while a blue field is unconfirmed, so nothing old slips in unnoticed. Fields you
already typed are never overwritten.

**Requests that arrive at info@ (2026-10-23).** Not every request is typed in. The system reads
`info@` every 5 minutes. A quotation request or RFQ becomes a request in the inbox, with the
location, the client's RFQ number, the estimated value and the scope filled in where the email
states them. It carries the **Email to info@** chip, and is assigned to the client's account
owner, or waits for the sales manager to assign it. Everything else waits in **info@ mail — to
route** at the top of the Lead & Tender Inbox page, where a sales manager, BD or sales ops
forwards it to a colleague's Outlook, turns it into a request (**This is an RFQ**), or dismisses
it. Forwarding and dismissing ask you to confirm first. Newsletters and spam are not listed one by
one: a **Newsletters & spam** line with a count and **Dismiss all** (it confirms) clears them. Open the group and glance at it before **Dismiss all**: a client who writes through a mailing tool can land there. Mail
that arrived before the system was switched on is listed under **Not sorted — route by hand**
(the AI does not sort old mail).

### Step 2 — Save. It goes for review.

**Changed 2026-08-18.** Saving no longer creates the opportunity or the tender
straight away. The request lands in **Opportunity Review** at the top of Intake,
and a **Sales Manager or BD Manager** decides what happens to it. Either one of
them alone is enough — they do not both have to sign.

| Decision | What happens |
|---|---|
| **Approve for Pricing** | Exactly what used to happen on save: a JIH request becomes an opportunity with its RFQ; a tender goes to the Tender board. |
| **Need Information** | Comes back to you with what is missing, who owes it, and by when. Open the row: under the details is a **clarification email for the client** *(2026-12-14)*, written from the reviewer's items (or, if none were typed, from what the request is missing) with the due date, in the language you are using. Read it, copy it and send it from your own email; the system sends nothing. Fix it and press **Resubmit** — you do not need a manager to hand it back. |
| **Monitor** | Real, but nothing to do yet. It stays visible and out of the pipeline. |
| **Reject** | Closed, with a reason. The reason is required. |

Everything you type is still one form and one save. The only change is that a
second pair of eyes sees it before it becomes a live deal.

**Changed 2026-12-15 — a reviewer saves and sends to pricing in one step.**
If you can approve intake yourself (BD Manager, Sales Manager, GM and above),
the New Intake button reads **Save & send to pricing** — حفظ وإرسال للتسعير:

1. The first section asks only what pricing needs: **source, request type,
   project, company, deadline**, the file or link, and **BOQ received**.
   Contact name and phone are no longer required for you; add them if the
   email has them.
2. No BOQ ticked? Write the **pricing assumption** in the same section (one
   sentence, as on the review queue). The form says so before it saves.
3. Press **Save & send to pricing**. The request is saved and approved in one
   go, and you land on the **deal page**, where the Pricing card shows the
   file's state. A government/owner tender lands on the Tender board instead.
4. **Estimation gets a bell** ("A new RFQ is waiting for pricing, due …") and
   the file appears on `/pricing` with the **deadline in the Due column**.
   You do not need to email Zayed.

Request type **Unknown** is not sent anywhere: it is saved for review as
before. Salespeople see the form unchanged and their requests still go to the
review queue. If the save works but the approval is refused, the message says
so and the request waits in the review queue — it is not saved twice.

**Changed 2026-12-16 — the form fills itself from the email.** At the top of
New Intake there is a box **From an email — من إيميل**:

1. In Outlook on the web, open the RFQ email (or Faisal's "proceed with
   pricing" forward) and copy its link from the address bar. In desktop
   Outlook, select the email's text and copy it instead.
2. Paste it in the box and press **Read email — اقرأ الإيميل**. Your Outlook
   must be connected (Settings → Outlook). The system reads **the whole
   conversation** that email belongs to, from your own mailbox — a link to a
   reminder or a "proceed" reply still finds the client's original request
   earlier in the thread. The box says how many messages it read.
3. The form fills in blue: request type, company, contact and title, phone,
   project, who sent the RFQ, owner, main contractor, consultant, client
   reference, scope type, city, project stage, deadline, date received, BOQ /
   drawings / specs received; the scope and the client's other requirements
   (site visit, samples, submission format…) go into the notes. Check them,
   change what is wrong, then **Confirm all** (or ✓ one by one).
4. The **attachments of every message in the conversation are copied into
   the system** (up to 10 files,
   25 MB each) and attached to the request — and to the deal when it goes to
   pricing — so Zayed opens them there. Files too large or of a refused type
   are named under the box.
5. **Links** in the email (WeTransfer, Drive…) are not downloaded: they go into
   the notes with a warning that they may expire. Download them soon.
6. Press **Save & send to pricing** as before.

If the email does not look like a pricing request, or the AI cannot read it,
the box says so; the files are still copied and you fill the fields by hand.

**New 2026-12-16 — or just mark the email in Outlook.** In Outlook (web or
desktop), give the email the category **PHC Pricing** (right-click →
Categorize; create the category once, spelled exactly *PHC Pricing*). Within
about five minutes the system reads it from your mailbox, copies its
attachments, has the AI fill the fields, and creates the request **as yours,
in the review queue** (Intake → Pending review), type *JIH*, with the files
attached and *BOQ received* ticked when a file looks like a BOQ. A reviewer
opens it, checks the fields, and presses **Approve & send to
pricing** — Estimation is notified as usual. The category stays on the email
in Outlook; the system makes one request per email however often it runs.

**New 2026-12-16 — or let the AI suggest from your inbox.** If your Outlook is
connected, **My Workspace** shows **Suggested from your inbox** under Daily 10.
Every few minutes the system looks at your recent mail (last 3 days) whose
subject looks like a pricing request, and the AI reads the whole conversation.
What looks like an RFQ or a quotation request appears there with its subject,
sender and a one-line summary. Press **Create request**: the conversation is
read again, its files are copied, and **New Intake opens already filled** (blue
fields, as above) — check, then save as usual. **Dismiss** removes a suggestion.
Nothing is created until you save the form. The **Suggest from my inbox**
switch is yours: turn it off and your inbox is not read and the current
suggestions are cleared.

To follow a request afterwards: open the deal (⌘K, its name or code) and read
the Pricing card, or `/pricing` — state, next owner, due date, days waiting.

**A reviewer can now correct the request instead of bouncing it back.** Since
**2026-08-25**, opening a row in the queue offers **Edit project details** —
project name, scope, estimated value, deadline, main contractor, consultant and
notes. A wrong deadline or a missing scope no longer costs a round trip through
**Need Information**; use that decision for what only the requester can supply.

The queue's columns are **Project Name · Project Code · Request Type · Deadline
· Status**. Project code is the same number the request carries, now visible
without opening the row — two similarly-named projects were indistinguishable
while scanning. Request type reads **JIH** or **Tender** in the table; the New
Intake form still names the four types in full, because that is where you are
choosing between them.

**Request type now has four options,** not two: JIH · Tender (contractors
bidding) · Tender (government/owner, pre-award) · Unknown. Both tender types go
to the same board — the split tells a contractor you can quote today apart from
a project whose main contract has not been let yet.

**Changed 2026-12-12 — three things in the review queue.**

**1. The document chips now have three states, not two.** A ✓ means it arrived,
a — means the client did not send it, and a **dashed chip** means *nobody has
checked yet*. Before this, an unopened request showed "no BOQ" as if that were a
fact about the client; it was only a fact about us. A dashed chip is work
outstanding, not a missing document.

**2. Need Information starts with the missing items ticked.** The dialog now
opens with **BOQ · Drawings · Specs** as checkboxes, already ticked for whatever
the record says is missing — untick what you do not actually need. The free text
box is still there, now for the detail a tick cannot carry ("the structural
drawings only"). Tick boxes are what let us count *why* requests stall; the
prose alone never could.

**3. Approving with no BOQ asks what the price will rest on.** This is not a
block — PHC prices without a BOQ and always has (`OM25082`: priced per unit of
each type; `FA25135`: rates taken from standard because the drawings had not
arrived). What changed is that the assumption is now written down with the
request instead of living in someone's memory. One sentence is enough, e.g.
*"a unit rate per sign type, quantities to be confirmed"*. With a BOQ in hand,
**Approve** is still one click and asks nothing.

**And the request no longer goes quiet.** If the due date on a **Need
Information** passes with no reply, the person you named gets it as an overdue
item in their Action Center, same as any other overdue work. Hand it back —
even with "still not available" — and it stops chasing. Ask a second time and
the clock starts again.

### Step 2b — the old behaviour

There is no separate classify step and no separate convert step for a routable entry. Saving
the form does all of it:

**If you set Project Type = JIH** and gave a project name, saving creates in one go:

- the **opportunity** at `rfq_received`
- the **RFQ**, linked to that opportunity
- the **company** and **contact** (matched to existing records where they exist, created where they don't)
- a **follow-up** three days out
- the first **activity log** entry

…and takes you straight to the **opportunity page**.

**If you set Project Type = Tender**, saving creates the tender on the monitoring board and
takes you there. Deliberately **no opportunity** — a tender doesn't count in the JIH pipeline
until the main contract is awarded and it converts.

**If you set neither**, the entry waits in the Inbox as *unclassified* for manual triage. That
is not a failure — it's the right home for a vague market signal or an incomplete capture.

### Editing after it's created

Open the opportunity and use **Edit** on the **Submission** panel. You can change:

- **Deadline** — when the client grants an extension, record it here. Everything that
  chases you about this submission reads that date.
- **Waiting on** — hand the submission to whoever it's actually sitting with. If you need a
  price from Estimation before the quotation can go out, put them here: they get notified,
  and the deal stays yours.
- **Attachment or link** — add the revised RFQ, a drawing, anything that arrived later.
  Uploaded files open in a new tab when you click them; the link is generated at that
  moment and is not stored, so nothing you attach today stops working next week.
- **Notes** — anything worth saying about this submission.

The RFQ number, the company and the contact are not editable here. Those identify the
record; changing them would make it a different record.

### Interface pass (2026-09-20)

Nothing moved and no screen changed what it does, but three things read
differently:

- **Lists share one density.** Every table in the system now uses the same row
  height and type size, so a list you learn on one page reads the same on the
  next. Wide tables scroll inside their own box instead of pushing the page.
- **Faint text is gone.** Labels, hints and disabled buttons were being drawn
  too pale to read against a bright screen; they are now at full strength.
- **Arabic mirrors properly.** Table headers, spacing and icons that used to
  stay pinned to the left now flip with the language.

Also: the project board can be operated from the keyboard (space to pick a job
up, arrows to move it, space to drop it), and dates and numbers in the daily
assistant, AI panels and reports now use Western digits in Arabic, like the rest
of the system.

### Your Project Code carries your code

Codes look like **`FA-26-0001`** — your code, the year, the sequence. The code comes from
the profile of whoever entered the request, so a code tells you whose request it is without
opening it. Ask an admin if yours is wrong or missing.

**One code per project (2026-09-14).** The code is issued when the request is entered, and
the RFQ it becomes after approval **keeps the same code** — it no longer gets a second
number. Requests entered before this date kept `INT-2026-…`; the three still awaiting review
on that day were given their creator's code. An RFQ created directly, not from a request,
is numbered with its owner's code as before.

**One number all the way to Production and Finance (2026-10-19).** When a won deal's Production
project is issued its number (still only after a verified BOQ), it gets **the deal's own code**,
not a separate `PRJ-2026-…`. `PRJ-` numbers remain only for projects whose deal has no code. On
the deal page, the code at the top is a link to that project file, where the budget lives.
Only the **sales manager** can change a code.

**Every deal has a code, with or without an RFQ (2026-10-22).** A deal that never had an RFQ —
one converted from a lead or a tender, or brought in from the old records — now gets a code
too, in the same `FA-26-0001` form, from **its owner's** code: when the deal is created with an
owner, or when a manager assigns one. Its Production project is then issued that code instead of
a `PRJ-` number. The code does not change when the deal is reassigned later. If an RFQ is raised
for the deal afterwards, the RFQ takes the deal's code, so it is still one code. Deals that existed
before this date were given theirs once (each recorded in the audit log); a deal with no owner
gets its code when an owner is assigned.

### Step 3 — Manual classify and convert (only for what didn't route)

**Page:** Lead & Tender Inbox — صندوق العملاء والمناقصات (`/lead-tender-inbox`)

Entries that couldn't route themselves sit here. (Mail from info@ that the AI did not turn into a
request sits in its own panel at the top of this page — see Step 1.) Open one and classify it:

| Classification | What happens on Convert |
|---|---|
| **RFQ** | Opportunity + linked RFQ → **JIH track** |
| **Tender** | Tender on the monitoring board → **Tender track** |
| **Opportunity candidate** | Held as a lead for qualification, not yet an RFQ |
| **Company** / **Contact** / **Project** | Creates that CRM record only |
| **Signal / watchlist** | Kept for monitoring, no record created |
| **Incomplete** | Sent back to *Missing Data* with a reason |
| **Duplicate** | Linked to the record it duplicates |

**Correcting a wrong classification:** you can re-classify **before** converting. Once an entry
has been converted, the classification is locked — the record it created already exists, and
silently re-pointing the entry would orphan it. If a converted entry went down the wrong track,
tell a manager rather than trying to redo it from the Inbox.

**Dates are validated.** Anything outside a sensible range is rejected before saving, with the
message *"That date is too far in the future — check the year"*. A mistyped year can no longer
hide a record from the deadline queue.

### Step 4 — Work the JIH stages

> **Since 2026-11-18 (images 21–28):** the deal page shows a seven-step path — **Qualified → RFQ → Pricing → Submitted → Negotiation → Verbal award → Signed**. **Update stage** asks for the new stage, effective date, a reason, the stage's own fields, and the next action with its follow-up date. **Set contractor hold** keeps the stage and resumes to it. **Close as lost / Cancelled** records outcome, reason, competitor and decision date; reminders stop, history stays. A closed deal shows **Reopen (requires reason)**. On an RFQ at *RFQ received*, **Start pricing** moves it to *Pricing*. Tabs: Summary · Activity · Quotations (with the contractor package: unique value vs total quoted) · Handover (readiness: contract, payment schedule, retention, PM). The sales team sidebar is: Dashboard (manager: Command Center; salesperson: My dashboard), My Day (Tasks · Calendar · Meetings · Approvals, plus **Record meeting** — type rough notes and press **AI draft notes** to get notes, decisions and actions to edit before saving), Opportunities, Quotations, Customers, **Intake** and **Tenders** (Sales Manager, BD and sales ops — Intake since 2026-12-16, so the review queue is one click away), Reports, Settings (manager and coordinator: Import · Access · Audit log). A new opportunity can be **linked to an existing package** when another contractor is quoting the same project.

Open the opportunity. Use **Advance Stage** to move it. The system only offers legal next
steps — you cannot skip backwards or jump illegally.

| Stage | Arabic | Means | Required to enter |
|---|---|---|---|
| `rfq_received` | استُلم الطلب | Enquiry logged, not yet worked | — |
| `jih` | تسعير / عرض مقدَّم *(Pricing / quote submitted, since 2026-11-18; was "Active JIH")* | Being priced, or quotation submitted and awaiting the decision. JIH/Tender is the project classification, not this stage | — |
| `jih_bafo` | BAFO الفرصة | Best-and-final pricing round | — |
| `under_negotiation` | تفاوض | Commercial negotiation | **A note or evidence** |
| `verbally_awarded` 🔒 | ترسية شفهية | Verbally confirmed, no paper yet | Contact **name**, contact **title**, **expected contract date**, and **evidence** |
| `contract_received` 🔒 | استُلم العقد | Contract/PO in hand | **Contract value** + **a document or evidence** |
| `contract_signed` | عقد موقّع | Signed by both parties | — |
| `won` 🔒 | مُرسّى | **Officially awarded** | Manager approval |
| `lost` | خسارة | Closed lost | **Loss reason is mandatory** |
| `on_hold` | معلّق | Paused. **Since 2026-11-18 the stage it was at is kept** (shown as *stage kept: …*) and is offered first when resuming. Reasons include **Contractor hold** | **Hold reason + review date** |

**Legal moves:**

```
rfq_received      → jih · lost · on_hold
jih               → jih_bafo · under_negotiation · verbally_awarded · lost · on_hold
jih_bafo          → under_negotiation · verbally_awarded · lost · on_hold
under_negotiation → verbally_awarded · lost · on_hold
verbally_awarded  → contract_received · lost · on_hold
contract_received → contract_signed · won · on_hold
contract_signed   → won · on_hold
on_hold           → back to any active stage
won / lost        → terminal
```

Stages **can** be skipped where business reality demands it — `jih` straight to
`verbally_awarded` is allowed. Every move, skipped or not, is written to stage history.

### Step 5 — What "gated" actually means

When a salesperson tries to move a deal to `verbally_awarded`, `contract_received`, or
`won`:

1. The system **does not** move the stage.
2. It creates an **approval request** carrying your full payload.
3. The opportunity is flagged *action required*.
4. A commercial manager opens **Approvals** and decides.
5. On approval, the system applies the stage move **exactly as you submitted it**.

A commercial manager doing the same move applies it directly. Nothing is lost either way —
the request is stored, not re-typed.

### Step 6 — Quotations and revisions

Every quotation is a record with a version. **Revising never overwrites.**

`reviseQuotation` creates a **new row** at `version + 1` and marks the previous one
`revised`. The full commercial history — original → Rev 01 → Rev 02 → BAFO → final —
stays intact and readable on the opportunity.

Never edit an old quotation's value to "correct" it. Revise it.

### Step 7 — BAFO / discount approval chain

When a discount needs authority, raise a **BAFO request** from the opportunity's BAFO
panel. It moves through **four sequential approvals**:

```mermaid
flowchart LR
    R["Request<br/>(any sales contributor)"] --> C["1 · Commercial Review<br/>BD Mgr · Sales Mgr"]
    C --> K["2 · Cost Approval<br/>Estimation Mgr"]
    K --> F["3 · Finance Review<br/>Finance Mgr"]
    F --> E["4 · Final Approval<br/>MD · GM"]
    E --> S["Send to client"]
```

The order is enforced by the database. Step 3 cannot happen before step 2.

Steps 2 and 3 are both Ahmed Zaid, who holds Finance and Estimation. The independent
check is step 4.

### Supplier prices by emailed link *(2026-12-20, not live yet)*

On a request open at a supplier, estimation or finance sees **Link and code by email (no account)**. *Make a link* shows a link and a 6-digit code **once**; copy the message or open it in your email app and send it to the supplier from your own mailbox (the system does not send it). The supplier opens the link, types the code, prices the lines and presses send; the accountant is notified as with the portal. The link works until two days after the reply-by date, locks after five wrong codes, and *Make a new link* or *Revoke* ends the old one. After sending, the supplier can download an Excel copy or save the page as PDF. Whoever holds the supplier's email can price as the supplier until the link ends, so review every answer before using it.

### Step 7b — Contract terms and payments *(2026-11-12)*

After the quotation is sent, the deal page shows **Contract terms and payments**.

- **Record the contract** (the deal owner, the sales manager or the BD manager): the form starts from the client's current quotation (its value excl. VAT, and its lines become the contract quantities). Enter the contract or PO reference, the signing date, the execution period (drawings approval 5 days, supply and installation 45, testing and handover 10: change them to the contract's), the credit period after an invoice (30 days), and the payments.
- **Payments** start from the usual sequence: advance, after drawing approval, after supply (MIR), final after installation (WIR), 30/20/30/20. Change the percentages, remove a payment or add another; the total must be 100%. The system computes each amount (the last one takes any rounding) and its expected date from the signing date and the period.
- A contract value different from the quotation needs a reason; finance sees the difference.
- **Send to finance.** Finance gets a notification and sees *Review contract* on `/approvals`; on the deal it approves or returns with a reason. Nobody reviews a contract they recorded. Approved terms are final: the reference for invoicing and collection (next releases). A change after approval will go through a variation.
- The panel below it still keeps the signature stage and the contract file.
- **A contract signed before the system** *(2026-12-20)*: the finance manager sees **Record a pre-system contract** on a deal that has no contract yet (no quotation needed). Enter the value, the signing date, the reference, attach the **signed copy** (required) and the payments (30/20/30/20 by default, total 100%). Finance's recording is also its approval: the contract is approved at once, marked *legacy*, and the general manager is notified; the action is written to the audit log as self-approved. One contract per deal; the page then shows the billing, variations and costs like any approved contract. It has no quotation lines, so execution quantities start empty.
- **Contract files** *(2026-12-17)*: once finance approves the contract, a **Contract files** panel sits at the bottom of the card (invoices, receipts, payment proofs). Finance and estimation can add files there and open them here; each person replaces or deletes the files they added themselves (a file someone else added is changed by its owner or a commercial manager).

**After approval: approvals make payments due** *(B2, 2026-11-12)*
- The card shows each payment: its amount, its expected date (MIR and WIR move later by the consultant's delay on the drawings), what is due so far and its due date.
- **The advance** falls due when finance approves the contract (signing date + the credit period).
- **Record an approval** (the deal owner, the sales or BD manager) when the consultant approves: choose the payment, the approval date, the share of the work it covers (MIR and WIR often come in batches: 40% now, the rest later; the next one defaults to what is left), the consultant's reference and the approval file. For the drawings, also the date they were submitted: days beyond the contract's drawings days are the consultant's delay. The share falls due the contract's credit period after the approval date; finance is told.
- **Void** (finance only, with a reason) cancels an approval entered by mistake and its due.

**Billing and collection** *(B3, 2026-11-12)*
- **Invoices come from the accounting system** (the ZATCA-compliant tax invoice). Finance then presses *Record invoice* on the deal: the invoice number and date, and the dues it covers (tick them). Its amount is their total; VAT 15% is added. It is due the contract's credit period after the invoice date.
- **Receipts:** finance records each payment received against its invoice (including VAT; part payments are fine). An invoice with nothing received can be voided with a reason (its dues can then be invoiced again). An approval whose due is invoiced cannot be voided: void the invoice first.
- **Certification** *(2026-12-23)*: finance presses *Record certification* on an invoice to enter what the client approved (including VAT; not below what was received, not above the invoice; it can be corrected). The card then shows submitted → certified → received side by side: what the client **cut** and what is **certified but not yet received**. An invoice with no certification shows *Awaiting client*. There is no retention or full payment-certificate model: that is added only if the real contracts show retention.
- **The two measures** on the card: how much of the contract is invoiced and how much is left to invoice; how much of what was invoiced is collected, outstanding, and late.
- **Claims:** the rep (or finance) logs each claim to the client: date, how (email, letter, call, meeting), a note and the follow-up date.
- **Lateness:** the day after an invoice's due date the rep is told to claim it; at 30 days the sales manager; at 60 days the GM ("needs escalation"). Once each. Finance is told about a due past its date that nobody invoiced.
- **Collections** `/collections` (finance, sales manager, MD, GM, CEO; Pricing & Finance group): first, every due **waiting to be invoiced** across deals (finance's to-do: issue the tax invoice in the accounting system, then record it on the deal); then every open invoice, most late first; with the totals outstanding, late, and due but not invoiced.

**Variations and executed quantities** *(B4, 2026-11-12)*
- **Any sign beyond the contract needs a variation before it is made**, or the client's finance will not accept its invoice. On the approved contract press *Open a variation* and say what is added. It becomes a pricing file of its own, *VO-1, VO-2…*, with its own BOQ: estimation, the supplier, the GM and finance price it exactly like a quotation, and the BD manager issues its quotation (numbered `<deal code>-VO1`).
- When the client accepts, press *Client accepted* (date, the client's reference, the file): the variation's value is added to the contract as **its own payment**, and its lines join the contract quantities. Record its approval when it is delivered or installed (B2) to make it due.
- **Executed quantities:** at close-out, enter what was actually installed per contract line (the contract quantity by default). Less than the contract reduces the final payment by the value not executed; more needs a variation. Do it before the final payment's approval. The card shows the contract value, the variations, the executed value and what was not executed.

**Costs and profit** *(B5, 2026-11-12; finance and management only, never shown to sales)*
- When finance approves the contract, the cost of the approved price becomes its budget: manufacturing (the supplier's materials), installation, shipping and clearing, extras. *Reload from pricing* adds accepted variations. Finance can add another item.
- Per item, finance records the supplier's or workshop's **invoice** (it replaces the planned figure in the expected cost), **planned payments** with their dates (e.g. the factory's 30/40/30) and **payments made**: money out beside money in.
- **Project profit** `/project-profit` (Pricing & Finance): per contract, sold (or executed), expected cost, gross profit, the **cost of late collection** (finance's monthly rate, 1% by default, on each late amount from its due date until it is paid), net profit, collected and late; with the totals. Finance sets the rate on the same page.

### Step 8 — Award and handover

Once at `won`, the opportunity:

- counts toward the **awarded total** and target achievement,
- leaves the active JIH pipeline,
- gets `handover_status = pending`,
- appears in the **Award & Contract Queue** awaiting handover to Production.

**Only `won` counts as awarded.** Verbally awarded, contract received, and contract signed
do **not** contribute to the annual target — by design.

---

## 6. The Tender track and conversion to JIH

**Page:** Tender Monitor — مراقب المناقصات (`/tenders`)

A tender is *monitored*, not chased. Record the bidding contractors under
**Tender Contractors** with a win-likelihood for each.

**Tender stages:**

```
tender_identified      → tender_under_process · archived
tender_under_process   → tender_bafo · award_negotiation · awarded_to_contractor · archived
tender_bafo            → award_negotiation · awarded_to_contractor · archived
award_negotiation      → awarded_to_contractor · archived
awarded_to_contractor  → converted_to_jih · archived
```

**Tender BAFO** is for a best-and-final round on the tender itself. It is optional —
go straight to Award Negotiation when there isn't one.

### When the main contract is awarded

**Page:** Tender Conversion — تحويل المناقصات (`/tender-conversion`)

Move the tender to `awarded_to_contractor`, then **request conversion**. A commercial
manager approves it. On approval a JIH opportunity is created and linked back to the tender.

Two outcomes:

- **The contractor we were already quoting won** → convert this tender to JIH.
- **A different contractor won** → create a linked JIH for the *winning* contractor and
  approach them for a fresh RFQ. The original tender record is kept, not deleted.

Either way the original RFQ, quotation versions, activity history, and bidder information
are preserved.

### The 90-day rule

A tender with no result **90 days** after its submission date (or received date, if never
submitted) is flagged for **conversion review**. When you see that flag, answer:

- Has the main contract been awarded? To whom?
- Is our bidder still in the competition?
- Convert to JIH, keep monitoring, or close as dormant/lost/cancelled?

Old tenders are not allowed to sit active forever.

---

## 7. Page-by-page guide

### Home — الرئيسية

| Page | Use it for |
|---|---|
| **Command Center** `/command-center` (since 2026-11-17) | **The company report**, for management only. Three sections: **Sales summary** — company target, Won, target achievement, open pipeline, weighted forecast, win rate, lost value (the same KPI engine as every other page; each tile opens its records), with a link to Sales Management for the detail. **Projects and finance** — outstanding receivables, late, not yet invoiced (finance roles), net contract profit (cost readers), shown as *No data yet* while no contract is recorded, then **Projects in progress**. **Clients and team** — active companies, contacts, new leads, logged activities and meetings in the last 30 days, meeting items awaiting a decision, overdue tasks and overdue follow-ups; each card opens its page. Rep-by-rep performance, priorities, follow-up and RFQ detail, data quality and the brief moved to **Sales Management → Follow-up & priorities**. |
| **Sales Management → Follow-up & priorities** (since 2026-11-17) | For the sales manager and executives: manager actions, the top five intervention priorities, open pipeline by stage and forecast readiness, **sales team performance** per rep, the executive brief, follow-ups by status, RFQ age, the metric breakdown, data quality and the assistant — everything the Command Center showed before it became the company report. |
| **Command Center** `/command-center` | Org-wide executive view. Opens with **Open pipeline** — the total, and a single bar showing which stages it sits in. Slate segments are deals being worked; amber segments are committed — verbally awarded, contract received or signed — and can still be lost. The legend under the bar gives every stage its own figure, share and count, and the total says how many records carry no value and are therefore not in it. Below that, **Sales performance** — open pipeline, weighted forecast, Won, late-stage exposure, win/loss rate. Every tile shows the formula it used and opens the exact records behind the number. **A metric that cannot be calculated yet does not get a card**: those collapse into one line saying how many there are, and open to name each one, why it is unavailable — a setting nobody has entered, no records in the period, or an input the formula needs — and the link that fixes it. Every figure is computed over **the whole book you are permitted to see**; if the dataset were ever too large to read in one go, a warning appears above the figures. Below it: pipeline by stage, follow-up distribution, RFQ status, team target, items needing attention, and **Projects in progress** (since 2026-10-19): the ten live projects that moved most recently, each with its contractor, current sales stage, **site stage** (design, excavation, structure… since 2026-10-22) above the construction progress bar, and latest update. **View all** opens the Opportunities table, which now has the same Stage, Construction and Last update columns. |

| **Command Center** `/command-center` | Org-wide executive view. It now opens with **Today's actions** — five cards: **Call** (top-priority deals — at risk, stalled or closing soon — with no client contact for 14 days or more, with the contact's number and a **Log call** button), **Meetings** (your Outlook meetings today and tomorrow; connect Outlook in Settings first), **Email** (today's client emails from My daily assistant), **Follow up with the team** (reps with overdue work or nothing done yet today, with **Give a task**) and **Approve** (manager decisions waiting for you, oldest first). Each card shows its count and the top three; **View all** opens the full list (for Call: the Priorities section below). Below them, **Open pipeline** — the total, and a single bar showing which stages it sits in. Slate segments are deals being worked; amber segments are committed — verbally awarded, contract received or signed — and can still be lost. The legend under the bar gives every stage its own figure, share and count, and the total says how many records carry no value and are therefore not in it. Below that, **Sales performance** — open pipeline, weighted forecast, Won, late-stage exposure, win/loss rate. Every tile shows the formula it used and opens the exact records behind the number. **A metric that cannot be calculated yet does not get a card**: those collapse into one line saying how many there are, and open to name each one, why it is unavailable — a setting nobody has entered, no records in the period, or an input the formula needs — and the link that fixes it. Every figure is computed over **the whole book you are permitted to see**; if the dataset were ever too large to read in one go, a warning appears above the figures. Below it: pipeline by stage, follow-up distribution, RFQ status, team target, items needing attention, and **Projects in progress** (since 2026-10-19): the ten live projects that moved most recently, each with its contractor, current stage, construction progress bar and latest update. **View all** opens the Opportunities table, which now has the same Stage, Construction and Last update columns. |
| **My Workspace** `/my-workspace` | Your personal command centre. Opens with **What needs you today** — one ranked list of your highest-priority work drawn from every queue. Below it, the dashboard your role already had: target gauge, awarded vs remaining, JIH and Tender totals, urgent follow-ups and submissions. **A salesperson's home base.** Since **2026-11-18** a salesperson's follow-ups are in tabs — **Overdue · Today · Next 7 days** (a follow-up with no date is in none of them, never counted overdue) — and each row shows the next step. **Completing a follow-up asks for the result** (spoke, no answer, sent quotation, meeting/visit, awaiting decision), *what happened* (optional), and the **next step with its date** (required); the next step becomes the next follow-up and the deal's next action. **Sidebar for salespeople:** a salesperson with no other role sees only My Day, Calendar, Notifications, Intake, Opportunities, Tenders, Quotations, Accounts, Contacts, Sales Management, Reports and Settings; other pages still open by link or ⌘K. |
| **Action Required** `/action-center` | Your work queue — now covering **all five sources**: the automation queue, tasks, follow-ups, approvals, and intake reviews. Filter by Mine / Team / All, Overdue / Due today / Upcoming, plus type, record type, priority and owner. Every row says *why* it is there. Managers also get the **Run Automations** button. |
| **Approvals** `/approvals` | Opens on **Manager decisions**: only what genuinely needs the commercial manager — the **BAFO / discount chain** (which of the four steps is waiting and on which role), the **under-300k exception**, **tender → JIH**, and **verbal award / contract / won confirmations**. Everything routine — intake review, AI recommendations, management-review requests, discussion mentions, deletion and sure-win requests — is one tab over under **Other requests** (طلبات أخرى). Every type has a plain Arabic/English name; no raw codes. *(2026-10-19)* |
| **Calendar** `/calendar` | Everything that carries a date, on one month grid — **sixteen kinds**: follow-ups due, RFQ response deadlines, next actions, expected contract and hold-review dates, enquiry deadlines and their follow-ups and information-due dates, flags, commitments, tasks, quotation expiry, expected BOQ and signage dates, and tender award and follow-up dates. If a form let you record a date, this page shows it. Each day shows a dot per item — red for overdue, amber for today — and opens a panel listing them. **New follow-up** creates one through the same path the rest of the app uses, so it also appears in Action Required and Follow-ups; there is no second task list to reconcile. Undated work does not appear at all: the calendar arranges dates, it never invents one. Closed deals and completed follow-ups drop off rather than sitting greyed out, so nothing on the grid is safe to skim past. **Add to Outlook** puts your own dated work into your Outlook calendar through a private link — see *Your work in your Outlook calendar* in section 10. |
| **Meetings** `/meetings` | Meetings recorded by **Fireflies.ai**, each with its summary and the action items Fireflies listed per speaker. They arrive from the company webhook and, every 30 minutes, from each salesperson's own Fireflies account once they connect it in **Settings → Fireflies** *(2026-10-22)*. **Nothing becomes a task until someone approves it** — and that someone is now **the person the item is for**: if you were in the meeting (organiser, on the invite, or it came from your own Fireflies), you approve or dismiss the items suggested to you; the organiser also decides the items nobody was matched to and may assign them to a colleague; managers can still decide everything. For each item: fix the wording, check the **owner**, the **due date** (pre-filled **3 working days** out, Sun–Thu), and the **deal** (pre-filled from the meeting's deal), then **Approve → task**. **Dismiss** needs a reason. **Approve all ready** approves every item that has an owner, as suggested; **Dismiss the rest** closes what is left with one reason. At the top, the **Deal** line shows the deal the system found in the summary (*Suggested*) — press **Confirm** (or **Change**) and the meeting's summary is added once to that deal's **update log**. An item nobody decides is **dismissed automatically after 14 days**, with a reason, and the meeting's organiser is told. The page opens with four numbers: meetings this week, % of items approved, average time to decide, items pending over 7 days; **Needs review** filters the list. The timestamp next to each item opens the recording at that moment. |
| **Notifications** (bell) | Opens the drawer, not a page. Shows **what happened**: unread count on the bell, mark-one/mark-all read, dismiss, and a deep link to the record. Distinct from actions — see Section 7b. |

### 7a. What counts as a sale

Three numbers get confused constantly, so the system keeps them apart:

| | What it means | Counts toward target? |
|---|---|---|
| **Won** | `sales_stage = won`. The deal is ours. | **Yes — only this** |
| **Late-stage exposure** | Verbally awarded, contract received, contract signed. | **No.** These can still be lost |
| **Weighted forecast** | Open pipeline × probability | **No.** An estimate, not money |

**Win rate is Won ÷ (Won + Lost).** Open deals are not in the denominator, and it
is never calculated from quotations. If nothing has closed yet the system says so
rather than showing 0%.

**Probability** comes from the manager's number when one is recorded, and from AI
only when it is not — labelled "AI-estimated" so you always know which you are
looking at. The two are shown side by side and never averaged. A deal nobody has
scored is reported as **Unscored** and left out of the forecast entirely.

**Since 2026-11-16 (branch `fix/kpi-riyadh`, not yet deployed):**

- **"Today" is the Riyadh day on every page.** Between midnight and 3 a.m. some pages still showed yesterday (UTC), and a few followed the browser's clock. Due-today, overdue, "this month" and new-record default dates now all switch at midnight Riyadh time.
- **A missing value is not SAR 0.** Where every deal in a total has no value recorded the figure shows **—**, and any total that leaves deals out says **"N no value recorded" / "N قيمة غير مسجلة"** beside it (My Workspace, Targets, Reports, Quotations, RFQ→JIH, Sales Management team table, Board rep cards).
- **Weighted forecast needs coverage.** When the deals with a probability make up less than half of the open value, the forecast shows **Not calculated** with "Based on N of M open deals" instead of a small number that looks like the whole book. Same rule on the Board and on Targets.
- **Targets measure the right period.** Sales Management compares Won to the target for the selected range only (this year's annual target for Year to date, else the monthly targets inside the range) instead of adding every target row ever. Targets page Won/Lost and conversion use the award/close date, not the last edit. Conversion shows **—** when nothing closed. Its forecast tile is the same weighted forecast as Command Center (the old 20% default for unscored deals is gone).
- **Awarded = the canonical Won stage** on My Workspace (it read the old stage column). The manager view counts awards by award date this year, and overdue follow-ups count only open work on open deals (or company follow-ups).
- **Every headline number explains itself in your language.** KPI cards on My Workspace, Targets and Reports show their period under the number and an ⓘ with the definition, in Arabic or English.

### 7b. Actions vs notifications — they are not the same thing

The two are easy to confuse, and the system treats them differently on purpose.

| | Action | Notification |
|---|---|---|
| Answers | *What do I need to do?* | *What happened?* |
| Lives in | Action Center, My Workspace | The bell drawer |
| Lifecycle | Open → in progress → done / dismissed | Unread → read → dismissed |
| Disappears when | The underlying work is finished | You read or dismiss it |

**You will not be notified twice about the same thing.** A notification is raised
once per *occurrence*, not once per day. An item that stays overdue for a month
notifies you the day it goes late and then stays quiet. You get a fresh one only
when something genuinely changes: a new stage, a new decision, a new assignee, a
resubmission, or a due date that moved and then passed again.

You are also never notified about your own action — moving your own opportunity
to the next stage does not ping you about it.

**Clicking a notification opens what it is about** *(fixed 2026-10-19)*. An approval, a
task or a quotation opens its deal; an intake item that has since been converted opens
the deal it became; an overdue RFQ or tender opens that RFQ or tender (it used to open
an empty "not found" deal page); a meeting task with no deal opens its meeting.

**Overdue alerts** arrive from the nightly automation run (07:00 Riyadh), the same
job that fills the Action Center. Only tier A and B items raise one — tier C would
be noise — and only if they lapsed within the last week, so switching this on does
not dredge up work that went late months ago.

### Sales — المبيعات

Four destinations, and only four. As of **2026-08-12** this group is the whole of Sales.

| Page | Use it for |
|---|---|
| **Intake** `/lead-tender-inbox` | The triage queue for entries that couldn't route themselves. Classify and convert them here. Entries with a project type and name never appear — they went straight to their track. |
| **Opportunities** `/opportunities` | Every JIH opportunity. Card or table view, filter by stage and tier. Arriving from a dashboard number also scopes the list by **salesperson** and **period** — neither has a dropdown here, so a bar above the list names every filter that is active, and **Clear filters** removes all of them, including the two that arrived in the link. Since **2026-08-25** the strip at the top reads **Target sales · Sales achievement · Need to close · Pending for submission**, with a second row for **Sales project status** — verbally awarded, JIH, tenders, and how many of each are still to be submitted. Every tile explains its own formula and links to the exact records behind it. |
| **Tender Monitor** `/tenders` | Every tender, with urgency KPIs and age tracking. |
| **Awarded Projects** | Not a separate page — the Opportunities list filtered to **awarded**. Since **2026-08-25** that means verbally awarded, contract received, contract signed *and* won — the four stages an awarded JIH passes through. It previously filtered to `won` alone and showed "No results" for work the team had already won. |

> **Inbox, Opportunities and Quotations used to show each other as tabs.** That strip is
> gone. Each page is now one thing, which is the point of the cleanup.

### Pages that left the sidebar — and still work

Nothing was deleted. These keep their data and their URLs; they are reachable by direct
link, by bookmark, and from **⌘K** search. They left the sidebar because they are a view
of something else, an action inside a record, or they belong to a section not built yet.

| Page | Where it went |
|---|---|
| **Quotations** `/quotations` | Back in the sidebar since 2026-11-04, under **Pricing & Finance — التسعير والمالية**. All three tabs (Quotations, RFQ & JIH, BOQ) work as before. |
| **Follow-ups** `/follow-ups` | A follow-up is an action on a record. It appears in My Workspace, on the opportunity, and in Action Required. Also in the header's quick-actions menu. |
| **Targets** `/targets` | The number belongs next to the work it judges — My Workspace, Command Center, Admin Settings. |
| **Award & Contract Queue** `/award-queue` | Replaced in the sidebar by **Awarded Projects**, the filtered Opportunities view. The page itself still works. |
| **Tender Conversion** `/tender-conversion` | Becomes an action inside the tender. The queue page still works. |
| **AI Agents / Agent Activity** | Now **AI Configuration** and **AI Audit**, under the collapsed Admin group. |

### CRM — إدارة العلاقات

| Page | Use it for |
|---|---|
| **Accounts** `/accounts` | Companies. Each account page shows contacts, active opportunities, pipeline, and a **relationship-health AI panel**. You can start a **New Opportunity** straight from an account — no need to go through Intake for an existing client. |
| **Contacts** `/contacts` | People, with authority level, confidence, and communication history. Six columns that fit one screen — no sideways scrolling — with call, email and WhatsApp as icons on every row; anything longer is on the row you open. Each row also carries the standard lifecycle menu, so a contact can be **deleted** through the same approval-backed path as any other record. |
| **Repair contacts** `/contacts/repair` | Only useful if an import damaged your contacts. Proposes a corrected name, title, phone and email for each broken row and shows you the reason for every change. Nothing is written until you press Save, and rows it cannot read confidently are left for you rather than guessed at. See Section 10. |

### Production — الإنتاج

| Page | Use it for |
|---|---|
| **Projects** `/projects` | Project dashboards. Auto `PRJ-2026-0001` numbering, cover image, **Job Pipeline** (a Kanban whose columns *you* define — add, rename, reorder), and **Budget** line items. Shows every linked opportunity with its contractor, package status, and BOQ status — this is where multi-contractor projects become readable. |
| **Samples & drawings** `/submittals` | Every sample and drawing sent to a client, where it stands (awaiting approval, in production, with the client, approved, needs a new round) and the client's answer. Steps are recorded on the deal page; managers open on the samples waiting for their approval. |

A project is created automatically when an opportunity is won. A second win on the same
project does **not** create a duplicate.

### Finance ledger mirror — مرآة الدفتر المالي *(2026-12-23, branch feat/finance-antd-redesign, not deployed)*

Al-Awael stays the only official ledger. The Command Center is an **analytical mirror**: the finance manager uploads the journal file and the system reads it; nothing is posted back. The finance pages share one look (Ant Design with the PHC colours) and the same notifications and confirmation windows.

| Page | What it is for |
|---|---|
| **Finance home** `/finance` | "Needs you today" (late invoices, dues not invoiced, a budget waiting for the approver, a stale ledger), then the steps of the monthly cycle. |
| **Upload ledger** `/ledger-sync` | Upload the journal file; rejected files list the reasons and unknown accounts can be added from there. Runs table with filter; map each account to a class and line item; lock or reopen a month. |
| **Tag to projects** `/ledger-allocation` | Tag lines to cost centres (by hand, by rules, or by accepting AI suggestions; a person confirms every tag); rules and links to contracts can be edited or deleted. |
| **Statements** `/ledger-reports` | Trial balance, income, balance sheet, receivables and payables ageing, project profit, data quality; filter and export to Excel. |
| **Budget** `/budget` | Versions (draft, submitted, approved), monthly grid, comparison with the ledger actuals. The preparer cannot approve. |
| **Contracts and tenders** `/finance-deals` | Groups by contract state; price a deal, record a pre-system contract, run the AI risk analysis. |
| **Collections** `/collections` | Submitted, certified and received per invoice, funnel and ageing. |
| **Project profit** `/project-profit` | Net profit by deal after the cost of late collection (rate set on the page). |

### Pricing file: "what now?" bar and short guide *(2026-12-24)*

At the top of every pricing file (`/pricing/$id`), under the header, a bar says whose turn it is and the one action that moves the file on ("Your turn" when it is yours, "Waiting for: <role>" when it is not), with a button that opens the tab where the action is done. Under it, a collapsed "How do I…?" guide answers the five common questions (price a new request, price automatically from the price book, add / edit / delete BOQ lines, ask sales for a missing item, review a price with the supplier). The bar only points at existing buttons: it changes no permission, state or approval rule.

### Pricing & Finance — التسعير والمالية *(2026-11-04)*

Estimation, finance, the sales manager, the GM, MD and CEO see the whole group. Reps and the BD manager see only **Quotations** in it, and never see cost. Since 2026-11-09 they see where the price is on the deal itself (see *On the deal page* below).

| Page | What it is for |
|---|---|
| **Pricing queue** `/pricing` | Every open pricing file: its state, who owes the next step, days waiting and the deal's value. Zayed opens on *Estimation & finance*, Kalas on *Set selling price (GM)*. A pricer can open a file by hand for a deal whose RFQ came in before pricing files existed. |
| **Pricing file** `/pricing/<id>` | One file per deal. Six tabs follow the work: Package, Supplier, Cost review, Selling price, Approval, Quotations. The history at the bottom lists every move. |
| **Quotations** `/quotations` | Unchanged. |
| **Contracts and tenders** `/finance-deals` *(2026-12-20, not deployed)* | Finance, the sales manager, the GM, MD and CEO. Every deal in the system in one list: contracts, verbal awards, submitted, priced but not submitted, not priced yet, on hold and lost, plus Tender Monitor records that have no deal yet. Press a card to see its records; search by project, code or client. A project quoted to several contractors shows each quote and counts once in the total. Under *Contracts*, the last column says whether the contract's terms are recorded and approved. Under *Not priced yet* and *Priced, not submitted*, a pricer sees **Price from past records**: it opens (or creates) the deal's pricing file; press *Price automatically* on its Package tab to price from the 2025-2026 price book. **Export Excel** (next to the search box) writes the rows now on screen. On a deal row, **AI analysis** runs the risk agent on that deal and opens it so you review the result (nothing is applied). Finance managers see **Record contract** on a contract or verbal award with no terms yet: it opens the deal, where the contract card records it. Otherwise read only. |
| **Pricing settings** `/pricing/settings` | Installation rate card (by type, with a start date), logistics rates, the installation fallback % (10% of materials until changed) and the default margin (25% on price until changed), the margin floor (whatever floor the system already holds from the margin rules; changed here), and the extras catalog (empty until filled). Estimation and finance edit the rates and the catalog. The default margin and the margin floor are changed by Kalas or finance. Everyone else here reads. At the bottom, *How good is the band?* *(2026-12-14, live since the 2026-12-14 release; shows nothing until a BOQ is imported into the file)*: every approved price keeps, per line, the supplier's unit cost, Kalas's unit selling price and the historical range shown then. Per month and sign family it shows how often the supplier fell inside the range and within ±15% of its middle, the typical bias, how often the selling price fell inside, files won and lost, and the hours from opening the file to the approved price. Below it, which families qualify to have a rate pre-filled (none does yet; nothing pre-fills). |

**The pricing file, tab by tab**

1. **Package (Zayed).**
   - Press *Start package review*, then tick the checklist: BOQ against the drawings, against the location plan, files complete.
   - The deal's files are on the same tab. **Open here** (the eye icon on a file) opens an Excel/CSV sheet, a PDF or an image inside the system without downloading it; other types are downloaded. *(2026-12-17)*
   - **The BOQ is a sheet** *(2026-12-17)*: click a cell and type, Enter moves down, Tab moves across, Esc cancels, **Delete** clears a cell, tick the Screen / Floor cut cells with a click, paste a block copied from Excel (rows past the last line become new lines; a bad cell skips its row and names it), **Add row**, and the bin deletes a row. Every edit saves at once. It works in package review only and stops when the BOQ is frozen; a line a supplier has priced cannot be edited.
   - **System estimate (internal)** columns beside each line *(2026-12-17, estimation and finance only)*: the cost per unit from similar lines in past tenders (2025–2026 archive), how many tenders, and cost × quantity, with a total for the lines that have evidence. It is evidence for you, not a price: it is never sent to a supplier and never written into a quote. About one line in five lands within ±15% of it.
   - **More columns on the sheet** *(2026-12-17, Ahmed Zaid's notes)*: **Finish / paint** (the text on the line, now editable), **Comply** (a click cycles not stated → yes → no) with a **Comply note**, **Drawing ref** and a **Missing drawing** tick. The system understands these four (the AI reader will fill them later). Press **Add column** for a column of your own, like in Excel: a name and text or numbers; the pencil renames it and the cross deletes it with its values. Your own columns are for the team only: they are never sent to a supplier and the system does not price them. A new line typed or pasted below the last takes the typed columns of the original sheet only; fill Comply, the drawing columns and your own columns after the line exists (the paste tells you which cells it did not take). Columns are added, renamed or deleted in package review while the BOQ is a draft.
   - **Tender reader** *(2026-12-18, estimation and finance)*: when the deal's package holds tender files, **Tender reader** (above the BOQ) reads them and PROPOSES BOQ lines and facts for each line (quantity, unit, sign type, screen, finish, drawing reference, a suggested comply yes/no with the client's words). It never writes the BOQ or a price: in **live** mode you accept, edit (sign type, quantity) or reject each proposal, or accept all the high-confidence ones at once; an accepted new line is appended to the draft BOQ, and an accepted fact on an existing line fills only a cell that is empty. Each proposal shows the sentence it came from and an eye icon that opens the source file. A line whose drawing reference matches no attached drawing shows **Missing Drawing**. The panel lists every file it could not read (scanned PDF, `.ifc` model, failed download, partly read) so a silence never looks like "nothing in the file". It is **off** until the GM switches it; in **shadow** it shows proposals but nothing can be applied, and **Compare with the final BOQ** shows how many matched the lines you ended up with.
   - Enter the BOQ in one of three ways:
     - **Import from Excel:** *(several sheets at once, 2026-12-17)* tick every sheet that holds BOQ lines (sheets that look like a BOQ are ticked for you), set each ticked sheet's header row and columns with *Set columns*, and see the rows with problems by sheet name before anything is saved. All ticked sheets go in together as one set of lines, in sheet order. The units apply to every ticked sheet; import a sheet with other units on its own. Importing replaces the draft's lines, and Comply, the drawing columns and your own columns are not read from the file.
     - **Add lines by hand.**
     - **Use a revision already on the deal.**
   - If something is missing, **Ask sales for missing items** with a due date; the rep sees the list. Until reps can answer from their own screen, record their answer with *Record the rep's answer*.
   - **Freeze the BOQ** when it is complete. Freezing is one-way: a later quantity change opens a new revision. **Freeze and send to the supplier** *(2026-12-17)* does the freeze and then opens the Supplier tab on the sending panel: the file goes package review → frozen → at the supplier, one step each, and the sending still asks for the supplier, the date and the files.
   - Freezing also suggests extras from the extras catalog, for example a concrete base for a pylon or floor sign, a scaffold for a high ceiling, acoustic insulation for a cinema project. The catalog starts empty: nothing is suggested until estimation or finance fill it in `/pricing/settings`.
2. **Supplier (Zayed).** *(2026-11-08)*
   - **Send to the supplier:** choose the supplier, a reply-by date and the files to send (**Select all files** ticks every file on the deal, up to 50; none is ticked until you choose), and add a note if needed. The supplier sees the project code, the lines (sign type, description, size, material, specs, quantity) and the files under neutral names (`<project code>-01.pdf`). Never the client, the site or a price other than its own, so keep client names out of descriptions, drawings' title blocks and of the note (the system warns you before sending).
   - If the BOQ already has another supplier's prices from before the freeze, tick the box to cancel them for this file: one supplier per file.
   - **Portal account:** the first time, create the supplier's account (contact name and email) on the same panel and copy the message with the one-time set-password link into your email or WhatsApp. *New set-password link* makes a fresh one. The supplier then signs in at the usual address and must set up two-step verification.
   - **The request panel** shows sent, opened, the reply-by date (and how late), and the answers. Copy the portal message to tell the supplier a request is waiting. You can change the reply-by date or cancel the request.
   - When the supplier submits, the file goes to Kalas by itself and you and Kalas get a notification. A late supplier sends you one reminder (08:15) per reply-by date.
   - If the supplier answers outside the portal, **enter their prices on their behalf** (normal and with-screen price, and any spec difference per line) and pick their own Excel or PDF, attached to the deal first. That closes the request. Without a request, press *The supplier has priced* when the prices are in.
3. **Cost review (Zayed and Kalas).**
   - Each line shows the supplier's price, the with-screen price, and flags for no price, a missing screen price or a spec difference.
   - Zayed chooses the normal or the with-screen price, and can correct a line's install type.
   - **Quote check** *(2026-11-12)*: when the supplier's prices arrive, the system checks every line and tells Zayed how many need attention. At the top of the tab it lists them: no price, the price with the screen missing, a quantity different from the BOQ, or a spec difference the supplier wrote. *Return these lines to the supplier* ticks the lines the supplier must fix and writes the message (line numbers and sign types, English and Arabic); read it before sending. A written spec difference is Zayed's call: accept it, or return the line. Nothing goes to the supplier by itself.
   - Zayed can **send lines back to the supplier**. If the supplier answered through the portal, tick the lines that go back, give a new reply-by date, the reason (a cost note: sales and the supplier do not see it) and, if you want, a message the supplier sees. Only those lines reopen in the portal; the others keep their prices.
   - **Same lines in other contractors' files** *(2026-12-14)*: when the project is also quoted to another contractor (the deals linked in the master list as one project), the tab lists our lines that match theirs (same sign type, description and size, ignoring case and spacing), with the other file's supplier price and selling price per unit, and *Different* when the supplier priced the same item differently. Open their file from the name. One supplier ask and one price for the same item. It appears only when there is a match.
   - Kalas presses **Start the selling price**.
   - **Historical comparables** *(2026-12-14, live since the 2026-12-14 release; shows nothing until a BOQ is imported into the file)*: under the supplier prices, each line shows what similar lines cost in our past tenders: the same sign family and mounting, a face area within ±25%, at most two years old, one line per tender. You see the low, middle and high supplier cost per unit in SAR, how many tenders and the newest year, and the line's supplier price with *Above the range* / *Below the range* when it falls outside. The selling price per unit is set against what we sold similar lines for. *Comparables* opens the past lines. **Review with AI** asks the assistant which past lines really match and where this line sits among them; it gives *Good evidence*, *Weak evidence* or *No evidence*, *Needs a supplier quote*, and the cost implied by the lines it chose. It never states a price of its own. This is evidence for Zayed and Kalas, not a price: on 2026 lines about one in five fell within ±15% of the middle. Only people who can see cost see it.
4. **Selling price (Kalas sets it; Zayed sets the cost choices).**
   - Logistics inputs: containers, inland delivery, clearing agent, overhead %, cinema project. Line choices and these inputs need cost access: a delegate of Kalas who cannot see cost cannot set them.
   - Extras belong to the round (the BOQ revision): accept each suggestion (with its quantity and rate) or dismiss it with a reason, and add any catalog item by hand.
   - The grid gives each line's cost: materials, installation, and its share of the extras and logistics by value (materials plus installation). Customs is a % of all materials; overhead is added once, before the margin. Kalas sets a margin % or types a selling price per line; finance (Zayed) may set the margin % too *(2026-12-17)*, never below the margin floor, and not on a line where Kalas typed a price.
   - A quote not in SAR is not priced yet: the line stays unpriced and the totals say how many. While any line is unpriced, the margin and the floor check show nothing.
   - The totals show cost, selling price, margin and the floor.
   - **Build price** writes the internal price. **Propose price** rebuilds it, checks that the total and the total cost are what Kalas saw, and sends it to Zayed's review.
   - Propose needs every expected extra of the round decided (a missing or undecided one blocks it), and a justification when the margin is below the floor. Only the GM writes that justification, at Propose.

5. **Approval (Zayed reviews Kalas's price).** *(2026-11-09)*
   - When Kalas proposes, Zayed gets a notification and the price appears on `/approvals` as *Review selling price*. The tab shows the selling price, the total cost, the margin and the floor (and says so when the price is below the floor; Kalas justified it at Propose).
   - **Approve:** the price is final and goes to the quotation as it is. The BD manager and the rep are told.
   - **Return to the GM:** with a reason. Kalas gets a notification, the reason stays on the file (not in the notification), and he builds and proposes again.
   - **Return lines to the supplier:** the same as on Cost review; it also returns Kalas's price.
   - Zayed cannot approve a price he set the figures of; only finance approves.
5b. **Automatic price (the express lane)** *(2026-12-17, estimation and finance; not live until the migration is deployed)*
   - **For a new file only.** On the Package tab, once the BOQ is checked (the three ticks) and has lines, a pricer sees **Price automatically**. It freezes the BOQ and the system prices every line it has evidence for from the 2025-2026 price book: no supplier round, no Kalas step. The file goes straight to Zayed's review screen (the Approval tab). Nothing is sent to anyone.
   - **One review screen.** Each line shows how many past tenders stand behind it and their cost band, the unit cost, who set it (*System* or *Typed*) and the selling price (from what we sold similar lines for, or the cost plus the default margin). The totals, the margin, the margin floor and the automatic-price limit are above the lines. The screen says in words how reliable this is: **only about 18% of lines land within 15% of the middle of the band, and 52% inside the band at all**. It is a proposal, not a final price: check the lines that matter.
   - **A line with no evidence** (about one in four) shows *No evidence in the book: type the cost*. Type its unit cost in SAR in the box; the line becomes *Typed* and your own figure. **The file cannot be approved until every line has a cost.**
   - **Approve the price** (Zayed, finance): the system is the author of the figure and you are its approver. It goes to the quotation exactly as shown; the BD manager and the rep are told, and the BD or sales manager issues the quotation as usual. If the margin is below the floor you must write why. If the price changed since you opened the screen (a cost typed by someone else, a rate edited), approval is refused: look again. Suggested extras must be accepted or dismissed first.
   - **Nobody types the price itself.** The figure is built by the system from the line costs, as the figure-setter under its own name; Zayed is its approver, never its author. If anyone (Zayed included) changes the price's figure by hand it stops being the system's, and Zayed can then no longer approve it. The costs Zayed types line by line are different: they stay visible per line (*Typed*) and the audit entry of the approval counts them.
   - **Leave the automatic lane** (a pricer, with a reason): the system's costs are removed and the file goes back to the frozen BOQ for the normal supplier round. If the BOQ changes after the build, the file returns to package review by itself and the build is removed.
   - **Limit:** a file whose selling total is above the limit (SAR 300,000 until the GM changes it in `/pricing/settings`) cannot be approved here; use the normal path.
6. **Quotations.** *(2026-11-09)*
   - Every quotation issued from the file: Rev 0 first, then Rev 1, 2… Each shows its status (ready to send, sent, replaced), the amount with and without VAT, and its validity, with *Open / print*.
   - **Client changes (Zayed):** when the client changes quantities after a quotation, press *Client changes* and say what changed. A new copy of the BOQ opens at Package: edit it, freeze it and send it to the supplier again. The client's current quotation stays valid until the next one replaces it. A discount without quantity changes goes through BAFO on the deal page.

**On the deal page (reps, the BD manager, the sales manager).** *(2026-11-09)*
- The *Pricing* card shows the file's state, how many days it has waited and who owes the next step. It never shows cost.
- **Missing items:** when estimation asks for something, the rep gets a notification and the card lists the items with their due date. Press *Answer* and say what you sent; the file goes back to estimation.
- **Issue quotation (BD or sales manager):** once Zayed approves, press *Issue quotation*, set the validity (30 days by default), the payment terms (e.g. 30% advance, 40% on delivery (MIR), 30% on installation (WIR)), the delivery period and the scope. The quotation carries the approved price and its lines plus 15% VAT; the print page opens.
- **Print / Save as PDF:** the quotation prints on the PHC letterhead in the language you are using. Send the PDF to the client yourself, then press **Mark as sent** on the card. A sent quotation cannot be edited: a change needs a client round.

**Rules the system enforces:**
- Margin is on price: 20% means 20% of what the client pays.
- Totals and the overall margin are computed by the system; nobody types them.
- Kalas (or his delegate) sets a line's margin or selling price. Finance may set a line's margin and the file's default margin in the selling build, but not below the floor and never a typed selling price *(2026-12-17)*. Building and proposing the price stay Kalas's, so the figure is still sealed by him and Zayed still reviews a price he did not build. Kalas or finance changes the default margin and the margin floor.
- In a pricing file a price reaches review only through Propose, and its figure changes only through Build and Propose (nobody types it on the price itself).
- A pricing file never replaces the deal's own BOQ revision: entering lines in a file with no revision starts a BOQ of the file's own, beginning from the deal's current lines.
- Zayed cannot approve a price whose figures he set. In the automatic lane the system sets the figure (recorded as the *express pricer*, not as Zayed or Kalas) and Zayed approves it; a figure changed by hand stops being the system's.
- The cost behind a price under review cannot change.
- One supplier per file in this release.
- A quotation from a pricing file carries exactly the price Zayed approved; its lines add up to it. It is approved when it is issued: no second GM signature (the GM set the price). Only the BD or sales manager issues it and marks it sent.

### Finance home and the sidebar *(2026-12-23)*
Finance (finance, GM, MD, CEO) has its own **Finance** group in the sidebar; Pricing keeps the pricing queue and settings. Open **Finance home** (`/finance`) first: it lists the monthly routine in order, each step with where it stands. 1. Upload the Al-Awael journal. 2. Give each account its class (on the same page). 3. Tag revenue and cost to projects. 4. Read the statements. 5. The budget. Steps 1-3 show *Done* or *To do* with the count still open. Below it: Contracts and tenders, Collections, Project profit.

### Ledger mirror — مرآة دفتر الأوائل *(2026-12-23, branch feat/finance-ledger-mirror, not deployed)*

Al-Awael stays the only official ledger. These three pages (Pricing & Finance, finance manager and executives only) hold a **read-only analytical mirror** of it; nothing is ever sent back.

- **Ledger sync — مزامنة الدفتر.** The finance manager uploads the journal exported from Al-Awael (Excel). The page shows the lines it read and the period (editable); **Send for acceptance** has the server recompute every total. The file is **refused, with the reason in plain words,** if: the period or an entry does not balance, an account is not in the account tree (a button adds it from the file's own names), a closed month is touched, it partly overlaps an accepted upload, or opening + period disagrees with a loaded trial balance. A longer export of the same open period replaces the uploads it fully covers. Above the uploads list, **Trial balance and account tree**: the finance manager uploads the trial balance exported from Al-Awael, picks the date it is as of, and **Load tree and balances** loads the account tree (with parents, rebuilt from the file's own sums) and each account's closing balance; a journal whose period ends on that date is then checked against it. **Suggest the management map from the tree** fills only the accounts that have no class yet. The trial balance omits accounts that net to zero at its date, so a journal can name accounts the tree lacks: the page offers to add them from the journal (without a parent). On the same page: the **management map** (each account gets a class: revenue, direct cost, overhead, finance, zakat, asset, liability, equity; receivable and payable accounts also get the line item `receivables` / `payables`) and **closed months** (finance closes; only the GM reopens, with a reason).
- **Cost-centre allocation — توزيع مراكز الكلفة.** Revenue and direct-cost lines are tagged with the project's cost centre by hand or by **wording rules** ("if the narration contains X, it is cost centre Y"). A line two rules send to different centres is left for the finance manager. Rule-made tags are marked and can be confirmed. A cost centre can be linked to a contract.
- **Management statements — القوائم الإدارية.** Income statement, financial position (receivables and payables **gross**), trial balance, receivables and payables ageing, project profit, and data-quality checks. Project profit shows **revenue and cost nobody has tagged as its own row**, so a project's margin is never flattered by missing lines.

The statements are management figures. The official statements, ZATCA invoices, VAT and zakat remain in Al-Awael.

### Company budget — الموازنة التقديرية *(2026-12-23, branch feat/finance-ledger-mirror, not deployed)*

**Pricing & Finance → Budget** (finance manager prepares; executives read and approve). Pick the fiscal year and create the **original** budget: a grid of line items (category: revenue, direct cost, overhead, finance, capex) by 12 months. **Save**, then **Submit for approval**. The GM **approves** or **returns** it with a reason (it goes back to draft). **The person who prepared a budget never approves it.** An approved budget is never edited: a change is a **new revised version** with a reason, and a year has only one approved original. Under the grid, **Budget against actual** compares any date range with the ledger mirror by line item: use the same line items as the management map (`sales`, `operating`, `admin`…) so they join; an item with actuals and no budget shows as "not budgeted", and capex has no ledger actual. Not in this release: revenue built from signed contracts and the weighted pipeline, bank guarantees, an Excel template, the rolling forecast.

### Supplier portal — بوابة الموردين *(2026-11-08)*

For the factory, not for PHC staff. A supplier account is linked to one supplier, needs two-step verification, and sees nothing of the Command Center.

| Page | What it is for |
|---|---|
| **Requests** `/supplier` | Every request sent to the supplier: project code, reply-by date, status (waiting for your prices, returned for changes, submitted, closed). |
| **One request** `/supplier/<id>` | The files (download only the versions PHC sent), the lines with quantity and specs, and per line: unit price, price with screen, and what differs from the spec. Then lead time, payment terms and the offer's validity. |

**Submitting:** tick *"My prices are based only on the files attached to this request; any material or spec difference is written on its line."* and press *Submit prices*. The prices lock. If PHC returns lines, only those lines open again, with PHC's message.

### Master list sync — مزامنة القائمة الرئيسية *(2026-11-12)*

Marie's *PHC Quotation List* is the master record of every quotation. The system syncs from it by **sales code**:
- **Duplicates** (one code on several deals, left by earlier imports) are merged: one deal is kept, the others are archived as *duplicate* (out of every dashboard; nothing is deleted).
- **Existing deals** take the file's status (won / lost with its date, or open), value, last update, update log and follow-up. When a person moved the deal's stage in the system after the file's last update, the system is kept and the row goes to review.
- **New codes** become deals.
- **Missing data** is filled where it is certain: the owner from the code prefix (OM, FA, AB; NI goes to Faisal), the company by name (created *pending review* when new), the expected contract date of open deals (submission + 90 days). The project code follows the owner.
- DECLINE is recorded as lost (*Declined (master list)*); NOT SUBMITTED older than 90 days as lost (*Not submitted*), otherwise RFQ received.
- Each owner gets one summary notification, not one per deal.
- **`/data-sync`** (sales leadership): the runs and **what needs a person**: no sales code, unknown status, a won deal the file shows open, a stage changed in the system after the file, no owner (legacy prefixes BA, AD, AN, AH, MB have no account), no numeric amount. Open the deal to complete it.
- The whole run can be undone.
- **November 2026 master list (2026-11-17).** The new file (*PHC_Quotation_Masterlist_Updated November 2026*, one sheet, 252 rows) is matched by **the number in the code plus the value**: rows with the same number and the same value are one tender, whatever letters come before or after (e.g. OM25106 and FA25106-B/C/D at 7,271,670). Its columns land on the deal: status → stage (*Submitted – Discount* = BAFO, *Verbally Awarded* = verbally awarded, priority *ON-HOLD* = on hold, *DEAD PROJECT* = lost), updated amount → value, priority → tier (A / B / *not priority* = C; *need follow-up* sets "action required"), next action date and the "Next:" line of the remarks → next action, RFQ contact → deal contact, remarks → a note on the deal. Main client, JIH/Tender, PO/SCA and agreement status are shown in the deal page's **Master quotation list record**, November section first. A won deal the file shows open stays won.
- **A person's edit wins (2026-11-16).** When applying, the system checks each deal again. If its stage, value or loss reason changed after the plan was made, or anyone changed it on or after the file's last update, the deal is left as it is and the row goes to `/data-sync` review as *Changed in the system after the master list: quotation_value* (or whichever field). Undo also puts a field back only if it still holds the value the sync wrote. A value someone changed after the sync is kept.

### Reports & Analysis — التقارير والتحليل

| Page | Use it for |
|---|---|
| **Reports** `/reports` | Pipeline by stage, quotation funnel, loss reasons, plus an **AI Weekly Report**. |
| **Targets & Performance** `/targets` | Set and track targets. Salesperson and manager metric views. |
| **Wall board** `/board` | Refreshes automatically every 60 seconds, including background tabs, and catches up when focus or connectivity returns. **Updated** shows the last complete successful read; failed reads retain the previous figures with a visible warning. Open pipeline and team totals include all years, paused deals and unassigned owners; stage values use the same canonical stages and amount precedence as the sales system. **Won MTD** is this month; headline won is year-to-date. Historical imports/activations are excluded from new deals. Stalled means no recorded activity for over 10 days. Figures reflect the signed-in account’s existing permissions. Since **2026-11-13** the headline row reads **Won YTD · Win rate this year** (won ÷ won + lost, by close date) **· Weighted forecast · Open pipeline · Annual target** (achieved %, or *No target set* — set it in Admin → Targets); empty pipeline stages are listed on one line instead of as zero rows; the probability column appears once any top deal carries one; the forecast names how many open deals lack a close date or probability instead of printing 0. Keep the dedicated display device secured; a navigation-free page is not an access boundary. **Since 2026-11-17 (closing brief, November 2026 master list):** headline row **Won YTD** (confirmed Won only, by award date; the date basis is printed — today it is the date recorded from the master list, since no contract date is entered) **· Critical · verbal awards** (column E *Verbally Awarded* plus column A *PRIORITY - A (VERB-AWARDED)* whose status is still open, shown apart as *to reconcile*; never counted as won) **· Open pipeline · JIH** (JIH-Contractor/Direct/Consultant, active; held JIH and Tender shown separately) **· RFQs received · 30 days** (by the actual RFQ received date from the linked record; records without one are counted as *missing*, never placed by the next-action or last-update date) **· Annual target 2026** (SAR 40M, %, remaining, quarters). **Needs attention · column A**: closing queue (A), follow-up queue, priority B, hold review, overdue actions by column F (no date = *missing*, not overdue); DEAD and NOT PRIORITY are excluded. **Priority opportunities to close** replaces *Top 20 by value*: verbal awards → open 2026 JIH-Direct → column A priority/follow-up, value second; held deals in their own section. **Pipeline health** shows JIH and Tender, active vs held, and RFQs per month of the year. **Team** cards (Abdelrahman, Faisal) show verbal awards, A-to-reconcile, open JIH, won YTD, follow-ups and overdue. **2025 JIH follow-up red flags**: open JIH whose RFQ came in July–December 2025, most engaged first, days since the last update and the next action; a 2025 code with no received date is labelled *Period requires verification*. **Every total opens the list of its records.** The stage formerly labelled *Contractor holds it* is now *Quoted · awaiting decision* — it was never a hold. Contractor quotations of one project are separate records with the value counted once (a `*` marks a quote counted on its primary). |

### Resources — الموارد

| Page | Use it for |
|---|---|
| **Knowledge Search** `/knowledge` | Semantic search across indexed project knowledge. |
| **Reference Library** `/reference-library` | Past PHC project references for proposals. |
| **Vendors** `/vendors` | Supplier records. Pricing and internal ratings are restricted. |
| **Project Radar** `/discovery` | Early market signals before an RFQ exists, sorted by Daily 10 priority; the nightly researcher's finds wait here for Accept or Reject. |

### Admin — الإدارة

| Page | Use it for |
|---|---|
| **AI Agents** `/ai-agents` | The registry of all 18 AI agents. |
| **Agent Activity** `/agent-activity` | Every AI run and output, with accept/reject review. |
| **Data Import** `/data-import` | *(admin only)* Spreadsheet import: map columns → preview → validate → error report → commit. |
| **Admin Settings** `/admin-settings` | *(admin only)* Users, roles, status. |
| **Settings** `/settings` | Your own profile, language, MFA — and, for sales roles, **Connect Outlook** (see *Sending from your own Outlook* in section 10) and **Fireflies** (paste your own Fireflies API key so your meetings arrive; see *Meetings from Fireflies* in section 10). |

### Going back — رجوع *(2026-10-19)*
Every page has a **Back** button at the start of the top bar. It returns to the page you were on
before, inside the system. If you opened the page from a link or a new tab, there is nowhere earlier
to return to, so it takes you **Home**.

Intake notifications (information requested, rejection reason, resubmission) show their note in full
in the bell drawer, not cut to two lines.

### Finding anything fast — ⌘K

Press **⌘K** (or **Ctrl+K**) anywhere in the app to open search. Type two characters or more
and it looks across **opportunities, projects, accounts and contacts** as well as page names,
in Arabic or English. An opportunity is also found by its **sales code** (e.g. `AH25164-FA`), shown under its name. Pick a result and it takes you straight to that record.

Contacts have no page of their own, so a contact hit opens the Contacts list already filtered
to that name — the address bar shows `\u200E/contacts?q=…`, which you can bookmark or send to someone.

With the box empty you get your pinned and recently opened records instead. If nothing matches,
it says so.

### Moving around a long page — ⌥↑ / ⌥↓ (2026-10-22)

On a long page (a deal, the Command Center) press **⌥↓** (Option + Down; **Alt + Down** on
Windows) to jump to the next section and **⌥↑** to go back. From the middle of a long section,
⌥↑ first returns to that section's top. The plain arrow keys still scroll as they always did,
and while you are typing in a box the keys belong to the box.

On a wide screen a small pill at the bottom corner shows **which section you are in**
(e.g. `4/18 · Follow-ups`) with up/down buttons; click the name for the list of every section
and jump straight to one. It appears only on pages with four or more sections. If your system
is set to reduce motion, jumps are instant instead of scrolling.

### Short links to a deal — `/p/FA-26-0001` (2026-10-22)

Every deal with a Project Code has a short address: **`agent.phc-sa.com/p/<code>`**, for
example `/p/FA-26-0001`. Typing or pasting it opens the deal directly. Capitals do not
matter. On the deal page, **Copy link** beside the code copies it; a deal that has no code yet
copies its full address instead.

A short link opens only what the person could already open: someone without access to the deal
sees "not found", the same as for a code that does not exist. The **Outlook calendar feed** now
links its events by short link as well.

### Nothing you type is lost (2026-10-22)

Every form keeps what you typed until you save it — not only the New Entry form. Close the
window, press Escape, lose the tab, open another deal: when you reopen the same form **on the
same record**, it says **"Restored what you had typed · N minutes ago"** with a **Start fresh**
button. The same goes for the **email** and **WhatsApp** windows and the deal's **Discussion**
box. Nothing is ever saved or sent by itself: creating, posting and sending still need your
button press. A draft lives in this browser, for your account only, for 7 days, and is
removed as soon as the form is saved.

On the deal page, **Technical notes** and **Commercial notes** (since 2026-11-22) are two
threads: every note carries its writer and time, and you delete only your own. Technical notes
are hidden from sales; commercial notes are hidden from the technical team (estimation).
Leadership sees both. The old single Technical Notes box became the first technical note.

### Deal page after review 81/82 (2026-11-22)

- **Header:** the code on its own line, then the project name. The word "Opportunity" is gone.
- **People in charge:** add as many as needed next to the sales rep; each one has its own × to
  remove it. Adding one never removes another.
- **Sales rep** replaces "Owner". **Change sales rep** replaces the rep; to add someone next to
  the rep use **Add person in charge (keeps the sales rep)**. The two used to read almost the same
  in Arabic, and the rep was replaced by mistake.
- **File location** replaces the Scope card: paste the server path of the design files and BOQ
  in **Edit** (alert box), then copy it with one click. **Target price from client** is set there too
  and shows in the alert box next to our quotation.
- **Request review:** choose who it goes **To** (your last choice is suggested) and tick anyone to
  **CC**; each is notified. **Approve to quote** names who it is approved for.
- **Schedule follow-up:** channel **Other** (say what in the notes, e.g. collecting a payment);
  the level is shown as **Priority A/B/C**.
- Hover a stage in the path to see the date it was reached.
- **Risk assessment (Summary tab):** press **Risk assessment** (later **Refresh**). Each risk shows
  its reason, solution and next action; **Accept** or **Reject** it. Rejecting re-runs the
  assessment without that risk. Anyone who can open the deal can use it.
- **Emails (Activity tab):** the last five emails with the client are shown in full; **Show all**
  opens the rest. **Reply** answers one with its text quoted; **Attach a file** sends up to 5 files
  (3 MB in all) through your own Outlook. Emails reach a deal only from a **connected Outlook**
  (Settings → Outlook): each salesperson must connect theirs. They are matched by the deal's code
  or sales code in the subject, by the sender being a contact on the deal, or by the project name.

### Inside an opportunity

The opportunity page is one long timeline you can filter by facet:
**All · Alert · Evidence · Decision · Assignment · Follow-up · Outcome.**

**Project updates and construction progress (2026-10-19).** Under the key facts, **Project
updates** is the dated log of what happened: *Offer sent · Revised offer sent · PO received ·
Contract signed · Awaiting payment · Payment received · Awaiting client reply · Site visit ·
Progress update · Other*. Press **Post update**, pick what happened, add a note, and if you know
them, the **site stage now** and the **new construction %** of the site. Both show at the top of the
panel and on the home page. They change only through an update, so every figure has a date and a
name behind it. A blank % means nobody reported it, which is shown as "—", never as 0%. A
*Progress update* needs a %, a stage, or both. You can delete your own update the same day;
managers can delete any. *(Site stage since 2026-10-22.)*

**Source email (2026-10-23).** A deal that began as an email to info@ has a **Source email** panel:
who wrote, the subject, the AI's one-line summary, and **Open in Outlook** for the original thread
(it opens only for people who were given read access to the info@ inbox). Later client replies to
that conversation appear under **Correspondence** and notify the people active on the deal; if
nobody is, the sales managers.

**Three values, kept apart (2026-10-19).** Key facts now shows **Estimated value** (the
from–to range), **Quotation value** (what we quoted) and **Awarded value** (the contract value,
or the quotation once the deal is won; "—" before award). The "Quotation" figure used to show
whichever of contract, quotation or estimate existed, so an estimate could read as a price.

**Samples and drawings (2026-10-22).** Next to Files, **Samples and drawings** follows each item
to the client's answer. **New sample** records the sales request; the sales manager (or an
executive) approves or declines it; then *Production started* (name who: a colleague, or type
a name such as Ammar), *Received from production*, *Sent to client*, and **Record client
response**: *Approved (Code A)*, *Approved with comments (Code B)*, *Revise and resubmit (Code C)*
or *Rejected*. **New drawing** starts at *Designer sent drawing*, then *Sent to client*, then the
client's answer. After an answer, the next request (or the designer's next drawing) starts a new
round, *Round 2* or *Rev 1*, and the earlier rounds stay in **History**. Each step has who, the
date it happened (today or earlier) and notes; a drawing step can name the file it sent from the
deal's Files. Only the next valid steps are offered, and the database refuses anything out of
order.

**Follow-ups can repeat (2026-10-22).** **Schedule follow-up** has **Repeat**: once, every month
or every year. When you complete a repeating follow-up, the next one is created for you with the
same purpose, owner and channel, on the same day of the month (the 31st falls back to the
month's last day). Cancelling it stops the series.

**Win probability on closed deals.** A won deal is **100%**, a lost deal **0%** — set
automatically when the stage changes. Closed deals were corrected on 2026-10-19.

**The stage at the top** is the sales stage (RFQ received → JIH → … → Won), the same one the
checklist, the lists and the home page use. The **code** next to it opens the Production
project file once the deal is won.

**Contact job title.** Client Details shows and edits the contact person's job title; the
Relationships panel shows it under each person's name.

**Client Details is editable, JIH-or-Tender included.** Until **2026-08-25** the
card displayed **JIH or Tender** but the Edit dialog did not offer it, so a
record that plainly is a JIH stayed on "—" with no way to say otherwise. The
value lives on the RFQ — the same one the Opportunities list's JIH/Tender column
reads — and an opportunity that has no RFQ yet gets one created when you set it,
holding nothing but the answer you gave.

For a promoted historical opportunity with no RFQ classification, Client Details shows
JIH/Tender from the preserved archive route. This display does not create a new RFQ or
sales code. A recorded RFQ classification takes precedence. New assignment and mention
choices include only active, non-display accounts; existing ownership and attribution
can still show inactive people's names.

Panels you'll use: Alert, Client Details (editable), Qualification, Assignment, Technical
Notes, **Pricing history** (recording any price moves a deal still at Qualified, RFQ or Pricing to **Submitted**), **Milestone Checklist** (8 fixed items; ticking **Verbally awarded** moves an earlier deal to the Verbal award stage — Omar and Marie only), Evidence Sources,
Follow-ups, Approvals, **Discussion** (with @mentions that create a real approval request),
Contract Stage, Scoring, AI Risk Assessment, AI Opportunity Evaluation, BAFO, and
Communication History.

### AI, everywhere

Look for the ✨ icon. Every main page has at least one AI touchpoint — commercial risk on
RFQs, tenders, quotations and accounts; job notes on the project pipeline; budget variance;
report insights; follow-up drafting.

All 18 agents run through a single governed backend service. **AI never writes to a record
on its own** — it proposes, you apply.

**Where a suggestion came from (2026-11-16).** Under the Risk Assessment and Opportunity Evaluation on a deal you now see *أُنشئ / Made* with the date, the model, and its sources (for example "12 activities, 1 opportunities"). If an email, call or meeting was added to the deal after the suggestion was made, it shows **توجد مستجدات بعد هذه التوصية / New activity since this recommendation**. Run it again before relying on it. The correspondence summary shows the model too, and a cited email the AI was never shown is removed before the summary is saved.
- **Win likelihood** shows **غير محدد / Not enough data** when the deal has no commercial signal (no quotation, value, client reply or stage evidence). The AI no longer guesses a percentage.
- **Only the latest suggestion waits for review.** Running an agent again on the same record replaces the earlier pending suggestion; the old one is kept as *superseded*. The Command Center brief runs once per Riyadh day per language. Refreshing the page reuses it.
- **Intake from info@:** in the review queue, a field the AI read from the email carries **اقتراح AI — تحقّق / AI suggestion — verify**. Check it against the email before approving.
- **Dates are Riyadh days.** "Due today", "overdue" and the nightly reminders follow the Riyadh calendar. Before this, between 9 pm and midnight they still showed the previous day.

---

### 7c. Reading a Work Queue row *(2026-11-16)*

Every row in the **Work Queue** (Action Center) and in **What needs you today** (My Workspace) now
answers three separate questions with three separate labels:

- **Which record?** The group header and the line under the title name the record:
  `deal code · project · client` for a deal, or the company name for a client follow-up. A task
  title or a follow-up note is never used as the record name. A task with no deal shows
  **مهمة غير مرتبطة / Unlinked task** and has no deal link. A client follow-up opens the account.
- **How important is the deal?** **Deal tier A/B/C** is the deal's own tier. It is a different pill
  from the action's **Priority** (or **Cadence** for a follow-up) and from the due date.
  A risk flag or an approval is no longer shown as tier A just because it is a risk or an approval;
  a pending approval is marked **Blocking** instead.
- **Why is it here?** Every row has a **Why** line in your language, plus "N days overdue" when late.

A follow-up's title is the first line of its note without the import tag (for example
`[targets-2026-11]`), shortened. The full note is still on the row, in two lines.

**What needs you today** shows your overdue work and the next 7 days only, ranked:
blocking → overdue (most recent first) → due today → deal tier. It shows the top 8 and a
**+N more** link to the Work Queue. Anything more than 30 days late is counted apart as
**متأخرة قديمة / Stale overdue** so old work doesn't push today's work off the list.
Cancelled tasks and follow-ups are not shown.

**Follow-ups** opens on **Mine** for salespeople and **All** for managers; switch with the
toggle. Cancelled follow-ups are no longer listed. In the **Calendar**, a client follow-up opens
the account and shows the company name.

**Needs Attention** (Command Center): missing data (no value, no owner, no client, no probability,
no decision maker, no contact history) no longer raises a deal's priority. It is counted in a
separate **بيانات ناقصة (n) / Data gaps (n)** pill, and each reason in the drill-down is labelled
with its kind (Risk, Follow-through, Data gap, Engagement).

## 8. Your daily routine by role

### Salesperson — مندوب مبيعات

1. Open **My Workspace**. Check the target gauge and what's overdue.
2. Work **Urgent Follow-ups** top down. Log the outcome — don't just reschedule.
3. Check **Urgent Quotation Submissions** for anything due within 7 days. It shows the
   submission's real status (not started / in progress / submitted) and who it's waiting on,
   so you can tell at a glance what needs chasing and who to chase. Click a row to open it.
4. Clear **Action Required**.
5. For every JIH deal, confirm the **next action** field is filled. Empty next action = the
   system will flag it.
6. Request gated stage moves early — approval takes time.
7. If **My tasks today** shows **Meeting tasks to review**, press **Review** and approve or dismiss your items from the meeting — within two working days. Anything you leave is dismissed after 14 days.

**When an RFQ lands in your email:** hit **+ New Entry** from wherever you are, set Project
Type and the project name, paste the email link into Evidence, save. You'll be on the
opportunity page with the follow-up already scheduled. Don't go looking for the Inbox first.

### Daily 10 — العشرة اليومية *(2026-12-15, Marie and Faisal)*

Every working morning (Sunday–Thursday, 05:00 Riyadh) the system puts your ten best target accounts at the top of **My Workspace**, best first.

1. Each row shows the rank, the **Priority** score and why: timing (how far the site is), past client or quoted before, size, whether the buyer is known, and the name's weight. *Thin data* means the score rests on little evidence: check the card before calling.
2. Press the project name to open its card: project, contractor, owner, key person, mobile, company number, website, completion % with its date, location, contract value (the whole package, not ours) and photos. Every value links to where it came from. *Not verified* means the sheet had no checked value; nothing is guessed.
3. **LinkedIn:** if there is no profile yet, *Find procurement on LinkedIn* opens a LinkedIn search. The system does not read LinkedIn.
4. Call, then tap the outcome (**Spoke, No answer, Meeting booked, Sent profile, Wrong contact, Not relevant**), add a note and the next date (filled in for you; change it if needed). This logs the call on the account. *Not relevant* rests the account for 180 days unless you pick a date.
5. Anything you don't close stays on tomorrow's list marked **Carried over**, and the list is topped up to ten. An account you called in the last 14 days is not picked again.

The sales and BD managers see each rep's last 14 days on **Sales Management → Follow-up & priorities**, with **Build today's lists** if the morning run did not happen. The test: 60% of each list closed on 7 of 10 days and 3 meetings per rep within two weeks.

### Project Radar finds — الباحث *(2026-12-15, branch feat/target-research)*

Every working night the system searches Google News and Google (through Apify) for Saudi contract awards: hotels, malls, hospitals, towers and the big owners. Each headline that names a project becomes a **find** on **Project Radar** (`/discovery`), marked *Research*. It names companies and projects only, never people, and it never opens the articles.

1. Open **Project Radar → Research**. Each find shows the headline links (publisher and date), a *Possible duplicate of …* warning when a similar lead or deal exists, and *Early* when the project was only just awarded. An early find is kept, and returns when signage timing arrives.
2. **Accept**: pick the project stage and type the main contractor (both required). If the system recognises a company on file, confirm it or choose *No, not this company*. An accepted find becomes a normal lead and can reach a Daily 10.
3. **Reject**: pick a reason (*No signage scope, Duplicate, Not in Saudi Arabia, Too small, Other*) and add a note. The reasons tell us which searches to switch off.
4. A find nobody reviews in 30 days is archived. At most 5 new finds a day, and the search pauses while more than 25 wait for review.

Every lead on Project Radar now shows one score, the Daily 10 **Priority**, with its reasons on hover, and the list is sorted by it. Finished or not-yet-started projects show *outside the Daily 10* instead of a number.

### Sales Manager — مدير المبيعات

1. Open **Command Center** and start with **Today's actions** — the five cards are your day: call, meet, answer email, chase the team, decide.
2. Clear **Approve** first — your team is blocked behind it.
3. Work **Award & Contract Queue**: verbal awards with no contract, contracts with no reference.
4. Check **Tender Conversion** for anything past 90 days.
5. Run **Automations** from Action Center *(until it is scheduled — see Limitations)*.
6. Review AI outputs in **Agent Activity**.

### BD Manager / Sales Ops — التطوير والعمليات

**Dashboard (BD manager, 2026-12-02)** — *Business Development · My Dashboard*:
- Three cards: **Verbally Awarded** (deals at verbal award), **All JIH** and **All Tenders** (deals before the award — qualified to negotiation — on that track). Each link opens the Opportunities list with the same filter, so the card total and the list match. *Open all Tender BAFOs* shows the tenders at BAFO only, a part of All Tenders.
- **Open Recent Activities** opens the latest activities first.
- **Awarded Projects 2026**: won deals signed this year against the SAR 40,000,000 target, with the percentage achieved.
- **Received Contracts**: every deal at contract received, signed or won. Pick **Year Awarded** (2020 onwards), **Contract Status** (Open / Close) and **Notes** (seven fixed choices, including Project Completed) in place; each choice saves on its own, and a failed save puts the old value back with a Retry. Sort by any column; filter by code or name, status and note.
- The page refreshes on open, when you come back to the tab, and every minute — never while a dropdown is open.

1. Clear the **Inbox** — nothing should sit `unclassified` overnight.
2. Chase *Missing Data* items.
3. Resolve duplicates.
4. Keep Accounts and Contacts clean; verify contact authority.
5. Handle the commercial-review step on BAFO requests.
6. Check **Meetings**: the people in each meeting now decide their own items; you step in on meetings nobody on the team was matched to, unassigned items, and anything pending over 7 days (the **Work Queue** shows the count).

### Estimation Manager / Finance Manager

- **Estimation:** cost approval on BAFO requests; BOQ verification.
- **Finance:** finance approval on BAFO; you are one of only two roles that can set
  **Total Value**.
- **New files (2026-12-15):** every RFQ that opens a pricing file sends Estimation a bell with its due date, and the **Due** column on `/pricing` now carries the RFQ's deadline (it was always empty before). Change the deadline on the RFQ and the file follows.
- **Log activity (2026-12-17):** on the opportunity page this button now works for you (it failed with a permission error before). You can log a call, visit, meeting or note on a deal you can read; you cannot log on a record you cannot see.
- **Files (2026-12-17):** you can add files on the deal and on the contract card (you could only read them before). You change or delete the files you added.
- **Margins (2026-12-17):** finance sets a line's or the file's margin in the selling build, never below the floor; Kalas keeps typed prices, building and proposing.
- **Pricing (2026-11-04):** `/pricing` on *Estimation & finance*: package review and BOQ entry, missing items, freeze, sending to the supplier, entering the supplier's prices, cost review (normal or with-screen price), logistics and extras. Settings at `/pricing/settings`; finance also changes the default margin and the margin floor there.
- **Supplier portal (2026-11-08):** send each frozen file from the Supplier tab, create the supplier's portal account once, copy the messages to the supplier, and follow the request panel. Return only the lines that need fixing from Cost review.

### General Manager / Managing Director

1. **Command Center** — **Today's actions** first, then target, pipeline, what needs a decision.
2. Final approval on BAFO requests.
3. Approve `won` — this is the moment revenue is recognised in the system.
4. **Reports** and the AI Weekly Report.
5. **Pricing (GM):** `/pricing` on *Set selling price (GM)*: start the selling price, set margins or selling prices per line, decide extras, **Build price** and **Propose price**. You set the margin floor and the default margin in `/pricing/settings`.

### System Admin

1. **Admin Settings** — approve pending users, assign roles.
2. **Data Import** — always preview and read the error report before committing.
3. Monitor **Agent Activity** for failures.
4. Remember: you administer, you do **not** approve commercial decisions.

---

## 9. Rules the system enforces

These are guardrails, not suggestions. They will stop you.

1. **Two-person deletion.** Nobody deletes alone. A commercial manager approves; `system_admin`
   or `bd_manager` executes. Records are archived, not erased.
2. **Gated stages.** Verbal award, contract received, and won always require commercial
   authority.
3. **Evidence before award.** No verbal award without a named contact, title, expected
   contract date, and evidence. No contract stage without a value and a document.
4. **Mandatory loss reason.** A deal cannot be closed lost without one.
5. **Four-step BAFO chain**, enforced in order at database level.
6. **Salesperson data isolation.** A salesperson sees only their own deals — enforced by
   row-level security, not just the interface.
7. **MFA for decision-makers**, plus 30-minute idle logout.
8. **Separation of technical and commercial authority.** `system_admin` has no commercial
   sign-off.
9. **Quotation history is immutable.** Revisions add versions; they never overwrite.
10. **Human-in-the-loop AI.** Agents propose. People apply.
11. **Only `won` is awarded.** Nothing earlier counts toward the target.
12. **Dry-run imports.** Preview and error report before any data is committed.
13. **Deal values belong to Finance and the BD Manager.** Only they can change the estimate,
    quotation or contract value on a deal. The database refuses the change from anyone else;
    it is not only hidden on the screen.

---

### Projects have an owner (2026-10-21)

A project now has a responsible salesperson, shown at the top of the project page.

- **Creating one makes it yours.** So does winning the deal behind it: the project the
  system opens for a won deal goes to whoever owned that deal.
- **A project nobody owns is open to the sales team, and editing it claims it.** Most
  projects imported into the system have no owner yet; the first person to edit one
  becomes its owner, and it then closes to their colleagues. Managers can reassign at any
  time from **Assign project**.
- **The budget is tighter: the owner only**, plus Finance and the Development Manager. An
  unassigned project's budget stays closed until someone owns it — cost figures are not
  open to whoever happens to be looking.
- Every claim and reassignment is recorded with who did it and when.

### Samples, drawings and client reminders (2026-10-22)

- **Samples and drawings** live on the deal page (see *Inside an opportunity*) and in the list
  **Samples & drawings** under Production. A sample request notifies the sales manager and the
  GM; their decision notifies whoever asked; a client's answer notifies the deal owner if someone
  else recorded it.
- **Sales records every step.** Ammar in production and the designer do not need a login: the step
  names them, and the person who recorded it is kept too.
- **Client reminders.** A client's page (**Accounts → the client**) has **Client reminders**: pick
  the date, once / every month / every year, who to remind, and what it is for. They appear on
  Follow-ups and in My Workspace, and count in the day's tasks.
- **A follow-up due today notifies its owner** in the bell, at the 07:00 run. Before this a due
  follow-up only appeared as an Action Center item.

### Dashboards, contacts and projects after review 81/82 (2026-11-22)

- **Command Center / My dashboard:** four cards. **Sales** is verbal awards plus signed sales, with
  each part (amount and number of deals) on its own line under the total. Achievement shows a ring.
- **Contacts (account page):** the email must look like name@company.com and the mobile must be a
  full number. The sales manager edits a contact with the pencil and removes it with the bin (it is
  archived, not erased). Clicking a name opens WhatsApp, or email when there is no mobile.
- **Projects:** tick the site steps (infrastructure, concrete, structure, MEP, facade, external
  finishing); the completion percentage follows. The list is provisional until Omar confirms it.

## 10. Current limitations

- Pricing file: the "what now?" bar and the "How do I…?" guide are static text keyed to the file state; if a button is renamed, update `src/components/phc/pricing/HowToGuide.tsx` and `src/lib/pricing-next-step.ts`. Deleting a whole pricing file is not a feature: use Close file with a reason.

- Finance ledger mirror: needs the migrations of the branch applied and the `ai-orchestrator` deployed (approval-gated) before it works in production. AI tag suggestions have not run on a real model; check them against the finance manager's own tags before relying on them. The contract cards (billing, variations) still use the older notification look.

### Project Radar finds (2026-12-15)

- **A find is a headline, not a verified project.** The stage, contractor and city come from one headline; check them before accepting.
- **The search list is edited in the database for now** (`research_queries`); there is no screen for it yet.
- **Too-early finds all come back after about ten months**, whatever the project type.
- **Duplicates are flagged, never merged.** If a find is the same project as an existing lead, reject it as *Duplicate*.

### Daily 10 (2026-12-15)

- **Only Marie and Faisal get a list.** Others see nothing; adding a rep is a database change for now.
- **The card is read-only.** Corrections to a phone, a person or a LinkedIn profile are made on the account or contact page, or in the next sheet import.
- **The target sheets are loaded by a one-off import**, not synced. A new sheet version needs the import run again (it fills blanks and never overwrites what a person entered).
- **The researcher finds companies and projects, not people.** LinkedIn is still a search link only; contacts are added by a person.

### Intake review queue (2026-12-12)

- **Nothing ticks the document boxes for you.** BOQ, drawings and specs stay *not checked* (the dashed chip) until a reviewer says so; the system does not look inside the attached files to decide.
- **The reason boxes on Need Information cover three items only** — BOQ, drawings, specs. Anything else goes in the prose box and is not counted in the stall reasons.
- **The Approvals page asks for the pricing assumption but does not insist.** Approve an intake there with no BOQ and no assumption and the save is refused with an error; the review queue (Intake) asks for it properly before saving. Approve from Intake when the BOQ is missing.
- **The overdue chase is internal.** When a Need Information request passes its date with no reply, the flag and the bell go to the person we asked — the client is not contacted by the system. The clarification email is a draft you copy; nobody sends it for you.

### KPI definitions and Riyadh day (2026-11-16)

- Four pages still compute "today" from the UTC clock until parallel work lands: Today panel, Follow-ups, Action Center, Calendar (listed in the `riyadh-today` contract test).
- RFQ, tender and quotation conversion on the Targets team tab are all-time ratios and still show 0% when nothing closed.

### Pricing loop screens (2026-11-04)

- The system does not email the quotation: print it to PDF and send it yourself, then mark it as sent (2026-11-09).
- The GM's below-floor justification is not shown on the Approval tab yet; the tab says the price is below the floor (2026-11-09).
- A client round sends every line to the supplier again; prices of unchanged lines are not carried forward yet (2026-11-09).
- Invoices are recorded here, not issued: the tax invoice comes from the accounting system (2026-11-12).
- The master list sync loads the quotation list and the weekly report; the sales target, client relations, project references and ProTenders sheets are not loaded yet. The vendor-portal sheet (passwords) is never read (2026-11-12).
- Project profit counts direct costs only; indirect costs (salaries, office, cars) and the link to the accounting system's cost centres come later (2026-11-12).
- The quote check compares the BOQ with the supplier's quote as data; it does not read drawings or the location plan. Checking a package's files for missing items is still Zayed's (2026-11-12).
- No email is sent by the system yet: Zayed copies the account and request messages into his own email or WhatsApp.
- Entering a supplier's prices on their behalf again overwrites that entry in place (a supplier's own portal submission is always kept as its own revision).
- One supplier per file. A line priced by two suppliers stops the build.
- A quote not in SAR is not priced yet.
- The default margin (25%) and the installation fallback (10%) are starting values to confirm with Zayed and Kalas.

### Samples, drawings and client reminders (2026-10-22)

- **Samples and drawings** live on the deal page (see *Inside an opportunity*) and in the list
  **Samples & drawings** under Production. A sample request notifies the sales manager and the
  GM; their decision notifies whoever asked; a client's answer notifies the deal owner if someone
  else recorded it.
- **Sales records every step.** Ammar in production and the designer do not need a login: the step
  names them, and the person who recorded it is kept too.
- **Client reminders.** A client's page (**Accounts → the client**) has **Client reminders**: pick
  the date, once / every month / every year, who to remind, and what it is for. They appear on
  Follow-ups and in My Workspace, and count in the day's tasks.
- **A follow-up due today notifies its owner** in the bell, at the 07:00 run. Before this a due
  follow-up only appeared as an Action Center item.
- **Budget limits.** Revenue is typed by finance, not built from contracts and opportunities yet. The comparison needs the budget's line items to match the management map's, and a month nobody uploaded to the ledger mirror shows zero actual. Capex has no actual.
- **Ledger mirror limits.** It only knows what is uploaded: a month nobody uploaded is simply absent (the data-quality tab flags gaps between uploads). A file is refused unless it balances; a file that disagrees with a loaded trial balance is refused, and until a trial balance is loaded the upload is accepted but marked "not loaded". Only the earliest upload's opening balances are used. Receivables ageing assigns the open balance to the newest invoices first. The statements are management figures, not the official ones. Project profit is only as complete as the cost-centre tagging.

## 10. Current limitations

- Payment certificates: the contract card records only the certified amount per invoice (submitted → certified → received). There is no retention, no certificate number or lines; they are added only if the real contracts show retention (D5, 2026-12-23).
- The supplier link email is sent by you, not by the system, and the supplier gets no automatic email copy of its prices: it downloads the Excel or PDF from the page.

- A contract recorded as *legacy* has no quotation lines and no opening balance: invoices already issued before the system cannot be entered against it yet.

### Read email into New Intake (2026-12-16)

- **One conversation at a time, pasted by you** — or marked **PHC Pricing** in Outlook (below). Fixed 2026-12-16: a link used to read only that one message, so a link to a reminder filled almost nothing and brought no files; now the whole thread is read (up to 25 messages, 10 files in all, the same file once). The AI suggesting requests from your inbox is built (below).
- **Outlook on the web links only** (outlook.office.com, outlook.office365.com, outlook.cloud.microsoft — the last refused until the 2026-12-16 fix). A desktop Outlook email has no link: copy its text instead. Text pasted this way has no attachments — add the files with the file field.
- **Links in the email are never downloaded**; they are kept in the notes with an expiry warning.
- **At most 10 attachments of 25 MB each**; inline images and attached emails are skipped.
- **Your Outlook must be connected.** If it needs reconnecting, the box says so.
- Needs migration `20261216100000` and the `sales-os-api`, `ai-orchestrator` and `outlook-sync` deploys.

### Suggestions from your inbox (2026-12-16)

- **On by default for everyone with Outlook connected; each person can turn it off** (switch on the panel). Off clears the open suggestions and stops reading that inbox.
- **Only mail from the last 3 days whose subject has a request word** (RFQ, quotation, tender, BOQ, pricing, تسعير, عرض سعر, مناقصة…) is read. A request with a plain subject ("Re: Tower") is **missed** — use the paste box or the category instead.
- **At most two conversations read per mailbox every five minutes, 150 a day across everyone** (own quota, separate from info@). A busy day may delay suggestions.
- **A suggestion needs the AI to say RFQ or quotation request with at least 60% confidence.** Anything else is dropped and keeps no text. Suggestions older than 14 days are not shown.
- **A conversation you already pasted, or marked PHC Pricing, is not suggested again.**
- **Private emails are skipped.** Files are copied only when you press **Create request**, not before.
- **Nothing reaches pricing by itself:** you open it, check the fields and save; a reviewer approval still applies as for any intake.
- Needs migration `20261216130000` and the `ai-orchestrator`, `sales-os-api` and `outlook-sync` deploys.

### Automatic price, the express lane (2026-12-17)

- **It is a proposal built on weak evidence.** On 2026 lines measured against 2025 and earlier, about 18% land within ±15% of the band's middle and 52% inside the band. Roughly one line in four has no evidence and needs its cost typed by hand; in a file full of such lines most of the price is the reviewer's own number.
- **New files only.** A file that already has a price (a client round, a variation) uses the normal path. A file above the limit (SAR 300,000 selling, set by Mo; the GM can change it) also does.
- **The approver may type costs.** Zayed types the missing costs and approves. The system records each line's source and who typed it, and the approval's audit entry counts lines from the book versus lines he typed, but nothing stops him from typing every cost.
- **The learning loop sees only typed lines.** Lines the system priced and nobody changed are not recorded as decisions (so the book does not learn from its own guesses); the *How good is the band?* scoreboard therefore leans toward the lines people disagreed with. A live override-rate view is not built.
- **No supplier price behind it.** The cost is the middle of the band of similar past lines; it is not a supplier's quote and is never sent to one.
- **Not tested on real files:** production has no BOQ lines yet. Needs migration `20261217110000`, and `bun run gen:types` afterwards.

### Contracts and tenders for finance (2026-12-20)

*Buttons (2026-12-20):* Export Excel, AI analysis and Record contract are described in the page's row of section 5. Deleting is not offered here: this page only reads; drafts are deleted on the deal, and approved records are voided with a reason.

- **It shows the deals; it does not create their contracts.** Project profit and Collections still start only when a contract's terms are recorded and approved on the deal, and that still needs a quotation issued and sent from the system. Contracts won before the system cannot be recorded yet (planned: finance plan, Phase 0).
- **Submitted follows the deal's stage** (Submitted, BAFO, negotiation), not a check that a quotation file exists.
- **Values are the deal's recorded contract value, or its quotation value.** A Tender Monitor record with no deal shows no value.
- Frontend only, no migration (not deployed yet).

### Finance fixes: activities, files, margins, columns (2026-12-17)

- **Free columns are text or numbers only, up to 12 per BOQ, named once per BOQ.** The system cannot price, total or report on them. They belong to the BOQ, so renaming one renames it on every revision of that BOQ; deleting one removes its values from the draft only (frozen revisions keep theirs, hidden).
- **Comply and the drawing columns are typed on the sheet only.** Excel import and a pasted new row do not carry them; a client round or a new revision copies them forward.
- **Several sheets import with one set of units.** A sheet in other units goes in on its own import. Importing still replaces the draft's lines.
- **A new BOQ line has no free-column values until it exists** (paste again after adding the row).
- **Finance edits the margin, not the price.** A line where the GM typed a selling price cannot take a finance margin; below the floor is the GM's. **In an automatic-lane file only the GM sets margins:** finance approves that figure, so it does not also type a margin into it. Estimation without finance still cannot set margins.
- **A pricer deletes or replaces only their own files.** Files added by a rep are changed by the rep or a commercial manager.
- **Contract files appear after the contract is approved.**
- **Freeze and send** freezes first; if the supplier send then fails (for example no files on the deal) the BOQ stays frozen and you finish on the Supplier tab.
- Needs migrations `20261217120000`, `20261217130000`, `20261217140000`, `20261217150000` and the frontend deploy (not deployed yet).

### BOQ sheet, file viewer and the system estimate (2026-12-17)

- **The sheet edits the draft BOQ only**, in package review, for estimation and finance. A frozen BOQ, or a line a supplier priced, cannot be edited; a change after freezing opens a new revision as before.
- **The estimate is weak evidence.** Measured on 2026 lines against 2025 and earlier: about 18% within ±15% of the middle, 52% inside the band. A line whose text names no sign family (for example *P-01 Main entrance sign*) gets no estimate. It does not fill any cost or price by itself.
- **Open here** shows an Excel/CSV sheet (the first 500 rows and 40 columns; it says what is cut), a PDF or an image. Word and other types are downloaded. A password-protected workbook is not shown.
- Needs migration `20261217100000` and the frontend deploy.

### Tender reader (2026-12-18)

- **Not measured on real files.** The numbers behind it come from invented test packages and recorded model answers; no real tender and no live model call was used. Run it in shadow first and read the comparison.
- **Reads text, not pictures.** A scanned PDF has no text and is named *no text*; a drawing is not read as an image (only its title block and name, to say whether a drawing a line names is attached); `.ifc` BIM files are named *not supported yet*. A BOQ that exists only as an image is not read.
- **A suggestion, not a verdict.** *Comply* is the client's wording against the line's text; PHC has no catalogue of what its products meet, so only a person decides. A quantity the file does not state is left empty and flagged, never guessed.
- **Per run at most 160 text blocks, 60 of them to the model;** the panel says how many were left and **Read the next batch** continues. A scanned or very long file may be only partly read (it says so).
- **Tender text goes to the AI provider** that serves the other agents. Confirm that the client's confidentiality terms allow it before switching to live.
- Needs migration `20261218100000`, the `ai-orchestrator` function and the frontend deploy; the GM switches the mode.

### Outlook category PHC Pricing (2026-12-16)

- **A marked email still needs a reviewer's approval** before it reaches Estimation: the request lands in the review queue, not in pricing.
- **Only emails received in the last 30 days**, and at most two new requests per mailbox every five minutes.
- **The category name must be exactly *PHC Pricing*.** The system cannot create the category or change your email (it only reads your mailbox).
- **Removing the category does not delete the request**; reject it in the review queue instead.
- **Private emails are skipped**, as everywhere in Outlook sync.
- **The fields are the AI's reading**, marked as such in the review panel: the reviewer checks them before approving. If the AI is unavailable, the request is still created from the subject and sender.
- Needs migration `20261216110000` and the `ai-orchestrator`, `sales-os-api` and `outlook-sync` deploys.

### Save & send to pricing (2026-12-15)

- **Fixed 2026-12-16:** the form now reads the RFQ email and copies its attachments (box *From an email* at the top of New Intake). See the limits under *Read email* below.
- **The bell is the only signal to Estimation.** No email is sent to the pricer; Estimation has to open the system to see it.
- **A reviewer's own entries skip the second review.** Requests a BD or Sales Manager enters and sends are approved by the same person (decision 2026-12-15).
- **An RFQ saved without a deadline still defaults its due date to today** on the older paths (manual convert), so its file shows as due today. The one-step save requires the deadline.
- Needs migration `20261215120000`.

### Same lines in other contractors' files (2026-12-14)

- Only deals linked as one project (the master list's *value counted on*, or *another contractor's quote* when a deal is created) are compared. Two deals for the same project that are not linked are not.
- A line matches only on the same sign type plus the same description or size. A line with a sign type and nothing else matches nothing. A reworded description does not match.
- Needs migration `20261214140000`.

### Historical comparables (2026-12-14)

- **Not live.** It needs migrations `20261214100000`, `20261214110000` and `20261214120000`, the archive loaded into the price book, and the `ai-orchestrator` function deployed. Until then the panel shows *No evidence* on every line.
- The archive is COSUN quotes from 2025 and 2026 only, priced in USD and converted at 3.75 SAR. Lines with no recognisable size or sign family (about two thirds of the archive) are never compared.
- A line with a past selling price is rarer than one with a cost, so the selling range is often empty.
- The scoreboard counts only prices approved after this ships; it starts empty. Won and lost are read from the deal today, so a deal won later moves its month's figures. Extraction accuracy, the share of lines complete at intake, and AI-versus-human corrections (named in the spec) are not counted yet.
- **What the AI is shown:** before a line and its past lines go to the AI provider, any word that does not appear in at least 8 past tenders is replaced by "…", so project, building and client names stay in-house. Sizes, numbers and units are kept. Arabic text is mostly removed for now, because the archive rarely repeats Arabic words.

### Sales definitions (2026-11-18, Omar's CRM review)

- **Layout as Omar's mockups, part 2 (2026-11-18):** *Home* `/home` (image 01) — six cards (Dashboard, My Day, Opportunities, Quotations, Customers, Reports) and the company areas you work in; first item in the sidebar. *Opportunities* (image 03) — Project · Customer · Stage (coloured dot) · Next action (date red when late) · Value, header row fixed while scrolling, and **+ New opportunity** (image 08): project, target company (with the similar-name warning; a new company is created pending review), sales owner (managers choose; others own it), source, next action and follow-up date — it starts at RFQ received and opens the deal. *Customer page* (image 11) — type and location under the name, the linked project beside it, tabs **Contacts** (name, title, email, phone, **+ Add contact**) · Opportunities · Activity · Details. *Quotation revisions* (image 09) — current revision, current value and tax basis (excl. VAT, with the incl. VAT total) above the history. *Sales Management → Team* (image 12) — per salesperson: signed sales this quarter, verbal awards, quarterly target (monthly rows, else annual ÷ 4), quarterly achievement bar, overdue tasks; the company target beside it. *Settings → Audit log* (image 15, sales leadership and admins) — month by month: time, user (or *Master list sync*), record, and each changed field old → new.

- **Layout as Omar's mockups (2026-11-18), our theme kept:** *Sidebar* (image 02) — My work (Command Center for management, My Day, Calendar, Meetings, Action center, Approvals, Notifications) · Sales (Opportunities, Quotations, Intake, Tenders, Awarded) · Customers (Accounts, Contacts) · Reports · then Production, Pricing & Finance, Resources, Admin; **Settings at the bottom**. *Deal page* (images 07/05) — **Update stage** button in the header, a details row (code · customer · owner · stage · latest quote · next step), the **sales path** (RFQ → Pricing/submitted → BAFO → Negotiation → Verbal award → Contract/PO → Won) with the kept stage on hold, a hold banner (reason, review date, owner), and on Summary a **Next action** card and **Key details**. *Command Center* (image 04) — six figures (annual target, signed sales, achievement, verbal awards, active opportunities, RFQs last 30 days) and two lists: **Verbal awards to close** and **Overdue follow-ups**. *My Day* (image 10) — follow-ups as cards (project, customer, next action, due) completed in place: outcome, what happened, next action and date, **Save follow-up**.

- **Import the master list from the page (2026-11-18):** *Master list sync* (sales leadership, BD manager, sales ops, system admin) → **Choose file**. The file is read in the browser (only a sheet with a *Project Code* column; vendor-portal and company-info sheets are never read) and planned before anything is saved: **New · Updates (incl. restored from the archive) · Unchanged · Conflicts · Unknown status**, with the reason for each row. Rules: a tender is the number in its code + its value; the same project quoted to several contractors is one record per contractor with the value counted once; revisions to the same contractor are not new deals; a won deal is never pulled back to open, and a new value under an existing number is a conflict (*a new tender, or the same one?*). Conflicts start unticked; unknown statuses are never imported. **Import approved rows** applies only the ticked rows as one recorded run; a deal someone changed in the system after the file's last update is left as it is and counted as *skipped*. Needs migration `20261118120000`. The page reads the November 2026 layout (A priority … L remarks, Q PO/SCA, R agreement).

- **Weekly report (2026-11-18):** Reports → *Weekly report — what changed* (sales manager, executives, admins): for a Sunday–Saturday week (arrows for earlier weeks) — new opportunities, quotation revisions sent, new verbal awards, contracts/POs, held/lost; every stage change with from → to, owner, date and source (*In the system* or *Master list sync*); approvals waiting; next week's follow-ups by owner. Built from the change log, which starts on 16 Nov 2026 — earlier weeks show no stage changes. BD manager and sales ops cannot see it yet (the change log is readable by leadership only).
- **Duplicate warning (2026-11-18):** creating a company (Accounts, or *Add new company* from a contact) or a contact shows existing records with a similar name (*Looks like an existing record: …*) before saving. It warns; it does not block.

- **Deal page (2026-11-18):** four tabs — **Summary · Activity & follow-up · Quotes & documents · Contract & handover** — under a fixed strip showing code, sales owner, stage (with the kept stage when on hold), latest quote value and the next step with its date. The former *All / Alert / Evidence / …* filter is gone; the submission panel, pricing card and BAFO are under *Quotes & documents*, the discussion under *Activity & follow-up*.
- **Quotation revisions (2026-11-18):** the revisions table marks the **Current** revision and shows each one's **change reason**. Recording a revision as sent asks for the reason when there is an earlier revision, and makes its value **excluding VAT** the deal's value; earlier revisions keep their figures. Sending does not move the sales stage. Needs migration `20261118110000`.
- The stage formerly labelled *Active JIH* reads **Pricing / quote submitted**: it holds deals being priced and quotations awaiting the decision. Splitting pricing and submitted into two stages is not done.

- **Achievement is signed sales.** A deal counts toward the target only once its **contract or PO is recorded** (contract received/signed date, or a contract with a signed date in the deal page's contract panel), dated by that document. Won deals without one are not counted; the figure says how many (*N won deals have no contract or PO recorded*). On 2026-11-18 none of the 45 won deals had one, so achievement reads 0 until Marie records them — start with the 7 won in 2026. Verbal awards never count.
- **The company target is its own figure.** SAR 40,000,000 for 2026, set as the company row; personal targets no longer add up to it. 2022–2025 company targets that had been imported on Omar's account are company rows now.
- **Not live until the database change is applied.** Migration `20261118100000` must be pushed before this frontend is deployed (the deal lists read `hold_from_stage`).
- Cancelled deals are recorded as **Lost** with reason *Client Cancelled*; there is no separate cancelled stage.

### Pricing loop foundation (2026-11-03)

- The pricing file, its path, the installation rate card, extras and logistics rates exist in the database. There are no screens yet (PR 2). A new RFQ on a deal opens a pricing file in state *Received for pricing*. Nothing is visible to users until the screens ship.

### Samples, drawings and client reminders (2026-10-22)

- **Not live until the database change is applied.** Migration `20261027100000` must be pushed to
  production first (approval-gated).
- **The sample approval is not on the Approvals page.** It is recorded on the deal and announced in
  the bell; the manager also finds waiting samples at the top of **Samples & drawings**.
- **A recorded step cannot be edited or deleted.** Record the correct next step with a note, or
  cancel the item and start again.
- **Client reminders raise no Action Center item.** An overdue client reminder shows as overdue on
  Follow-ups and in My Workspace, but it does not create a risk flag (those belong to a deal).
- **Ammar and the designer are not notified** in the app; they have no login for it.

### Drafts, short links and section keys (2026-10-22)

- **A draft is per browser.** Start a form on your laptop and it is not on your phone.
- **A restored draft wins over newer data.** If someone else edited the record after you
  started, the restored form shows your version; check it, or press **Start fresh**.
- **A field you emptied on purpose comes back with its old value** after a restore — only
  filled-in fields are kept.
- **Some forms still close on an error** (several actions on the deal page, approval
  decisions, the contract form): the error appears as a message, the form closes and its draft
  is removed, as before.
- **A draft follows the language.** A form started in Arabic is offered again in Arabic.
- **Short links need a code.** A deal with no RFQ number (no Project Code yet) has only its
  long address. The calendar feed change needs the `calendar-feed` function deployed.

### The info@ mailbox (2026-10-23)

- It needs the Exchange setup in `docs/info-mailbox-setup.md`. Until that is done and switched on, nothing from info@ reaches the system.
- A reply from your own Outlook starts a new email "RE: ...". It does not continue the info@ thread in the client's inbox.
- CVs, invoices and other non-request mail keep only the sender, subject, label and one line; the text stays in Outlook.
- Attachments are listed by name, not stored.
- The AI sorts. A request it is unsure of (below 70%) waits in the **info@ mail — to route** list for a person. If the AI is down, sorting backs off (30 minutes, then 60, then 120) and resumes by itself; nothing is lost. The mailbox has a daily AI limit of 300; at the limit, sorting resumes after 03:00 Riyadh time.
- Only new mail is sorted. Mail from before go-live, and mail the AI could not sort after three tries, shows as **Not sorted — route by hand**. Newsletters go to **Newsletters & spam** without the AI.
- The list shows the newest 200 messages. Only the Inbox folder is read: mail moved by an Outlook rule, or in Junk, is not seen.
- A message a person has dismissed or forwarded is never turned into a request afterwards by the AI.
- Do not CC `info@` when you reply from the system: the reply would start a separate thread instead of joining the client's.
- **Mention** only offers colleagues who can open that deal, and only they are notified. If some of the people you picked cannot be reached, the confirmation says "n of m notified".
- For a rep to open the original email, the Reviewer permission on the info@ Inbox must be in place (see the setup guide); without it **Open in Outlook** is refused.

### Today's actions on the Command Center (2026-10-20)

- **Call** counts client contact from the last 30 days only; a deal with older contact shows "quiet 30+ days".
  A deal with no stakeholder shows "No contact recorded" — add one on the deal page.
- **Meetings** reads your own Outlook calendar and changes nothing in it. Private and cancelled meetings are not shown.
- **Email** shows the brief My daily assistant made today. If there is no brief yet today, the card says so — it is made when new client email arrives.
- **Follow up with the team** shows counts only; a rep's task titles stay with the rep.
- The strip is shown to the roles that manage the sales pipeline; finance, estimation, viewer and admin accounts opening the Command Center do not see it.

### Project tracking (2026-10-19)

- **Not live until the database change is applied.** The update log, job title and closed-deal
  probability need migration `20261022100000` in production first (approval-gated).
- **Construction % and site stage change only through a project update.** There is no separate field
  to type them in. The intake form still asks for both once, at the start. Deleting an update does
  not put the previous % or stage back; post a new update with the right figure.
- **Autofill works on the intake form only**, and only from requests you can already see.
- **A deal with no owner has no code** until a manager assigns one. Every other deal has one
  since 2026-10-22, needing migration `20261026100000` in production first (approval-gated).
- **A code can be changed only in the database for now.** The sales manager is the only person
  allowed to, but there is no field for it on the deal page yet.
- **The code links to the Production project, not to a finance system.** There is no invoice,
  PO or payment module yet; the project's budget tab is the finance link today.

### Stage checklist, buyer type and prequalification (2026-10-07)

- Every deal page has a **Stage checklist**: the "evidence of done" for the deal's current stage, from
  the sales-engineer playbook. Items marked **From data** tick themselves when the system can see the
  evidence (a decision maker among the stakeholders, a quotation, a contract value…). Items marked
  **Ticked by you** are yours: tick them and add a short note (a site visit, a scope review). The
  checklist informs; it never blocks a stage move.
- **Buyer** (in the checklist header): who buys the signage package — main contractor, developer/owner,
  consultant, hotel/brand operator, or an existing client. It decides which people you must reach.
- **Prequalification** now lives on the **account** (Accounts → edit): not started, submitted, under
  review, approved, needs completion, with a note. Every deal of that client sees it; the "Account
  prequalification approved" item ticks itself when it is approved.
- **My daily assistant** proposes, per deal, the missing items of its current stage as one task. As
  always, nothing becomes a task until you approve it.

### My tasks today and the team's completion (2026-10-06)

- **My tasks today** (top of My Workspace) lists everything on your plate for the day: your tasks, the follow-ups and client commitments due today, anything overdue (it stays until done), and what you finished today. Each item shows where it came from: **Required** (follow-ups, commitments), **From manager**, **Mine**, **AI** (a daily-assistant suggestion you approved) or **Meeting**.
- **Add task**: a title and a date (today by default). Press ✓ when it is done; ✓ again undoes it. You can cancel your own tasks with a reason; a manager's task only a manager can cancel. Follow-ups and commitments close on their deal, where you record the outcome.
- **Done today** = what you finished today ÷ (finished + still due). A day with nothing on it shows "—", not 0 %.
- **Managers** see **Team today**: each rep's rate, done/total, overdue, the split by source and yesterday's rate, and can **Assign task** to a rep (the rep is notified).
- **The board's Team performance** shows the sales team only (salespeople without a management role): one card per person with today's completion as a ring (done/total under the name), then won this month, pipeline and overdue follow-ups; the team line sums them. Numbers only, never task titles.
- Days are Riyadh days. AI still only suggests: nothing becomes a task without someone approving it.

### Meetings from Fireflies (live 2026-09-29; phase 1 2026-10-22, not yet released)

**Phase 1 (2026-10-22) is in the code but not live until the database change and two functions are released** (see *AI_HANDOFF*). Until then, everything below the first bullet list still behaves as before.

- Live. New meetings arrive on their own a few minutes after Fireflies finishes processing them.
- Fireflies sends a webhook only for meetings **owned by the account whose settings hold it**. Team-wide webhooks need a Fireflies Enterprise plan — so each person connects their own account instead (below).
- Action items are taken as Fireflies wrote them. No AI re-reads the transcript yet; that is a later phase if Fireflies' items prove too thin.
- **Fetch from Fireflies (2026-10-07).** On **Meetings**, the button pulls the last two weeks of processed meetings and adds the ones the system does not have yet. Pressing it again is harmless (nothing is duplicated). Meetings Fireflies skipped (a few seconds of audio, no summary) are ignored. From phase 1 it is also shown to anyone who connected their own Fireflies account, and pulls from that account.
- Project names in Fireflies' text are transcribed by ear ("Myth", "Gen Adria") — check them before approving.

**Phase 1:**

- **Connect your own Fireflies (Settings → Fireflies).** Paste your API key from Fireflies (*Settings → Developer settings → API key*). The system checks with Fireflies that the key opens **your own account** — the email on your PHC profile; any other account's key is refused. The key is kept on the server and never shown again. Your last two weeks of meetings are fetched at once, then every 30 minutes. If Fireflies later refuses the key, Settings says so; paste a new one. **Disconnect** deletes the key.
- **Who decides an item.** If you were in the meeting — the organiser, on the invite (by your sign-in email), or it came from your own Fireflies account — you decide the items suggested to you, and take them yourself. The **organiser** also decides the items nobody was matched to ("Speaker 3") and may give them to a colleague. **Managers** (management, sales and BD managers, sales ops) still decide everything and assign anyone. Getting a task from a meeting lets you read it, not decide its other items.
- **Who is told.** When a meeting with action items arrives, everyone in it who has items to decide gets a notification. A meeting nobody on the team can be matched to goes to the managers. On working days at 07:10 a digest says how many meeting tasks wait for you. **Work Queue** and **My tasks today** show **Meeting tasks to review** with the count and a **Review** button that opens the oldest meeting first.
- **Due date.** Pre-filled three working days out (Sunday–Thursday; Friday and Saturday skipped). Change it before approving if needed; approving without one uses the same default.
- **The deal.** The system looks for a deal's project name (5+ characters) or RFQ number in the meeting's title, summary and keywords and shows it as *Suggested*; two equally good matches show none. Nothing is linked until someone in the meeting or a manager presses **Confirm** (or **Change**). Confirming fills the deal into the items still pending and adds the meeting's summary to the deal's **update log** — once per deal, however often it is linked; approving an item onto a deal does the same.
- **14 days.** An item still undecided 14 days after it arrived is dismissed with the reason "Auto-dismissed: no decision within 14 days", and the meeting's organiser (or whoever's Fireflies it came from) is told. **The items already waiting on release day get one more week** before this applies — that week is the clean-up window for the backlog (59 items on 2026-10-22): open each meeting, approve what is real, and use **Dismiss the rest** for the remainder.
- **Numbers on Meetings:** meetings this week (Sunday–Saturday, Riyadh), the share of all action items approved, the average time from arrival to a person's decision (automatic dismissals are not counted as decisions), and items pending more than 7 days. They cover the meetings you can see: a manager sees the team, a salesperson their own.
- **Limits.** A meeting held without a calendar invite and not in your own Fireflies shows only to managers and to whoever gets a task from it. **Approve all ready** uses each item's suggestion, not edits you typed but did not approve. The manager dashboard does not show the meeting numbers yet — they are on the Meetings page only.

### Sending from your own Outlook (live 2026-09-29)

- In **Settings → Outlook**, press **Connect Outlook** and sign in with your own company mailbox — the address on your PHC profile. Any other mailbox is refused.
- After that, **Send** in the email window sends from your Outlook: the email appears in your **Sent** folder, and the window says which mailbox it is leaving from.
- Only your click sends. Nothing is sent by AI, automation or on a schedule.
- If the connection expires (a password change, or an admin revoking it), sending stops with a message to reconnect — it never switches to another way of sending without telling you. **Reconnect** is in the same place.
- **Disconnect** removes the connection completely; email goes back to sending through PHC's mail service.
- Only sales roles can connect, and only mailboxes the company has allowed for this app.
- **Client email comes in by itself (not yet live).** Every five minutes the system reads the Inbox and Sent Items of each connected mailbox and keeps **only** email with a known client — a contact's address, or a company's website domain. Colleagues, Gmail/Hotmail senders and newsletters are never stored, and neither is anything you mark **Private** in Outlook. On first connection it looks back 30 days.
- Each kept email is put on its deal: first by the conversation (a reply to an email already on a deal), then by a **project code** in the subject or text (e.g. `FA-26-0015`), then by the company's only open deal. If none of these decides, it stays on the account, marked **Not linked to a deal**: choose the deal once on the account page and the rest of that conversation follows.
- An email not yet on a deal is seen by you and the pipeline managers; once on a deal, by everyone who can see that deal.
- **Adding a new client catches up.** When a contact is saved with a company email (not Gmail/Hotmail), the company learns its domain, so mail from anyone at that company is recognised. And any new contact email or company domain makes every connected mailbox re-read the last 30 days — the client's earlier emails are picked up, and nothing already stored is duplicated.
- **Correspondence on the deal page.** Every opportunity has a **Correspondence** panel: the deal's emails, newest first — click one to read it. **Summarise** asks the AI for where the deal stands, what the client asked, what PHC owes and a suggested next step; each point shows the date of the email it came from, and clicking it opens that email. The summary is advice only and changes nothing. It is made only when someone presses the button; when newer email arrives the panel says "N new emails since — refresh". Everyone who can see the deal sees its emails and its latest summary; salespeople and pipeline roles can make one.
- **Today's email, in My daily assistant.** The first section of **My daily assistant** on My Workspace. The first time you open the page each day, the system prepares a brief of up to **10 of your client emails** since the day before — most important first (email on your open deals that needs something from you comes first), each in **two lines**: what it is about, and what is needed from you. Each links to its deal. It is made once a day and kept; if more client email arrives, a button shows how many and refreshes it. When there is nothing new, it says so and nothing is sent to the AI. Your brief is yours: others do not see it.
- The calendar comes in a later phase.

### Sending email from the system (2026-09-13)

The email window now has a **Send** button — but only once sending has been set up.
Until then it looks and works exactly as before: **Open in Outlook** hands the draft to
your mail app, and nothing leaves from PHC.

When Send is available:

- The email goes out from **your own company address**. You cannot send as anyone else.
- A client's reply arrives in **your Outlook**, as it always would.
- You get a copy of what you sent in your Outlook inbox. It will **not** appear in your
  Outlook Sent folder, because it was not sent from Outlook.
- The email is recorded on the deal as sent, and counts as client contact.
- Only your click sends. Nothing is ever sent automatically, on a schedule, or by AI.
- Only sales roles can send. Others still see Open in Outlook.
- **Mention (2026-10-23).** On an email tied to a deal, **Mention** tells colleagues inside the
  system that you wrote to the client. It does not copy them on the email; use **CC** for that.

**When reply capture is also set up:** a client's reply to an email you sent from the
system appears on that deal's timeline automatically, and counts as client contact.
It still arrives in your Outlook too. Only replies to emails sent from the system are
captured — an email a client starts fresh to your Outlook is not.

### The deal page email is written from the latest update (2026-10-04)

On a deal page, **Send email** no longer opens a fixed template. The window opens at once
with "Drafting the email from the project's latest updates…", and within a few seconds the
subject and text are written for this deal — answering the most recent thing that happened
(the client's last email, the quotation sent, a stage change, a promise still open).

- A small line under the text says what the draft was **based on**.
- **Use the standard template** puts the old fixed text back.
- If drafting fails or the deal has no updates, the standard template appears by itself.
- Read and edit before sending. It is still only your click on **Send** that sends.
- Other pages (RFQs, quotations, companies) keep their templates.

### Your work in your Outlook calendar (2026-09-13)

On **Calendar**, **Add to Outlook** gives you a private link. In Outlook choose
**Add calendar → Subscribe from web**, paste the link, and your follow-ups, RFQ
deadlines, next actions, tasks, commitments, flags, quotation expiries, tender dates
and enquiry dates appear as all-day entries in a calendar named *PHC — My work*.
Clicking an entry's link opens the deal in PHC.

- **Only what you own.** A manager's link shows their own work, not the team's.
  Project BOQ and signage dates are not included — projects have no single owner.
- **Not instant.** Outlook refreshes subscribed calendars on its own schedule —
  about every three hours, sometimes more than a day — and has no refresh button.
  For today's exact list, use the Calendar page.
- **Read-only.** Changing or deleting an entry in Outlook changes nothing in PHC.
- **Keep the link private.** Anyone who has it can see your schedule. It is shown
  once; if you lose it or think it leaked, **Create new link** — the old one stops
  working at once. **Revoke link** turns it off entirely.
- Closed work and anything more than 60 days overdue is left out.

### Board freshness and scope (2026-09-08)

The pipeline footnote keeps the unvalued count visible on one line, and the team columns reserve room for Unassigned.

The board reads every page of each source up to the management safety limit and rejects an incomplete or failed refresh instead of displaying misleading zeros. Polling is every 60 seconds; production does not currently publish realtime table changes. A sleeping device, expired session or offline browser cannot guarantee that interval; the last-success timestamp and stale warning expose this. Missing probabilities, values and expected close dates still require real business input. Forecasts computed from only some eligible deals are labelled Partial; the 30/60/90 figures are cumulative weighted totals, not three different confidence levels. Unassigned opportunities remain visible without inventing owners.

- Automatic AI commentary in Command Center requires sales-pipeline management authority. Viewers retain the deterministic summary without an unauthorized AI request.

### All-years archive activation and production verification (2026-09-07)

The archive contains 679 preserved source records. PR 287 is deployed at `ba3dd43`.
The user activated 80 additional eligible rows through their own signed-in account:
80 opportunities and 80 historical quotations, SAR 150,723,240 excluding VAT. Together
with 45 earlier promotions, 125 archive records are linked to CRM. The new batch covers
69 rows from 2025, 3 from 2024 and 8 from 2023. Source row counts and content fingerprints
were unchanged after activation; linked values and owners matched.

Use Show more to reach every archive row. The undecided status and quality filters work
across all years; management month/quarter filters do not apply to this archive view.
The other 554 rows have not received a governed historical quotation promotion; this
**does not mean they are absent from CRM**. Most were already imported. Exact matches
now show Existing CRM record and a link; multiple matches require review. Matching uses
sales code, contractor, project, amount and currency, with known spreadsheet encoding
normalization only. Do not invent missing values or reopen won/lost work.

Sales leadership can use Check reconciliation to review the fixed scope of 125 promoted
opportunities and 126 legacy copies. Confirm archives only copies without independent
work, saves full before-images and flags, and preserves original follow-up notes under
Legacy import context on the canonical opportunity. Archived copies link back to it.
Each row commits atomically; changed data or independent work stops the batch. Refresh
the preview to resume completed rows safely. There is no hard deletion. Future promotions
apply the same checks atomically. Production reconciliation completed for all 125 promoted opportunities and 126 legacy
copies, with 126 preserved receipts, no remaining exact promotion/legacy duplicates,
and unchanged source data and canonical owners/values/stages/quotes. The repeat preview
confirms that the reviewed batch is complete. Across 679 archive records, 634 have one
live CRM match, 43 require data/identity review and 2 share an unresolved legacy pair.
The pair is flagged for commercial review; no owner/company mapping was invented.
PR 289 is deployed at 7d1b9c4; post-production readiness 34129067951 passed.

Import duplicate suggestions are replaced on rerun and matching decisions are preserved.
Use the decision selector before reviewing candidates. Final AI Review follows commercial
approval permissions. A committed batch can include failures: its saved Approval summary
shows written/failed counts, and Errors remains available after reload.

The current follow-up change displays archive classification on opportunity details and
removes inactive/display accounts from new assignment choices while retaining attribution.
It changes no source records, account roles, or historical opportunity states.

### Audit hardening — deployed and verified (2026-09-07)

Pending/suspended/deleted accounts cannot gain access by editing
profiles or keeping an old session. Sensitive roles must complete MFA before accessing
business data through either the app or its APIs. Account status changes require an active
administrator; self-service name, avatar and language edits remain available.

BAFO and general approval requests start pending. Reviewed BAFO terms and an approval's
record/action/payload cannot be changed: submit a new request for revised terms. BAFO
approver and sending receipts cannot be rewritten. Technical administration grants no
commercial approval or Total Value authority. BD can execute a previously approved deletion
under the existing governed deletion workflow; the approval and record checks still apply.

Import reports and processing read all pages. CSV quoted newlines are preserved; malformed
records produce an error. Excel imports identify sheets that were not imported. Upload
other required sheets as separate files/batches. Reviewed duplicate rows remain eligible
for candidate generation. Repeating a completed commit returns its saved result without
creating records again. Each successful record and its provenance commit together; failed
candidates are reported. Start a new reviewed batch to correct failed candidates.

Rollback restores an imported update only while its target still matches the recorded
post-import state. Later edits, referenced records, and legacy imports without snapshots
require manual review. A partial rollback remains retryable. Management metrics show a
loading failure instead of using incomplete results; the management view has a 10,000-row
ceiling per source, above which the metrics are unavailable.

**العربية:** التفعيل وتغيير الحالة إداريان؛ المصادقة الثنائية مطلوبة عند الوصول للبيانات.
الموافقة الجديدة تبدأ معلّقة، وتعديل الشروط بعد المراجعة يتطلب طلبًا جديدًا. إعادة تثبيت
دفعة مكتملة لا تكرر السجلات، والتراجع يحمي التعديلات اللاحقة. تظهر الأوراق غير المستوردة
وأخطاء اكتمال البيانات بوضوح. نُشرت هذه التغييرات واجتازت جاهزية الإنتاج. فحوص الأدوار تعمل في قاعدة معزولة ولا تحتاج حسابات اختبار نشطة في الإنتاج.

The following sections retain dated historical observations; use the 2026-09-07 activation summary above for this release.

### What is actually in production
Verified live on **2026-08-31**, after the sales-record import: the book holds **690
opportunities**, 45 reference projects, 50 companies, 132 contacts and 5 annual targets. This
section said "49 opportunities" until then, and before that "2 opportunities, 6 RFQs" — a
limitations list that overstates how empty the system is teaches people to distrust figures
that are in fact sound.

The historical **quotation masterlist** is now loaded. What is genuinely missing is not rows
but **columns**, and it is the reason several screens refuse to answer:

| Column | Filled on | What it costs |
|---|---|---|
| `human_win_probability` | **0 of 739** | No weighted forecast, and no 30/60/90 outlook |
| `next_action` / `next_action_due` | **0 of 739** | "No next step" cannot be flagged per deal — it is one configuration gap, not 739 failures |
| `last_activity_at` | 46 of 739 | Stalled-deal detection sees only those 46 |
| `quotations.valid_until` | 0 of 45 | No quotation-expiry warnings |

Every dashboard is accurate over the data that is loaded. Where an input is absent, the screen
**says which one** rather than printing a zero — a dash and a zero are different facts, and the
wall board in particular cannot be asked which one it meant.

Two more, unchanged: **`source_registry` is empty**, so four candidate leads stay blocked by
`lead_guard` until a `sales_manager` or `ceo` approves a source; and the **whole annual target
sits on one account**, because `sales_targets` is keyed per user and has no row for a company
figure — so the table reads as though one person failed and another works without a target.

### The target gauge reads zero
There is no annual target row, no current-month target, and no awarded opportunity. Target,
achievement and remaining all display as zero or blank. **This is missing data, not a broken
calculation** — the arithmetic has been verified. Someone needs to enter an annual target.

Since **2026-10-19** **Targets → Set target** offers **Full year** as well as single months, and
an annual target takes precedence over a monthly one on the Targets page, as it already did on
Command Center. The won tile on Command Center now opens only the deals it counted (e.g. won in
2026, not every deal ever won), and Target / Achievement / Gap show the number of those deals
instead of "0 records".

Since **2026-08-25** this also drives the top of the Opportunities page. **Target sales** and
**Need to close** show a dash there, not a zero, and the tile says why — "no target has been
set for this period". A dash and a zero are different facts and must not look the same.

### Most opportunities are not classified as JIH or Tender
The **JIH** and **Tender** counts only add up to the open book once every opportunity has been
classified, and most have not — the list's JIH/Tender column is largely dashes. The tiles say
how many are unclassified rather than letting the two figures read as a complete split. Set
the classification from **Client Details → Edit** on the opportunity.

### Dashboard figures are no longer capped
Until **2026-08-26** the Command Center read only the first 200 opportunities (and 100
follow-ups, 400 quotations) before computing open pipeline, forecast, coverage, At Risk,
Needs Attention and Data Quality. Below 200 records that is the whole book and every number
was right; above it the totals would have been quietly short, with nothing on screen saying
so. All of them now read to completion. A ceiling still exists as a safety limit, but
reaching it puts a warning **above** the figures rather than leaving a partial total looking
like a complete one.

### "Decision maker" is answered in one place
The Relationship panel and Data Quality used to consult different fields, so one could report
a decision maker on a deal the other listed as missing one. Both now read the same rule: a
stakeholder holding the role, or the decision-maker name on the opportunity, counts. Where
nobody has recorded a role we can read, the panel says **"cannot tell from the record"** and
Data Quality does **not** list it as missing — an unreadable record is not proof of absence.

### AI commentary on the Executive Brief works — and stays labelled
It was dead from the day it shipped, twice over: the Command Center addressed the AI service
with the wrong entity type, and once that was corrected it read response fields the service
does not return. Both are fixed (PRs #237 and #238) and deployed.

**How to read the brief.** It is four cards — what changed, needs attention, forecast, focus
— and each shows **two lines**, with the rest behind a **"Show more (n)"** control at the
foot of the card. Nothing is hidden without telling you how much: the number on the control
is the count you have not been shown.

A line with a **small amber dot** was written by AI. Everything without one is counted
directly from the records. There is a key saying exactly that under the cards, and it appears
only when there is a marked line to explain. Figures inside each sentence are set in bold, so
a card can be answered at a glance and the sentence is there to explain the number.

**That separation is the whole point.** The deterministic figures did not move when the
commentary started working — SAR 63,407,478 over 49 records, identical before and after.
Commentary is appended to the facts; it never stands in for one.

One rough edge remains: the commentary text is **English even when the interface is Arabic**.

### Reminders now fire on their own
The engine runs **nightly at 07:00 AST**. You no longer have to remember to press anything —
the queue is populated before the sales day starts. A manager can still run it on demand with
**Run Automations** in Action Center; both paths execute the same rules.

Flags are keyed to the *occurrence* that raised them, so the queue does not repeat itself:
dismiss a flag and it stays dismissed while the situation is unchanged. Reschedule the
follow-up and you get a fresh flag, because that is genuinely a new situation.

Still not implemented as rules: submission-deadline countdown reminders (7/5/3/1/0 days)
and the 90-day tender review. Both are calculated for display but never raised as queue items.


### Contact records carry damage from an early import
An early import wrote a person's name, job title, phone number and email into the single
`name` column — which is why the Contacts page showed rows whose other columns were empty
while one column held `Dur Hospitality | Procurement(+966) 11 481 6666 info@dur.sa.`

Of 33 contacts, **26 are now clean**, and **11 email addresses that had been bouncing** were
repaired — several were unusable because import junk had been glued onto the address itself.
**Ten names remain too long or too ambiguous for any rule to split safely.** They are listed
at `/contacts/repair` for a person to confirm. The tool proposes; it never decides.

The cause is fixed at the source, **and that fix is live**: the `import-pipeline` Edge
Function was redeployed on **2026-08-27** (version 34), so imports now separate these fields
before the row is ever written and record what was moved. A new import will not reproduce the
damage. The ten names above are the remaining backlog, not an ongoing leak.

### Files on a record (not yet live)
Opportunities and projects gain a **Files** section. Upload a BOQ, a drawing, a
signed contract or a site photo; each file shows its type, size, date and who
uploaded it. Photos appear as a gallery in the same panel — they are documents
whose type happens to be an image, not a separate album.

Three things worth knowing about how it behaves:

**Replacing rather than re-uploading.** Use the replace button on a file and the
new upload is recorded as its successor. The old version stays and stays
openable; the version list shows the chain. Uploading a second file with the
same name does *not* overwrite the first — it never did since 2026-08-21, and
now the replacement is recorded rather than merely refused.

**Removing hides, it does not destroy.** A removed file stops opening and
disappears from the list, but the record of it — who uploaded it, when, who
removed it — remains. There is no permanent delete in this release. Detaching is
different again: it removes the file from *this* record while leaving it
attached wherever else it belongs.

**Who sees it.** A file is visible to whoever can reach a record it is attached
to. Attach the same file to both an RFQ and its opportunity and both teams see
it; attach it to nothing and only you do.

### Who can open an attachment
Since **2026-08-21**, a file in the attachments bucket is readable only if you uploaded it,
your role handles documents (managing director, general manager, CEO, sales manager, BD
manager, sales ops, finance manager, estimation manager), or you can already see the
opportunity or project it belongs to. Before that date **every signed-in account could read
every file**, including `viewer`.

Two consequences you may notice. A salesperson no longer sees attachments on opportunities
that are not theirs — that is the fix, not a fault. And `system_admin` alone does not grant
access: administering the system is not a reason to read commercial documents, so an admin
who also needs the files needs a second role.

### Two old attachments and one orphan
Files uploaded before this date were stored as a link that expires after seven days, so a few
old ones died quietly. Two were recovered automatically and open again. Three references
could not be recovered and were **not** guessed at: two are Google Drive links (an external
link is not an internal document) and one field holds an email address rather than a file.
They are listed in `document_backfill_report` for someone to sort out. One uploaded file that
no record points at is listed there too — reported, not deleted.

### Records created before 2026-08-06
`RFQ-2026-0001` through `0004` predate the intake rewrite. They have no opportunity attached
and no JIH/Tender classification, because the flow that created them didn't produce those.
They are not broken, just incomplete — a manager can attach them if they still matter.

`RFQ-2026-0001` also carries a deadline in the year 275760, from before date validation
existed. It is invisible to every deadline queue until someone sets the real date.

### The Opportunity Review gate is live
Phase 2's review gate is applied to production — migration
`20260818090000_phase_2_intake_review_gate`, confirmed present in the remote history on
**2026-08-27** (148 local migrations, 148 in production, none pending). Saving a request sends
it for review exactly as Step 2 describes. **The old immediate-conversion behaviour in Step 2b
no longer applies**; read Step 2, not Step 2b.

### Known gaps against the target design
Not yet built: a separate opportunity *condition* field (Dormant / Cancelled), separate
technical and commercial proposal statuses, per-stage win probability,
a dedicated Lost/Cancelled page, and most executive charts (funnel,
pipeline composition, monthly award trend, aging, top opportunities).

### Fixed since the first version of this guide
Listed so nobody works around a problem that no longer exists:

| Was | Now |
|---|---|
| `contract_signed` invisible in the Award & Contract Queue | Fixed — it has its own tab, and a test fails if the stage list drifts again |
| Date fields accepted impossible years | Fixed — out-of-range dates are rejected before saving, in both languages |
| Some opportunities created with no `sales_stage`, invisible to every JIH view | Fixed — every creation path sets it |
| Conversion produced an RFQ but no opportunity | Fixed — conversion produces the opportunity and lands you on it |
| Convert dialog forced you to create a Production project | Removed — the project is created on win |
| "JIH or Tender" and Client Details blank on the opportunity page | Fixed |
| Tender BAFO rejected with a 409 — the stage was unreachable | Fixed — it works, and a test diffs the two transition maps |
| Management pages read the legacy stage, so a verbal award showed as "Quotation" | Fixed — Command Center, Reports and the opportunities list all read the canonical stage |
| Closing a flag re-raised it on the next automation run | Fixed — flags are keyed to the occurrence, so a dismissed one stays dismissed |
| Reminders only appeared when a manager remembered to press a button | Fixed — the engine runs nightly at 07:00 AST |
| Global search (⌘K) found pages and accounts but never opportunities, projects or contacts | Fixed — all four are searchable, and contacts were added |
| Search showed a blank panel when nothing matched, with no message | Fixed — it says "No results found." / "لا نتائج." |
| A bookmark to `/boq` or `/rfq-jih` opened a white screen | Fixed — both land on the matching Quotations tab |
| A failed sign-in showed "Invalid login credentials" in English on the Arabic UI | Fixed — every auth message is bilingual |
| Agent Activity, AI Agents and Data Import were mostly English in Arabic mode | Fixed — the page chrome is translated (agent names and agent-written summaries stay as-is, they are data) |
| The error toast covered the PHC logo in Arabic | Fixed — it now anchors to the side opposite the logo |
| Every KPI card looked the same, so nothing on the dashboard said which numbers were money, which were outcomes and which were risk | Fixed — each card carries a coloured icon and edge: amber for money, green for something banked, blue for a count or rate, red for exposure and loss |
| The dashboard opened with nineteen KPI cards, fifteen of them saying "no data" or "needs setup", which pushed every chart below the fold | Fixed — the total leads with a breakdown bar, and metrics with no number collapse into one line that still names each and its fix |
| Small grey labels were set in wide capitals — which does nothing in Arabic except pull the letters apart | Fixed — one label treatment, sentence case, readable in both languages |
| Deal names in Latin script were scrambled inside Arabic sentences | Fixed — the run is direction-isolated, so it reads as written |
| Opening a protected page with an expired session threw the whole page away and rebuilt it, with a visible flash | Fixed — the guard now redirects after the page has settled instead of mid-render |
| AI commentary on the Executive Brief always read "unavailable" | Fixed — two separate contract mismatches (PRs #237, #238); it renders, and stays labelled apart from the facts |
| The **Pipeline Overview** tile on My Workspace pointed at `/pipeline-overview`, a route that never existed | Fixed — it opens the Command Center |
| Dashboard totals silently stopped at the first 200 opportunities | Fixed — reads run to completion, and a ceiling that is hit warns *above* the figures |
| The Contacts table scrolled sideways and most of its columns looked empty | Fixed — six columns that fit one screen; the rest is on the row you open |
| A contact could not be deleted | Fixed — deletion uses the same approval-backed lifecycle menu as every other record |
| Inbox, Opportunities and Quotations each showed the other two as tabs | Fixed — the duplicated strip is gone; each page is one thing |
| My Workspace and the management dashboards could disagree about a deal's stage | Fixed — every view now resolves the same canonical stage |
| A System Administrator could approve all four BAFO steps alone | Fixed — each step needs its own business role, enforced in the database |
| Nothing reviewed a request before it entered the pipeline | Fixed — Opportunity Review gates every request, enforced in the database |
| Picking **JIH BAFO** or **Contract Signed** failed with an error | Fixed — the server rejected two stages the screen offered; both are reachable now |
| Action Center showed only automation flags — tasks, follow-ups, approvals and intake reviews were invisible there | Fixed — one queue over all five sources, with Mine / Team / overdue / priority filters |
| Approvals showed only record approvals; intake reviews and BAFO steps lived elsewhere | Fixed — one decision desk covering all three workflows |
| The **Pipeline Overview** tile on My Workspace led to a page that does not exist | Fixed — it opens the Command Center, and link targets are now checked against the route list at build time |
| Opening the Opportunities list from a dashboard number, then from a different salesperson's number, kept showing the first one's deals | Fixed — the list now re-filters whenever the link's salesperson or period changes |
| A list opened from a dashboard number could not be un-filtered: **Clear filters** left the salesperson and the period applied | Fixed — clearing removes every filter, and a bar now names the ones that arrived in the link |
| The pipeline-by-stage chart counted deals whose stage had to be guessed, without saying so | Fixed — the chart heading shows how many bars rest on an inferred stage |
| The bell counted every open item, so it never reached zero and stopped meaning anything | Fixed — it counts **unread** notifications, and you can mark read or dismiss |
| **The nightly automation stopped raising anything on 2026-08-07 and nobody noticed for two weeks** | Fixed — a rule referenced a flag type that was never added to the database, and the error rolled back the whole run. The Action Center's apparent quiet was a crash, not calm |
| Nothing told you an important item had gone past its due date | Fixed — tier A/B items that lapse raise one notification, once |
| KPIs were computed three different ways, and a deal at JIH BAFO was counted in none of them | Fixed — one canonical engine reading `sales_stage`, so every screen agrees |
| Forecast quietly weighted unscored deals at 20%, inventing pipeline out of nothing | Fixed — unscored deals are excluded and counted separately, never assumed |
| You could not tell where a number came from | Fixed — every KPI shows its formula, source, filters and record count, and clicks through to the records |
| **Awarded Projects** showed "No results" for work the team had just won | Fixed — it filtered to `won` alone, which is the last administrative step of an award. It now covers verbally awarded, contract received, contract signed and won |
| A reviewer who spotted a wrong deadline or a missing scope had to bounce the request back to fix it | Fixed — **Edit project details** in Opportunity Review |
| **JIH or Tender** was shown on the opportunity page but could not be set | Fixed — it is in the Client Details edit dialog, and an opportunity with no RFQ gets one created to hold the answer |
| The Opportunities strip led with **Tier A** and **Win rate**, both structurally stuck at zero | Fixed — target, achievement, need-to-close and the JIH/Tender split replaced them |

---

## Getting help

- Something wrong with a record → tell your Sales Manager or BD Manager.
- Can't get in, or missing a permission → System Admin.
- The number on screen looks wrong → check [Current limitations](#10-current-limitations) first, then report it.

---

*Reflects the system as at 2026-08-27, branch `main` @ `96c71c3` (deployed).
Behaviour verified against source and the test suite (2297 passing), plus a database behaviour suite run against a throwaway Postgres with every migration applied.

**Phase 4 is live** — the notifications migration was applied on 2026-08-20 and the frontend deployed at `6ce2a37`.

**Attachment access isolation is live** — applied and deployed on 2026-08-21 at `ad41ccf` (PR #196).

**The 2026-08-25 client feedback is live** — PR #233, deployed at `b8ce310`.

**Phase 5.1 is live.** Merged as PR #235 and deployed on 2026-08-26 at `538e53b`: the shared
decision-maker rule, uncapped dashboard reads with a visible warning when a ceiling is hit, the
tile ⓘ separated from the drill-down, Sales Execution, Data Quality, and the deterministic
Executive Brief. Its AI commentary was repaired separately (PRs #237 and #238) and is deployed
too. All 148 migrations are applied — 148 local = 148 in production, none pending.

**Phase 6 (Files / Photos / Location) is not yet live.** The Files section, the document
registry and the site-coordinate fields are on a branch; their migrations are not applied.

**The CRM and interface work of 2026-08-27 is live.** PR #241 (the Calendar page, the rebuilt
Contacts table with deletion, the `/contacts/repair` screen, the Lama Sans type scale and one
shared colour vocabulary), plus PR #242 (this guide) and PR #243 (the forbidden-action guard
and the linter in CI). No migration was involved. Both halves were deployed on 2026-08-27 and
verified against the live site:

1. **the frontend**, at `3dd0621` — `/calendar` and `/contacts/repair` resolve, `Lama Sans`
   leads the computed font stack with seven registered faces, and the console is clean; and
2. **the `import-pipeline` Edge Function**, version 34 — so the import-time field separation
   now protects the running system, not just the repository. This is the half that stops the
   contact damage in Section 10 from recurring, and it is deliberately not part of a frontend
   deploy.

**The wall board is the newest page and is described in Section 7 for the first time here.**
`/board` shipped in PR #257 on **2026-08-31** and was verified live at `bb5d6f6`; the guide went
five days without naming it, which is exactly the lag this file exists to prevent. The rebuild
that follows it — honest empty states, the colour semantics, the aligned chip rows and the
scrolling news wire — is on this branch and **not yet deployed**.

Update this file when the workflow changes.*

<!-- last reviewed 2026-12-02 · contracts: year awarded, project completed (branch feat/contracts-year-completed) -->

<!-- last reviewed 2026-09-07 · audit F01–F16 remediation; release pending -->


تحديث 2026-09-07 — تعليق الذكاء الاصطناعي في لوحة القيادة: يظهر طلب التعليق التلقائي للأدوار المخوّلة بإدارة مسار المبيعات فقط. دور المشاهد يحتفظ بالملخص المحسوب من السجلات دون إرسال طلب AI غير مسموح. يوضح هذا أيضًا قيد التعليق الآلي في قسم 10. نُشر التعديل ضمن PR 285، وتستمر قواعد الصلاحية في الإصدار الحالي.

<!-- last reviewed 2026-09-07 · base commit ba3dd43 · all-years activation verified; activated-opportunity display follow-up -->

<!-- last reviewed 2026-09-07 · base commit 04e706c · legacy reconciliation and existing CRM links -->

<!-- last reviewed 2026-09-07 · deployed commit 7d1b9c4 · production reconciliation complete; remaining data review quantified -->

<!-- last reviewed 2026-09-08 · base commit 3c15ce7 · board completeness, canonical scope and verified-refresh status -->

<!-- last reviewed 2026-09-08 · deployed commit d885f47 · PR 291 board fixes; 60-second polling and complete commercial scope -->

<!-- last reviewed 2026-09-13 · send email from the system (Phase 2) · previous: 2026-09-08 -->

<!-- last reviewed 2026-09-13 · Outlook calendar subscription link · previous: send email from the system, same day -->

<!-- last reviewed 2026-09-14 · Project Code follows the entering rep and carries to the RFQ · previous: Outlook calendar link, 2026-09-13 -->

<!-- last reviewed 2026-09-20 · interface audit: one table density, legible text, Arabic mirroring · previous: Project Code, 2026-09-14 -->

<!-- last reviewed 2026-09-28 · Meetings from Fireflies: review action items into tasks · previous: interface audit, 2026-09-20 -->

<!-- last reviewed 2026-09-29 · Connect Outlook and send from your own mailbox (phase 1) · previous: Meetings from Fireflies, 2026-09-29 -->

<!-- last reviewed 2026-10-19 · Project tracking: update log, construction %, three values, job title, autofill, one number to Production · previous: Outlook phase 1, 2026-09-29 -->

<!-- last reviewed 2026-10-19 · manager feedback: notification clicks, won drilldown period, approvals limited to manager decisions, annual targets · previous: Outlook phase 1, 2026-09-29 -->

<!-- last reviewed 2026-10-21 · projects have an owner; the owner edits the budget · previous: interface audit, 2026-09-20 -->

<!-- last reviewed 2026-10-22 · Back button on every page, full intake notes in the bell · previous: project tracking, 2026-10-19 -->

<!-- last reviewed 2026-10-22 · meetings phase 1: your own Fireflies key, you decide your own items, alerts, 3-day due date, deal link, 14-day expiry, numbers · previous: Back button, 2026-10-22 -->

<!-- last reviewed 2026-10-22 · samples and drawings tracking, repeating follow-ups, client reminders, due-today notifications · previous: projects have an owner, 2026-10-21 -->

<!-- last reviewed 2026-10-22 · drafts in every form, short links /p/<code>, ⌥↑/⌥↓ section navigation · previous: projects have an owner, 2026-10-21 -->

<!-- last reviewed 2026-10-22 · site stage at intake, on the deal and on the home page; a code for every deal, also without an RFQ · previous: projects have an owner, 2026-10-21 -->

<!-- last reviewed 2026-10-20 · Today's actions: five cards on the Command Center · previous: manager feedback (approvals, targets), 2026-10-19 -->

<!-- last reviewed 2026-10-23 · info@ mailbox: requests from email, router list, Newsletters & spam, Not sorted, Source email panel, Mention (deal readers only) · branch feat/info-mailbox, not deployed · previous: Today's actions, 2026-10-20 -->

<!-- last reviewed 2026-11-03 · pricing loop foundation: database only, no screens yet (limitations note) · branch feat/pricing-loop-foundation, not deployed · previous: info@ mailbox, 2026-10-23 -->

<!-- last reviewed 2026-11-04 · pricing loop screens: Pricing & Finance group, /pricing queue, pricing file (package, supplier, cost review, selling price), /pricing/settings · branch feat/pricing-loop-screens, not deployed · previous: pricing loop foundation, 2026-11-03 -->

<!-- last reviewed 2026-11-08 · supplier portal: supplier accounts with MFA, send to the supplier, /supplier portal, returned lines, notifications on submit and overdue · branch feat/pricing-supplier-portal, not deployed · previous: pricing loop screens, 2026-11-04 -->

<!-- last reviewed 2026-11-09 · pricing loop PR 4: Approval and Quotations tabs, deal pricing card (state, missing items, issue quotation), /quotation-print, client rounds, review notifications, Review selling price on /approvals · branch feat/pricing-review-quotation, not deployed · previous: supplier portal, 2026-11-08 -->

<!-- last reviewed 2026-11-12 · pricing loop PR 5: supplier quote check on Cost review, notice to estimation and finance, prepared return to the supplier · branch feat/pricing-quote-check, not deployed · previous: pricing loop PR 4, 2026-11-09 -->

<!-- last reviewed 2026-11-12 · Phase B, B1: contract terms and payment schedule on the deal page, finance review, Review contract on /approvals · branch feat/contract-terms, not deployed · previous: pricing loop PR 5, 2026-11-12 -->

<!-- last reviewed 2026-11-12 · Phase B, B2: execution approvals (drawings, MIR, WIR, partial shares), dues, consultant delay · branch feat/contract-approvals, not deployed · previous: B1 contract terms, 2026-11-12 -->

<!-- last reviewed 2026-11-12 · Phase B, B3: invoices against dues, receipts, claims, lateness tiers, /collections · branch feat/contract-billing, not deployed · previous: B2 execution approvals, 2026-11-12 -->

<!-- last reviewed 2026-11-12 · Phase B, B4: variation orders through the pricing loop, client acceptance into the contract, executed quantities · branch feat/contract-variations, not deployed · previous: B3 billing and collection, 2026-11-12 -->

<!-- last reviewed 2026-11-12 · Phase B, B5: project costs from pricing, money out, /project-profit with the cost of late collection · branch feat/contract-costs, not deployed · previous: B4 variations, 2026-11-12 -->

<!-- last reviewed 2026-11-12 · master list sync: duplicates merged, deals updated and created from the master list, missing data filled, /data-sync review list · branch feat/data-sync, not deployed · previous: B5 costs, 2026-11-12 -->

<!-- last reviewed 2026-11-16 · AI provenance (model, date, sources, new-activity notice), one pending suggestion per record, win likelihood 'Not enough data', AI-filled intake fields labelled, Riyadh days in SQL, data sync keeps a person's edit · branch fix/ai-audit-riyadh, not deployed · previous: master list sync, 2026-11-12 -->

<!-- last reviewed 2026-11-16 · Work Queue identity: record names, deal tier vs priority vs urgency, why on every row, today's top 8 with stale overdue apart, data gaps out of priority · branch fix/actions-identity, not deployed · previous: master list sync, 2026-11-12 -->

<!-- last reviewed 2026-11-16 · one Riyadh "today", KPIs on the canonical engine, missing values shown as — with a count, bilingual KPI definitions · branch fix/kpi-riyadh, not deployed · previous: master list sync, 2026-11-12 -->

<!-- last reviewed 2026-11-18 · master list import page (branch feat/master-list-import) · weekly change report + similar-name warning (branch feat/weekly-report-dedupe) · deal page tabs + quotation revision value/reason (branch feat/deal-page-tabs) · sales sidebar + My Day follow-up tabs and close-out (branch feat/sales-daily-screens) · sales definitions: signed sales, company target, hold keeps stage, Quote submitted label (branch feat/sales-definitions) · previous 2026-11-17: board closing brief (branch feat/board-closing-focus) · November 2026 master list on the deal page (branch feat/master-list-nov-2026) · previous: Command Center becomes the company report (management only); sales detail moves to Sales Management → Follow-up & priorities · branch feat/company-command-center · previous: 2026-11-16 -->
<!-- last reviewed 2026-11-18 · sales team interface to images 21–28: seven-stage path (qualified, pricing), deal page dialogs + reopen, My Day tabs, Settings tabs, package linking (branch feat/sales-stages-v2) -->
<!-- last reviewed 2026-11-22 · review 81/82 dashboards (one Sales figure: verbal + signed), contact validation/edit/remove, project site steps (branch feat/review-81-82-dashboard) -->

<!-- last reviewed 2026-11-22 · review 81/82 deal page: notes threads with RLS, sales rep wording, file location, target price, review To/CC, follow-up Other/Priority, stage dates (branch feat/review-81-82-deal-page) -->
<!-- last reviewed 2026-11-22 · several people in charge; import checks existing contacts (branch fix/review-dedupe-pic) -->
<!-- last reviewed 2026-11-22 · emails inside the deal: last five in full, reply, attachments, better matching (branch feat/deal-emails) -->
<!-- last reviewed 2026-11-22 · risk assessment item by item (branch feat/risk-per-item) -->

### Tenders: details and editing (2026-11-22)

On **Tenders**, click a tender's name to open its details. **Edit / complete details** (the tender's
owner, BD, sales ops and managers) fills in or corrects the class, type, source, main contractor,
values and dates. The stage moves only with the stage buttons on the card; at **Awarded to contractor**
it asks for the winning contractor and evidence, and conversion to a deal goes through the Tender
Conversion review. The deal gets its code automatically; RFQ, pricing and quotations are recorded on the deal.
<!-- last reviewed 2026-11-22 · tender details and edit (branch feat/tender-edit) -->

### Pricing history, communication history, projects (2026-11-23)

- **Pricing history (deal → Quotations):** every price the client was given, Rev 0 to the final one,
  with its type (original, quantity/scope revision, discount), how much it changed and the notes.
  **Add revision** records the next one; for Finance and the BD manager it also becomes the deal's value.
- **Communication history (deal → Activity):** one line from the first contact to today. Each stage is a
  marker; under it are the emails, calls, meetings, notes and approvals from that stage.
- **Projects:** when a deal is signed (or won) it appears in Projects automatically, owned by its sales rep.
<!-- last reviewed 2026-11-23 · pricing history, connected communication history, project on signing (branch feat/review-81-82-history-project) -->

### Correcting a won deal (2026-11-23)

A won deal shows **Correct stage** instead of Update stage. Choose the stage it should be at and give
the reason. A sales manager's correction applies at once; anyone else's goes to management for approval
(Approvals → "Correct a won deal's stage"), because it changes signed sales.
<!-- last reviewed 2026-11-23 · correct a won deal's stage (branch fix/correct-won-stage) -->

### Edit status and remove a duplicate deal (2026-11-29)

Sales managers (Omar, Marie) see two more buttons on a deal:
- **Edit status:** choose any stage — including won, lost, or back from them — and write the reason.
  It applies at once and is logged in the deal's history.
- **Delete as duplicate:** pick the original deal by name. This copy is archived (not erased), its
  reminders stop, and you land on the original. It can be restored from the archive.
<!-- last reviewed 2026-11-29 · edit status, delete as duplicate (branch feat/edit-status-duplicate) -->

### Tenders we already quote: follow them as deals (2026-12-01)

- **New Intake:** choose **Tender — contractors bidding** when we quote a contractor who is bidding. On
  approval it becomes a deal (Tender track) with the full page. **Tender — government / owner,
  pre-award** stays on the Tender Monitor.
- **A tender already on the monitor:** open it and press **Follow up as a deal (full page)**. Pick the
  contractor we quoted — one deal per contractor, so the same tender quoted to two contractors is two
  deals — and where it stands (e.g. BAFO). The deal opens; from then on clicking the tender opens it.
<!-- last reviewed 2026-12-01 · contractor tenders as deals (branch feat/tender-to-deal) -->
### New Intake: the project code (2026-12-01)

Type the project code (e.g. **AB25089**) in **Project code (internal RFQ reference)**. It becomes the
code of the request, its RFQ and the deal. If the same code is already used (the same project quoted to
another contractor) the system adds **-2**, **-3**. Leave it blank, or type only the prefix, and the
code is generated as before. Client type and Owner / government entity are no longer asked: RFQ From
and Client / Owner already say it.
<!-- last reviewed 2026-12-01 · intake code from internal reference (branch feat/intake-code-from-reference) -->

### Project codes (2026-12-01)

Codes are written without dashes or spaces — **OM260796** — so you can search them as one word.
Sales managers see **Edit code** next to the code on a deal: type the new code (no spaces or dashes);
the RFQ and the deal change together. A code already used by another deal is refused.
<!-- last reviewed 2026-12-01 · codes without dashes, edit code (branch feat/codes-no-dash) -->

### Duplicate accounts and tenders (2026-12-01)

- **Duplicate account:** open the copy and press **Merge into another account**. Choose the account to
  keep (the list shows each one's deals and contacts). Everything moves to it and the copy is archived.
- **Tender Monitor:** click a tender's name to open its deal page. If it has no deal yet you are asked
  which contractor we quoted and where it stands, then the deal opens. The **i** icon shows the summary.
<!-- last reviewed 2026-12-18 · tender reader: AI proposals of BOQ lines and facts from the package files, off by default, GM switches shadow/live (branch feat/tender-file-reader) · previous: finance fixes (#478), pricing express lane (#475) -->
<!-- last reviewed 2026-12-20 · Contracts and tenders for finance, /finance-deals (branch feat/finance-deals, not deployed) · previous: tender reader, 2026-12-18 -->
<!-- last reviewed 2026-12-23 · ledger mirror pages: /ledger-sync, /ledger-allocation, /ledger-reports, /budget (branch feat/finance-ledger-mirror, not deployed) · previous: Contracts and tenders, 2026-12-20 -->
<!-- last reviewed 2026-12-23 · invoice certification (submitted → certified → received) on the contract card (branch feat/finance-ledger-mirror, not deployed) · previous: ledger mirror pages, 2026-12-23 -->
<!-- last reviewed 2026-12-23 · Finance home /finance and the Finance sidebar group (branch feat/finance-ledger-mirror, not deployed) · previous: invoice certification, 2026-12-23 -->

<!-- last reviewed 2026-12-23 · filter/edit/delete in finance inner tables, certification on Collections (branch feat/finance-ledger-mirror, not deployed). Section text for these pages not yet expanded. -->

<!-- last reviewed 2026-12-23 · AI tag suggestions on /ledger-allocation (finance manager; a person confirms every tag). Section text not yet expanded. -->

<!-- last reviewed 2026-12-23 · Finance home opens with "Needs you today" (urgent rows, routine grouped), read-only. Section text not yet expanded. -->

<!-- last reviewed 2026-12-23 · Settings: "How your AI assistant works with you" (standing preferences, accept/reject hints) (branch feat/finance-ledger-mirror, not deployed). Section text not yet expanded. -->

<!-- last reviewed 2026-12-23 · finance ledger mirror pages and Ant Design look (branch feat/finance-antd-redesign, base commit f9bbc53, not deployed) -->

<!-- last reviewed 2026-12-24 · pricing file "what now?" bar and short guide (branch feat/pricing-next-step, base commit 7b8427b, not deployed) -->
