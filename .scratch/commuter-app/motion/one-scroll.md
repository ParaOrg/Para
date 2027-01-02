# The sheet and its list are one scroll

The website's rule and values, for the Android app to copy. The owner approved it on 2027-01-01, from a transit app's video.

**The rule:** the sheet and the list in it move as one long surface. A finger that raises the sheet to full height goes on scrolling the list; a list scrolled back to its top goes on bringing the sheet down. Speed passes from one to the other, either way. The bar at the top of the sheet stays where it is, and the list scrolls under it.

## What each gesture does

| The finger | What happens |
| --- | --- |
| Flicks up, below full height | The sheet goes to full height at the finger's speed, and the list scrolls on from there at that speed, slowing to a stop |
| Flicks up, over a list too short to scroll | The sheet slows to a stop at its highest |
| Drags up slowly, past full height | The sheet follows the finger to full, then the list scrolls under the same finger |
| Drags up slowly and lets go below full height | The sheet rests where it is let go |
| Scrolls the list down to its top and keeps going | The sheet follows the same finger down |
| Flings the list down, and it reaches its top still moving | The sheet comes down at the speed the list had left, slows, and rests where it stops |
| Comes down on a sheet or a list still moving | It stops there |

## The values

Speeds are in px per ms, of the website's px: the same number of dp per ms on Android.

| What | Value | Where on the website |
| --- | --- | --- |
| A flick: the least speed that passes between the sheet and the list | 0.5 (500 dp a second) | `CARRY_SPEED` in `src/shared/ui/sheet-coast.ts` |
| The sheet's way up after a flick | Distance left ÷ speed, at one speed all the way. Never over 750 ms: slower than that, it leaves and arrives at the finger's speed and is faster between | `glideTo`, `easeBetween` |
| The list's scroll after it | Speed × 250 ms far, over 750 ms, on `1 − (1 − t)³` | `listCoast` |
| Less list than that to scroll | `share` = the list's room ÷ (speed × 250 ms). The sheet arrives, and the list leaves, at `share` of the speed; the sheet takes `(3 − 2 × share)` × distance ÷ speed, at most 750 ms. With no list, `share` is 0: a soft stop | `glideTo` |
| The sheet's way down after the list's fling | Speed left × 250 ms far, over 750 ms, on the same curve; never below Low | `carryDown` in `use-sheet-release.ts` |
| The speed left at the list's top | The list's own over its last 100 ms of scrolling. Under 0.5, the sheet stays at full | `src/shared/ui/list-fling.ts` |
| A finger's speed as it lifts | Over its last 50 ms; 0 if it was still for 80 ms | `follow` in `sheet-gesture.ts` |

## Where the sheet rests: unchanged

Low, full, and anywhere between where it is let go. Low still pulls in a sheet let go within 80 px of it. A flick down begun at Low still closes a card that closes.

One thing gives way: **a flick up no longer stops between Low and full.** Before, it went 250 ms of its speed and rested there, so most flicks stopped short and needed a second. Slower than a flick, it still does.

## What never moves the sheet

The keyboard, a mouse's wheel mid-scroll, a screen reader, or the app itself scrolling the list, to its top or past it. Only a finger that swiped the list does. So follow the finger, not the list's position: on the website the fling is forgotten at any key, any wheel, or 300 ms of stillness.

These two moved it on purpose before, and still do: Tab onto a row below the screen raises a card to full height, and a wheel pushed past the list's top, after a pause, steps the sheet down a third.

## Less motion asked for

The same ends, with no glide: the sheet is at once where the gesture would have taken it, and the list scrolled as far as it would have gone. The browser still draws its own fling of the list. Before, the sheet rested where the finger lifted.

## For the app

- **Time the list from the release, not from the sheet's arrival.** Started by a timer as the sheet arrives, a late frame shows as a stop between the two.
- **The search field opens on a tap, not as the finger lands.** At Low a flick starts on it; the website raised the sheet to search at the press, so the sheet jumped ahead of the finger.
- **Nothing in the list may change size as the sheet reaches full.** The website makes room for the status bar there by moving everything as one (`full-height-sheet.md`), where it was a jump of 47 px on an iPhone.
- **The map still follows the sheet** (`follow-the-sheet.md`), through these longer glides too.

Measured in Chromium at 390 × 844, with touches sent by a script. Not yet tried on a real phone: how a fling feels in Android's Chrome and iPhone's Safari, and where the list hands over to the sheet under one finger there, is still to be checked by hand.

## Recordings

Before on the left, after on the right, the same touches (the map's tiles are the tests' stand-ins). A flick up at 1.5 px per ms, another, then a flick down at 2.5:

![Before, the flick up stops part of the way; after, it goes to full and on into the list, and the flick down brings the sheet back](one-scroll.gif)

A slow drag up past full height, and back, after (the slow drag already did this):

![The sheet follows the finger to full, the list scrolls under it, and back](one-scroll-drag.gif)
