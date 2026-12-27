# 04: A route's details, and saving

Status: resolved

Figma: the page `2:212` (E, details, saving and publishing) of `uycUbCF0hKb8ORnzUCIZlm`, with its other states.

## What changes

- **The details are the second step of one form** (E1, `panels/route-details-step.tsx`). They float over the map's left like the line's own step, and on a phone they are a card over the top and a sheet at the foot, so the map is never covered. Going back to the line keeps what was picked and typed.
- **An end is chosen by its place** (E2, new, `panels/end-chooser.tsx`): a search, and the places closest to that end of the line first, each with how far it is; searched for farther off, with how many routes use it. An end the studio guessed says that it did, until it is chosen. A new place is made from the same list, where the line ends.
- **Why a save waits stands over the saves** (E3, new, `panels/save-footer.tsx`) for as long as it does, and names the field; the field says the whole reason. It used to be said after a press. An ikot left open has the way back to close it.
- **What a step did says whether commuters see it** (E4, new): "Saved as a draft. Commuters see it after you approve it."
- **Leaving** (E5) says what would be lost: "4 points and 2.6 km, not saved yet."
- **The questions before a big step** (E6) are one card on every screen, in the middle. Discard and Delete are red. Unpublish and Take down are violet, because they can be put back.
- **A draft another editor published past** (E7, new, `panels/published-line.tsx`): the line published now is on the map beside the draft's, each named where they are farthest apart. The foot has only Discard my draft and Keep my draft until one is chosen.
- **No answer from Para** (E8, new, `panels/save-note.tsx`): Try again and Check the map sit in the message.
- **The last stop guide** (E9) keeps its steps in the new look.

What is written, and in which order, when a route or a hotspot is saved, drafted, published, kept, discarded, unpublished or deleted is unchanged. So are every refusal, what is only warned about, and what is remembered before a publish is sent.

## What the two buttons do

- **Try again** presses the same save again: the form's own submit, with its own checks. It writes nothing of its own.
- **Check the map** reads the map's routes again, as the studio did by itself after a publish with no answer, and says so. It writes nothing. While a publish has no answer, a second Publish is still stopped by the same check as before (`panels/use-lost-publish.ts`).

## Choices Figma does not settle

- **Approve on a stored draft stays open while the form is refused.** Such a draft goes as it is stored, and the database alone judges it, as before. Save as draft waits.
- **Origin comes first on a return trip too,** and both ends are locked there, being the route's.
- **Opening the published line's comparison** happens when Approve is refused, not before: nothing tells the studio sooner without asking the database on a timer.
- **Two lines that run together all the way** get no names on the map, and a screen reader is told so. A published line that can't be read says so, with Try again; the draft can be kept or discarded all the same.
- **Focus starts on Cancel** in every question that takes something from the map, and on Save as draft in the leaving one.
- **Unpublish is offered on a phone too.** It was missing there.
- **The editor's own draft keeps Discard** beside Save as draft and Approve. Figma draws the two.
- **An end guessed from far off gets the focus** when the details open.
- **A question about a direction names its bound** ("northbound"), as the panels do, where Figma writes "to Kalayaan".

## Left out, for the owner

- **The ⋮ beside a saved route's name** (E1): Figma does not draw what is in it.
- **"Open it again"** in a phone's conflict (E7): the message says to close and open it, as before. A button would have to drop what is on the screen without asking.
- **A new place's form** still asks for a ground name and a stop name, where Figma asks for one name: they are two things, and the second is what joins boxes into a place.

## Left over

- The box of the place chosen does not light on the map.
- The vehicle is the browser's own list, dressed as Figma's.
