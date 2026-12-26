# 02: Signing in, the account and Settings

Status: resolved

Figma: the screens A1 to A9 of page `2:208` (`63:6` to `63:1745`, `82:1193` to `82:1777`), of `uycUbCF0hKb8ORnzUCIZlm`.

## What changes

- **The front door** is a card over a still map (`door-map.webp`, 64 kB), a sheet at the foot of a phone. Nothing of the studio, the real map included, loads before an editor signs in.
- **The bot check** says how it goes in the studio's own strip. Cloudflare's box shows only when it wants a tap. `Turnstile` in `src/shared/ui/` can hand its problem to the page (`onProblem`); the contributor page doesn't ask, and is as it was.
- **A problem that is not about what was typed has its own line** (idea 22): no connection, too many tries, the bot check, a reset link that was refused. The fields turn red only for a refused email and password.
- **Changing and setting a password** say each wrong field under that field.
- **Over a drawing,** the sign-in says the drawing stays, or that the session ended, and a message says so again once signed in or cancelled.
- **The account button** is a person, violet while its menu is open. The menu gains Settings.
- **Settings** (`src/features/studio/settings/`): the account, how the map looks, what a new route begins with, the drawing's keys and the map's sources. A choice takes effect and is kept on this device as it is made. The map's look is one store with the map tools (`common/map-look.ts`); a new route's line and vehicle are `common/drawing-defaults.ts`.
- **Map data sources** is a panel over its button, with the satellite's or the hills' own source while that design shows.

How signing in, resetting and the editor check work is unchanged: the same requests, the same check tokens, the same answers whether or not an account exists.

## Choices Figma does not settle

- **Reload on the bot check tries the check again in place**, so nothing typed is lost.
- **A route's vehicle keeps its name in the form**, Jeepney. Figma's Settings says Jeep.
- **"New routes start with" is about a new route only.** Another direction, an edit, an area and a route begun from an OSM or old Para line begin as before.
- **A sign-out everywhere that failed is said in the question itself**, which stays open to try again. Figma draws a message over the map with Try again.
- **On a tablet the map's sources stand over their button,** as on a computer. Figma draws no tablet.
- **The handle on a phone's sheet is only drawn.** The ✕, Escape and Cancel close a sheet; it isn't dragged.
- **Keyboard shortcuts are left out on a phone,** as in Figma.

## Left out, for the owner

- **Sign out in the menu still signs out on every device**, as it always has, so it and Settings' row do the same thing. Only the row asks first. Whether the menu's should be this device alone is the owner's to say.
- **"No connection while checking the account"** (A3): today an editor whose check gets no answer is let in, and the database refuses what they may not write. The state Figma draws would change that rule.
- **A Sign in link on a reset link whose account is no longer signed in** (A5): it would have to sign another account out first. The line says to ask for a new link.
- **The street names on the front door's map** are the drawing's, not real places.
