# 10: Go here with location off: the ask and a picked start

Status: built by the pull request for branch claude/go-here-10-location-off
Type: task
Blocked by: 02, commuter search 03 and 06 (the recents and the grouped search the From field reuses)
Design: frames 9a and 9b (Figma `5385:2707`, [open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)).

## What to build

**The ask** (frame 9a). With location off when "Go here" is pressed, Para's own sentence comes first, before From/To, in the sheet:
- the locate icon;
- the heading "Start from where you are?";
- "Turn on location to plan from here. Para uses it on this phone only, to find rides near you.";
- "Turn on location" (Primary, full width) and "Pick a start instead" (plain).

What each answer does:
- **Turn on location** asks as the locate button does: the locator's request, then the browser's own prompt. Allowed: From is "Your location", and the options show (ticket 02).
- **Pick a start instead,** or a refused prompt, goes to the picked start.
- **Asked once a visit:** the answer is held in memory, never stored, so a reload asks again.
- **Focus** goes to the heading; Esc is "Pick a start instead".

**A picked start** (frame 9b):
- From is empty and focused, its placeholder "Search a start".
- It is the same search as the sheet's field: the same groups, rows and bold match (commuter search 06), and Recents before typing (03). No second search.
- A pick fills From with its name and point, and the options show.
- The map's centre is never a start.
- ⇅ still works, so the destination can be the start instead.
- A route row is not a start: route rows are left out of the From search.

**Nothing kept:** a picked start is not stored, and it is not added to Recents (a Go here trip never is).

## Acceptance checks

- **Stories:** the ask; From empty and focused; From typing with groups; From filled.
- **e2e** (CI):
  - with location denied, Go here shows the ask;
  - Pick a start instead focuses From;
  - a pick fills it and lists options;
  - Esc on the ask is the same as Pick a start (checked in the `EscapeOnTheAsk` story: the phone suite's phone has no keyboard);
  - a reload asks again.
- Screen reader: the heading takes focus; From is a combobox named "From".
- A ds-reviewer PASS; CI green.

## Files likely touched

New: `src/features/routes/cards/start-from-ask.tsx`, `from-search.tsx`, their stories. Changed: `from-to-box.tsx`, `use-go-here.ts` (ticket 02), and the search's hook so a second field can drive it; `tests/e2e/phone-test.mjs`.

## Comments

2026-12-23: built, with the "None" list's new rule (ticket 02). What the frames leave open, for the owner:

- **The ask has no title and no ✕,** as frame 9a draws it (the owner, 2026-12-23: it stays). Back, a pull down or a tap on the map leaves it.
- **While location is coming on,** "Turn on location" says "Finding you…", dimmed, and a second tap does nothing; "Pick a start instead" still works, and a position that comes after it no longer takes over (the owner, 2026-12-23). A refusal, or a browser that can give none, goes on to the picked start, with the locator's own message at the top. "No fix yet" is no refusal: the button is "Turn on location" again, and a position that comes later is still the start. Asked again after it, only "Finding you…" shows: the message goes, and is back if the browser finds nothing again (suggested to the owner, to be looked at on the preview). The locate button says it at once, as ever.
- **Swapped with no start yet,** the empty field is To and says "Search a destination".
- **A start picked can be changed:** its field pressed has its name selected, the ways still there; typed over, it searches again. Escape goes back to the start picked. A finger has no such way back: it picks again.
- **Escape in the empty field** closes Go here.
- **"Use my location"** is the first row under From, before typing (the owner, 2026-12-23). With location off it asks for it, as the button does, and says "Finding you…" meanwhile; typing, or picking another start, lets the answer go. Left out when the place planned to is within 200 m of them, about what a fix can tell.
- **Recents under From** leave out the routes and the place planned to, and have no ✕ or Clear.
- **A vague first fix** (more than 200 m out, the limit a loop's tip has) is a start like any other: an iPhone with Precise Location off never gives a better one. When the GPS sharpens, the ways are planned once more from there, unless a way was opened by then.
- **The place planned to** is not in the start's search results, nor in its Recents: typed in full, it finds nothing else and says so.

**Later:** a start picked, then typed over and left empty, could come back when From is left. Today only Escape brings it back, which a finger does not have.
