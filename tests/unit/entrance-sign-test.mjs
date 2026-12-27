// An entrance's sign: its full words (src/features/routes/model/entrance.ts), the one picture the
// map and the cards both draw (src/features/routes/cards/entrance-sign-svg.ts), against the sizes
// and colours of Figma's set, which show on the public map with each trip open or none, and how
// they are drawn there (src/features/routes/map/entry-point-layer.ts), on a map and pictures made up
// here; and the same facts in words on the cards (src/features/routes/model/entry-point-words.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/entrance-sign-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entranceSignSvg } from '../../src/features/routes/cards/entrance-sign-svg.ts';
import { showEntryPoints } from '../../src/features/routes/map/entry-point-layer.ts';
import { ENTRY_POINTS, entrancesFromZoom } from '../../src/features/routes/map/entry-point-zoom.ts';
import { STREET_DETAIL_ZOOM } from '../../src/features/routes/map/street-detail-zoom.ts';
import { entranceName } from '../../src/features/routes/model/entrance.ts';
import { entrancesShown } from '../../src/features/routes/model/entrances-shown.ts';
import {
  entranceInWords,
  stationsInWords,
} from '../../src/features/routes/model/entry-point-words.ts';
import { tripStations } from '../../src/features/routes/model/trip-stations.ts';

test('an entrance is named by its way in full, both ways, or the ferry', () => {
  assert.equal(entranceName({ line: 'LRT-1', way: 'Northbound' }), 'Northbound entrance');
  assert.equal(entranceName({ line: 'LRT-2', way: 'Westbound' }), 'Westbound entrance');
  assert.equal(entranceName({ line: 'MRT-3', way: 'Both' }), 'Entrance for both ways');
  assert.equal(entranceName({ line: 'PRFS', way: 'Both' }), 'Ferry station entrance');
});

test('each sign is as wide as Figma draws it, in its line’s colour', () => {
  const rows = [
    ['LRT-1', 'Northbound', 46, '#1d7739'],
    ['LRT-1', 'Southbound', 44, '#1d7739'],
    ['LRT-1', 'Both', 45, '#1d7739'],
    ['LRT-2', 'Eastbound', 44, '#4a3a6b'],
    ['LRT-2', 'Westbound', 49, '#4a3a6b'],
    ['LRT-2', 'Both', 45, '#4a3a6b'],
    ['MRT-3', 'Northbound', 48, '#edc319'],
    ['MRT-3', 'Southbound', 46, '#edc319'],
    ['MRT-3', 'Both', 47, '#edc319'],
    ['PRFS', 'Both', 45, '#003399'],
  ];
  for (const [line, way, width, colour] of rows) {
    const svg = entranceSignSvg({ line, way });
    assert.match(svg, new RegExp(`viewBox="0 0 ${width} 24"`), `${line} ${way}`);
    assert.ok(svg.includes(`fill="${colour}"`), `${line} ${way}`);
  }
});

test('a picture for the map is the same drawing at whole pixels', () => {
  const inside = (svg) => svg.slice(svg.indexOf('>') + 1);
  const entrance = { line: 'MRT-3', way: 'Both' };
  const card = entranceSignSvg(entrance);
  for (const height of [40, 48, 56]) {
    const picture = entranceSignSvg(entrance, height);
    assert.match(picture, new RegExp(`width="\\d+" height="${height}"`));
    assert.equal(inside(picture), inside(card));
  }
});

/** A trip as the published index has it, as far as the entrances read it. */
const trip = (mode, name, routeCode = null) => ({ name, route: { mode, routeCode } });
const at = [121.05, 14.62];
const station = (line, ...bounds) => ({
  line,
  entryPoints: bounds.map((bound) => ({ bound, at })),
});
const STATIONS = [
  station('LRT-1', 'Northbound', 'Southbound'),
  station('LRT-2', 'Eastbound', 'Westbound', 'Both'),
  station('MRT-3', 'Northbound', 'Southbound', 'Both'),
  station('PRFS', 'Both'),
  { line: null },
];
const shown = (open, stations = STATIONS) =>
  entrancesShown(stations, open).map(({ entrance }) => `${entrance.line} ${entrance.way}`);

test('with no trip open every station’s entrances show, at street zoom', () => {
  assert.equal(shown(null).length, 9);
  assert.equal(entrancesFromZoom(null), STREET_DETAIL_ZOOM);
});

