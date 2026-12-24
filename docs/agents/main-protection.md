# Protecting `main`

`main` takes pull requests only, with CI passing, and only admins merge. One thing has to push to it directly: the nightly **Publish map** workflow (`.github/workflows/publish-map.yml`). GitHub rulesets cannot list the GitHub Actions app as a bypass actor, but they can bypass a **deploy key**. So the publish pushes over SSH with a repository deploy key, and the rulesets list the deploy key as a bypass.

Anything that adds a deploy key to this repo gets the bypass (the bypass has no per-key id). Keep "Nightly publish" the only one with write access.

## The order

1. This change merges into `staging`.
2. The owner adds the deploy key and the secret (below). They do nothing until the workflow uses them, so this is safe to do first.
3. A release PR takes `staging` into `main` (the schedule runs from `main`, so nothing changes before this). Doing step 2 first means no nightly run fails in between.
4. The owner runs **Publish map** by hand once, **Force off**. It must go green. (Without the secret the run fails on purpose and opens "The map needs a look".)
5. The hub turns on rulesets A and B (below), then deletes the old ruleset 25882502.
6. The next nightly run is the proof: its commit lands on `main` while the rules are on.

## The owner's steps

An ed25519 key pair is a public half (goes to GitHub as the deploy key) and a private half (goes to GitHub as a secret). Nobody else ever sees the private half.

1. Open PowerShell in a folder you can delete afterwards (for example `cd $env:TEMP`).
2. Make the pair:

   ```powershell
   ssh-keygen -t ed25519 -C "para-publish" -f para-publish -N '""'
   ```

   This writes two files: `para-publish` (private) and `para-publish.pub` (public).
3. Add the public key: github.com/ParaOrg/Para → **Settings** → **Deploy keys** → **Add deploy key**.
   - Title: `Nightly publish`
   - Key: paste the whole contents of `para-publish.pub` (`notepad para-publish.pub`).
   - Tick **Allow write access**.
   - **Add key**.
4. Add the private key to the `publish` environment, which only `main` may use: **Settings** → **Environments** → **New environment**, name `publish`. Under **Deployment branches and tags** choose **Selected branches and tags** and add `main` only. Then, on that environment, **Add environment secret**.
   - Name: `PUBLISH_DEPLOY_KEY`
   - Secret: paste the whole contents of `para-publish` (`notepad para-publish`), including the `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----` lines and the final newline.
   - **Add secret**.
   The same environment holds `PUBLISH_DATABASE_URL`, the login the publish reads the database with
   (`.scratch/close-database-reads/spec.md`, step 3).
5. Delete both files from the computer: `Remove-Item para-publish, para-publish.pub`. Empty the Recycle Bin if you used Explorer.

## Moving an existing key into the environment

When `PUBLISH_DEPLOY_KEY` is already a repository secret (it was until the change that added `environment: publish`), the order keeps every nightly run working:

1. Before that change reaches `main`, the owner creates the `publish` environment (`main` only) and adds the same key there as an environment secret, as in step 4. The repository secret stays.
2. The change reaches `main` in a release. From then on the job reads the environment's copy.
3. After one green nightly run, the owner deletes the repository secret.

The backup's secrets move the same way, into the `backup` environment (`main` only); the backup.yml header's setup step 5 lists them.

## The hub's step afterwards

Two rulesets, not one: an admin bypass covers every rule in its ruleset, so putting the admin role in the ruleset with the CI rule would let admins merge with CI red. `5` is the built-in **admin** repository role. `15368` is the GitHub Actions app, the source of the CI checks. A `DeployKey` actor takes `actor_id: null`, and `pull_request` bypass mode does not apply to it, so it uses `always`. "Build and lint" and "Formatting and the unit checks" are not listed: the two summary checks depend on them.

A ruleset "main: no deleting, no force-push" (id 25882502) already exists. Ruleset A replaces it: create A, check it is active, then delete 25882502.

