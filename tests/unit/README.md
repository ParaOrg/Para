# Unit checks

Small checks of the app's own functions, run by Node's own test runner. No
browser, no dev server and no database. Every file here that ends in
`-test.mjs` is one.

    npm run test:unit                                                                               # every file
    node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/geo-test.mjs  # one file

Run them from the repo's root. `--experimental-strip-types` lets Node read the
app's TypeScript, and `scripts/node/ts-resolve.mjs` finds the imports the app
writes without a file extension. `npm run check` runs them last.

A file takes `test` from `node:test` and `assert` from `node:assert/strict`,
and imports the code it checks from `src/` with the `.ts` extension, as
`geo-test.mjs` does.

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversine } from '../../src/shared/utils/geo.ts';
```

`fixtures/` holds data that several files share, such as a recorded
contribution and a stand-in for the studio's Supabase client.

Name a new file `<what it checks>-test.mjs`, or `npm run test:unit` will not
find it. The `.test.ts` suffix is reserved for tests kept beside their code,
if those are ever adopted (`.claude/CLAUDE.md`, "Naming conventions").

## When to add a test

- Test a rule someone could break: a fare, a distance, what is kept, what is refused. Don't test that a library works or that a constant equals itself.
- Add the case to the file that already covers the subject. Make a new file only for a new subject.
- A bug fix adds one case that fails without the fix.
- Use small made-up data. The published map is checked as a whole once, in the map data test, and by the publish itself. A case that names a real route or place reads the kept map (`tests/e2e/fixtures/frozen-map.mjs`): the owner publishes a new one into `staging` at any hour.
- Write out the expected value. Don't paste the old version of a function to compare with; compare while you work, then leave the copy out of the commit.
- Don't match app source with a regex. Call the code, or leave it to a browser suite.
- Don't sleep or measure speed. Use `mock.timers`.
- Title a test by its rule, not by the ticket, step or date it came from.
- When a feature goes, its tests go in the same pull request.
