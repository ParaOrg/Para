# Where am I: three states, and the way the phone faces

The website's rule and values, for the Android app to copy. The owner approved the design on 2027-01-02: Figma, "Draft: where am I, compass" (`MGPQFPjemLbzjNqAI5Ny4D`, 5576:2707).

**The rule:** one button says where the map is with the commuter, and each tap moves it on. The map follows them, then turns with them, then puts north up again. Moving the map by hand lets go at once. A soft beam from their dot shows the way the phone faces.

## The button

| State | Looks | A tap | Its name, for a screen reader |
| --- | --- | --- | --- |
| No location yet | The struck-through compass, grey (as before) | Asks for the location | Turn on my location |
| Not following | The arrow in grey outline | Glides the map to them | Show where I am |
| Following, north up | The arrow filled in purple, turned the way the phone faces | Turns the map the way they face | Turn the map the way I face |
| Compass mode | The arrow in a ring with a north mark, purple | Puts north up, still following | Put north up |
| Following, no heading | As Following, the arrow straight up | Glides the map back to them | Show where I am |

- **Anything that moves the map lets go:** a drag, a pinch, a turn by two fingers, a key, or the app flying elsewhere. The map stays turned as it was left; the next tap puts north up.
- **Each change is said once:** "Following you", "Map turns with you", "North is up", "Not following you".

## The heading

- **Only the phone's own compass.** Never the way the GPS moves: a walk with no compass shows no beam. It stays on the phone, like the location (ADR 0004).
- **No heading, no beam and no compass mode.** The button looks as it does when following and is never greyed: it still brings the map back.
- **Where the phone must ask** (an iPhone; Chrome can too), it asks at the tap that would turn the map, never before. At a yes, the same tap turns the map once the first reading is in, if that comes within 2 seconds. At a no, one message says how to allow it, the map stays north up, and the button no longer offers to turn. Android's own compass needs no permission, so the app skips this.

## The values

| What | Value | Where on the website |
| --- | --- | --- |
| A turn too small to follow | Under 3° from the last one followed | `TURN_DEG` in `src/features/locator/use-compass.ts` |
| The map's turn to a reading | 200 ms, fast then slowing: the part done is `1 − (1 − t)³` | `TURN` in `use-follow-camera.ts` |
| Any change of state by a tap | 800 ms, MapLibre's own easing | `commuterCamera` in `locator-rules.ts` |
| The map and the dot to a new fix | 400 ms, the same easing for both; over 200 m the dot jumps | `FOLLOW_MS`, `glide-dot.ts` |
| Compass mode's zoom | 200 m on the scale bar; back to their own zoom at north up | `COMPASS_SCALE_M` |
| Less motion asked for | The map and the beam turn in steps of 15°, each at once; nothing glides | `STEP_DEG` |
| The beam | 72 px long from the dot's middle, 60° wide, soft at its sides, whole to 28% of its length and then fading to nothing | `.locator-beam` in `locator.css` |
| The beam's colour | `color/parabrand/11` at 70%; on the Dark map `color/parabrand/8` at 90% | the same |
| The beam zoomed out | Shrinks with the dot, to 54% at zoom 12 | `indicatorScale` |

## For the app

- **Turn fast first.** Every reading starts the turn again. With an easing that starts slowly, a phone turning at 60° a second left the map about 45° behind; starting fast and taking 200 ms, about 14°. Measured in Chromium at about 40 frames a second.
- **Keep the same middle.** The dot stays in the middle of the map above the sheet in every state (`follow-the-sheet.md`).
- **The beam turns with the map,** as the dot does: it points the way the phone faces on the ground, so in compass mode it points up.

Not yet tried on a real phone. The iPhone's question is tested with a stand-in for Safari's.

## Recordings

The phone turned a quarter round and back in compass mode, before on the left and after on the right:

![Before, the map lags well behind the phone's turn; after, it keeps up, and the beam stays near the top](where-am-i-turning.gif)

Through the states, with a finger letting go at the end:

![A tap turns the map, a tap puts north up, a finger moves the map and the button goes to its outline, a tap comes back](where-am-i-states.gif)

The looks, before and after:

![Before, a black arrow and a hard beam; after, the three looks and the beam on the Dark map](where-am-i-looks.png)
