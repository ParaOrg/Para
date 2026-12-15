# Signboard lettering tool

Turns words into vector letter outlines from the Cubao Free and Quiapo Free fonts, sized to fit a
signboard's slots. The Figma agent can't use those font files directly, so the lettering is made
here and pasted into Figma as SVG paths.

## Workflow

1. Photo of a real signboard.
2. Read the words off the photo (see the rules below).
3. Build each board from the standard Signboard component in Figma (file
   `MGPQFPjemLbzjNqAI5Ny4D`, page "Pilot: Signboards from photos", frame `5168:4776`), lettered with
   these scripts.
4. The owner checks the spelling in Figma.
5. Export the board as SVG.
6. Upload it in the studio's signboard editor.

## Running it

Windows PowerShell only. Both scripts use `System.Drawing` (GDI+), which is not in PowerShell 7 on
macOS or Linux. Run them from the repo root with Windows PowerShell 5.1 (`powershell`):

```powershell
powershell -NoProfile -File scripts/signboards/letter.ps1 <spec.json> <out.json> <out.png>
powershell -NoProfile -File scripts/signboards/letter-stacked.ps1 <spec.json> <out.json> <out.png>
```

- `letter.ps1` letters boards of 1, 2 or 3 lines.
- `letter-stacked.ps1` letters the Stacked layout (one big word and two small lines beside it).
- Try them on `example-spec.json` and `example-spec-stacked.json` in this folder.
- Write the outputs outside the repo (a scratch folder). Each run writes a JSON file (one entry per
  lettering, with the SVG in its `svg` field) and a PNG preview sheet on black.

Fonts are read from `src/design-system/foundation/fonts/cubao/` (the three `.otf` files) and
`src/design-system/foundation/fonts/quiapo/quiapo-free.ttf`, relative to the script's own folder.
Both families are under the SIL Open Font License 1.1; the licence text sits beside each.

## Spec format: `letter.ps1`

```json
{
  "slots": { "<slot name>": { "w": 89.65, "h": 30 } },
  "letterings": [{ "id": "...", "slot": "...", "font": "cubao", "row": [ ... ] }]
}
```

- `slots`: the named frames a line is fitted into, `w` and `h` in the board's units.
- `letterings`: one entry per line of lettering.
  - `id`: a label, copied to the output and the preview.
  - `slot`: a name from `slots`.
  - `font`: `"cubao"` (default: picks Narrow, Regular or Wide, whichever needs the least stretch) or
    `"quiapo"` (Quiapo Free only).
  - `row`: a list of items placed left to right across the slot's width.
- A row item is a word or a stack.
  - Word: `{ "t": "EDSA", "c": "G" }`.
    - `t`: the text.
    - `c`: colour code (see Colours).
    - `hf` (optional): height as a fraction of the row's height, for a smaller word such as `0.55`.
    - `va` (optional): where a shorter word sits, `"center"` or `"bottom"`. The default is the top.
    - `join` (optional): `true` to set the word close to the one before it (a small gap, for example
      the "TH" after "5"). Otherwise a word gap is used.
  - Stack: `{ "stack": [ [row], [row] ] }`. Two or more small rows set one above the other and
    sharing the row's height, 0.10 of it between them. The stack is as wide as its widest row.

## Spec format: `letter-stacked.ps1`

```json
{ "stacked": [{ "id": "...", "font": "cubao", "big": [ ... ], "l1": [ ... ], "l2": [ ... ] }] }
```

- `id`: a label. The output has three entries per board, `<id> Big`, `<id> L1` and `<id> L2`.
- `font`: as above.
- `big`: the big word's row, `l1` and `l2`: the two small lines' rows. Rows hold word items (`t`, `c`,
  `hf`, `va`, `join`) but no stacks.

## Board geometry

The board is 97.65 x 40. Lettering sits in slots 4 in from each side, so 89.65 wide.

| Layout  | Slots (height)                         |
| ------- | -------------------------------------- |
| 1 line  | 30                                     |
| 2 lines | 17 + 12                                |
| 3 lines | 13 + 9 + 9                             |
| Stacked | see below                              |

Stacked: the big word is 30 tall on the left, then a 3 gap, then a column of two lines, each 13.5
tall with 3 between them. The big word and the column are stretched horizontally by one shared
factor so that big + 3 + column = 89.65, and each small line then fills the column's width.

In both scripts the horizontal stretch is kept between 0.55x and 1.8x. Past that the line keeps the
limit and is centred (made shorter, or narrower) instead of distorted further.

## Colours

Board: black `#12110F` or cream. Letters, by code in a spec:

| Code | Colour      | Hex       |
| ---- | ----------- | --------- |
| Y    | yellow      | `#E5E500` |
| G    | green       | `#70E500` |
| O    | orange      | `#FFA601` |
| M    | red         | `#AC0003` |
| R    | orange/8    | `#FF6900` |
| N    | pink/8      | `#F6339A` |
| K    | black       | `#000000` |
| P    | placeholder | `#9A9A9A` |

These live in Figma as the "Signboard (pilot)" variables (neutral/2, yellow, green, orange, red,
orange/8, pink/8). The hex codes in the scripts are the values to match; after pasting, check each fill against the
variable. `R` is the primitive orange/8 and `N` is pink/8 (the board colour `signboard/letter/pink` aliases it). `N` exists in
`letter-stacked.ps1` only.

## Rules

- Cubao is the default. The script picks Narrow, Regular or Wide for each line by the least stretch.
- Quiapo only for narrow brush-painted lines on a photo (`"font": "quiapo"`).
- Keep each word's colour as it is in the photo.
- Letters always come from the fonts, never from image generation, which misspells place names.
- Image generation is allowed only to straighten or de-glare a copy of a photo, to make it readable.
- When a word can't be read, ask for another photo. Don't guess.
