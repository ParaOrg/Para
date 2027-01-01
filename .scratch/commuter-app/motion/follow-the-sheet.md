# The map follows the sheet

The website's rule and values, for the Android app to copy. The owner approved it on 2027-01-01, from a transit app's video.

**The rule:** as the sheet over the map rises or comes down, whatever the commuter is looking at stays in the middle of the map still in sight above the sheet. The map moves half as far as the sheet, on the same frame: under the finger, through the throw, and through the glide to rest.

`middle = (map's height − how much of it the sheet covers) ÷ 2`, in px down from the map's top, straight across the map's middle. The sheet's cover is measured to the map's bottom edge, so a phone's home bar counts.

## What stays in the middle

| The commuter is looking at | What is kept in the middle |
| --- | --- |
| Themselves, the camera following (north up or compass) | Their dot, at each new fix too |
| A trip taken in whole: Overview pressed, a ride's end picked, a route near opened | The trip, fitted again above the sheet at every frame, so it grows as the sheet comes down and shrinks as it rises |
| The routes near a point they moved the map to | That point, with the ghost on it, solid |
| Anything else, a trip they have not asked to see whole among it | The point that was in the middle as the sheet was taken hold of |

Moving the map by hand, or the app flying somewhere, starts afresh from whatever is then in the middle.

## The values

| What | Value | Where on the website |
| --- | --- | --- |
| How far the map moves | Half of what the sheet moves | `middleInSight` in `src/features/routes/map/sheet-follow-camera.ts` |
| The time and easing | None of its own: the sheet's, read off the sheet at every frame | `sheet-follow.ts` beside it |
| The camera's bottom padding | The height the sheet covers | `sheet-camera.ts` beside it |
| Catching up, where the camera starts off its subject (a fix came mid-drag, a flight had to end first) | 250 ms, slowing to the end: the part left is `(1 − t ÷ 250)²` | `CATCH_UP_MS`, `leftToCatchUp` |
| The ghost in the middle | 24 px across (it was 28), its eyes smaller in the same proportion | `src/features/routes/map/middle-ghost.tsx` |
| The room round a trip | 48 px on each side | `FIT_MARGIN_PX` in `sheet-room.ts` |
| The closest a trip is shown | Zoom 16 | `TRIP_MAX_ZOOM` in `camera-subject.ts` |
| The highest sheet a trip is fitted again above | 70% of the map. Past it the trip keeps its size and only slides, into the strip at the top | `TRIP_FITTED_SHARE` in `sheet-follow-camera.ts` |
| Overview pressed with the sheet higher than 70% | Fitted above the sheet where it is, while 144 px of map shows; with less, at the size it has at 70% | `framedAbove` in the same file |

## What does not move the map

- **A card opening.** Choosing a route still moves nothing (the owner, 2026-11-23); only a sheet already there, moving, takes the map with it.
- **A card closing that was left at the height it opened at.** One that was raised or lowered gives the map back as it found it: the subject goes back to the middle above the height the card opened at, or as near as the closing card's height and the one under it allow (`givenBack`). A closing trip's size goes back too.
- **A finger on the map while the sheet glides.** The map stops following until the sheet rests.
- **A wide screen,** where the sheet is a panel beside the map.
- **The studio and the contributor page.** Only the commuter's map follows.

## Less motion asked for

The map stays still while the sheet is held, and moves once, with no glide, as it comes to rest: the same place in the end.

## For the app

- **Use the map's padding, not a pan.** In 3D a pan pushes what is looked at towards the horizon and makes it smaller; padding keeps it the same size. The padding stays after the sheet rests.
- **The padding stays for the next move too.** Every other camera move (a fix, a flight, a fit) has to be aimed from the middle the padding leaves, or it counts the sheet twice. The website does this in `camera-padding.ts`.
- **Let a flight finish first.** A sheet dragged while the camera flies to a place waits for it, then catches up in the 250 ms.
- **Draw the map in the sheet's own frame.** One frame late shows as the dot trembling under a fast finger.
- **Four known gaps on the website:**
  - In 3D, the first time a sheet is moved over a card just opened, what is in the middle also grows by up to about a quarter, over the same 250 ms, as the tilt's middle comes up to it. In 2D nothing but the slide shows.
  - Zoomed so far out that the map meets the edge of the area it is held to (Greater Manila), the subject can fall short of the middle.
  - A place's card opened over a trip, raised, then left by ‹: the trip is drawn anew, and the map stays as the place's card left it.
  - When a raised card in 3D closes, the point in the middle comes back but the tilt's middle stays where the card left it, until the next sheet moves.

Measured in Chromium at 390 × 844: the dot, the ghost or the trip within 1 px of the middle at rest, and within a frame of the finger on the way. Not yet tried on a real phone.

## Recordings

Following the commuter, before on the left and after on the right (the map's tiles are the tests' stand-ins): the sheet dragged to the top, to Low, then thrown up.

![Before, the sheet covers the dot's map and the dot stays put; after, the dot stays in the middle of the map left](follow-the-sheet.gif)

A trip after Overview is pressed:

![Before, the trip stays the same size, off centre or covered; after, it is fitted again as the sheet moves](follow-the-sheet-trip.gif)

The ghost at 28 px on the left and 24 px on the right:

![The ghost, before and after, its eyes in the same place on its face](ghost-24.png)
