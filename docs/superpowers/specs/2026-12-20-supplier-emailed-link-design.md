# Supplier pricing by emailed link — design (for Mo's approval, no code yet)

Status: proposal, 2026-12-20. Amends the 2026-11-08 decision (supplier needs an account plus two-step sign-in).

## What Mo asked
A page for one project and the items to price → sent to the supplier by link → supplier enters prices, confirms, presses send → prices appear for the accountant with a notification → the supplier keeps a copy (PDF/Excel, also emailed) → PHC gets a copy to complete with its own prices. Entry: **link plus a code sent by email** (Mo, 2026-12-20).

## What exists today (do not rebuild)
`supplier_portal_*` RPCs, invitations (copy-pasted link), submit writes a new quote revision and locks lines, notification `pricing_supplier_submitted`, Graph mail with attachments for Outlook-connected staff. Never used in production (0 invitations). Gap: it needs an account + MFA, and nothing is emailed.

## Proposal
1. **Link**: `/supplier/r/<token>`. Token = 32 random bytes, stored only as a SHA-256 hash, tied to ONE invitation (one project, one supplier, one set of lines). Expires at the reply-by date (+2 days), revocable and re-issuable by the pricer.
2. **Code**: a 6-digit code in the same email; opening the link asks for it, 5 wrong tries lock the link. Honest limit: both arrive in one mailbox, so this proves "has the mailbox", not more. Stronger option (recommended if suppliers are large): the pricer gives the code by WhatsApp/phone instead — one setting, same code path.
3. **Session**: a correct code gives an 8-hour server-checked session scoped to that invitation. No `auth.users` row, no role, no table access: all reads/writes go through an Edge Function calling new `supplier_link_*` SECURITY DEFINER functions (anon gets nothing directly). Reuses the existing submit logic (new revision, line lock, notification).
4. **Page**: project name, the items to price, per-line price/lead time/notes, confirm checkbox, Send. After sending: download PDF and Excel; the same two files are emailed to the supplier.
5. **PHC side**: submission notifies GM, estimation, finance (existing). The accountant sees it on the pricing file; PHC's own prices are completed on the existing BOQ sheet (an Excel of the supplier's prices is attached to the notification).
6. **Email sending**: from the pricer's connected Outlook (existing Graph path). No Outlook → the system shows the message to copy (today's behavior). No new mail provider.
7. **Audit**: sent, opened (time, IP hash), code failures, submitted, revoked — all in the audit log.

## Risks Mo must accept
- Anyone with the mailbox can price as the supplier (the 2026-11-08 risk, now by design for all suppliers). Mitigation: expiry, single scope, lockout, confirmation text saved with time and exact files, the pricer reviews every submission before it counts.
- Forwarded emails give the forwardee access until expiry.
- `supplier_isolation_sweep` must be extended: every new function refused to `anon`/`authenticated` except through the function; link functions never return anything outside their invitation.

## Slices (each its own Draft PR)
1. Token/code tables + `supplier_link_*` functions + sweep + tests.
2. Edge Function + supplier page.
3. Email send (Outlook) + PDF/Excel copies.
4. Docs and the new decision entry.

## Questions for Mo
- Code by email (as asked) or by WhatsApp/phone (stronger)?
- Link validity: reply-by date +2 days OK?
