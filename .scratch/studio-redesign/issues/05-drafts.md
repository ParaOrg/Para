# 05: Drafts, and two editors

Status: resolved

Figma: the page `2:216` (I, drafts and two editors) of `uycUbCF0hKb8ORnzUCIZlm`, with its other states.

## What changes

- **A Drafts list in the panel** (I1, new, `panels/drafts-panel.tsx`): Drafts · N opens it, and still moves the map to show them all. The editor's own come first, then the other editors', each by name with when it was last changed, and the other editor's name. One pressed is shown on the map and opened; Back returns to the list. It says so while it is read, when there are none, and when it can't be read, with Try again.
- **A draft's mark on the map** is a pill with its name (`maps/draft-mark.tsx`): a pencil on the editor's own, a lock on another's, violet while it is open. A route's line is dashed, darker while it is open.
- **Another editor's new route opens in a panel** (I2, `panels/held-draft-panel.tsx`), where it was a small sheet: who is changing it, its two ends, what it passes and its vehicle, all locked, and A and B on the map. Approve is there; Discard… can be pressed once the 7 days are up.
- **An old draft** (I4) says for how long: "Not changed for 9 days. You can discard it."
- **A new place's draft has one card on every screen** (I3, new, `panels/draft-place-card.tsx`): its kind, that it is not published, when it was changed, and Edit. A phone used to open the editor at once. Another editor's opens the same card, with Edit closed. Its box is dashed on the map.

What is written, and in which order, when a draft is kept, approved or discarded is unchanged. So are who holds a draft, the 7 days, and the question asked before another editor's draft is discarded.

## Choices Figma does not settle

- **I2 and I4 are one panel.** They differ only in whether the 7 days are up.
- **A route drafted on a published one keeps its own card,** with the lock over its buttons, as before. Only a new route has the panel, because it has no card.
- **Another editor's new place keeps Approve and Discard… in its card.** Figma draws only Close and Edit there, but it is the one place they can be pressed.
- **When it was changed is said in hours and days** ("1 day ago"), as everywhere in the studio, where Figma writes "yesterday".
- **A route's draft is called by its ends** in the list, on its mark and in its panel, with what it passes in the small line.

## Left out, for the owner

- **"Ana is changing it now"** (I2): the database keeps when a draft was last saved, not who has it open. The studio says when it was changed.

## Left over

- An editor's own new route still opens Edit route at once on a phone: it has no card there to read first.
- A draft that can't be read says so in a message, not in the panel.
- Marks close together cover each other when the map is far out; the open one stands on top.
