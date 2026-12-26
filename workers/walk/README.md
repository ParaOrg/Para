# para-walk

Para's walking service: the walk from where a commuter is to where they board, along streets, park paths and footbridges, with the owner's rules for big roads. A Cloudflare Worker holds a Durable Object per instance, and each Durable Object runs `osrm-routed` with Para's walk graph in its own container. The plan and its reasons are in `.scratch/walking-router/README.md`; the graph, its profile and the walk suite are in `router/` and `scripts/router/`.

Plain TypeScript with no npm imports, like `workers/tiles`: wrangler bundles it, and the runtime's types it uses are written by hand (`src/types.ts`, `src/cloudflare-workers.d.ts`).

## What it answers

| Request | Answer |
| --- | --- |
| `walk({ from, to })`, through a service binding | `{ walk: { line, metres, fromStepMetres, toStepMetres }, attribution }`, or `{ walk: null, because }`: `no-path` when no walk keeps the rules, `bad-ends` when the ends are not two points within 2 km. A method, not an address: the site Worker calls it (`/api/walk`, a later PR), so no walk skips the site Worker's checks. |
| `GET /health`, with the check token | For each instance of the pool, whether its container is awake and on the deployed image. `200` when every awake one is, else `503`. It never starts a sleeping container; it restarts an awake one on an old image. |
| `GET /check`, with the check token | The deploy's check walk (Quiapo Church to Quezon Boulevard), which wakes the containers: `200` with its metres. Once for each new image, else once an hour, `429` between, so even a leaked token cannot keep a container awake through it. A check that failed may be asked again. |

The check token is the Worker secret `WALK_CHECK_TOKEN`, sent in the `x-walk-check` header and compared in constant time. A request without it, or any request while the secret is unset, gets `404` before any Durable Object is asked: each call to one renews its container's inactivity timeout, so an open address pinged every few minutes would keep a container awake, and billed, all day. With the token, any other path is `404` and a method other than `GET` is `405`.

## How it runs

- **The pool** (`src/pool.ts`): a fixed list of names, one Durable Object and container each, picked at random per walk. The scheduling policy has no `max_instances`, so the list is the cap. One name, `walk-0`, before and at launch; a unit test holds it.
- **Sleep:** a container sleeps after `SLEEP_AFTER_MS` with no walk: 10 minutes before launch, 6 hours from launch.
- **Start:** on the deployed image, `basic` (1/4 vCPU, 1 GiB), no internet. The Durable Object waits until `osrm-routed` answers, apart from the walk that woke it, so a walk the site Worker gave up on still leaves the service ready.
- **A new image:** a deploy leaves a running container on its old image, and restarts the Durable Object. The first walk or `/health` after it compares the two and restarts an old one (SIGTERM, up to 30 s, then destroy).
- **Near Manila:** each Durable Object is made with the location hint `apac`.
- **Nothing is logged:** Workers Logs are off (`wrangler.jsonc`), and `osrm-routed` prints warnings only, never a request.

## Deploy

Only from GitHub Actions, never from a PC: `.github/workflows/deploy-walk.yml` (a later PR) builds the graph into `workers/walk/graph/` (ignored by git), runs the walk suite, runs `wrangler deploy` here, which builds the image from `Dockerfile`, sets the Worker secret `WALK_CHECK_TOKEN` from the GitHub secret of the same name, then asks `/check` and `/health` with it. It needs the deploy token's "Workers Containers: Edit" permission (the plan, section 8).

## Run the checks

`node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/walk-worker-test.mjs`, with a stand-in container. `npm run typecheck` includes `tsc -p workers/walk`.
