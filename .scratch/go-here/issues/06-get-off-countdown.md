# 06: The get-off countdown

Status: after launch (Phase 2, the owner 2026-12-21); the logic is ready-for-agent then
Type: task
Blocked by: 01

## What to build

- **What it does.** A pure function in `routes/model/`: given the trip's direction, the stop, and the commuter's position, how many hintuans are left before the stop, or how far, when the line has none between.
- **Behind the fix.** It uses the position's projection onto the line, so a fix beside the road counts as on it. It never counts back up when the fix wobbles.
- **The rule for saying it.** A one-line rule for when the reminder speaks: two hintuans to go, then the next one, then here.

## Acceptance checks

Unit checks on a made-up line: counting down by hintuans and by distance, a wobbling fix, a fix past the stop, a loop.

## Comments

2026-12-10: the logic is built in `routes/model/get-off-countdown.ts`, with `tests/unit/get-off-countdown-test.mjs`. `getOffCountdown(trip, fix, previous)` gives the hintuans left or the metres, here, or past, and hands back the progress to pass with the next fix. `nextReminder(status, last)` is the rule for speaking: two to go, then next, then here, each once and never backwards. With no hintuan between, "next" speaks from 400 m (`GET_OFF_NEXT_M`) and "here" is within 50 m (`GET_OFF_HERE_M`). Both distances are this ticket's own and not the owner's, so the owner can change them. The words stay the owner's (go-here question 6). Ticket 07 draws and speaks it.
