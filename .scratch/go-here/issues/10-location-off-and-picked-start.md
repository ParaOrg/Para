# 10: Go here with location off: the ask and a picked start

Status: ready-for-agent after 02 and commuter search 06
Type: task
Blocked by: 02, commuter search 06 (the grouped search the From field reuses)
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
  - Esc on the ask is the same as Pick a start;
  - a reload asks again.
- Screen reader: the heading takes focus; From is a combobox named "From".
- A ds-reviewer PASS; CI green.

## Files likely touched

New: `src/features/routes/cards/start-from-ask.tsx`, `from-search.tsx`, their stories. Changed: `from-to-box.tsx`, `use-go-here.ts` (ticket 02), and the search's hook so a second field can drive it; `tests/e2e/phone-test.mjs`.
