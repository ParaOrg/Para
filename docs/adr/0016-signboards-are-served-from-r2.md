---
status: accepted
date: 2026-12-17
---

# Signboards are served from R2, not kept in the repo

The publish copies every signboard a direction names into `public/data/signboards/<uuid>.svg` and commits it to the public GitHub repository, so anyone can take the whole set with a clone. The boards are Para's own drawings, licensed CC BY-NC-ND (the owner). On 2026-12-17 the owner asked to move them out of GitHub, and chose option D of four.

## The options

- **A. R2 behind the tiles Worker.** The boards' address would move to another host. The card, the content policies of three pages and the offline worker would all change, and the offline worker would get opaque responses it can't check.
- **B. Fetch them from Supabase at every deploy.** Every deploy, previews included, would depend on Supabase, and each would clean every board again.
- **C. The site Worker proxies Supabase's bucket.** Supabase would be read on every commuter view, against ADR 0001. A private bucket would blank the boards, and the publish's clean and its guard would be bypassed.
- **D. R2 behind the site Worker, at the same address** (chosen). The publish uploads each cleaned board to R2. The site Worker serves `/data/signboards/<uuid>.svg` from the bucket. The app, the offline worker, the content policies, installed apps and the tests all keep the address they have.

## Decision

- **The bucket is `para-signboards`** in Para's Cloudflare account. The site Worker `para` binds it as `SIGNBOARDS` (`wrangler.jsonc`), for production only. A binding can write, and a Preview runs code no one has reviewed yet, so Previews have none. A Preview serves the boards in its own files, and fetches any other from production with a plain GET and no cookie; it passes on only a 200 SVG.
- **The site Worker runs first for `/data/signboards/*`** (`workers/site/src/signboards.ts`).
  - A uuid-named board is read from R2. When R2 hasn't got it, or can't be read, the board comes from the site's own files. Where no place has it, the answer is a 404, never the map's page.
  - Cloudflare doesn't apply `_headers` to a Worker's own responses, so the Worker sets the folder's headers itself: the sandbox content policy, `nosniff` and `immutable`. A unit test holds them equal to `public/_headers`.
- **The publish uploads the boards it wrote** with `scripts/publish/upload-boards.sh`. The upload comes before the map is committed, and a failed upload stops the run, so a map is never committed that names a board the site can't serve. The script writes with a token scoped to the bucket: the `publish` environment's three secrets `SIGNBOARDS_R2_ENDPOINT`, `SIGNBOARDS_R2_ACCESS_KEY_ID` and `SIGNBOARDS_R2_SECRET_ACCESS_KEY`. The bucket's name is not a secret; the script holds it, as `wrangler.jsonc` does.
- **The upload never deletes.** An installed app or a cached page may still ask for a board the map no longer names. A board costs a few kB.
- **The publish's board guard counts against the last published index**, not the files on disk (`scripts/publish/board-guard.mjs`, `boardsPublishedIn`). The guard refuses the publish when many named boards are gone from the studio's bucket at once. Once the boards' folder is out of git, a checkout holds no boards, and counting files would read as nothing to lose.

## How it lands

The steps land in order. The boards stay in the repo until the last step.

1. The Worker serves from R2, falling back to the site's files.
2. The upload script and the guard (this ADR).
3. `publish-map.yml` runs the upload before its commit and stops copying the boards to `staging`. Then one run by hand uploads every board.
4. The boards are untracked and ignored. The folder's `LICENSE.md` stays in git and on the site. Release this only once steps 1–3 are live and production serves the boards from R2; earlier, the commuter's card shows no boards.

## Consequences

- **The protection is partial.** The boards can still be downloaded one by one from the site and from the studio's public Supabase bucket. The ones already committed stay in git history, which is not rewritten. The licence is what protects them. This only keeps new boards out of the repo and the whole set out of a clone.
- **Local development shows no board once step 4 lands,** unless a dev proxy sends `/data/signboards` to production. That proxy is optional and not built.
- **A deploy fails if the bucket is missing**, or if the deploy token can't bind R2. The bucket exists. The token already deploys the tiles Worker with an R2 binding.
- **A board taken off stays reachable by its uuid.**
- **The studio is unchanged.** It reads and writes Supabase's bucket, as before.
