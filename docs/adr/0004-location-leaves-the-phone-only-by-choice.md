---
status: accepted
date: 2026-10-17
---

# A commuter's location leaves the phone only on the contributor page, after consent

[ADR 0001](0001-commuters-read-a-published-file.md) kept the public map from
ever sending a coordinate or an identity. On 2026-10-17 the owner opened Para
to contributors: anyone may make a contribution and send it, so the studio
learns where jeeps really go and stand.

The public map still sends nothing *(to be superseded in part: once production
turns each on, it will send an anonymous error report when something fails,
decided 2026-12-22, and anonymous usage counts, decided 2027-01-01, never a
location; see those two dates' amendments)*. A person's location leaves the phone only
on the contributor page, a page of its own at `/contribute/`, only after a
consent screen that says what is recorded, for what (including machine
learning), who sees it, for how long and where, and only when they tap Save.
*(Superseded in part on 2026-10-31: the owner removed the consent screen for
now, to redesign it and place it elsewhere. Having an account is the
agreement, recorded as consent version 4 on each upload; recordings made under
the screen go as the version they were made under (2 or 3). The text stays in
`consent-panel.tsx` for the redesign.)*
The phone is known by an anonymous identity, never a name.
*(Superseded in part on 2026-10-24: a contribution now belongs to its
contributor's account, and editors see the account's name. Email and number
stay with the owner.)* A contribution is
never public and never live: nobody watches anyone move, and editors see a
recording only after it is saved.

## Consequences

- The public page carries no contributor code and no database client;
  `scripts/checks/check-build.mjs` proves it on every build.
- The database lets anonymous readers, the nightly publish among them, read
  nothing about contributions, and the publish proves it on every run.
- Raw points are kept 24 months, then only the cleaned line, the times and the
  hintos, cut short at each end and unlinked from the phone. A contributor can
  delete their recordings.
- Deleting an account (the owner, 2026-11-01) removes the person: their name,
  email, number and password, their stats, the recordings on the phone not yet
  sent, and the sign-in log that names them. Their uploaded routes stay,
  unlinked from them as an old one is at 24 months, unless they tick "Also
  delete my uploaded routes". What stays of a kept route: its points, times,
  hintos and what was ridden, with the words they typed (start, end,
  description) cleared at once; at 24 months its raw points go and its ends are
  cut, as for any route. Once kept, a route is no one's: the person can no
  longer remove it themselves, and an editor removes it on request (the right
  to erasure under RA 10173). The weekly backups still hold the account for up
  to 60 days, then it is gone from those too
  (`supabase/migrations/20261101090000_delete_account_keep_uploads.sql`).
- Train tracking (planned) keeps its own rule: its features use the phone's
  location on the phone only.
- Rejected: sharing a location live; sign-in with an email (more friction, more
  personal data); invite-only links (too few contributors).

## Amendment, 2026-11-04

- **An account's uploads always stay.** The owner's call of 2026-11-04: Delete account no longer
  offers "Also delete my uploaded routes". The uploads stay, unlinked from the person, with the
  words they typed cleared (commit 71d6f805).
- **Deleting a ride in the contributor app deletes it on that phone only** (#683). The upload stays
  on Para.

## Amendment, 2026-12-22

Once the page's reporter ships (`.scratch/error-reports/issues/03-the-page-reporter.md`), the public map
will send an anonymous error report when something fails
([ADR 0020](0020-pages-send-anonymous-error-reports.md)). The report never carries a coordinate or an
identity, so a location will still leave the phone only on the contributor page.

## Amendment, 2026-12-23

What a contributor agrees to, and what withdrawing does. The database side is
`supabase/migrations/20261223090000_contributor_consent.sql`, applied on 2026-12-23.

- **Agreeing** takes one tick, "I am 18 or older". Two more boxes start empty and are free choices: rides may be sold
  or licensed, and may train machine learning. A ride counts as yes only if it began with that choice already on;
  whatever can't be told is no.
- **Withdrawing** stops new rides from that account on every phone. Its rides are no longer sold or used for training,
  and editors draw nothing new from them. Routes already drawn stay. The person may also delete every ride they sent.
- **Agreeing again** covers new rides only. Those sent before the withdrawal stay out of all three.
- **Deleting an account** also ends selling and training for its rides. Unlike a withdrawal, it leaves them usable for
  drawing, as above. A ride withdrawn before the account was deleted stays withdrawn.

## Amendment, 2026-12-25

Whether a draft counts as already drawn. The owner decided that it does not.

- **A draft drawn from a ride whose contributor withdrew since is not published**, for a route or a hintuan, by any
  editor. What is on the map already stays, and stays publishable; a published line redrawn from that ride is new.
- The studio asks which rides a draft was drawn from before every publish (`contribution_use`), and publishes nothing
  while it can't be told. Which cases the records can't tell yet, a deleted ride among them, are in
  `.scratch/studio-drawing-screen/issues/07-draft-from-a-withdrawn-recording.md`.

## Amendment, 2027-01-01

Once its counter ships (`.scratch/kpi/issues/04-website-counters.md`), the public map will also send anonymous
usage counts ([ADR 0024](0024-apps-and-pages-send-anonymous-daily-usage-counts.md)). They hold no location: at
most, a count says that no Para route was within 400 m, never where that was, and never that a route was near.
So a location will still leave the phone only on the contributor page.
