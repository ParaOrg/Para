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

Each folder holds four ranges: `0-255`, `256-511`, `8192-8447` and `8704-8959`, the Latin
letters, accents and punctuation Manila's names use. A style names each face in a pair with the
Noto Sans it replaces, such as `Livvic SemiBold,Noto Sans Bold`. The Worker answers a pair with
the whole range file of the first font it holds (`workers/tiles/src/assets.ts`), so any other
range comes from Noto Sans. Within these four ranges the answer is Livvic's file alone. That is
why each file has Noto Sans merged in: a character Livvic lacks is drawn from Noto Sans instead
of being left out. That covers most of Latin Extended-B and, in `8192-8447`, the special spaces and
joiners, the non-breaking hyphen, the rarer punctuation, the super- and subscripts and most
currency signs. Livvic comes first, so it draws every character it has.

## Where they come from

- **Livvic**: [google/fonts](https://github.com/google/fonts), `ofl/livvic/`, commit
  `0a520e357f471bf223278cc45359327eb235396f` (2026-12-02). Its Medium and SemiBold are byte for
  byte the app's own (`src/design-system/foundation/fonts/livvic/`); the italic is only here.
- **Noto Sans**: [notofonts/latin-greek-cyrillic](https://github.com/notofonts/latin-greek-cyrillic),
  release `NotoSans-v2.015`, `NotoSans/unhinted/ttf/NotoSans-{Regular,Bold,Italic}.ttf`.
- **The tool**: [font-maker](https://maplibre.org/font-maker/) (maplibre/font-maker), the page as
  deployed from commit `714ccaea67d384717890a3c2c27143dfdd4189b7` (2026-07-27). It runs in the
  browser and uploads nothing. It renders each codepoint from the first font in the stack that
  has it, at 24 px with a 3 px buffer, the same as OpenFreeMap's Noto Sans.

## The licence

Both typefaces are under the SIL Open Font License 1.1, and neither reserves a font name. Each
folder's `OFL.txt` carries both copyright notices and the licence, and goes to the bucket with
the files.

## Making them again

1. Download the three Livvic faces and the three Noto Sans faces above, at the same or a newer
   commit and release.
2. Open the font-maker page. For each folder, choose the Livvic face, then add its Noto Sans to
   the same font stack, after it. Wait for the conversion, then download the zip.
3. Copy the four ranges into the folder named in the table, keeping its `OFL.txt`.
4. Update the commits above. The next production run of `tiles.yml` uploads them.

A range is added the same way. Add it here only when the map's names need it, because every
range is a file each phone downloads.
