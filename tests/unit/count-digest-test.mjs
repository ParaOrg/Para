// The weekly digest of usage counts (scripts/watch/count-*.mjs) with Cloudflare and GitHub faked:
// what it may show, what it asks and writes, and that it reads nothing where others could see it.
// Every number here is made up.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/count-digest-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { planAlerts } from '../../scripts/watch/alerts.mjs';
import { publishedFigures, usageDigestIssue } from '../../scripts/watch/count-digest.mjs';
import { figuresOf } from '../../scripts/watch/count-figures.mjs';
import { countReader } from '../../scripts/watch/count-query.mjs';
import { digestRunResult } from '../../scripts/watch/count-run-alert.mjs';
import { runUsageDigest } from '../../scripts/watch/count-run.mjs';
import { gitHub } from '../../scripts/watch/github.mjs';
import { countPoint } from '../../workers/site/src/count-point.ts';
import { ANDROID_NOTE } from './fixtures/usage-notes.mjs';

const WEDNESDAY = '2027-03-09T16:00:00Z'; // the 10th, 00:00 in Manila
const MONDAY = '2027-03-01';
const TOO_FEW = 'too few to show';

const APP = {
  trips: 300,
  trips_short: 50,
  active_phones: 100,
  searches_none: 30,
  searches: 150,
  near_empty: 40,
  opens: 400,
  opens_offline: 44,
  stale_days: 25,
  refused_days: 30,
  notes: 250,
  mapLoad: { 2: 100, 4: 50, 8: 50, 15: 20, none: 10 },
  firstDay: { trip: 50, routes: 20, none: 30 },
};
const WEBSITE = {
  ...Object.fromEntries(Object.keys(APP).map((name) => [name, 0])),
  trips: 1000,
  trips_short: 150,
  searches_none: 20,
  searches: 200,
  near_empty: 60,
  opens: 600,
  notes: 900,
  mapLoad: { 4: 150, 8: 20, 30: 50, none: 50 },
  firstDay: {},
};
const figures = (app = {}, website = {}) =>
  figuresOf({ app: { ...APP, ...app }, website: { ...WEBSITE, ...website } });

test('a full week shows each number by its formula', () => {
  assert.deepEqual(figures(), {
    trips: '1,300',
    tripsApp: '300',
    tripsWebsite: '1,000',
    addedUp: 'app and website',
    tripsShort: '13%',
    firstUse: '70%',
    firstUseTrip: '50%',
    tripsPerPhone: '3.0',
    activePhones: '100',
    searchesNoneApp: '20%',
    searchesNoneWebsite: '10%',
    nearEmpty: '10',
    mapFast: '60%',
    mapSlow: '26%',
    offline: '11%',
    stale: '10%',
    refused: '12%',
  });
});

const ADDING_UP = ['tripsShort', 'nearEmpty', 'mapFast', 'mapSlow'];
const pick = (from, names) => Object.fromEntries(names.map((name) => [name, from[name]]));

test('19 phones hold back the app and the total; lines that add up are the website alone', () => {
  const held = figures({ active_phones: 19 });
  const ofApp = ['tripsApp', 'tripsPerPhone', 'activePhones', 'searchesNoneApp', 'offline'];
  for (const name of ['trips', ...ofApp, 'stale', 'refused'])
    assert.equal(held[name], TOO_FEW, name);
  assert.equal(held.tripsWebsite, '1,000');
  assert.equal(held.searchesNoneWebsite, '10%');
  assert.equal(held.addedUp, 'website only');
  assert.deepEqual(pick(held, ADDING_UP), {
    tripsShort: '13%',
    nearEmpty: '10',
    mapFast: '56%',
    mapSlow: '37%',
  });
  const shown = figures({ active_phones: 20 });
  assert.ok(!Object.values(shown).includes(TOO_FEW));
  assert.equal(shown.addedUp, 'app and website');
});

