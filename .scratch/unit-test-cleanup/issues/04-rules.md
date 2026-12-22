# 04: Write the rules down

Status: ready-for-human (the owner OKs the wording, then any session applies it)
Type: task
Blocked by: the owner's OK

Read `../spec.md` first.

## Why

The folder grew from 60 files to 387 in ten weeks because nothing says when not to add a test. Without a rule it grows back.

## 1. Add to `tests/unit/README.md`

> ## When to add a test
>
> - Test a rule someone could break: a fare, a distance, what is kept, what is refused. Don't test that a library works or that a constant equals itself.
> - Add the case to the file that already covers the subject. Make a new file only for a new subject.
> - A bug fix adds one case that fails without the fix.
> - Use small made-up data. The published map is checked as a whole once, in the map data test, and by the publish itself.
> - Write out the expected value. Don't paste the old version of a function to compare with; compare while you work, then leave the copy out of the commit.
> - Don't match app source with a regex. Call the code, or leave it to a browser suite.
> - Don't sleep or measure speed. Use `mock.timers`.
> - Title a test by its rule, not by the ticket, step or date it came from.
> - When a feature goes, its tests go in the same pull request.

## 2. Add one bullet to `.claude/CLAUDE.md`, under "Naming conventions", "Other naming rules"

> - A unit test goes in the file that already covers its subject; a new file needs a new subject. `tests/unit/README.md` says what is worth testing.

## 3. Add one line to `.claude/agents/ds-reviewer.md`

Beside the line that names `tests/unit/`: the reviewer reports a new test file whose subject already has one, a pasted copy of old code, and a regex on app source.

## Done when

- [ ] The owner has OK'd the wording.
- [ ] The three files are changed in one pull request, with nothing else in it.