test('a train’s trip shows its own line’s, for its way and for both, from zoom 15', () => {
  const south = trip('mrt', 'North Avenue → Taft Avenue', 'MRT-3');
  assert.deepEqual(shown(south), ['MRT-3 Southbound', 'MRT-3 Both']);
  assert.equal(entrancesFromZoom(south), 15);
  const west = trip('lrt', 'Antipolo → Recto', 'LRT-2');
  assert.deepEqual(shown(west), ['LRT-2 Westbound', 'LRT-2 Both']);
});

test('the ferry’s trip, or a train’s whose way cannot be read, shows all of its line’s', () => {
  assert.deepEqual(shown(trip('ferry', 'Escolta → Pinagbuhatan')), ['PRFS Both']);
  const unread = trip('lrt', 'Somewhere → Elsewhere', 'LRT-1');
  assert.deepEqual(shown(unread), ['LRT-1 Northbound', 'LRT-1 Southbound']);
});

test('a jeep’s, a bus’s or the Carousel’s trip shows none', () => {
  for (const mode of ['jeepney', 'bus', 'busway']) {
    const road = trip(mode, 'Monumento → PITX');
    assert.deepEqual(shown(road), []);
    assert.equal(entrancesFromZoom(road), null);
  }
});

test('an entry point whose way its line does not run is not drawn', () => {
  const wrong = [
    station('LRT-2', 'Northbound'),
    station('MRT-3', 'Eastbound'),
    station('PRFS', 'Westbound'),
    station(null, 'Both'),
  ];
  assert.deepEqual(shown(null, wrong), []);
});

/** A sign's picture as the browser makes it, failing while `broken` matches its address. */
let broken = null;
globalThis.Image = class {
  set src(url) {
    const isBroken = broken?.test(decodeURIComponent(url)) ?? false;
    queueMicrotask(() => (isBroken ? this.onerror() : this.onload()));
  }
};
/** A sign by what only its own picture has: its colour, and its way's letters as they start. */
const LRT_1_NORTH = /#1d7739.*M6\.324/;
const MRT_3_SOUTH = /#edc319.*M3\.564/;

/** As much of a MapLibre map as the entrances ask for. */
function fakeMap() {
  const state = { data: null, layer: null, images: new Set(), onMissing: null };
  const source = { setData: (data) => (state.data = data) };
  return {
    state,
    getSource: () => (state.data ? source : undefined),
    addSource: (_, { data }) => source.setData(data),
    getLayer: (id) => (state.layer?.id === id ? state.layer : undefined),
    addLayer: (layer) => (state.layer = { ...layer }),
    setLayerZoomRange: (_, minzoom) => (state.layer.minzoom = minzoom),
    hasImage: (id) => state.images.has(id),
    addImage: (id) => state.images.add(id),
    on: (_, listener) => (state.onMissing = listener),
  };
}
const drawn = ({ state }) =>
  state.data.features.map(({ properties: { line, way } }) => `${line} ${way}`);
const always = () => true;
const NORTH = trip('lrt', 'Dr. Santos → Fernando Poe Jr.', 'LRT-1');
const SOUTH = trip('lrt', 'Fernando Poe Jr. → Dr. Santos', 'LRT-1');

test('a sign is 20, 24, then 28 high as the map comes in, and always drawn', async () => {
  const map = fakeMap();
  await showEntryPoints(map, [station('LRT-2', 'Both')], null, always);
  const { layout } = map.state.layer;
  assert.deepEqual(layout['icon-image'], [
    'step',
    ['zoom'],
    ['get', 'sign20'],
    16,
    ['get', 'sign24'],
    18,
    ['get', 'sign28'],
  ]);
  assert.equal(layout['icon-allow-overlap'], true);
  const { sign20, sign24, sign28 } = map.state.data.features[0].properties;
  const names = [20, 24, 28].map((size) => `entrance-sign-LRT-2-Both-${size}`);
  assert.deepEqual([sign20, sign24, sign28], names);
  assert.deepEqual([...map.state.images], names);
});

test('a picture that fails never leaves the other way’s signs up, and is asked again', async () => {
  const map = fakeMap();
  await showEntryPoints(map, STATIONS, SOUTH, always);
  assert.deepEqual(drawn(map), ['LRT-1 Southbound']);
  broken = LRT_1_NORTH;
  await assert.rejects(showEntryPoints(map, STATIONS, NORTH, always), /LRT-1-Northbound/);
  assert.deepEqual(drawn(map), ['LRT-1 Northbound']);
  assert.ok(!map.state.images.has('entrance-sign-LRT-1-Northbound-24'));
  broken = null;
  await showEntryPoints(map, STATIONS, NORTH, always);
  assert.ok(map.state.images.has('entrance-sign-LRT-1-Northbound-24'));
});

