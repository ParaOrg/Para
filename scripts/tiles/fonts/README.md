# Para's own map fonts

The glyph files for the map's names in Livvic, the app's own typeface: SemiBold for cities,
districts and barangays, Medium for roads, streets, places and hotspots, Medium Italic for the
small italic names (Figma, "Proposal: Map font — Livvic or Noto Sans"). OpenFreeMap holds no
Livvic, so these are made once and kept here. `fetch-assets.mjs` copies each folder into the
assets beside OpenFreeMap's Noto Sans, and a production run of `tiles.yml` syncs them to the
bucket, where the tiles Worker serves them at `/assets/fonts/<font>/<range>.pbf`.

| Folder | Livvic face | Its fallback, merged in |
| --- | --- | --- |
| `Livvic Medium/` | `Livvic-Medium.ttf` | Noto Sans Regular |
| `Livvic SemiBold/` | `Livvic-SemiBold.ttf` | Noto Sans Bold |
| `Livvic Medium Italic/` | `Livvic-MediumItalic.ttf` | Noto Sans Italic |

## Which characters come from where

A style names each face in a pair with the Noto Sans it replaces, such as
`Livvic SemiBold,Noto Sans Bold`. The Worker answers a pair with the whole range file of the
first font it holds (`workers/tiles/src/assets.ts`):

- **`0-255`, `256-511`, `8192-8447`** (Latin, its accents and extensions, punctuation, the peso
  sign): the files here. Each character Livvic has is drawn in Livvic. Each one it lacks is drawn
  from the plain Noto Sans merged in after it, if that has it, and otherwise **not at all**.
- **Every other range**: OpenFreeMap's "Noto Sans …" files, which are not plain Noto Sans but a
  composite of about twenty Noto families (Arabic, Thai, Devanagari and the rest).

So in these three ranges the map draws only what Livvic and plain Noto Sans hold between them.
Against OpenFreeMap's composite, that loses two characters, both in `8192-8447`: U+20DD and
U+20DE, the combining enclosing circle and square. No name in Para's own data (`public/data`)
used them when these were made; the OpenStreetMap names in the tiles were not checked.

`8704-8959` (mathematical operators) is deliberately not here. Overture's place names use its
minus sign (U+2212), but Livvic and plain Noto Sans hold only 15 of the range's characters, and
the composite holds 76. Leaving the range to Noto Sans keeps the other 61 (∩, ≡, ⊂, ∴ …) instead
of losing them for the sake of a Livvic minus sign. Add a range here only after comparing it
with the composite the same way, because every character the composite has and the files lack
is a character the map stops drawing.

## Where they come from

- **Livvic**: [google/fonts](https://github.com/google/fonts), `ofl/livvic/`, commit
  `0a520e357f471bf223278cc45359327eb235396f` (2026-12-02): `Livvic-Medium.ttf`,
  `Livvic-SemiBold.ttf` and `Livvic-MediumItalic.ttf`. The first two are byte for byte the app's
  own (`src/design-system/foundation/fonts/livvic/`); the italic is only here.
- **Noto Sans**: [notofonts/latin-greek-cyrillic](https://github.com/notofonts/latin-greek-cyrillic),
  release `NotoSans-v2.015`, its asset `NotoSans-v2.015.zip`, from which
  `NotoSans/unhinted/ttf/NotoSans-{Regular,Bold,Italic}.ttf`.
- **The tool**: [font-maker](https://maplibre.org/font-maker/) (maplibre/font-maker), its live
  page, then deployed from commit `714ccaea67d384717890a3c2c27143dfdd4189b7` (2026-07-27). It
  draws each character from the first face of the stack that has it, at 24 px with a 3 px
  buffer, like OpenFreeMap's Noto Sans.

## The licence

Both typefaces are under the SIL Open Font License 1.1, and neither reserves a font name. Each
folder's `OFL.txt` carries both copyright notices and the licence, and goes to the bucket with
the files.

## Making them again

1. Put the six TTFs above in one folder.
2. Run `node scripts/tiles/make-own-fonts.mjs <that folder>`. It opens the font-maker page in a
   headless Chromium (Playwright), gives the page's own worker each stack's two faces, Livvic
   first, the way the page's UI does, and writes the three ranges into each folder here. The page
   converts in the browser and uploads nothing.
3. Update the commits above. The next production run of `tiles.yml` uploads the files.

The script uses the live page, which moves on as font-maker is deployed, so a later run may not
give the same bytes even from the same fonts. Note the page's commit when you run it. To compare
a range with OpenFreeMap's composite, decode both files' glyph ids: the protobuf is
`glyphs { stacks { name, range, glyphs { id, … } } }`.
