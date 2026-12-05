// The publish's deploy key can push straight to main, so it is never on the
// runner's disk while third-party code runs: the checkout keeps no
// credential, the install runs no package's scripts, and only the step that
// checks the key is set and the step that pushes ever read the secret
// (.github/workflows/publish-map.yml). And the copy onto staging carries only the files the
// publish writes (write-files.mjs's dataPaths), never the rest of public/data.
//
//   node --test tests/unit/publish-workflow-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const WORKFLOW = readFileSync(
  new URL('../../.github/workflows/publish-map.yml', import.meta.url),
  'utf8',
);

/** The publish job's steps as text, each from its `- ` to the next, comments left out. */
const STEPS = WORKFLOW.slice(WORKFLOW.indexOf('    steps:\n'))
  .split('\n')
  .filter((line) => !line.trim().startsWith('#'))
  .join('\n')
  .split(/\n(?= {6}- )/)
  .slice(1);

const stepNamed = (name) => STEPS.find((step) => step.includes(`name: ${name}\n`));

test('the checkout keeps no credential and is given no key', () => {
  const checkout = STEPS.find((step) => step.includes('uses: actions/checkout@'));
  assert.ok(checkout, 'there is a checkout');
  assert.match(checkout, /persist-credentials: false/);
  assert.doesNotMatch(checkout, /ssh-key|token:/);
});

test('the install runs no package scripts', () => {
  const install = stepNamed('Install the runtime dependencies');
  assert.ok(install, 'there is an install step');
  assert.match(install, /npm ci --omit=dev --ignore-scripts/);
});

test('only the key check and the commit step read the deploy key', () => {
  const readers = STEPS.filter((step) => step.includes('secrets.PUBLISH_DEPLOY_KEY')).map(
    (step) => step.match(/name: (.+)/)?.[1],
  );
  assert.deepEqual(readers, ['Check the deploy key is set', 'Commit if the map changed']);
});

test('the commit step deletes the key however the step ends', () => {
  const commit = stepNamed('Commit if the map changed');
  assert.ok(commit, 'there is a commit step');
  assert.match(commit, /trap 'rm -f "\$key"[^']*' EXIT/);
  assert.match(commit, /GIT_SSH_COMMAND=/);
  assert.match(commit, /StrictHostKeyChecking=yes/);
});

test('staging is given the files the publish writes, and no other data', async () => {
  const { dataPaths } = await import('../../scripts/publish/write-files.mjs');
  const root = '/repo';
  // map.json is still written until the publish stops (ADR 0014, stage 0); it is no longer copied.
  const written = Object.values(dataPaths(root))
    .map((path) => path.slice(root.length + 1))
    .filter((path) => path !== 'public/data/map.json')
    .sort();
  const commit = stepNamed('Commit if the map changed');
  const list = /published_paths=\(([^)]*)\)/.exec(commit)?.[1];
  assert.ok(list, 'the commit step names the published paths');
  assert.deepEqual(list.trim().split(/\s+/).sort(), written);
  // The copy onto staging and the files it removes read that list, never public/data whole:
  // landmarks, footbridges, establishments and Overture reach staging before main.
  assert.match(commit, /checkout "\$published" -- "\$\{published_paths\[@\]\}"/);
  assert.match(commit, /--diff-filter=D HEAD~1 HEAD -- "\$\{published_paths\[@\]\}"/);
  assert.doesNotMatch(commit, /checkout "\$published" -- public\/data\b/);
});
