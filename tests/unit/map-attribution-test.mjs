// The map's credits (src/features/routes/map/map-attribution.ts), kept in one place: the Map Data
// Source sheet lists all its rows, with Overture's beside them (data-source-credits.ts), and the
// map's corner elsewhere shows the credits among them, OpenFreeMap's while its tiles are drawn.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-attribution-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mapAttribution, mapCredits } from '../../src/features/routes/map/map-attribution.ts';
import { OPENFREEMAP_HOST } from '../../src/shared/config/basemap-host.ts';

const OURS = 'https://tiles.para.ph';

test("on Para's own tiles, the five rows in Figma's order, OpenMapTiles credited for the styles", () => {
  assert.deepEqual(
    mapCredits(OURS).map(({ title, href }) => [title, href]),
    [
      ['© Para contributors · ODbL', 'https://github.com/ParaOrg/Para#data-and-licence'],
      ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
      ['© OpenMapTiles', 'https://openmaptiles.org'],
      ['OSRM', 'https://project-osrm.org'],
      ['Improve map', 'https://www.openstreetmap.org/fixthemap'],
    ],
  );
});

test("on OpenFreeMap's tiles it has a row of its own, before OpenMapTiles' and the rest", () => {
  const ours = mapCredits(OURS);
  const theirs = mapCredits(OPENFREEMAP_HOST);
  const [openFreeMap] = theirs.splice(2, 1);
  assert.deepEqual(
    [openFreeMap.title, openFreeMap.href],
    ['OpenFreeMap', 'https://openfreemap.org'],
  );
  assert.deepEqual(theirs, ours);
});

test("OpenStreetMap's row leads to its licence and names it", () => {
  const row = mapCredits(OURS).find(({ title }) => title === '© OpenStreetMap contributors');
  assert.equal(row.href, 'https://www.openstreetmap.org/copyright');
  assert.match(row.description, /ODbL/);
});

test('every credit says what of the map it is; Improve map is a link, not a credit', () => {
  for (const credit of mapCredits(OURS)) {
    assert.equal(
      credit.isCredit,
      credit.description !== undefined,
      `${credit.title}: a credit has a description, and only a credit does`,
    );
  }
});

test("the map's corner shows the four credits as links in a new tab, and not Improve map", () => {
  const line = mapAttribution(OURS);
  const links = [...line.matchAll(/<a href="([^"]+)" target="_blank" rel="noreferrer">/g)];
  assert.deepEqual(
    links.map((m) => m[1]),
    mapCredits(OURS)
      .filter((c) => c.isCredit)
      .map((c) => c.href),
  );
  assert.doesNotMatch(line, /Improve map/);
  assert.match(mapAttribution(OPENFREEMAP_HOST), />OpenFreeMap<.*>© OpenMapTiles</);
});
