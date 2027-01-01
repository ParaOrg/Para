# 06: The privacy policy

Status: needs-info (a first draft went to the owner on 2026-12-24, outside this public repo because its notes list open gaps; the owner comes back to it on 2027-01-03, then the lawyer reads it)
Type: task
Who: Opus, then the owner approves the words

## The problem

Contributors share their location (their rides), and editors and contributors have accounts, but Para has no public privacy policy. Expected under the Philippines' Data Privacy Act of 2012 (RA 10173) for an app that collects location, and required by both app stores.

## What to write

`.scratch/ready-for-100k/privacy-policy-draft.md`, **text only, no page**. The owner designs where it appears.

- **Who's responsible,** and how to reach them. Leave the contact as "(owner to fill)".
- **Commuters:** what the public map stores. Nothing is sent: the location stays on the phone (ADR 0004). Say what the offline copy on the phone is.
- **Contributors:**
  - what a ride records and when it's sent;
  - where it's kept: Supabase in Singapore, and the weekly encrypted backup at Cloudflare R2 (`src/features/contribute/consent/consent-panel.tsx` holds the consent wording; the screen is off while the owner redesigns it (ADR 0004), so stay consistent with that wording);
  - how long it's kept;
  - how to delete rides and the account. Deleting an account removes the name, email, phone number and password, the stats, the recordings on the phone not yet sent, and the sign-in log that names the person. The uploaded routes always stay, unlinked from the person and with the words they typed cleared: there is no choice to delete them with the account (ADR 0004's amendment of 2026-11-04; `delete_my_account` refuses anything else, `20261105090000_delete_account_refuse_uploads.sql`). Say what stays of a kept route and for how long (points, times, hintos and what was ridden; the raw points go and the ends are cut at 24 months), that the person can no longer remove a kept route themselves but an editor removes it on request (erasure under RA 10173), and that the weekly backups hold the account for up to 60 days (the owner, 2026-11-01; ADR 0004).
- **Editors:** the studio account and what it records.
- **Third parties:** Cloudflare (hosting, Turnstile), Supabase, Resend (password-reset email), and OpenStreetMap for the map data.
- **Rights under RA 10173:** access, correction, erasure, objection, and how to ask.
- **Changes to the policy,** and the date.

Write from the code and the ADRs: every claim must be true of the code today. Where the code and the consent panel disagree, list it as a question, not a choice.

## Rules

- Plain, short sentences, in the house voice.
- Say clearly in the PR that this is a draft for the owner and not legal advice, and that a lawyer's read is recommended before launch.

## Files it owns

The draft file only.

## Acceptance checks

- Each claim cites the file or ADR it comes from, in a comment at the end of the draft.
- The questions for the owner are listed in the PR.

## Comments

- 2026-10-28, hub: the owner has a privacy policy already and sends it tomorrow, so no draft is written. Once it arrives, the next step is to check every claim in it against the code and the ADRs (the list above is the checklist), and decide with the owner where it appears.
- 2026-12-22, error-reports 01: error reports ship before launch, so "Nothing is sent" above is no longer true of the public map. It sends an anonymous error report when something fails, and never a location ([ADR 0020](../../../docs/adr/0020-pages-send-anonymous-error-reports.md)). For the owner to add to the policy document, or rewrite in their own words ([the spec](../../error-reports/spec.md), "Privacy text"):

  > **Error reports.** When something goes wrong in Para (the map fails to load, or a screen stops working), the app sends Para a short, anonymous report so we can fix it: what went wrong, which page, the app's version, the type of browser and system, and a rough description of the device (such as screen sharpness, whether it has a touchscreen, and whether the page was zoomed). It never includes your location, the routes or places you looked at, anything you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many reports from one place; Para doesn't store it. Reports are kept for three months by Cloudflare, which hosts Para. When an error happens often, its report, with anything that could identify a person already removed, becomes a public issue in Para's open-source repository on GitHub, where it stays for good.
- 2027-01-01, kpi 01: the app and the public map will also send anonymous usage counts ([ADR 0024](../../../docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md)). Production keeps none until the policy names them. For the owner to add to the policy document beside the error reports, or rewrite in their own words ([the spec](../../kpi/spec.md), "Consent and law", whose points the lawyer should read too):

  > **Usage counts.** To learn whether Para is useful, the app and the website send Para a few anonymous numbers: how many times Para was opened and how many trips were looked up, how many searches found nothing, how often there was no route near you (never where you were), how long the map took to load, whether there was no signal or the map was out of date, and how often our servers were too busy to answer. The app sends them once a day and also says whether it was your first day with Para, or your first that week. The website sends them when you leave the page, so the time they arrive is the time you left. They never include your location, the routes or places you looked at, what you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many being sent from one place; Para doesn't store it. They are kept for three months by Cloudflare, which hosts Para. Para keeps each week's totals, never one phone's, for longer, in a private project on GitHub. You can turn this off at any time with "Share anonymous usage counts". Because the numbers aren't linked to you, we can't find or delete yours once they are sent.
