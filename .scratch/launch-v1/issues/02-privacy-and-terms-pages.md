# 02: The privacy policy and terms on the site

Status: needs-info (owner: send the document, ready-for-100k 06)
Type: task
Who: the owner sends the document; then Opus
Blocked by: [ready-for-100k 06](../../ready-for-100k/issues/06-privacy-policy-draft.md)

## What to do

1. **Check the document against the code.** 100k 06's "What to write" is the checklist: what commuters, contributors and editors give Para, where it is kept, for how long, how to delete it, and the third parties. Every claim must be true of the code on `staging` today. Add what launched since 06 was written: the route report at `/api/report`, and, if they ship before launch, the walking router's line (`.scratch/walking-router/README.md`, section 5) and the error reports' paragraph (#1526). The document must name who is responsible for the data and how to reach them; if it doesn't, ask the owner.
2. **List every mismatch as a question** for the owner, never as a choice made for them. The owner approves the words.
3. **Build `/privacy` and `/terms`** as plain static pages, served on para.ph even while Coming soon shows (add them to its kept pages), with links from the map and the contributor page where the owner's design puts them. The owner designs where they appear; a session never makes up a look.

## Rules

- Say in the PR that this is not legal advice, and that a lawyer's read is recommended before launch.
- No new dependency.

## Acceptance checks

- Each claim in the pages cites the file or ADR it comes from, in the PR.
- The pages answer 200 on `para.ph` and on staging.

## Comments