test('19 website visits hold back the website and the total; lines that add up are the app alone', () => {
  const held = figures({}, { opens: 19 });
  for (const name of ['trips', 'tripsWebsite', 'searchesNoneWebsite'])
    assert.equal(held[name], TOO_FEW, name);
  assert.equal(held.tripsApp, '300');
  assert.equal(held.addedUp, 'app only');
  assert.deepEqual(pick(held, ADDING_UP), {
    tripsShort: '14%',
    nearEmpty: '10',
    mapFast: '65%',
    mapSlow: '13%',
  });
  assert.ok(!Object.values(figures({}, { opens: 20 })).includes(TOO_FEW));
});

test('with both held back, nothing that adds them up shows', () => {
  const held = figures({ active_phones: 19 }, { opens: 19 });
  for (const name of ADDING_UP) assert.equal(held[name], TOO_FEW, name);
});

test('under 20 trips say so, and neither the total nor the trips per phone gives them away', () => {
  const few = figures({ trips: 19 });
  assert.deepEqual(pick(few, ['trips', 'tripsApp', 'tripsWebsite', 'tripsPerPhone']), {
    trips: TOO_FEW,
    tripsApp: 'under 20',
    tripsWebsite: '1,000',
    tripsPerPhone: TOO_FEW,
  });
  assert.equal(few.activePhones, '100');
  const fewOnWebsite = figures({}, { trips: 19 });
  assert.deepEqual(
    [fewOnWebsite.trips, fewOnWebsite.tripsWebsite, fewOnWebsite.tripsApp],
    [TOO_FEW, 'under 20', '300'],
  );
  const none = figures({ trips: 0, trips_short: 0 }, { opens: 19 });
  assert.deepEqual([none.tripsApp, none.tripsShort], ['under 20', 'under 20']);
  const enough = figures({ trips: 20 }, { trips: 20 });
  assert.deepEqual([enough.trips, enough.tripsApp, enough.tripsPerPhone], ['40', '20', '0.2']);
});

test('first-use success needs 20 first days, however many phones there are', () => {
  const held = figures({ firstDay: { trip: 19 } });
  assert.deepEqual([held.firstUse, held.firstUseTrip], [TOO_FEW, TOO_FEW]);
  const shown = figures({ firstDay: { trip: 19, none: 1 } });
  assert.deepEqual([shown.firstUse, shown.firstUseTrip], ['under 20', 'under 20']);
});

test('a share of a few, or leaving a few out, says so; one of nothing says none', () => {
  assert.equal(figures({ stale_days: 19 }).stale, 'under 20');
  assert.equal(figures({ stale_days: 0 }).stale, 'under 20');
  assert.equal(figures({ stale_days: 20 }).stale, '8%');
  assert.equal(figures({ stale_days: 231 }).stale, 'all but under 20');
  assert.equal(figures({ stale_days: 230 }).stale, '92%');
  assert.equal(figures({ searches: 0, searches_none: 0 }).searchesNoneApp, 'none');
});

test('of two shares side by side, the second is held back when they leave a few between them', () => {
  const firstUse = (routes) => {
    const shown = figures({ firstDay: { trip: 50, routes, none: 50 } });
    return [shown.firstUse, shown.firstUseTrip];
  };
  assert.deepEqual(firstUse(19), ['58%', TOO_FEW]);
  assert.deepEqual(firstUse(undefined), ['50%', TOO_FEW]);
  assert.deepEqual(firstUse(20), ['58%', '42%']);
  const mapLoad = (within8) => {
    const shown = figures({ mapLoad: { 2: 50, 8: within8, none: 50 } }, { mapLoad: {} });
    return [shown.mapFast, shown.mapSlow];
  };
  assert.deepEqual(mapLoad(19), ['42%', TOO_FEW]);
  assert.deepEqual(mapLoad(20), ['42%', '42%']);
});

test('a share near its ends is never rounded to 0% or 100%', () => {
  const stale = (stale_days, notes) => figures({ stale_days, notes }).stale;
  assert.equal(stale(20, 1818), '1.1%');
  assert.equal(stale(20, 40_000), 'under 0.1%');
  assert.equal(stale(9950, 10_000), '99.5%');
  assert.equal(stale(99_980, 100_000), 'over 99.9%');
  assert.equal(figures({ near_empty: 0 }, { near_empty: 20, opens: 9000 }).nearEmpty, 'under 1');
  assert.equal(
    figures({ near_empty: 0, opens: 30 }, { near_empty: 9000, opens: 9000 }).nearEmpty,
    'over 99',
  );
});

