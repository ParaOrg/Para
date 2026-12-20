# The studio in its own private repository

Status: needs-triage

Written 2026-12-20 from the owner's decision that day: the studio's code moves to a new private repository (working name `ParaOrg/para-studio`). `ParaOrg/Para` stays public and MIT, with the public map, the contributor page and app, and the shared core. This is a plan only. No repository is created, no setting changed, no code moved.

It replaces `.scratch/studio-private/README.md` (2026-12-18). That plan's facts on what is public still hold. This one corrects its CI-minutes figure, which is now about ten times higher, and its host, which is now `para.ph`. It also recommends a different way to share the core.

## In short (for the owner)

**What happens.** The studio's code (about 46,000 lines in 544 files) moves into a private repository. Everything else stays public: the public map, the contributor page and app, the map's rules and drawing (`routes`), the shared parts, the design system and the database. The studio keeps its address, `para.ph/studio/`, behind the same Cloudflare Access login. Editors notice nothing.

**What it does not do.** Everything already pushed stays public: the studio's code up to the move, and its whole history. Only new studio work becomes private. This is not about security: Access and the database's row security protect the studio, as they do today.

**Recommendation.** The private repository keeps a **read-only copy of the public core**, refreshed by a bot pull request at least once a day (option C below). The studio gets **its own Cloudflare Worker**, `para-studio`, serving only `para.ph/studio/*`. The public `para` Worker keeps serving everything else. The **database stays in the public repository.**

**What it costs.**
- About **4–6 working days** of sessions, in 9 steps. The studio keeps working through every step, and every step can be undone.
- **GitHub Actions minutes**, the one real running cost. A public repository's minutes are free. A private one on the org's Free plan gets about 2,000 minutes a month. Last week the studio's pull requests would have used about 6,000 minutes a *week* on today's CI habits. The plan cuts that by running the studio's browser suites once per pull request instead of on every push, but expect to pay. Budget about $10–30 a month, and set a spending cap.
- **A change that needs both repositories takes two pull requests.** The core change lands in public first, then the studio uses it after the next copy refresh, often the same day.

**Decisions for you**, each with my recommendation:

| # | Decision | Recommended answer |
| --- | --- | --- |
| 1 | How the private repository gets the public core | **C: a read-only copy, refreshed by a bot pull request** (comparison below) |
| 2 | The studio's address | **Keep `para.ph/studio/`**, served by its own Worker `para-studio` through a more specific Cloudflare route. Not `studio.para.ph`. |
| 3 | GitHub plan for the org | **Stay on Free for now, with a payment method and a spending budget** (for example $30 a month). Move to Team ($4 a member a month) only if you want GitHub to *enforce* "CI must pass before merge" on the private repository. Free cannot enforce that there. |
| 4 | Where the database lives | **Public repository** (migrations, types, the database CI) |
| 5 | Studio history | **Start the private repository fresh**, with one import commit that names the public commit it came from. The old history stays readable in the public repository. |
| 6 | Remove the studio from the public repository's newest code | **Yes**, a week after the new Worker has served the studio without trouble. Never rewrite the public history. |
| 7 | Branches in the private repository | **`main` only.** Pull requests merge into `main`, and `main` deploys. No `staging` and no release pull request. The studio's only users are editors, and a bad deploy is undone with one rollback. |
| 8 | When to cut over | **Right after a release**, with no studio pull request open |

**What you do yourself** (each step below says when): create the private repository, add two secrets, turn on Access for the new Worker's previews, add one Cloudflare route, and set a budget in GitHub billing.

---

## 1. What is studio-only and what is shared

Every count here is from `origin/staging` at `cc11f1c5` (2026-12-20).

### Moves to the private repository