**A, "main: pull requests and CI"**: only the deploy key bypasses.

```json
{
  "name": "main: pull requests and CI",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "bypass_actors": [{ "actor_id": null, "actor_type": "DeployKey", "bypass_mode": "always" }],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "required_status_checks": [
          { "context": "What changed", "integration_id": 15368 },
          { "context": "Build and the public map", "integration_id": 15368 },
          { "context": "The editor", "integration_id": 15368 }
        ]
      }
    }
  ]
}
```

**B, "main: only admins merge"**: the `update` rule blocks everyone who is not in its bypass list; admins may update `main` only through a pull request.

```json
{
  "name": "main: only admins merge",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "bypass_actors": [
    { "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "pull_request" },
    { "actor_id": null, "actor_type": "DeployKey", "bypass_mode": "always" }
  ],
  "rules": [{ "type": "update", "parameters": { "update_allows_fetch_and_merge": false } }]
}
```

Create each with `gh api -X POST repos/ParaOrg/Para/rulesets --input <file>.json`; the old ruleset's id comes from `gh api repos/ParaOrg/Para/rulesets`, and `gh api -X DELETE repos/ParaOrg/Para/rulesets/25882502` removes it.

The shapes come from GitHub's REST reference, "Create a repository ruleset": <https://docs.github.com/en/rest/repos/rules?apiVersion=2022-11-28#create-a-repository-ruleset>. For `bypass_actors` it says `actor_type` can be `DeployKey` ("If actor_type is DeployKey, this should be null" for `actor_id`) and that `pull_request` bypass mode "is not applicable for the DeployKey actor type".

## Adding the secrets scan to the required checks

Not done yet: the owner's step, once the nightly failures of Security open an alert (so a broken scan is seen the same day it would start blocking merges). Ruleset A is id 26126587. In its `required_status_checks`, add one line after "The editor":

```json
{ "context": "No secrets in the history", "integration_id": 15368 }
```

Read the ruleset with `gh api repos/ParaOrg/Para/rulesets/26126587`, add the line to its `rules`, and send the whole ruleset back with `gh api -X PUT repos/ParaOrg/Para/rulesets/26126587 --input <file>.json`. Don't add "No known holes in production dependencies": a new advisory for a package Para uses would block every merge the day it is published.

## Why CI skips the publish commit

A deploy-key push starts other workflows, unlike `GITHUB_TOKEN`. `ci.yml` ignores a push that only touches `public/data/**` (`paths-ignore`): a full run on `main` includes the drawing suites, which go through the shared OSRM router, for a file the publish already checked with `check-map-data.mjs`; CI's own nightly run at 05:00 covers `main` right after. Pull requests are not filtered. The contributor app's workflow runs only by hand (ADR 0019), its release only on an `app-v*` tag, and nothing in the publish starts it.

## Releases are merge commits (proposed, the owner's decision)

The contributor app's release refuses a tag that is not on `main`, or whose commit CI did not pass (`scripts/publish/release-guard.mjs`, the first step of `build-release` in `contributor-app.yml`). That check means what it says only while a release reaches `main` as a merge commit: a squash or a rebase makes new commits on `main`, and `staging`'s own commits are then not on `main` at all.

To make GitHub offer only "Create a merge commit" on pull requests into `main`, add one line to the `pull_request` rule's `parameters` in ruleset A (id 26126587):

```json
"allowed_merge_methods": ["merge"]
```

Read the ruleset with `gh api repos/ParaOrg/Para/rulesets/26126587`, add the line, and send the whole ruleset back with `gh api -X PUT repos/ParaOrg/Para/rulesets/26126587 --input <file>.json`. Not applied: the owner decides.

A release is tagged once its CI on `main` is green. The tag may sit on `main`'s tip the day after: the nightly "Publish map" commits change only `public/data/` and run no CI, so the guard steps back over them to the release's own commit and reads its result.

