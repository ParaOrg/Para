# 01: One set of colours and parts

Status: resolved

Figma: the "Studio color" and "Studio layout" collections, and the Parts page (`2:205`), of `uycUbCF0hKb8ORnzUCIZlm`.

## What changes

- `para-colours.css`: the groups both redesigns share (surface, action, status, text, icon, border), under one name. `studio-colours.css`: what the studio alone has, the danger actions and the message borders.
- `src/app/studio/studio.css`: the studio's look over the parts it shares with the other two pages. It gives the names those parts already read the new colours, and restyles buttons, icon buttons, the switch, the tooltip, fields, checkboxes, radios and the map's floating buttons. Only the studio loads it, and every rule is held to `data-app="studio"`.
- The shared parts gain only the marks that sheet reads (`data-button`, `data-icon-button`, `data-size`, `data-field`).
- `src/features/studio/common/`: one file each for a status label, a chip, a menu, a one-of-several switch and an unlabelled field, and `BusyButton`, which turns a spinner while it works.
- Every studio panel reads the new names in place of raw neutral, amber, blue and red steps.
- Stories: `App/Studio/Look` and `Features/Studio/BusyButton`. The unit check reads the studio's own colours too.

## Choices Figma does not settle

- **Heights that would move a panel stay.** The drawing strip's tools stay 32 tall (Figma 40), a point's row 40 (44), a checkbox 16 (20), and the map switch keeps 8 beside its words (12), so the bar is as wide as before. Their steps (2 and 3) set them.
- **Buttons and fields take Figma's heights**, 40 and 44 on a computer, 44 and 48 on a phone and a tablet.
- **A tab not chosen is medium, and the chosen one too**, so a tab does not shift its neighbours. The violet line and the darker word say which it is.
- **A draft is amber everywhere.** Two cards had it in the red of a problem.
- **The field in a form with one message** (Change password) wears the field error's icon.
- **New, with its menu open,** is the pressed violet. Figma draws no open state.

## Left for later steps

- Icons Figma draws and this repo has not: the spinner is drawn here by hand; a message that went well, or that the connection is lost, has no icon yet.
- A secondary button on a grey panel (Use in a ride's row, Choose another on a signboard) stands out by its outline alone.
- Marks on the map keep their paint: the points and the trail, a chosen hotspot, an entrance's own focus ring. Those drawn with the brand's or the greys' names follow the studio's.
- The old names (`--content-primary` and the rest) are still what the shared parts read. Step 11 takes out what is left of the old look.
- The studio's sign-in card keeps its larger heading: step 2 draws it.

## Weight

The public page's JavaScript is as it was: the shared chunk is 79.9 of 80 kB, and MapLibre, React and the shared code are 419.8 of 420 kB. Its shared stylesheet loses 87 rules that only the studio used and gains 69.
