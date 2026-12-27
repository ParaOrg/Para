# 07: Contributors

Status: resolved

Figma: the page `2:217` (J, Contributors) of `uycUbCF0hKb8ORnzUCIZlm`, with its other states. It closes tickets 04 and 06 of `../../studio-drawing-screen/issues/`.

## What changes

- **One floating panel** (J1, J3, J5): the list, a recording and Take a part are the same panel over the map's left on a computer and a tablet, folded away by its tab, and a sheet along the map's foot on a phone.
- **The list** (J1, J2): Waiting, Used and All are tabs with their counts. The period and the ride are pills, each with its menu; on a phone they open one sheet, Filters. **Under All a row says Waiting or Used** in a pill; the other two views have said it already.
- **A recording** (J3): its time, length and stops flagged as three numbers, its walking and riding as a bar, its walks and rides, its flags and hintos, and **Use this line** and **Take a part** held at the panel's foot, with the length on the button. They stand there, off, while it is read and once it may not be used.
- **The strip** (J4): discs on one line, S and E at its ends, with the walks blue, the rides green and the time without a signal dotted red.
- **Taking a part** (J5): what is left out is gray on the map and on the strip.
- **A flagged stop or a hinto** (J6): its card stands at its pin; on a phone the sheet itself becomes the place, with a way back.
- **Cut, withdrawn, unreadable, hidden, out of date** (J7, J9) are each a note in the panel, with what can be done about it.
- **Hide, Block and Delete** (J8) ask in the studio's own dialog. What they write, and when, is unchanged.
- **On the map** (J11): a card at the map's top right, folded on a tablet, a button and a sheet on a phone.
- **A route started from a recording** (J10, ticket 04): its ride becomes the Vehicle, said to come from the recording and free to change. Its flagged stops and hintos stand beside the line, **to look at only**. A card in the form says what came along and what was left behind.
- **Three small leftovers** (ticket 06): a recording refused for a reason nobody gave says "No longer available", not "Withdrawn"; a list that cannot be read leaves the last one read in its place and says what it leaves out; and the check whether a recording may still be used gives up after 15 seconds.

A recording's place still leaves the map at once on any no. A withdrawal takes the marks beside a line off too: they are read live from the recording, and kept nowhere. They are not in the drawing kept for a reload, the draft, the publish or what a point snaps to (`tests/unit/contribution-start-test.mjs`).

## Choices Figma does not settle

- **The rides' modes**: Jeep, E-Jeep, UV Express, Bus and Tricycle have one each. A train and a ferry fill nothing in, for their lines come from an import with their stations. Then the mode is the one in Settings, as for any new route, and the line under it asks for the one the editor knows.
- **After a reload** a drawing remembers that it came from a recording, as before, but not its ride, its names or its marks, which were kept in memory only.
- **A recording of several rides** has a Use on each ride and no Use this line: a route is one ride.
- **The card "From the recording"** stands in both steps of the route form, which Figma draws as one.
- **A hintuan drawn from a hinto** keeps its small card over the map: Figma draws none.
- **A phone's sheet** has the route form's own handle, and never closes by a pull: there is nothing behind the list to go back to.
- **A walk on the map stays dashed** with feet along it, as the public map draws walking. On the strip it is solid, as Figma has it.
- **A row under All leaves the phone's code out**, for the room its pill takes, as Figma does. The recording itself says it.
- **A hidden recording's pill says Hidden** in every view.
- **The card On the map stays** while a recording is open.

## Left out, for the owner

- **"Choose one" as the mode** when a recording does not say its ride: left out at first, built after the owner's yes (2026-12-27). Nothing is saved until a vehicle is chosen, also after a reload, when the recording's ride is no longer known.
- **A round R for Routes on the map**: the studio's own route sign stands there.

## Left for later steps

- A place's name on the map is under its pin, where Figma has it above.
- The arrows along a recording are the map's own, larger than Figma's.
