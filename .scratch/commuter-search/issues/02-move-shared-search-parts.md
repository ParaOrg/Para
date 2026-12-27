# 02: Move the studio search's shared parts down to `routes/search`

Status: built by the pull request for branch claude/commuter-search-02-shared-parts
Builder: Sonnet (a move with no behaviour change)
Type: task (refactor)
Blocked by: none

## Why

The Figma reuses parts of the studio's search: its result row, group header, key hints and placeholder icons. The commuter also needs its bold match and its recents' storage. The public page may not import `features/studio` (`.claude/CLAUDE.md`, Import rules), and copying is not allowed. The studio already imports `routes`, so these parts move down to `routes/search/` and both searches import them from there. This is a refactor of its own, so no behaviour change rides along.

## What to build

Move these whole files with `git mv`, kebab-case kept, imports updated, nothing else changed:

| From `features/studio/maps/` | To `features/routes/search/` | What it is |
| --- | --- | --- |
| `search-match.ts` | `name-parts.ts` | `nameParts`: the typed letters cut out of a name to bold |
| `search-result-row.tsx` | `search-result-row.tsx` | the row: icon, name with bold, detail line |
| `search-type-icon.tsx`, `search-icons.tsx` | same names | the 24 icons a row leads with |
| `search-key-hints.tsx`, `search-keycap.tsx` | same names | the key hints at the bottom of a wide search |

Extract these parts out of files that stay, into new files (not a `git mv`: their files keep the rest):

| From `features/studio/maps/` | Into `features/routes/search/` | What it is |
| --- | --- | --- |
| `recent-searches.ts`: read, write, put first and take out a list, given its key, its Zod schema and its size | `kept-list.ts` | a short list kept in `localStorage`, validated as it is read |
| `search-row-facts.ts`: the `SearchIconKind` schema and type, and the `SearchRowFacts` interface | `search-row-facts-type.ts` | what a row shows, which the moved row and icon read |

**Stays in the studio:**
- its recent search's own schema and per-editor key;
- `search-row-facts.ts`'s function `searchRowFacts` (it knows the pasted spot), now importing its types from `search-row-facts-type.ts`;
- `search-groups.ts`, the scope chips, the store search;
- `studio-search-results.tsx`: its group header is the one the Figma names `SearchGroupHeader`. Move it out into `routes/search/search-group-header.tsx` only if it can be lifted with no change to its markup.

**What the moved row reads:** `SearchResultRow` imports the type `SearchRowFacts`, and `SearchTypeIcon` the type `SearchIconKind`, both from `search-row-facts.ts`, which stays in the studio. Both types move into `search-row-facts-type.ts` (above), and the moved files and `search-row-facts.ts` import them from there, so nothing in `routes` imports the studio.

**Stories:** stories of moved components move with them, titled `Features/Routes/Search/…`.

**Unit checks:** the checks that import the moved files point at the new paths (`tests/unit/studio-recent-searches-test.mjs`, `studio-search-groups-test.mjs`). Add `tests/unit/name-parts-test.mjs` only if `nameParts` has no check of its own today.

## Acceptance checks

- The studio's search behaves and looks the same: its stories render as before (Storybook on CI), and `tests/unit/studio-*-test.mjs` pass.
- `routes/search/` imports nothing from `features/studio` (ESLint's `import-x/no-restricted-paths` proves it).
- The build's guards pass (CI). Files under `routes/search/` are already out of `shared` (`vite.config.ts`'s exclusion regex), so the public page's opening weight is unchanged: say both numbers in the PR.
- `npm run check` (CI); no file over 150 lines.

## Files likely touched

The files in the table, `features/studio/maps/recent-searches.ts`, `use-recent-searches.ts`, `studio-search-results.tsx`, `studio-search-recents.tsx`, `search-row-facts.ts`, `studio-search.stories.tsx`, and the two unit checks.