const write = (week, issues = [], date = MONDAY) =>
  usageDigestIssue(figuresOf(week), issues, date, WEDNESDAY);
const lineOf = (body, name) => body.split('\n').find((line) => line.includes(name));
const issueOf = (number, body, state = 'closed') => ({ number, state, body });

test('a week with no notes is a digest that shows no number', () => {
  const nothing = { ...WEBSITE, trips: 0, opens: 0, notes: 0, mapLoad: {} };
  const { title, body } = write({ app: { ...nothing }, website: nothing });
  assert.equal(title, 'Usage digest, week of 2027-03-01');
  const cells = body.split('\n').filter((line) => line.startsWith('| ') && !/---|week/.test(line));
  assert.equal(cells.length, 11);
  for (const line of cells) assert.match(line, /\| \**too few to show\** \| no digest \|$/);
});

test('a line that adds up names the one it is about, and the digest says what a share counts', () => {
  const { body } = write({ app: { ...APP, active_phones: 19 }, website: WEBSITE });
  assert.match(lineOf(body, 'closed early'), /\| 13% \(website only\) \|/);
  assert.match(lineOf(body, 'per 100 opens'), /\| 10 \(website only\) \|/);
  assert.match(lineOf(body, 'Map within'), /\| 56% \/ 37% \(website only\) \|/);
  const ofApp = write({ app: APP, website: { ...WEBSITE, opens: 19 } }).body;
  assert.match(lineOf(ofApp, 'closed early'), /\| 14% \(app only\) \|/);
  assert.doesNotMatch(write({ app: APP, website: WEBSITE }).body, /only\)/);
  assert.match(body, /counts cases, not phones/);
});

test("the week before repeats what its issue published, with no digest's line added up again", () => {
  const before = issueOf(4, write({ app: { ...APP, trips: 777 }, website: WEBSITE }).body);
  const { body } = write({ app: APP, website: WEBSITE }, [before], '2027-03-08');
  assert.equal(lineOf(body, 'Trips looked up'), '| **Trips looked up** | **1,300** | **1,777** |');
  assert.equal(
    lineOf(body, 'active phone'),
    '| Trips per active phone | 3.0 (100 phones) | 7.8 (100 phones) |',
  );
  const later = write({ app: APP, website: WEBSITE }, [before], '2027-03-15');
  assert.match(lineOf(later.body, 'Trips looked up'), /\| no digest \|$/, 'two weeks on');
});

test('the hidden line holds what was shown alone, and one changed by hand is not repeated', () => {
  const { body } = write({ app: { ...APP, active_phones: 19, trips: 7 }, website: WEBSITE });
  assert.equal(publishedFigures(body).tripsApp, TOO_FEW);
  assert.doesNotMatch(body, /\b(7|19)\b/);
  for (const changed of ['{"trips":"| <b>"}', '{"trips":5}', '{trips}'])
    assert.equal(publishedFigures(`<!-- usage-digest: ${changed} -->`), null);
});

test('only the fourth digest that shows the share closed early with the app in it asks about the 2 seconds', () => {
  const week = { app: APP, website: WEBSITE };
  const held = { app: { ...APP, active_phones: 3 }, website: { ...WEBSITE, opens: 3 } };
  const websiteOnly = { app: held.app, website: WEBSITE };
  const appOnly = { app: APP, website: held.website };
  const weeks = [week, websiteOnly, held, appOnly, week, websiteOnly, appOnly, week];
  const issues = [];
  const asked = weeks.map((each, index) => {
    const date = new Date(Date.parse(MONDAY) + index * 7 * 86_400_000).toISOString().slice(0, 10);
    const { body } = write(each, issues, date);
    issues.push(issueOf(index + 1, body));
    assert.equal(body.includes('of one alone: app only.'), index === 6);
    return body.includes('are 2 seconds still right?');
  });
  assert.deepEqual(asked, [false, false, false, false, false, false, true, false]);
  assert.ok(!write(held, issues.slice(0, 6), '2027-04-12').body.includes('2 seconds still'));
});

