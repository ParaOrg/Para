// The parity cases that hold the commuter apps' Kotlin core to this repository's rules
// (scripts/parity/README.md): the committed files are what the rules answer today, and they still
// ask about the cases that are easy to lose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PARITY_DIR, parityFiles } from '../../scripts/parity/parity-files.mjs';

const directory = new URL(`../../${PARITY_DIR}/`, import.meta.url);
const files = parityFiles();
const casesOf = (name) => JSON.parse(files.get(name)).cases;
const AGAIN = 'run `npm run parity:export` and read its diff (scripts/parity/README.md)';

/** The first line where the two texts part, so a failure names a case and not two megabytes. */
function firstDifference(committed, made) {
  const [before, now] = [committed.split('\n'), made.split('\n')];
  const at = now.findIndex((line, i) => line !== before[i]);
  const line = at === -1 ? now.length : at;
  return `line ${line + 1}\n  committed: ${before[line]?.slice(0, 600)}\n  now:       ${now[line]?.slice(0, 600)}`;
}

for (const [name, text] of files) {
  test(`${name} is what the rules answer today`, () => {
    const committed = readFileSync(new URL(name, directory), 'utf8');
    if (committed !== text) assert.fail(`${firstDifference(committed, text)}\n${AGAIN}`);
  });
}

test('no committed file is left over from an older export', () => {
  assert.deepEqual(readdirSync(directory).sort(), [...files.keys()].sort());
});

test('the cases ask about a bound, a loop, rows past an end, a ride back and an unusable stretch', () => {
  const timelines = casesOf('timelines.json');
  const madeUp = (id) =>
    timelines
      .find(({ input }) => input.direction === id && input.line === 'full')
      .expected.between.map((row) => row.id);
  assert.deepEqual(madeUp('jeep-out'), ['gitna-east', 'palengke']);
  assert.deepEqual(madeUp('jeep-back'), ['palengke', 'gitna-west']);
  assert.ok(timelines.some(({ input }) => input.tip !== null));
  assert.ok(timelines.some(({ expected }) => expected.before.length + expected.after.length > 0));
  assert.ok(casesOf('rides.json').some(({ expected }) => expected?.isBackwards));
  assert.ok(casesOf('reader.json').some(({ expected }) => expected.canUse === false));
});
