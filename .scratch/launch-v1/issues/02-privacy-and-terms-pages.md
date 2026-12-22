# 02: The privacy policy and terms on the site

Status: needs-info (owner: send the document, ready-for-100k 06)
Type: task
Who: the owner sends the document; then Opus
Blocked by: [ready-for-100k 06](../../ready-for-100k/issues/06-privacy-policy-draft.md)

## What to do

1. **Check the document against the code.** 100k 06's "What to write" is the checklist: what commuters, contributors and editors give Para, where it is kept, for how long, how to delete it, and the third parties. Every claim must be true of the code on `staging` today. Add what launched since 06 was written: the route report at `/api/report`, and, if they ship before launch, the error reports' paragraph (#1526). The contributors' section stays only as long as `/contribute/` does (`../spec.md`, question 1). The document must name who is responsible for the data and how to reach them; if it doesn't, ask the owner.
2. **List every mismatch as a question** for the owner, never as a choice made for them. The owner approves the words.
3. **Build `/privacy` and `/terms`** as plain static pages, built so they are served once Coming soon lifts; they need no entry in the kept pages. Link them from the map, and from the contributor page while it exists, where the owner's design puts them. The owner designs where they appear; a session never makes up a look.

## Rules

- Say in the PR that this is not legal advice, and that a lawyer's read is recommended before launch.
- No new dependency.
- The walking router is parked until after launch. If it ships later, it needs its own line in the policy before it ships (`.scratch/walking-router/README.md`, section 5).

## Acceptance checks

- Each claim in the pages cites the file or ADR it comes from, in the PR.
- The pages answer 200 on staging, and on `para.ph` once Coming soon lifts.

## Comments

- 2026-12-22, error-reports 01: error reports ship before launch, so `/privacy` must carry this paragraph, or the owner's own words for it, checked against the table in [the error reports' spec](../../error-reports/spec.md) ("The promise"):

  > **Error reports.** When something goes wrong in Para (the map fails to load, or a screen stops working), the app sends Para a short, anonymous report so we can fix it: what went wrong, which page, the app's version, the type of browser and system, and a rough description of the device (such as screen sharpness, whether it has a touchscreen, and whether the page was zoomed). It never includes your location, the routes or places you looked at, anything you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many reports from one place; Para doesn't store it. Reports are kept for three months by Cloudflare, which hosts Para. When an error happens often, its report, with anything that could identify a person already removed, becomes a public issue in Para's open-source repository on GitHub, where it stays for good.

  The paragraph's last sentence, about public issues on GitHub, is true only if the owner chooses public issues (the spec's owner question 3, not answered yet); with a private panel instead, leave it out.