| What | Where | Count |
| --- | --- | --- |
| The editor | `src/features/studio/` (auth 31, contributors 38, data 65, drawing 76, maps 72, old-para-routes 19, osm-routes 75, panels 140, public-view 5, `index.ts`) | 522 files |
| Its shell | `src/app/studio/` | 22 files |
| Together | | 544 files (469 code, 75 stories), 45,918 lines |
| Its page | `studio/index.html` | 1 |
| Browser suites that are the studio's own | the drawing suites: `group-test`, `regression-gestures`, `hotspot-test`, `snap-test`, `extend-test`, `studio-phone-test`. The editor's: `save-test`, `save-ikot-test`, `save-edit-test`, `save-drafts-test`, `studio-scale-test`, `studio-contributors-test`, `studio-public-view-test`, `studio-two-editors-test`, `studio-osm-start-test`, `studio-old-para-start-test`, `turnstile-test`. The database's: `review-test`, `review-publication-test` | 19 of 97 files in `tests/e2e/` |
| Their helpers | `tests/e2e/lib/save-studio.mjs`, `studio-session.mjs`, `fake-studio-db.mjs`, `lib/studio.mjs` | 4 |
| Unit checks that import the studio | `git grep -l "features/studio\|app/studio" -- tests/unit` | 100 of 366 files |
| Database checks built on the studio's code | `supabase/verify/studio-drafts.mjs`, `unpublished-drafts.mjs` (they import `studio/data/route-draft-state.ts`, `route-draft-edits.ts`, `hotspot-draft-state.ts`, `hotspot-to-edit.ts`, `hintuan-links.ts`) | 2 |
| CI jobs | `ci.yml`'s `studio-suite` (7 jobs), `drawing` (2), `studio`; `database.yml`'s `review` job | |
| New studio specs | `.scratch/` folders for future studio work. The 12 existing ones (`studio-maps`, `sidebar-approve`, `osm-routes-page`, …) are public already, so they stay where they are. | |

### Stays public, but is used by the studio (the "core")

What the studio imports from outside itself: 711 imports of 123 distinct modules.

| Folder | Imports |
| --- | --- |
| `features/routes/model` | 232 |
| `shared/utils` | 161 |
| `features/routes/map` | 82 |
| `design-system/primitives` | 70 |
| `features/routes/search` | 55 |
| `shared/ui` | 24 |
| `shared/lib` | 19 |
| `features/routes/cards` | 15 |
| `features/routes/geo` | 13 |
| `design-system/foundation` | 8 |
| `shared/types` (`database.types.ts`) | 5 |
| `shared/hooks` | 5 |
| `features/routes/published` | 4 |
| `features/locator` (from `app/studio/workshop*.tsx`) | 2 |
| `shared/config` | 1 |

The private build also needs, from the public repository: `src/styles/`, `CONTEXT.md` (the glossary check), `scripts/node/` (the TS resolve hook, the Vite plugins), `scripts/checks/` (the formatter, long files, glossary), `tests/e2e/lib/` (harness, stand-ins, looks, big-map), `.github/actions/prepare-browser-suite/`, `supabase/migrations` + `supabase/verify/run.sh` (for the review suite), and the published files under `public/data/` the suites read.

### Public code that reaches into the studio today (must be untangled first)

Real imports from outside the studio into it:

- `scripts/import/station-box.mjs` imports `MAX_CENTRED_M` from `studio/drawing/tap-point.ts`.
- `scripts/relink/relink.mjs` imports `hintuanLinksFor` from `studio/data/hintuan-links.ts`.
- `supabase/verify/studio-drafts.mjs` and `unpublished-drafts.mjs` (above).

Places that name the studio by path, which lose their studio side at the cut:

- `vite.config.ts` (the `studio` entry)
- `scripts/node/vite-plugins/chunk-modules.ts`
- `scripts/checks/build/modules.mjs` and `packages.mjs` (their studio-side positive controls)
- `eslint.config.js` (about 12 rules naming `features/studio` / `app/studio`; `features/studio/data/env.ts` as an env reader)
- `ci.yml` (the `changes` job's studio scope and the studio jobs), `database.yml` (paths)
- `areas.json`, `scripts/checks/long-files-baseline.json`, `tests/unit/architecture-test.mjs`
- `public/_headers` (`/studio/*`), `workers/site/src/coming-soon.ts` (`STUDIO_PAGE`, `STUDIO_HOSTS`)
- `README.md`, `.claude/CLAUDE.md`, `docs/operations.md`, `workers/site/README.md`

Browser suites that stay public but touch `/studio/` today: `gate-test` (opens the studio's sign-in door), `pwa-test`, `retire-pwa-test`, `contribute-offline-test`, `map-pins-test`, and `contributions-preview-test`, whose editor half reads uploads in the studio's Contributors list. Each one keeps its public checks and loses, or moves, its studio part.

Mentions in comments only, nothing to do: `routes/map/basemap.ts`, `terrain.ts`, `wheel-navigation.ts`, `map-style.stories.tsx`, `shared/ui/bottom-sheet.tsx`, `scripts/osm-routes/`, `scripts/old-para-routes/`.

### Data and scripts that serve only the studio but stay public

`scripts/osm-routes/` and `scripts/old-para-routes/` write `public/data/osm-routes/` (1,023 files) and `public/data/old-para-routes/` (903 files). Only the studio reads them. They are built from OpenStreetMap and from the old Para app's public routes, and they are served openly at `para.ph/data/` either way. Keep them public: the studio reads them from the same origin.

### Docs

None of the 16 ADRs is studio-only. They are domain rules that the public map and the data checks share (0009, 0012, 0013, 0015 among them), so all of them stay public. Add ADR 0017, "The studio lives in a private repository". `CONTEXT.md` stays public (shared words), and the private repository reads the copy.

## 2. How the private repository uses the shared core

The studio imports the core by the `@/` alias (`@/features/routes/model/...`, `@/shared/utils/...`), and the core's own files import each other the same way. Every option keeps those imports as they are, with no rewrite of 711 imports, by pointing the alias at two places:

```ts
// the private repository's vite.config.ts / tsconfig paths / ts-resolve hook (sketch)
alias: [
  { find: /^@\/(app|features)\/studio/, replacement: './src/$1/studio' }, // the studio, private
  { find: /^@\//, replacement: './core/src/' },                           // the public core
],
```

### The options

**(a) A git submodule** of `ParaOrg/Para` at `core/`, pinned to a commit.

- Day to day: every checkout and every worktree needs `git submodule update --init`. That clones the public repository with its 5,900 data files, and a session that forgets gets a confusing "module not found". `git grep` and the editor's search skip the submodule by default. On Windows with worktrees and node_modules junctions (how sessions work here), that adds steps to every session.
- CI: `actions/checkout` with `submodules: true`. Fine.
- Keeping in step: moving the pin is a one-line commit, so the diff hides what changed in the core.
- Breaking changes: found when the pin moves, as in (c).

**(b) An npm package** (`@para/core`) published from the public repository, on GitHub Packages or npm.

- Day to day: every core change needs a version, a publish and an upgrade before the studio sees it. GitHub Packages asks for a token to install even a public package, which means a secret on every machine and in CI.
- The core uses `@/` internally and is read as source by Node (CLAUDE.md, Import rules: `routes` has no `index.ts` on purpose). So it would need a build step, or the consumer would need an alias into `node_modules`. That is a new kind of code to keep working.
- Breaking changes: semver helps on paper, but with one consumer it is ceremony.
- **Not recommended.**

**(c) A read-only copy, synced by a workflow** (recommended).

- `core/` in the private repository holds the listed public folders (§1) exactly as they are at one public commit, written in `core.lock`. A workflow in the private repository, `core-sync.yml` (daily and on demand), copies them from the public `staging` head and opens "Core: sync to `<sha>`". A unit check fails any pull request where `core/` differs from the public files at `core.lock`'s commit, so nobody, session or person, edits the copy by hand.
- Day to day: plain files. Worktrees, `git grep`, typecheck and the editor's search work with no extra step, and it is small (no `public/data/`; CI fetches the data the suites need from the public repository at the same commit).
- Keeping in step: the sync pull request's diff *is* the list of core changes, readable in review.
- Breaking changes: when a sync breaks the studio, the same sync pull request fixes the studio. The private repository's own code may change in it; `core/` may not.
- Cost: `core/` doubles a few hundred files of history in the private repository. That is harmless.
- One catch: a pull request made with the workflow's own `GITHUB_TOKEN` starts no CI (`memory: bot PRs need a reopen`). The workflow starts CI itself with `gh workflow run`, as `back-merge.yml` already does. No extra secret is needed.

**(d) The private repository as the superset.** It holds everything, and the public repository is a filtered mirror pushed out of it.

- Day to day: every change, public map included, is made in the private repository, so all of CI runs on paid minutes. Today that is about 136 job-minutes per full run and about 870 runs a week, many times the plan.
- Public contributors could no longer open pull requests where the code lives, which goes against an open map.
- The mirror push is a script that can leak studio files if its filter has a bug.
- **Not recommended.**

### The rules after the split

- The public repository never mentions the studio's code. Its lint and build guards lose the studio side, and a new guard proves `dist/` has no `studio/` page.
- The private repository imports the core only through the routes concern folders, `shared/`, `design-system/` and `locator`'s `index.ts`, the same ESLint rules as today.
- A change the studio needs in the core is a public pull request first. The studio uses it after the next sync, and a sync can be started by hand right after the merge. Because the public repository cannot see what the studio uses, public sessions keep an old export one sync longer when they rename it (a one-line re-export), so a sync never meets a break it did not expect.
- Dependencies: the private `package.json` pins the same versions as the public one for every package the core uses (React, MapLibre, Zod, Tailwind, TanStack Query, Supabase). The sync pull request updates them, and a unit check compares them.

### Cloudflare

Today one Worker, `para`, serves `para.ph/*` through a Workers route on the zone (`docs/operations.md`). `/studio/*` is guarded by an Access application, and `coming-soon.ts` serves the editor only on `STUDIO_HOSTS` (`para.ph`, `www.para-commute.org`).

**Recommended: `para-studio` on the route `para.ph/studio*`.** Cloudflare sends a request to the most specific route, so `/studio/...` goes to `para-studio` and everything else to `para`.

- The studio builds with Vite `base: '/studio/'`, so its page *and its scripts* live under `/studio/`. That fixes the old plan's leak: today the studio's chunks sit in `/assets/`, outside Access.
- The origin stays `para.ph`. So these stay exactly as they are:
  - the Access application
  - Supabase's redirect URLs (password recovery's `${origin}/studio/`)
  - Turnstile's hostname
  - the tiles Worker's CORS list (`workers/tiles/wrangler.jsonc`)
  - the studio's `/data/...` reads (the published map, `osm-routes/`, `old-para-routes/`, areas, which the `para` Worker serves)
  - the Public map panel's frame of `/?studio-public=1`
- **Previews** of `para-studio` (`<branch>-para-studio.para-ph-info.workers.dev`) have no `/data/`. Their Worker forwards every path outside `/studio/` to the staging site (`staging-para.para-ph-info.workers.dev`), so the Public map panel shows the map there, as on staging today. Access on Preview URLs must be on before the first preview: a preview runs unreviewed code against the live database.
- `www.para-commute.org/studio*`: the old address's Worker already sends pages to `para.ph` (`old-address.ts`), which covers `/studio/`. `STUDIO_HOSTS` and its rule leave `coming-soon.ts`. The `para` Worker answers any `/studio/*` that still reaches it (its own workers.dev address, a preview) with a redirect to `https://para.ph/studio/`.
- **Rollback at any time:** delete the route, and `para` serves `/studio/` again. That works for as long as the public repository still holds the studio, which is why step 7 waits a week.

Rejected: **`studio.para.ph`** on its own host. It is clean to describe, but it changes:
- the origin, so editors sign in again and drafts saved in `localStorage` stay behind on the old origin
- Supabase's redirect URLs and Turnstile's hostnames
- the tiles' CORS list
- cross-origin `/data/` reads, which need CORS on `para`
- the Public map panel's frame, which needs a `frame-ancestors` change

None of that is needed if the studio keeps its address.

## 3. The database

**The public repository owns it:** `supabase/migrations`, `supabase/apply`, `supabase/verify` (but the two studio-code checks above), `src/shared/types/database.types.ts`, and `database.yml`'s `verify` and `contributions` jobs.

Why:
- Three public things depend on the schema: the contributor page (`features/contribute/api/`), the nightly publish (`scripts/publish/read-database.mjs`) and the report Worker (`workers/site/src/report.ts`). A schema that lived in the private repository would leave the public repository unable to test its own database calls.
- The row security policies *are* the studio's protection, and they are safer reviewed in the open. They are already public anyway.
- The database CI costs nothing on public minutes (about 13 minutes a run).

What moves: `database.yml`'s `review` job (`review-test`, `review-publication-test`) and `studio-drafts.mjs` / `unpublished-drafts.mjs`. They run in the private repository on a throwaway Postgres, building the migrations from `core/supabase/`. They run on pull requests that touch `src/features/studio/data/` or the copied migrations, not nightly, to save minutes.

The price: a migration for a new studio feature is public before the feature is. It shows a new table or column. Accept it (decision 4), or keep studio-only schema in a private migrations folder applied after the public ones. I don't recommend that: two ledgers on one database is how a migration gets skipped.

Rule for sessions: a studio change that needs the database is three pull requests, in order: the migration (public), the sync (private, automatic), then the studio (private).

## 4. Secrets, CI and GitHub's plan

**The org (`gh api orgs/ParaOrg`, 2026-12-20):** Free plan, 3 public and 3 private repositories.

**Secrets the private repository needs:**

| Secret | For | Notes |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | the deploy workflow | A new token from the "Edit Cloudflare Workers" template for the Para account. Better a token of its own than a copy of the public one, so either can be revoked alone. |
| `CLOUDFLARE_ACCOUNT_ID` | the deploy workflow | Same id as the public one |

Not needed there:
- no Supabase secret: the suites use stand-ins, and the review suite uses a throwaway Postgres
- no `PUBLISH_DEPLOY_KEY`, R2 or backup secrets: the publish and the backup stay public
- no `PARAPO_KEY_PASSPHRASE`: the app stays public
- no token to read the public repository, since it is public

**Workflows in the private repository:**
- `ci.yml`: lint, typecheck, build with the studio's build guards, unit checks, Storybook, and the 19 browser suites
- `deploy.yml`: `wrangler preview` per pull request, `wrangler deploy` on `main`
- `core-sync.yml`
- `database.yml`: the `review` job
- no `codeql.yml`: code scanning on a private repository needs paid GitHub Advanced Security

**Actions minutes.** Facts from `docs.github.com` (billing for GitHub Actions, read 2026-12-20):
- Public repositories' standard runners are free.
- Free for organizations includes **$12 a month** of compute for private repositories, about **2,000 Linux minutes**.
- Beyond that, a Linux 2-core minute costs **$0.006**. Usage is blocked without a payment method, and capped by any budget you set.

Measured here:
- A full CI run is **136 job-minutes** (run 50577222890, each job rounded up to a minute as GitHub bills).
- The studio's share is about **40 minutes**: the save and studio suites 21, drawing 8, Storybook about 3, build, lint and unit about 5, plus setup.
- Since 2026-12-13, CI ran **871 times** (422 pull request, 164 merge queue, 172 by hand, 105 push), for **110** merged pull requests. **20** of those touched the studio, about 8 runs each.
- Studio work at that pace and those habits: 20 × 8 × 40 ≈ **6,400 minutes a week**, about $150 a month past the included amount.

How the plan brings that down:
1. The browser suites run on a pull request only when it is marked ready (a label or `ready_for_review`), and once more by hand if needed. Pushes run only lint, build and unit, about 5 minutes. At about one full run per pull request: 20 × 4.3 × (40 + 7 × 5) ≈ **6,500 minutes a month**, about **$27** past the included amount.
2. The drawing suites run only when `drawing/` or the copied `routes/map` and `routes/geo` change, as today's `changes` job already decides.
3. No nightly runs in the private repository.

Confirm with the owner: set a **budget** in Settings → Billing (for example $30) so a runaway loop cannot cost more.

**Rulesets and the merge queue on a private repository.**
- `docs.github.com` ("About rulesets") says rulesets are for GitHub Team and Enterprise customers. On the Free plan, rulesets and branch protection work on public repositories only. On a private one, nothing *stops* a merge with red CI; it rests on the sessions' discipline.
- GitHub's merge queue on private repositories is, as I understand it, for **GitHub Enterprise Cloud** only. The docs pages I could read did not say, so confirm before relying on it. So the private repository has **no merge queue**.
- With `main` only, few sessions at once and a short CI, that is acceptable. A pull request merges when its checks are green on its newest commit, and the session updates its branch first if `main` moved.
- If you want GitHub to enforce green CI, GitHub Team costs $4 a member a month for the org's members. That is about $24 a month at today's 6 members, and it also raises the included minutes to 3,000.

## 5. History

**Start the private repository fresh** (decision 5). Its first commit is "Import the studio from ParaOrg/Para at `<sha>`": the moved files as they are at that commit. A session that wants the old "why" reads `git log -- src/features/studio` in the public repository, where the history stays for good.

Carrying the history with `git filter-repo --path src/features/studio --path src/app/studio …` is possible. It takes about an hour, plus checking. It hides nothing, because the same history is public. Its merge commits would mix in shared files that are no longer there, so `blame` is only partly useful. It is not worth it.

**Remove the studio from the public repository's newest code** (decision 6), as its own pull request (step 7), a week after the route has served the studio. A stale studio left in the public repository would drift from the real one. It would keep the lint and build guards about a feature that is not there, and it would invite public pull requests into code nobody runs. **Do not rewrite the public history**: it would not remove existing copies or forks, and it would break every open branch.

## 6. The migration, step by step

Each step is one pull request or one owner action, with its check and its undo. The public repository's steps follow the usual flow (pull request into `staging`, the release to `main` by the owner).

**Step 0. Owner decisions** (the table at the top). No code.

**Step 1. Untangle (public, one pull request).**
- Move `MAX_CENTRED_M` and `hintuanLinksFor` (with what only it needs) from the studio into `features/routes/model/`, since the public scripts `scripts/import/station-box.mjs` and `scripts/relink/relink.mjs` need them.
- The studio imports them from there.
- Check: `npm run check`, and `git grep "features/studio" -- scripts supabase/verify ':!supabase/verify/studio-drafts.mjs' ':!supabase/verify/unpublished-drafts.mjs'` is empty.
- Undo: revert.

**Step 2. Split the mixed suites (public, one pull request).**
- `gate-test`, `pwa-test`, `retire-pwa-test`, `contribute-offline-test`, `map-pins-test` and `contributions-preview-test`: their studio parts move into suites of their own (`studio-gate-test`, `studio-contributions-test`), ready to move.
- What stays proves the public side alone.
- Check: CI green, with the same total of checks.
- Undo: revert.

**Step 3. Owner: create the repository.**
- `ParaOrg/para-studio`, **private**, empty, no template.
- Add the two Cloudflare secrets (§4), made from a new token.
- Settings → Billing: add the budget.
- Optionally, move the org to Team.

**Step 4. The private repository's skeleton (private, first pull request).**
- `core/` and `core.lock` from the public `staging` head (the same commit as the import), with `scripts/core/sync.mjs` and its unit check (the copy equals the public files at the lock).
- The studio's files at that same commit, in their own paths: `src/features/studio`, `src/app/studio`, `studio/index.html`, the 19 suites and their 4 helpers, the 100 unit checks, the 2 verify scripts.
- `package.json` with the public versions.
- `vite.config.ts`: one entry and `base: '/studio/'`, with the aliases above.
- `tsconfig.json`, `eslint.config.js` (the studio's rules), Prettier, `.storybook/`.
- Its `check-build`: the studio's chunks hold its Supabase client and markers, its page loads from no other origin than today's `_headers` allows, and every file is under `studio/`.
- `.claude/CLAUDE.md` and `docs/agents/how-we-work.md` adapted: two repositories, the sync, `main` only.
- Check: `npm run check` and the browser suites green in the private CI.
- Undo: delete the branch. Nothing is live.

**Step 5. Freeze the studio in the public repository (public, small pull request).**
- A CI step fails any pull request that changes `src/features/studio/` or `src/app/studio/`, with a message saying "the studio lives in ParaOrg/para-studio".
- From here, studio work happens only in the private repository.
- Check: a test pull request that touches the studio fails.
- Undo: revert.
- Step 4's import commit and this freeze go together, so no studio change is lost between them. If one slipped in, the private repository picks it up by hand.

**Step 6. The Worker (private pull request, then the owner).**
- `wrangler.jsonc` for `para-studio`: static assets from `dist/`, and a small script that forwards paths outside `/studio/` to staging on previews.
- `deploy.yml`.
- Owner:
  - In Cloudflare, the `para-studio` Worker → Settings → turn **Access on for Preview URLs** *before* the first preview.
  - Check one preview: the login, saving a draft, the Public map panel, the Contributors map.
  - Then **add the route `para.ph/studio*` → `para-studio`** in the `para.ph` zone (Workers Routes).
- Check, from outside:
  - `para.ph/studio/`, `/studio`, `/STUDIO/` and `/studio/index.html` answer 302 to the Access login.
  - After the login, the studio loads, signs in to Supabase, saves, and its Public map frames the map.
  - `para.ph/` and `para.ph/contribute/` are unchanged.
- Undo: delete the route. The `para` Worker serves the old studio at once.

**Step 7. Remove the studio from the public repository (public pull request, a week after step 6).**
- Remove from the public repository:
  - the code, the page and the moved suites
  - the Vite entry and `chunk-modules.ts`'s studio part
  - the ESLint rules
  - the studio side of `modules.mjs` and `packages.mjs`, plus a new guard that `dist/` has no `studio/` and no chunk names a studio module
  - `ci.yml`'s studio jobs and scope, and `database.yml`'s `review` job and paths
  - `areas.json`, the long-files baseline and `architecture-test`
  - `_headers`' `/studio/*` rule
  - `STUDIO_HOSTS`, replaced by a redirect of `/studio/*` to `https://para.ph/studio/`
- Edit `README.md`, `.claude/CLAUDE.md` (folder tree, import rules, "Supabase is reached only by `contribute/api`"), `docs/operations.md` and `workers/site/README.md`.
- Check: `npm run check` and every public suite green. Public CI gets about 40 minutes shorter per run. `para.ph/studio/` still works, now served by `para-studio`.
- Undo: revert the pull request. The route keeps serving the private studio either way.

**Step 8. The record (public pull request).**
- ADR 0017, "The studio lives in a private repository": what moved, the copy and its sync, the route, the database staying public, the minutes.
- `docs/agents/how-we-work.md`: which repository a session opens, and the two-pull-request rule.
- `release-rhythm.md`: the public release no longer carries studio work.
- Mark `.scratch/studio-private/README.md` as superseded by this file.
- Undo: revert.

**Step 9. Owner: the local machine.**
- Clone `para-studio` beside `Para` (`c:\Users\admin\Desktop\Repository\para-studio`), then `npm ci` once.
- Its worktrees use the same node_modules junction as the public repository's.
- Open it in VS Code for studio sessions. The hub session can read both.

### Effort

| Step | Session time |
| --- | --- |
| 1, 2 | about 1 day |
| 4 | about 1.5–2 days (the builds, guards and CI are copied and trimmed, not written new) |
| 5, 6 | about 0.5–1 day |
| 7, 8 | about 1 day |
| Total | **about 4–6 days** of session time, spread over about 2 weeks because of the week's wait before step 7 |
| Owner | about 1 hour in all |

### Risks

- **Minutes cost more than planned.** Watch Settings → Billing in the first month. The budget caps it. If it hits the cap, CI stops in the private repository until the next month or a higher budget.
- **A sync breaks the studio.** Expected sometimes. The sync pull request shows it, and the fix goes in that same pull request. Keep syncs daily so each one is small.
- **No enforced CI on the private repository (Free plan).** A session could merge red. Mitigations: sessions merge only on green, and the hub checks. Or take decision 3's Team option.
- **Two copies of the tooling** (ESLint config, build guards, Prettier, Storybook) drift apart. The copied `scripts/` come through the sync. The configs themselves are the private repository's own, and get checked at each release.
- **Studio work slips into the public repository** during the move. Step 5's CI check stops it.
- **Something sends studio code public by mistake**, for example a session pasting studio code into a public pull request or issue. Rule in both CLAUDE.md files: nothing from `para-studio` goes into a public pull request, issue or `.scratch/` note.
- **A later wish for a separate host** (`studio.para.ph`) still works: only the route and §2's list of origin changes are affected.