test('one failed picture leaves every other sign drawn', async () => {
  const map = fakeMap();
  broken = MRT_3_SOUTH;
  await assert.rejects(showEntryPoints(map, STATIONS, null, always), /MRT-3-Southbound/);
  broken = null;
  assert.ok(map.state.images.has('entrance-sign-MRT-3-Northbound-24'));
  assert.ok(map.state.images.has('entrance-sign-PRFS-Both-24'));
  assert.equal(map.state.layer.id, ENTRY_POINTS.icon);
});

test('a basemap switch that loses a picture is given it again', async () => {
  const map = fakeMap();
  await showEntryPoints(map, [station('PRFS', 'Both')], null, always);
  map.state.images.clear();
  map.state.onMissing({ id: 'entrance-sign-PRFS-Both-24' });
  map.state.onMissing({ id: 'a-picture-of-the-basemap' });
  assert.deepEqual([...map.state.images], ['entrance-sign-PRFS-Both-24']);
});

test('an answer that comes once the trip has changed draws nothing', async () => {
  const map = fakeMap();
  await showEntryPoints(map, STATIONS, SOUTH, always);
  await showEntryPoints(map, STATIONS, NORTH, () => false);
  assert.deepEqual(drawn(map), ['LRT-1 Southbound']);
});

test('the trip closed, every station’s show again, from street zoom', async () => {
  const map = fakeMap();
  await showEntryPoints(map, STATIONS, SOUTH, always);
  assert.equal(map.state.layer.minzoom, 15);
  await showEntryPoints(map, STATIONS, null, always);
  assert.equal(map.state.layer.minzoom, STREET_DETAIL_ZOOM);
  assert.equal(drawn(map).length, 9);
});

const MIDDLE = [121.05, 14.6];
/** So many metres east and north of MIDDLE. */
const off = (east, north) => [MIDDLE[0] + east / 107_600, MIDDLE[1] + north / 111_200];

test('an entrance in words says how far it is and which way, to the nearest 10 m', () => {
  const south = { line: 'MRT-3', way: 'Southbound' };
  assert.equal(
    entranceInWords(south, off(-42, -42), MIDDLE),
    'Southbound entrance, about 60 m south-west of the middle of the station',
  );
  assert.equal(
    entranceInWords({ line: 'MRT-3', way: 'Both' }, off(40, 0), MIDDLE),
    'Entrance for both ways, about 40 m east of the middle of the station',
  );
  assert.equal(
    entranceInWords({ line: 'PRFS', way: 'Both' }, off(0, 23), MIDDLE),
    'Ferry station entrance, about 20 m north of the middle of the station',
  );
  const ways = [
    [0, 50, 'north'],
    [50, 50, 'north-east'],
    [50, 0, 'east'],
    [50, -50, 'south-east'],
    [0, -50, 'south'],
    [-50, -50, 'south-west'],
    [-50, 0, 'west'],
    [-50, 50, 'north-west'],
    [-5, 50, 'north'],
  ];
  for (const [east, north, way] of ways)
    assert.match(entranceInWords(south, off(east, north), MIDDLE), new RegExp(` m ${way} of the`));
});

test('the way is by the ground, where a degree east is shorter than one north', () => {
  // In plain degrees 67.8° from north, which would be east; on the ground, 67.1°.
  const at = [MIDDLE[0] + 0.000441, MIDDLE[1] + 0.00018];
  assert.match(entranceInWords({ line: 'MRT-3', way: 'Both' }, at, MIDDLE), / m north-east of the/);
});

test('an entrance within 5 m of the station’s middle has no way from it to say', () => {
  const both = { line: 'LRT-2', way: 'Both' };
  const words = (east) => entranceInWords(both, off(east, 0), MIDDLE);
  assert.equal(words(0), 'Entrance for both ways');
  assert.equal(words(4.8), 'Entrance for both ways');
  assert.equal(words(5.2), 'Entrance for both ways, about 10 m east of the middle of the station');
});

