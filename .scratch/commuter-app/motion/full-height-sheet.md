# The sheet at full height

The website's rule and values, for the Android app to copy. The owner approved them on 2027-01-02, from the Figma page "Draft: full-height sheet".

**The rule:** at full height the sheet reaches the very top of the screen, white behind the phone's status bar, and its handle is gone. Leave full height and the handle comes back. No strip of map is left at the top.

## What is where

| | Below full | At full height |
| --- | --- | --- |
| The sheet's top | Where the finger left it | The top of the screen, y = 0 |
| The phone's status bar | The map's colour | The sheet's white, with dark icons |
| The handle (36 × 5, 8 under the sheet's top) | Drawn | Gone |
| The search field | 23 under the sheet's top | 12 under the status bar |
| The list | 12 under the field | 12 under the field, as before |
| What a finger on the list does | Moves the sheet | Scrolls the list; at its top, a pull brings the sheet down (`one-scroll.md`) |

A card with a title in place of the field (a place's card, Go here) does the same: its title goes from 17 under the sheet's top to 12 under the status bar. A sheet with no handle drawn (a route list) only moves clear of the status bar.

## The values

`near` is how close to the top the sheet is, read off the sheet at every frame:

`near = 1 − top ÷ 64`, never under 0 or over 1, where `top` is how far the sheet's top is below the screen's.

| What | Value | Where on the website |
| --- | --- | --- |
| How far the fade reaches | The last 64 px | `TOP_FADE_PX` in `src/shared/ui/sheet-at-top.ts` |
| The handle's opacity | `1 − near` | `drawNearTop` |
| How far what the sheet holds moves down | `near × (status bar − (handle's block − 12))`. The handle's block is 23 tall over the search field and 17 over a title | `drawNearTop` |
| The handle's own place | 8 under the sheet's top all the way: it does not move with the rest | `drawNearTop` |
| The status bar's colour | White only while `near` is 1, the map's otherwise | `src/app/public-map/status-bar.ts` |
| The time and easing | None of its own: the sheet's | `src/shared/ui/use-sheet-at-top.ts` |

So with a status bar of 47, half of the way there (32 px down), the handle is at 50% and the field is 41 under the sheet's top.

**Less motion asked for:** nothing in between. The handle is gone at the top, and whole as soon as the sheet leaves it.

## Search

A tap on the search field takes the sheet to full height. Before, it stopped 56 under the status bar, with map above. "Cancel" brings it back to where it was.

## What stays as it was

- **An open trip** still stops 84 under the status bar, under its round back button. Its handle, where it has one, stays drawn.
- **A short card** rises only as high as what it holds. If that is not the top of the screen, its handle stays. One whose content, with the status bar and the home bar, is as tall as the screen goes all the way up.
- **The wide layout** (1024 and up), where the list is a panel at the left.

## For a screen reader

The handle that fades is a drawing. The sheet keeps a real button, never hidden from a screen reader: at full height it is called "Sheet at full height. Lower it a third", and it does that. When a keyboard reaches it, it is drawn again, under the status bar. In the app, keep the same action on the sheet (a collapse action, or the handle's own click) when the handle is not drawn.

## For the app

- **The app draws its own status bar.** Put white behind it and set its icons dark at full height. Below full, give them back the map's.
- **Move what the sheet holds with a translation, not with padding.** Padding measures the list again at every frame of the glide.

Measured in Chromium at 390 × 844 and 820 × 1180, with status bars of 0, 24 and 47. Not yet tried on a real phone. An iPhone draws its clock in white over Para opened from the Home Screen, so it can't be read on the white sheet; that was so before, and the owner left it until it is tried on a real iPhone.

## Recording

Before on the left, after on the right, the same touches, with a status bar of 47 drawn in for the recording (the map's tiles are the tests' stand-ins):

![Before, the field slides under the status bar and the handle stays; after, the sheet is white to the top, the field stops under the status bar and the handle fades](full-height-sheet.gif)
