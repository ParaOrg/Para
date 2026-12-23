---
status: accepted
date: 2026-10-17
---

# A commuter's location leaves the phone only on the contributor page, after consent

[ADR 0001](0001-commuters-read-a-published-file.md) kept the public map from
ever sending a coordinate or an identity. On 2026-10-17 the owner opened Para
to contributors: anyone may make a contribution and send it, so the studio
learns where jeeps really go and stand.

The public map still sends nothing *(to be superseded in part, decided
2026-12-22: once its reporter ships it will send an anonymous error report when
something fails, never a location; see the amendment)*. A person's location leaves the phone only
on the contributor page, a page of its own at `/contribute/`, only after a
consent screen that says what is recorded, for what (including machine
learning), who sees it, for how long and where, and only when they tap Save.
*(Superseded in part on 2026-10-31: the owner removed the consent screen for
now, to redesign it and place it elsewhere. Having an account is the
agreement, recorded as consent version 4 on each upload; recordings made under
the screen go as the version they were made under (2 or 3). Since version 5 the
screen is back, before Start and before any send: the 18+ tick, and two free
choices, to sell or license and to train machine learning. Its words are in
`src/features/contribute/consent/consent-words.ts`.)*
A ride belongs to the account it was begun under, kept with it on the phone:
it is sent, counted and shown for that account alone, and another account on
the same phone is told only how many wait. A ride from before owners were kept
is the account's that sent it, where the phone can tell, else the first account's
signed in, under version 4 at most.
Consent can be withdrawn at any time, from Account settings (Your agreement).
Routes already drawn stay on the map; from then on that person's rides are not
sold, not used for training and not used to draw anything new, and they are
deleted from Para if the person asks. Rides not sent yet stay on the phone and
go only after a new yes, and rides sent before a withdrawal stay out of those
uses for good. The two free choices can be changed there too.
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