const row = (source, { mapLoad: _, firstDay: __, ...sums }) => ({
  source,
  ...Object.fromEntries(Object.entries(sums).map(([name, sum]) => [name, String(sum)])),
});
const spread = (source, notes) =>
  Object.entries(notes).map(([answer, count]) => ({ source, answer, notes: String(count) }));

/** Cloudflare's SQL API with one made-up week in it. */
function cloudflare({ tables = ['para_counts'], sums, answer } = {}) {
  const queries = [];
  const fetchImpl = async (url, { body }) => {
    queries.push(body);
    if (answer) return new Response(answer);
    if (body.startsWith('SHOW TABLES'))
      return Response.json({ data: tables.map((dataset) => ({ dataset })) });
    const spreadOf = (name) => [
      ...spread('android', APP[name]),
      ...spread('website', WEBSITE[name]),
    ];
    if (body.includes('blob5 AS answer')) return Response.json({ data: spreadOf('mapLoad') });
    if (body.includes('blob6 AS answer')) return Response.json({ data: spreadOf('firstDay') });
    return Response.json({ data: sums ?? [row('android', APP), row('website', WEBSITE)] });
  };
  const retries = { tries: 1 };
  return { queries, reader: countReader({ accountId: 'abc', token: 'x', fetchImpl, retries }) };
}

function tracker({ issues = [], isPrivate = true } = {}) {
  const applied = [];
  return {
    applied,
    isPrivate: async () => isPrivate,
    alertIssues: async () => issues,
    apply: async (action) => {
      applied.push(action);
      return action.number ?? 9;
    },
  };
}

async function run({ reader, digests, now = WEDNESDAY }) {
  const lines = [];
  await runUsageDigest({ reader, digests, now, log: (line) => lines.push(line) });
  return lines;
}

