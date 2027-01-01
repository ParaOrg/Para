// The fares file (public/data/fares.v1.json, scripts/publish/fare-file.mjs): it says what the
// website's own fare tables do, on every day and for every ride, and the data check stops a
// publish whose file does not.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/fare-file-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fareFileProblems } from '../../scripts/checks/fare-file-check.mjs';
import { parityFiles } from '../../scripts/parity/parity-files.mjs';
import { transportModeSchema } from '../../src/features/routes/model/direction-schema.ts';
import { rideFare } from '../../src/features/routes/model/fares.ts';
import { RAIL_STATIONS, railFares } from '../../src/features/routes/model/rail-fares.ts';
import { fareFromFile, readFareFile } from '../../src/features/routes/published/fare-file.ts';

const COMMITTED = fileURLToPath(new URL('../../public/data/fares.v1.json', import.meta.url));
const text = readFileSync(COMMITTED, 'utf8');
const file = readFareFile(JSON.parse(text));

/** Every day from before the first fare to years after the last change known. */
const DAYS = [];
for (let day = Date.parse('2023-01-01'); day < Date.parse('2032-01-01'); day += 86_400_000)
  DAYS.push(new Date(day).toISOString().slice(0, 10));

/** The day before and the day of every change the file has. */
const CHANGES = [
  ...file.byDistance.flatMap(({ rules }) => rules),
  ...file.byStation.flatMap(({ tables }) => tables),
].flatMap(({ from }) => [DAYS[DAYS.indexOf(from) - 1], from]);

const ofLine = (line, from, to, date) =>
  fareFromFile(file, { mode: 'lrt', line, metres: 0, from, to, date });

test('the committed file is what the fare tables say', () => {
  assert.deepEqual(fareFileProblems(COMMITTED), []);
});

test('every mode is priced as the website prices it, the ferry free', () => {
  const metres = Array.from({ length: 140 }, (_, i) => i * 499.5);
  for (const mode of transportModeSchema.options)
    for (const date of new Set([...CHANGES, '2031-12-31']))
      for (const m of metres) {
        const regular = rideFare(mode, m, date);
        const discounted = rideFare(mode, m, date, 'discounted');
        const website = mode === 'ferry' ? 'free' : regular ? { regular, discounted } : null;
        const ride = { mode, line: null, metres: m, from: null, to: null, date };
        assert.deepEqual(fareFromFile(file, ride), website, `${mode}, ${m} m, ${date}`);
      }
});

test('every two stations are priced as the website prices them, by each of their names', () => {
  for (const [line, stations] of Object.entries(RAIL_STATIONS))
    for (const date of new Set(CHANGES))
      for (const from of stations.flat())
        for (const to of stations.flat())
          assert.deepEqual(
            ofLine(line, from, to, date),
            railFares(line, from, to, date) ?? null,
            `${line}, ${from} → ${to}, ${date}`,
          );
});

test('no day a fare changes is missing from the file', () => {
  for (const date of DAYS) {
    for (const mode of ['jeepney', 'busway']) {
      const ride = { mode, line: null, metres: 30_000, from: null, to: null, date };
      const fare = fareFromFile(file, ride);
      assert.equal(fare?.regular, rideFare(mode, 30_000, date), `${mode}, ${date}`);
    }
    for (const [line, stations] of Object.entries(RAIL_STATIONS))
      for (const [to] of [stations[1], stations.at(-1)])
        assert.deepEqual(
          ofLine(line, stations[0][0], to, date),
          railFares(line, stations[0][0], to, date) ?? null,
          `${line} to ${to}, ${date}: add the day to RAIL_TABLES (scripts/publish/fare-file.mjs)`,
        );
  }
});

test('the data check stops a file that is missing, broken or not what the tables say', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'fares-')), 'fares.v1.json');
  assert.match(fareFileProblems(path)[0], /cannot be read/);
  writeFileSync(path, '<!doctype html>');
  assert.match(fareFileProblems(path)[0], /cannot be read/);
  writeFileSync(path, text.replace('"minimum": 1400', '"minimum": "1400"'));
  assert.match(fareFileProblems(path)[0], /cannot be read/);
  writeFileSync(path, text.replace('"minimum": 1400', '"minimum": 1500'));
  assert.match(fareFileProblems(path)[0], /not what the fare tables say/);
  writeFileSync(path, text);
  assert.deepEqual(fareFileProblems(path), []);
});

test('the parity cases’ published answers, the website’s, are what the file gives', () => {
  const { cases } = JSON.parse(parityFiles().get('fares-from-file.json'));
  const published = cases.filter(({ input }) => input.file === 'published');
  assert.ok(published.length > 900);
  for (const { input, expected } of published)
    assert.deepEqual(fareFromFile(file, input), expected);
});