/** A station as the published index has it, with an entrance for each of `bounds`. */
const named = (id, line, informal, ...bounds) => ({
  ...station(line, ...bounds),
  id,
  name: `${line} ${informal} Station`,
  informal,
  point: { type: 'Point', coordinates: MIDDLE },
});
const NORTH_AVENUE = named('na', 'MRT-3', 'North Avenue', 'Northbound', 'Southbound');
const MRT_CUBAO = named('mc', 'MRT-3', 'Cubao', 'Northbound', 'Southbound', 'Both');
const LRT_CUBAO = named('lc', 'LRT-2', 'Cubao', 'Eastbound', 'Westbound');
const TAFT = named('ta', 'MRT-3', 'Taft Avenue', 'Northbound', 'Both');
const EVERY = [TAFT, LRT_CUBAO, MRT_CUBAO, NORTH_AVENUE];
const MRT_SOUTH = {
  ...trip('mrt', 'North Avenue → Taft Avenue', 'MRT-3'),
  route: { mode: 'mrt', routeCode: 'MRT-3', headHotspotId: 'na', tailHotspotId: 'ta' },
};
const told = (stations, open) =>
  stationsInWords(stations, open).map(({ name, entrances }) => [
    name,
    ...entrances.map(({ entrance }) => entrance.way),
  ]);

test('the words are of the very entrances the map shows for the trip', () => {
  assert.deepEqual(told([NORTH_AVENUE, MRT_CUBAO], MRT_SOUTH), [
    ['North Avenue', 'Southbound'],
    ['Cubao', 'Southbound', 'Both'],
  ]);
  for (const open of [null, MRT_SOUTH, trip('jeepney', 'Monumento → PITX')]) {
    const words = stationsInWords(EVERY, open).flatMap(({ entrances }) => entrances);
    const signs = entrancesShown(EVERY, open);
    assert.deepEqual(
      words.map(({ entrance }) => entrance),
      signs.map(({ entrance }) => entrance),
    );
  }
});

test('a station with none for the trip’s way is not named; two of one place are, with their line', () => {
  assert.deepEqual(
    told([{ ...NORTH_AVENUE, entryPoints: [{ bound: 'Northbound', at }] }], MRT_SOUTH),
    [],
  );
  assert.deepEqual(
    told([LRT_CUBAO, MRT_CUBAO], null).map(([name]) => name),
    ['LRT-2 Cubao Station', 'MRT-3 Cubao Station'],
  );
});

test('a trip’s card lists where its ride starts and ends, and leaves the line’s rest for a screen reader', () => {
  const ids = ({ ends, others }) => [ends.map(({ id }) => id), others.map(({ id }) => id)];
  const picks = { rows: [{ id: 'mc' }], start: null, picked: null, endPicked: null };
  const of = (open, more = {}) => ids(tripStations(open, EVERY, { ...picks, ...more }));
  assert.deepEqual(of(MRT_SOUTH), [['na', 'ta'], ['mc']]);
  assert.deepEqual(of(MRT_SOUTH, { start: 'mc' }), [['mc', 'ta'], ['na']]);
  assert.deepEqual(of(MRT_SOUTH, { picked: 'mc' }), [['na', 'mc'], ['ta']]);
  assert.deepEqual(of(MRT_SOUTH, { endPicked: 'from' }), [['na'], ['mc', 'ta']]);
  assert.deepEqual(of(MRT_SOUTH, { endPicked: 'to' }), [['na', 'ta'], ['mc']]);
  assert.deepEqual(of(trip('jeepney', 'Monumento → PITX')), [[], []]);
});

test('a trip opened from Routes near lists where the commuter boards, not its Start', () => {
  const picks = { rows: [{ id: 'mc' }], picked: null, endPicked: null };
  const of = (more) => {
    const { ends, others } = tripStations(MRT_SOUTH, EVERY, { ...picks, ...more });
    return [ends.map(({ id }) => id), others.map(({ id }) => id)];
  };
  assert.deepEqual(of({ boardAt: 'mc' }), [['mc', 'ta'], ['na']]);
  // Boarded at its End, one station once; a start picked comes first; none known, its own Start.
  assert.deepEqual(of({ boardAt: 'ta' }), [['ta'], ['mc', 'na']]);
  assert.deepEqual(of({ boardAt: 'mc', start: 'na' }), [['na', 'ta'], ['mc']]);
  assert.deepEqual(of({ boardAt: null }), [['na', 'ta'], ['mc']]);
});

test('a trip’s stations with no entrance marked are left out, at its ends and between', () => {
  const hotspots = [
    { ...NORTH_AVENUE, entryPoints: undefined },
    { ...MRT_CUBAO, entryPoints: [] },
    TAFT,
    named('ay', 'MRT-3', 'Ayala', 'Both'),
  ];
  const picks = { rows: [{ id: 'mc' }, { id: 'ay' }], picked: null, endPicked: null };
  const { ends, others } = tripStations(MRT_SOUTH, hotspots, picks);
  assert.deepEqual(
    ends.map(({ id }) => id),
    ['ta'],
  );
  assert.deepEqual(
    others.map(({ id }) => id),
    ['ay'],
  );
});
