# 01: Recording, flagging and saving

Status: ready-for-agent

Frames, all on page `5438:8078`: recording 1b `5448:5552`, 1c `5448:5661`, 1d `5448:5775`, 1e `5448:5892`, 1f `5448:5990`; prompts 2a `5448:8315`, 2b `5448:8445`, 2c `5449:7516`; flagging 2d `5448:8574`, 2e `5448:8667`; saving 3a `5449:7739`, 3b `5449:7983`, 3c `5449:8097`, 3d `5449:8395` and its states `5449:8523`, 3e `5449:8686`, 3f `5449:8815`. Decisions 1 to 5 and 7 of `../spec.md`.

## What changes

- **Recorder panel**: the owner's `5469:32423`, four states: Lakad, Sakay, no location, Paused. The switch and Pause while recording, with or without a location; Resume and Finish while paused. No ✕ on this screen.
- **Folded panel** (1e): the mode and the figures stay.
- **Prompts** (2a to 2c): Switch to Sakay?, near 6 hours, stopped at 6 hours. The rules behind them are built; only their look changes.
- **Flag a stop**: as it is today, floating over the map, with its pill, note card and Stops notes page. It must clear the new panel, open and folded. Frame 2d is dropped, and 2e is kept for its pins only.
- **The map's flags and pins**: as frame 2e (`5448:8667`) draws them, on the line there is today, everywhere the contributor sees a recording: recording, Save, a flagged stop's map and history. See the spec's 1.
- **Save** (3a): a summary first, with the map, time, distance, stops, the Lakad / Sakay bar, then rows for names, ride, fare, flagged stops and description. Each opens a small sheet. Saving with nothing filled in is one tap.
- **Saved** (3d), **upload failed** (3e), **discard question** (3f).

The frames leave three sheets undrawn: names, description and the flagged stops list. Build them from the fare sheet's look (3c) and the stops timeline there is now, and list them for the owner.

## What stays

What is recorded, stored and sent; the limits; the native app's bridge and notification; Android's Back; saving by itself after ten minutes, held while a sheet is open; a recording found after a reload; the wake lock; focus and screen reader words. Names filled in by Para are kept apart from typed ones if the upload's events can carry it without a migration.

## Not in this ticket

Consent and sign-up, Account, History beyond the shared card.

## Done when

`npm run check` passes, the contributor's browser suites pass with their steps updated, stories cover the new parts, and screenshots at 393 × 852 match the frames.