test("a run asks for production's seven days, and writes one issue from sampled sums", async () => {
  const { queries, reader } = cloudflare();
  const digests = tracker({
    issues: [issueOf(4, write({ app: APP, website: WEBSITE }, [], '2027-02-22').body, 'open')],
  });
  const lines = await run({ reader, digests });
  assert.deepEqual(
    digests.applied.map(({ type, number }) => [type, number]),
    [
      ['create', undefined],
      ['close', 4],
    ],
  );
  assert.deepEqual(publishedFigures(digests.applied[0].body), figures());
  const [tables, ...reads] = queries;
  assert.match(tables, /^SHOW TABLES/);
  assert.equal(reads.length, 3);
  for (const sql of reads) {
    assert.match(sql, /FROM para_counts\nWHERE blob1 = 'production' AND blob3 IN \('2027-03-01', /);
    assert.match(sql, /'2027-03-06', '2027-03-07'\)/);
    assert.doesNotMatch(sql, /2027-03-08|\bcount\(/);
    for (const sum of sql.match(/sum\w*\(.*?\) AS/g)) assert.match(sum, /_sample_interval/);
  }
  assert.doesNotMatch(lines.join('\n'), /1,?300|13%|100/, 'no number of the digest is logged');
});

test('each sum reads the column the Worker writes it to', async () => {
  const { queries, reader } = cloudflare();
  await reader.week(MONDAY);
  const sql = queries.join('\n');
  const blank = Object.fromEntries(Object.keys(ANDROID_NOTE).map((field) => [field, '']));
  const columnOf = (field) => {
    const { blobs, doubles } = countPoint('', { ...blank, [field]: 1 });
    const double = doubles.indexOf(1);
    return double >= 0 ? `double${double + 1}` : `blob${blobs.indexOf(1) + 1}`;
  };
  const SUMS = {
    opens: 'opens',
    opensOffline: 'opens_offline',
    trips: 'trips',
    tripsShort: 'trips_short',
    searches: 'searches',
    searchesNone: 'searches_none',
    nearEmpty: 'near_empty',
    isStale: 'stale_days',
    isWeekFirst: 'active_phones',
  };
  for (const [field, name] of Object.entries(SUMS))
    assert.ok(sql.includes(`sum(${columnOf(field)} * _sample_interval) AS ${name}`), field);
  assert.ok(sql.includes(`sumIf(_sample_interval, ${columnOf('refused')} > 0) AS refused_days`));
  const [, mapLoads, firstDays] = queries;
  assert.ok(mapLoads.includes(`${columnOf('mapLoad')} AS answer`));
  assert.ok(firstDays.includes(`${columnOf('firstDay')} AS answer`));
  assert.ok(sql.includes(`${columnOf('source')} AS source`));
  assert.ok(sql.includes(`${columnOf('day')} IN (`));
});

test('a week is read from Wednesday in Manila, and a written one is left as it is', async () => {
  const tuesday = '2027-03-09T15:59:59Z';
  const first = tracker();
  await run({ reader: cloudflare().reader, digests: first, now: tuesday });
  assert.match(first.applied[0].title, /2027-02-22/);

  const { queries, reader } = cloudflare();
  const digests = tracker({ issues: [issueOf(5, write({ app: APP, website: WEBSITE }).body)] });
  await run({ reader, digests });
  assert.deepEqual([queries, digests.applied], [[], []]);
});

test('before the first note, a run ends with a notice and no digest', async () => {
  const { queries, reader } = cloudflare({ tables: ['para_counts_preview'] });
  const digests = tracker();
  const lines = await run({ reader, digests });
  assert.match(lines[0], /^::notice::/);
  assert.equal(queries.length, 1);
  assert.deepEqual(digests.applied, []);
});

test('a repository others can see, or that GitHub will not describe, stops it before any query', async (t) => {
  const answers = [
    { private: false, visibility: 'public' },
    { private: true, visibility: 'internal' },
    {},
    null,
  ];
  for (const answer of answers) {
    t.mock.method(globalThis, 'fetch', async (url) => {
      assert.equal(url, 'https://api.github.com/repos/a/b');
      return answer ? Response.json(answer) : new Response('', { status: 404 });
    });
    const { queries, reader } = cloudflare();
    const digests = gitHub({ repository: 'a/b', token: 'x', label: 'usage-digest' });
    await assert.rejects(run({ reader, digests }), /is not private/);
    assert.deepEqual(queries, []);
  }
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ private: true, visibility: 'private' }),
  );
  assert.equal(await gitHub({ repository: 'a/b', token: 'x' }).isPrivate(), true);
});

test('an answer it cannot use fails the run without quoting it', async () => {
  const sums = [{ ...row('android', APP), trips: 'made-up' }];
  for (const answer of [{ sums }, { answer: '<html>made-up' }]) {
    const { reader } = cloudflare(answer);
    await assert.rejects(reader.week(MONDAY), (error) => !error.message.includes('made-up'));
  }
});

test('with no token the script says so in one line and ends green', () => {
  const script = fileURLToPath(new URL('../../scripts/watch/counts.mjs', import.meta.url));
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot };
  const { status, stdout } = spawnSync(process.execPath, [script], { env, encoding: 'utf8' });
  assert.equal(status, 0);
  assert.match(stdout, /^::notice::CLOUDFLARE_ANALYTICS_TOKEN .*\n$/);
});

test("a failed run keeps one alert of the digest's own, and the next that passes closes it", () => {
  const resultOf = (RESULT) => digestRunResult({ RESULT, RUN_URL: 'https://example.com/1' });
  const [opened] = planAlerts([resultOf('failure')], [], WEDNESDAY);
  assert.equal(opened.type, 'create');
  assert.match(opened.body, /Kept by the usage digest's own workflow/);
  assert.doesNotMatch(opened.body, /watch\.yml/);
  const open = [{ ...issueOf(1, opened.body, 'open'), closedAt: null }];
  const after = (result) => planAlerts([resultOf(result)], open, WEDNESDAY).map(({ type }) => type);
  assert.deepEqual(after('failure'), ['update']);
  assert.deepEqual(after('success'), ['close']);
  assert.deepEqual(planAlerts([resultOf('success')], [], WEDNESDAY), []);
});
