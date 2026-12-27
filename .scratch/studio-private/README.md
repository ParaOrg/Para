# The studio in a private repository

Status: needs-triage

Written 2026-12-18, from the owner's question "can we hide the studio code base, then just connect it with API, so competitors don't see our mapping tools?". This is a plan only: nothing is built until the owner says go.

## Where things stand

- **The live studio** is at `www.para-commute.org/studio/` behind a Cloudflare Access login (the Editors policy, a one-time PIN by email). Access has been on since 2026-12-18 and was checked from outside that day: `/studio/`, `/studio`, `/STUDIO/`, `/%73tudio/`, `/x/../studio/`, `/studio/./`, `/studio/index.html` and ports 8443, 2053 and 2083 all answer 302 to the Access login.
- **Every other production host shows Coming soon for `/studio/`.** The site Worker does it itself (`workers/site/src/coming-soon.ts`), so the studio stays shut on `para.para-ph-info.workers.dev` even if Access's one-click switch for that address is off or changed. The bare domain redirects to `www` at the zone, before the Worker.
- **Previews and staging serve the studio without a login** (`<name>-para.para-ph-info.workers.dev`, `staging-para` among them) until the owner turns on Access for Preview URLs, one click in the Worker's settings.
- **Its code is public.** This repository is public, so anyone can read `src/features/studio` and `src/app/studio`, build them, and get the very bundle names the site serves.
- **No source maps ship.** Vite's `build.sourcemap` is off and the bundles carry no `sourceMappingURL`. `/.vite/manifest.json` is not served.
- **Its bundles can be read without Access.** The studio's chunks under `/assets/` (`studio-<hash>.js`, its lazy chunks) are named only in `studio/index.html`, which Access now guards. Their names are 8-character content hashes, so they can't be guessed. But anyone who builds this repository gets the same names, and can then fetch them from production.
  - Hiding them from the public site would mean moving every studio-only chunk under `/studio/assets/`, so Access guards them too. That needs Rolldown output rules that split chunk paths by entry, plus a new build guard.
  - That is about a day's work, and it buys nothing while the source itself is public. This plan replaces it.
- **Everything already pushed stays public.** Moving the code to a private repository hides only what is written after the move. Every commit until then, the studio's whole history included, stays readable in this repository and in any fork or clone already made. Rewriting history would not undo existing copies, and would break every open branch.

## What moves and what stays

| Moves to the private repository (`ParaOrg/para-studio`) | Stays public (`ParaOrg/Para`) |
| --- | --- |
| `src/features/studio/` (530 files, about 44,500 lines) | `src/features/routes/`, `src/shared/`, `src/design-system/`, which the studio imports (about 400, 220 and 80 imports) |
| `src/app/studio/` (22 files), `studio/index.html` | The public map, the contributor page and app, `workers/site/`, the published map and its scripts |
| Up to 28 of the 41 browser suites that touch the studio (`save-*`, `studio-*`, the drawing suites, `turnstile-test`) and about 100 unit checks that import it | The publish (`scripts/publish/`) and the database migrations (`supabase/`): the publish reads the database for the public map, and the contributor page uses the same tables |
| The studio's Storybook stories | `src/features/locator` (the studio imports it twice; to move into `shared/` or be imported from the public package) |

## How the private repository uses the public one

Options, best first:

1. **A git submodule** of `ParaOrg/Para` at a pinned commit, with `@/` aliased into it. No publishing step. Updating it is one commit that moves the pin. CI checks it out with `submodules: true`. **Recommended.**
2. **An npm package** (`@para/core`) published from the public repository: `routes`, `shared` and `design-system` with their types. It is cleaner, but it needs a build and a release for every change, and the routes code is read as source by Node scripts today (CLAUDE.md, Import rules).
3. **One workspace in the private repository** holding both, with the public code mirrored out. This makes the private repository the source of truth for public code, which is backwards for an open map.

## The import rules

- The private repository imports the public code only through `routes`' concern folders, `shared/` and `design-system/`, as the studio does today (`eslint.config.js`, `import-x/no-restricted-paths`).
- The public repository can no longer import the studio at all. Its ESLint rules lose the studio's entries, and a build guard proves no `studio` path is left.
- A change the studio needs in `routes` lands in the public repository first, then the submodule pin moves. The two never edit the same file in one change.

## The build guards

- **Public repository:** `scripts/checks/build/modules.mjs` loses its studio side. Its positive control (the studio's chunks must hold studio modules) goes. A new check proves that `dist/` has no `studio/` page and that no chunk names a `features/studio` module. The public map's and the contributor page's own guards stay.
- **Private repository:** its own `check-build`: the studio's chunks hold its Supabase client and its markers, and its pages load nothing from another origin but Supabase, Turnstile and the hosts the studio uses today (`public/_headers`).
- The proof that the public map holds no studio code becomes structural: the code is not in the repository.

## Hosting and sign-in

- **Its own host, behind Access:** `studio.para-commute.org`, a Worker `para-studio` serving the studio's build, with a Cloudflare Access application on the whole host. `www.para-commute.org/studio/` redirects there. The site Worker's studio rule (`coming-soon.ts`) is deleted.
- **Supabase:**
  - Authentication → URL Configuration gains `https://studio.para-commute.org/**` as a redirect URL. Password recovery uses `redirectTo: ${origin}/studio/`, which becomes `${origin}/` on the new host.
  - The Site URL stays `www`.
  - Row Level Security is unchanged, since access is enforced there, not by hiding the UI.
- **Turnstile:** the widget's hostnames gain `studio.para-commute.org` (it is on the old Villaralvorovic2 account, `docs/operations.md`).
- **Previews:** the private repository deploys its own Previews (`<branch>-para-studio.<account>.workers.dev`), also behind Access, since a Preview runs unreviewed code against the live database (`docs/agents/how-we-work.md`).
- **The Public map panel** frames the public map from `www`. On another host it needs `frame-ancestors` on `www` to allow `studio.para-commute.org`, and while Coming soon is on it shows Coming soon.

## CI minutes

- This repository is public, so its Actions minutes are free and unlimited. A private repository on GitHub's Free plan for organisations gets **2,000 minutes a month**; the Team plan ($4 a user a month) gets 3,000.
- Today's full CI run takes about **91 job-minutes** (run 50106049080, each job rounded up to a minute, as GitHub bills). The studio's share (the drawing suites, the save suites, the studio suites, Storybook's studio stories) is roughly 35–45 minutes of it.
- Since 2026-11-18 CI has run about 48 times on this repository. At that pace the studio's suites alone would use about **2,000 minutes a month**, right at the Free limit.
- **Ways to fit:**
  - Run the studio's browser suites only in the merge queue and on demand, not on every push.
  - Run the cheap jobs (lint, build, unit) on every push.
  - Or move to Team.
- The public repository's CI gets shorter by the same amount.

## The work, in order

1. Decide the host and the dependency option (owner, with this plan).
2. Move `locator`'s use in the studio, or put `locator` in the public package's surface.
3. Create `ParaOrg/para-studio`: the submodule, the Vite config with the studio entry alone, ESLint and Prettier copied, and its `check-build`.
4. Move the code, stories and tests with `git mv` into a commit on the new repository (history stays in the public one).
5. CI and the deploy workflow in the private repository: Access on its Previews, and the Cloudflare token as a secret.
6. Supabase redirect URL, Turnstile hostname, and the Access application (owner).
7. Remove the studio from the public repository: the code, `studio/index.html`, the Vite entry, the ESLint entries, the studio side of the build guards, and the `/studio/*` rule in `_headers`. Add the redirect from `www/studio/` to the new host.
8. Docs: `CLAUDE.md` (folder structure, import rules, data fetching: Supabase is then reached only by `contribute/api` here), `CONTEXT.md`, `docs/operations.md`, and an ADR for the split.

## Estimate

About **4–6 working days for one session**, plus about an hour of the owner's dashboard work (Access, Supabase, Turnstile, DNS). The largest parts are:

- the test move (up to 28 browser suites and their stand-ins share `tests/e2e/lib`, which would need copying or a shared package): 1–2 days;
- the build and CI setup: 1 day;
- untangling `locator`, and the shared test fixtures, from the studio: half a day.

The risk is that a `routes` change and the studio change that needs it land in two repositories. The pin makes that a two-step change every time.

## Comments
