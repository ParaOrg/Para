// What a hotspot's draft holds (src/features/studio/data/hotspot-save-input.ts):
// its stop row, from hotspotColumns, and its route links, from hotspotLinks.
// Both are pure; saveHotspotDraft and saveNewPlaceDraft store what they answer.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/hotspot-save-input-test.mjs
//
// These checks once ran through the direct save (saveHotspot), which wrote the
// same row and links to the approved tables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { boundPreview } from '../../src/features/studio/data/bound-preview.ts';
import {
  hotspotPayloadOf,
  isOverOthersEntryPoints,
  NOTHING_KEPT,
} from '../../src/features/studio/data/hotspot-draft-state.ts';
import { hotspotColumns, hotspotLinks } from '../../src/features/studio/data/hotspot-save-input.ts';
import { owedLinks, placeToCheck } from '../../src/features/studio/data/place-links.ts';
import { nearOutline } from '../../src/features/studio/data/near-outline.ts';
import {
  boundsOffered,
  entranceFor,
  entryPointsToSave,
  stationOf,
} from '../../src/features/studio/drawing/station-entry-points.ts';
import { boundToSave, takesBound } from '../../src/features/studio/data/takes-bound.ts';

const ring = [
  [121.04, 14.7],
  [121.0401, 14.7],
  [121.0401, 14.7001],
  [121.04, 14.7001],
];
const input = {
  hotspotId: null,
  kind: 'hintuan',
  name: 'Tala Ilalim',
  informal: 'Tala',
  aliases: [],
  note: '',
  ring,
  directions: [],
  hotspots: [],
};

// The expected rows are spelled out, not computed by the code under test.
const POLYGON = { type: 'Polygon', coordinates: [[...ring, ring[0]]] };
const CENTRE = { type: 'Point', coordinates: [121.04005, 14.70005] };
/** A line that runs through the box: its second vertex is the first one inside it. */
const THROUGH = [
  [121.0399, 14.70005],
  [121.04005, 14.70005],
  [121.0402, 14.70005],
];
const AWAY = [
  [121.1, 14.8],
  [121.11, 14.8],
];
/** A direction as the studio holds it, as far as the links read it. */
const direction = (id, line, route = { mode: 'jeepney', line: null }) => ({
  id,
  routeId: 'r' + id,
  reversed: false,
  shape: { type: 'LineString', coordinates: line },
  segments: [],
  route,
});
/** The links of `input` and `over`, for a hotspot on no train line. */
const linksOf = (over, line = null) => {
  const whole = { ...input, ...over };
  return hotspotLinks(whole, hotspotColumns(whole).ring, line);
};

test('a hotspot holds its normalised name, kind, outline and centre', () => {
  const { row } = hotspotColumns({
    ...input,
    name: '  Tala   Ilalim ',
    informal: 'Tala',
    aliases: ['Tala Bridge'],
    note: ' Under the flyover ',
  });
  assert.deepEqual(row, {
    name: 'Tala Ilalim',
    informal: 'Tala',
    aliases: ['Tala Bridge'],
    kind: 'hintuan',
    note: 'Under the flyover',
    area: POLYGON,
    point: CENTRE,
  });
});

test('an informal name that is the name in other letters, or blank, is held as null', () => {
  const same = hotspotColumns({ ...input, name: 'Tala', informal: 'TALA', note: '' }).row;
  assert.equal(same.informal, null);
  assert.equal(same.note, null);
  assert.equal(hotspotColumns({ ...input, name: 'Tala', informal: '' }).row.informal, null);
});

test('the outline is rounded to six decimals', () => {
  const { row } = hotspotColumns({
    ...input,
    ring: ring.map(([x, y]) => [x + 0.00000004, y + 0.00000004]),
  });
  assert.deepEqual(row.area, POLYGON);
  assert.deepEqual(row.point, CENTRE);
});

test('a hotspot with no corners to speak of, or no name, is refused', () => {
  assert.throws(
    () => hotspotColumns({ ...input, ring: ring.slice(0, 2) }),
    /at least three corners/,
  );
  assert.throws(() => hotspotColumns({ ...input, name: '   ' }), /needs a name/);
});

test('a hintuan with no line through it has no links', () => {
  assert.deepEqual(linksOf({ directions: [direction('v1', AWAY)] }), []);
});

test('a hintuan is linked to each line that passes through it, at the vertex it meets the box', () => {
  assert.deepEqual(linksOf({ directions: [direction('v1', THROUGH), direction('v2', AWAY)] }), [
    { directionId: 'v1', sequence: 1 },
  ]);
});

test("a hintuan's ticked directions are ignored: its links are worked out from the ground", () => {
  const links = linksOf({
    directionIds: ['v2'],
    directions: [direction('v1', THROUGH), direction('v2', AWAY)],
  });
  assert.deepEqual(links, [{ directionId: 'v1', sequence: 1 }]);
});

test('a terminal is linked to the directions ticked, and to no others, in the ticked order', () => {
  const links = linksOf({
    kind: 'terminal',
    directionIds: ['v2', 'v1', 'gone'],
    directions: [direction('v1', THROUGH), direction('v2', AWAY), direction('v3', THROUGH)],
  });
  // v2 never enters the box: sequence 0, still a valid ordered link. v3 was not ticked; "gone" is no saved direction.
  assert.deepEqual(links, [
    { directionId: 'v2', sequence: 0 },
    { directionId: 'v1', sequence: 1 },
  ]);
});

test('a terminal with none ticked has no links', () => {
  assert.deepEqual(
    linksOf({ kind: 'terminal', directionIds: [], directions: [direction('v1', THROUGH)] }),
    [],
  );
});

test('a station is linked to the train of its line and the jeep passing it, not to the other line', () => {
  const links = linksOf(
    {
      directions: [
        direction('v1', THROUGH),
        direction('v2', THROUGH, { mode: 'lrt', routeCode: 'LRT-1' }),
        direction('v3', THROUGH, { mode: 'mrt', routeCode: 'MRT-3' }),
      ],
    },
    'LRT-1',
  );
  assert.deepEqual(links, [
    { directionId: 'v1', sequence: 1 },
    { directionId: 'v2', sequence: 1 },
  ]);
});

// ---------------------------------------------------------------- an ikot's terminals (0021)

test("a terminal's links are the ticked directions and every ikot through its outline", () => {
  const links = linksOf({
    kind: 'terminal',
    // 'ikot' is ticked as well (a link it already had): it is not the owner's to pick.
    directionIds: ['plain', 'ikot'],
    directions: [
      direction('plain', THROUGH),
      direction('ikot', THROUGH, { mode: 'jeepney', isLoop: true }),
      direction('other-ikot', THROUGH, { mode: 'jeepney', isLoop: true }),
    ],
  });
  assert.deepEqual(links.map((l) => l.directionId).sort(), ['ikot', 'other-ikot', 'plain']);
});

test('an ikot the outline no longer meets loses its link on a terminal save', () => {
  const links = linksOf({
    kind: 'terminal',
    directionIds: ['ikot'],
    directions: [direction('ikot', AWAY, { mode: 'jeepney', isLoop: true })],
  });
  assert.deepEqual(links, []);
});

test('a new hintuan, as the route save panel makes it, is linked to the road direction it stands beside, and only on its right', () => {
  // The box's south edge is on 14.7; a road 12 m south of it, a direction each way along it.
  const south = 14.7 - 12 / 111_320;
  const end = (id, lng) => ({
    id,
    name: id,
    informal: null,
    kind: 'terminal',
    point: { type: 'Point', coordinates: [lng, south] },
    area: null,
    line: null,
  });
  const westward = [
    [121.0405, south],
    [121.0395, south],
  ];
  const ends = { mode: 'jeepney', headHotspotId: 'East', tailHotspotId: 'West' };
  const links = linksOf({
    // Every saved hotspot, as useNewPlaceSave hands them: the route's ends are among them.
    hotspots: [end('East', 121.0405), end('West', 121.0395)],
    directions: [
      // Going west the box, to the north, is on the right; going east it is on the left.
      direction('west', westward, ends),
      { ...direction('east', [...westward].reverse(), ends), reversed: true },
    ],
  });
  assert.deepEqual(links, [{ directionId: 'west', sequence: 0 }]);
});

// ---------------------------------------------------------------- a box's bound, and its place (ADR 0021)

const M_LAT = 1 / 111_320;
const M_LNG = M_LAT / Math.cos((14.7 * Math.PI) / 180);
/** A point so many metres east and north of the made-up place's middle. */
const at = (east, north) => [121.04 + east * M_LNG, 14.7 + north * M_LAT];
/** A 16 m box round a point, of the place "Philcoa" unless told otherwise. */
const box = (id, [east, north], over = {}) => {
  const corners = [
    at(east - 8, north - 8),
    at(east + 8, north - 8),
    at(east + 8, north + 8),
    at(east - 8, north + 8),
  ];
  return {
    id,
    name: id,
    informal: 'Philcoa',
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: at(east, north) },
    area: { type: 'Polygon', coordinates: [[...corners, corners[0]]] },
    note: null,
    line: null,
    createdAt: id,
    ...over,
  };
};
const NORTH_END = box('north-end', [0, 1000], { informal: null, kind: 'terminal' });
const SOUTH_END = box('south-end', [0, -1000], { informal: null, kind: 'terminal' });
const southward = Array.from({ length: 101 }, (_, i) => at(0, 1000 - i * 20));
const ENDS = { mode: 'jeepney', headHotspotId: 'north-end', tailHotspotId: 'south-end' };
/** One road, ridden both ways through "Philcoa"; "Underpass" is 20 m to its west, on the right going south. */
const BOTH_WAYS = [
  direction('south', southward, ENDS),
  { ...direction('north', [...southward].reverse(), ENDS), reversed: true },
];
/** The place's two boxes, "Philcoa" with this bound, among the route's own ends. */
const placeOf = (bound, over = {}) => [
  NORTH_END,
  SOUTH_END,
  box('Philcoa', [0, 0], { ...(bound ? { bound } : {}), ...over }),
  box('Underpass', [-20, 0]),
];
const idsOf = (links) => links.map((l) => l.directionId).sort();
/** Every hintuan's links as a save of it writes them, as saved links. */
const savedLinks = (hotspots) =>
  hotspots
    .filter((h) => h.kind === 'hintuan')
    .flatMap((h) =>
      hotspotLinks(
        {
          ...input,
          hotspotId: h.id,
          name: h.name,
          informal: h.informal ?? '',
          directions: BOTH_WAYS,
          hotspots,
        },
        hotspotRing(h),
        null,
        h.bound,
      ).map((l) => ({ ...l, hotspotId: h.id })),
    );
/** The boxes to look at once `id` is published among `hotspots`, having been `before`. */
const toCheck = (id, before, hotspots) => {
  const { check } = placeToCheck({ now: hotspots.find((h) => h.id === id), before }, hotspots);
  return hotspots.filter((h) => check.includes(h.id));
};
const linkedTo = (links, id) => idsOf(links.filter((l) => l.hotspotId === id));

test('a box with a bound is linked only to the directions going its way; the draft says it', () => {
  const links = savedLinks(placeOf('Northbound'));
  assert.deepEqual(linkedTo(links, 'Philcoa'), ['north']);
  assert.deepEqual(linkedTo(savedLinks(placeOf(null)), 'Philcoa'), ['north', 'south']);
});

test("a terminal's bound takes no tick away, only an ikot going the other way", () => {
  const links = hotspotLinks(
    {
      ...input,
      kind: 'terminal',
      directionIds: ['south'],
      directions: [BOTH_WAYS[0], direction('ikot', southward, { mode: 'jeepney', isLoop: true })],
    },
    hotspotRing(box('Philcoa', [0, 0])),
    null,
    'Northbound',
  );
  assert.deepEqual(idsOf(links), ['south']);
});

test('a bound gives the direction that now skips the box to the other box of its place', () => {
  const before = savedLinks(placeOf(null));
  const bounded = placeOf('Northbound');
  // The box itself is saved first: its links are already the new ones.
  const saved = [
    ...before.filter((l) => l.hotspotId !== 'Philcoa'),
    ...savedLinks(bounded).filter((l) => l.hotspotId === 'Philcoa'),
  ];
  assert.deepEqual(linkedTo(saved, 'Underpass'), []);
  const hintuans = toCheck('Philcoa', box('Philcoa', [0, 0]), bounded);
  assert.deepEqual(hintuans.map((h) => h.id).sort(), ['Philcoa', 'Underpass']);
  const owed = owedLinks(hintuans, bounded, BOTH_WAYS, saved);
  assert.deepEqual(
    owed.map(({ hotspot, links }) => [hotspot.id, idsOf(links)]),
    [['Underpass', ['south']]],
  );
});

test("the place's links are the same whichever box is saved first, and what each route lists", () => {
  const bounded = placeOf('Northbound');
  const ofRoutes = BOTH_WAYS.flatMap((v) => {
    const ends = v.reversed
      ? { from: SOUTH_END, to: NORTH_END }
      : { from: NORTH_END, to: SOUTH_END };
    return hintuansAlong(v.shape.coordinates, bounded, v.route, ends).map(
      ({ hotspot, index }) => `${hotspot.id}:${v.id}:${index}`,
    );
  }).sort();
  const all = (links) => links.map((l) => `${l.hotspotId}:${l.directionId}:${l.sequence}`).sort();
  for (const id of ['Philcoa', 'Underpass']) {
    // The links from before the bound but for the box saved first; then what its publish owes.
    let links = [
      ...savedLinks(placeOf(null)).filter((l) => l.hotspotId !== id),
      ...savedLinks(bounded).filter((l) => l.hotspotId === id),
    ];
    const hintuans = toCheck(id, box(id, [0, 0]), bounded);
    for (const owed of owedLinks(hintuans, bounded, BOTH_WAYS, links))
      links = [
        ...links.filter((l) => l.hotspotId !== owed.hotspot.id),
        ...owed.links.map((l) => ({ ...l, hotspotId: owed.hotspot.id })),
      ];
    assert.deepEqual(all(links), ofRoutes, `${id} saved first`);
    assert.deepEqual(owedLinks(hintuans, bounded, BOTH_WAYS, links), [], 'saved again, none owed');
  }
});

test('the bound taken off, the other box gives the direction back', () => {
  const free = placeOf(null);
  const saved = [
    ...savedLinks(free).filter((l) => l.hotspotId === 'Philcoa'),
    ...savedLinks(placeOf('Northbound')).filter((l) => l.hotspotId === 'Underpass'),
  ];
  const hintuans = toCheck('Philcoa', placeOf('Northbound')[2], free);
  assert.deepEqual(
    owedLinks(hintuans, free, BOTH_WAYS, saved).map((o) => [o.hotspot.id, o.links]),
    [['Underpass', []]],
  );
});

test('a bounded box moved to another place by its name: both places are looked at', () => {
  const moved = [...placeOf('Northbound', { informal: 'Quezon Memorial' })];
  moved.push(box('Circle', [40, 0], { informal: 'Quezon Memorial' }));
  const hintuans = toCheck('Philcoa', placeOf('Northbound')[2], moved);
  assert.deepEqual(hintuans.map((h) => h.id).sort(), ['Circle', 'Philcoa', 'Underpass']);
});

test('with no bound at the place the published hintuan alone is looked at; one with no other, only for its own bound', () => {
  const free = placeOf(null);
  const idsToCheck = (id, before) => toCheck(id, before, free).map((h) => h.id);
  assert.deepEqual(idsToCheck('Philcoa', free[2]), ['Philcoa']);
  assert.deepEqual(idsToCheck('Philcoa', null), ['Philcoa']);
  assert.deepEqual(idsToCheck('north-end', NORTH_END), []);
  const lone = (over) => [box('Philcoa', [0, 0], over)];
  const bounded = lone({ bound: 'Northbound' });
  assert.deepEqual(toCheck('Philcoa', lone()[0], lone()), []);
  assert.deepEqual(toCheck('Philcoa', null, bounded), bounded);
  assert.deepEqual(toCheck('Philcoa', bounded[0], lone()), lone());
});

test("another box's link to a route not on the map now is kept", () => {
  const bounded = placeOf('Northbound');
  const saved = [{ hotspotId: 'Underpass', directionId: 'taken-down', sequence: 7 }];
  const [, , , underpass] = bounded;
  const [owed] = owedLinks([underpass], bounded, BOTH_WAYS, saved);
  assert.deepEqual(idsOf(owed.links), ['south', 'taken-down']);
  assert.equal(owed.links.find((l) => l.directionId === 'taken-down').sequence, 7);
});

// ---------------------------------------------------------------- what the panel says of a bound, before its save

/** The panel's preview of `id` with its bound among `hotspots`, and the links a save of it writes. */
const previewOf = (id, hotspots, lines = BOTH_WAYS) => {
  const hotspot = hotspots.find((h) => h.id === id);
  const ring = hotspotRing(hotspot);
  const { name, informal, bound } = hotspot;
  const linked = (saidBound) =>
    hotspotLinks(
      { ...input, hotspotId: id, name, informal: informal ?? '', directions: lines, hotspots },
      ring,
      null,
      saidBound,
    ).map((l) => l.directionId);
  const stopping = new Set(linked(bound));
  const preview = boundPreview(
    { ring, line: null, bound, box: hotspot, hotspots },
    lines,
    stopping,
  );
  const ids = (rows) => rows.map((v) => v.id).sort();
  return {
    stopping: [...stopping].sort(),
    withNone: linked(null).sort(),
    skipped: ids(preview.skipped),
    lost: ids(preview.lost),
    unclear: ids(preview.unclear),
    ownEnds: ids(preview.ownEnds),
    isUnused: preview.isUnused,
  };
};

test('the preview skips exactly the directions its save leaves out, whichever the bound', () => {
  for (const bound of ['Northbound', 'Southbound', 'Eastbound', 'Westbound']) {
    const { stopping, skipped, withNone } = previewOf('Philcoa', placeOf(bound));
    assert.deepEqual([...stopping, ...skipped].sort(), withNone, bound);
  }
  assert.deepEqual(previewOf('Philcoa', placeOf('Northbound')).skipped, ['south']);
});

test('a skipped direction is lost only where no other box of the place takes it', () => {
  const place = placeOf('Northbound');
  // "Underpass" stands beside the road, on the right going south: its links gain the direction.
  assert.deepEqual(previewOf('Philcoa', place).lost, []);
  assert.deepEqual(linkedTo(savedLinks(place), 'Underpass'), ['south']);
  const alone = place.filter((h) => h.id !== 'Underpass');
  assert.deepEqual(previewOf('Philcoa', alone).lost, ['south']);
  // Another place's box is no stop of this one.
  const apart = [...alone, box('Underpass', [-20, 0], { informal: 'Quezon Memorial' })];
  assert.deepEqual(previewOf('Philcoa', apart).lost, ['south']);
  // Nor is one the direction skips too.
  const both = [...alone, box('Overpass', [0, 40], { bound: 'Northbound' })];
  assert.deepEqual(previewOf('Philcoa', both).lost, ['south']);
  // The direction's own end is a stop of its place, whichever way it goes there.
  const ending = [NORTH_END, { ...SOUTH_END, informal: 'Philcoa' }, alone[2]];
  assert.deepEqual(previewOf('Philcoa', ending).lost, []);
});

test('a road across the bound keeps every direction, each said to be unclear, and does not say that none goes its way', () => {
  const across = {
    skipped: [],
    lost: [],
    unclear: ['north', 'south'],
    ownEnds: [],
    isUnused: false,
  };
  const { stopping, withNone, ...said } = previewOf('Philcoa', placeOf('Eastbound'));
  assert.deepEqual(stopping, withNone);
  assert.deepEqual(said, across);
});

test('beside the road too: kept because its way is unclear, or because it goes the box’s way', () => {
  const beside = (bound) => [NORTH_END, SOUTH_END, box('Underpass', [-20, 0], { bound })];
  const south = previewOf('Underpass', beside('Southbound'));
  assert.deepEqual([south.stopping, south.unclear, south.isUnused], [['south'], [], false]);
  const east = previewOf('Underpass', beside('Eastbound'));
  assert.deepEqual([east.stopping, east.unclear, east.isUnused], [['south'], ['south'], false]);
  const north = previewOf('Underpass', beside('Northbound'));
  assert.deepEqual([north.stopping, north.skipped, north.isUnused], [[], ['south'], true]);
});

test('a direction’s own end stays its stop: said so where it does not go the box’s way, never unclear or skipped', () => {
  const said = (bound) => {
    const ends = [NORTH_END, { ...SOUTH_END, kind: 'hintuan', bound }];
    const { stopping, skipped, unclear, ownEnds, isUnused } = previewOf('south-end', ends);
    assert.deepEqual([stopping, skipped, unclear, isUnused], [['north', 'south'], [], [], false]);
    return ownEnds;
  };
  assert.deepEqual(said('Northbound'), ['south']);
  assert.deepEqual(said('Southbound'), ['north']);
  assert.deepEqual(said('Eastbound'), ['north', 'south']);
});

test('where only its own end stops there, going the other way, the bound is not said to be unused', () => {
  const ends = [NORTH_END, { ...SOUTH_END, kind: 'hintuan', bound: 'Northbound' }];
  const { stopping, ownEnds, isUnused } = previewOf('south-end', ends, [BOTH_WAYS[0]]);
  assert.deepEqual([stopping, ownEnds, isUnused], [['south'], ['south'], false]);
});

test('no preview until the outline has three corners', () => {
  const hotspots = placeOf('Northbound');
  const bounded = { line: null, bound: 'Northbound', box: hotspots[2], hotspots };
  const ring = hotspotRing(hotspots[2]);
  for (const corners of [0, 1, 2])
    assert.equal(
      boundPreview({ ...bounded, ring: ring.slice(0, corners) }, BOTH_WAYS, new Set()),
      null,
    );
  assert.notEqual(boundPreview({ ...bounded, ring: ring.slice(0, 3) }, BOTH_WAYS, new Set()), null);
});

test('the directions an outline can reach are all it is linked to, and no more are asked', () => {
  const far = direction('far', AWAY, ENDS);
  const lines = [...BOTH_WAYS, far, direction('slot', [], ENDS)];
  for (const id of ['Philcoa', 'Underpass']) {
    const ring = hotspotRing(placeOf(null).find((h) => h.id === id));
    assert.deepEqual(nearOutline(ring, lines), BOTH_WAYS);
  }
  assert.deepEqual(nearOutline([], lines), []);
});

test('with no route by the box, no route goes its way', () => {
  const { stopping, withNone, ...said } = previewOf('Philcoa', placeOf('Northbound'), []);
  assert.deepEqual([stopping, withNone], [[], []]);
  assert.deepEqual(said, { skipped: [], lost: [], unclear: [], ownEnds: [], isUnused: true });
});

test('a bound is offered on a hintuan of the road, not on a station of a train, the ferry or MRT-7', () => {
  assert.equal(takesBound('hintuan', null, null), true);
  assert.equal(takesBound('hintuan', 'EDSA-C', null), true);
  assert.equal(takesBound('terminal', null, null), false);
  for (const line of ['LRT-1', 'LRT-2', 'MRT-3', 'PRFS'])
    assert.equal(takesBound('hintuan', line, { line, note: null }), false, line);
  // MRT-7 does not run yet, so its stations hold no line: their import's note tells them.
  const station = (note) => takesBound('hintuan', null, { line: null, note });
  assert.equal(station('OpenStreetMap way/1234, its outline as mapped, 2026-10-14'), false);
  assert.equal(station('OpenStreetMap relation/99'), false);
  assert.equal(station(null), true);
  assert.equal(station('Beside the OpenStreetMap way/1234 footbridge'), true);
});

// ---------------------------------------------------------------- the bound a save says, and the one it leaves

/** What a save of Philcoa's form stores: `opened` and `chosen` its bounds, over what the box has. */
const savedAs = ({ opened, chosen, said = false, approved = null, drafted }) => {
  const { stop, links } = hotspotPayloadOf(
    {
      ...input,
      hotspotId: 'Philcoa',
      name: 'Philcoa Uncle Johns',
      informal: 'Philcoa',
      ring: hotspotRing(box('Philcoa', [0, 0])),
      directions: BOTH_WAYS,
      hotspots: placeOf(approved),
      bound: boundToSave(opened, chosen, said),
    },
    { ...NOTHING_KEPT, bound: drafted, approved: { bound: approved, entryPoints: [] } },
  );
  const linked = links.map((l) => l.route_variant_id).sort();
  return { bound: 'bound' in stop ? stop.bound : 'left as it is', linked };
};
const BOTH = ['north', 'south'];

test('a name fixed on a page from before a bound was published leaves that bound, and links by it', () => {
  assert.deepEqual(savedAs({ opened: null, chosen: null, approved: 'Northbound' }), {
    bound: 'left as it is',
    linked: ['north'],
  });
});

test('a draft saved again goes on saying its bound, and that it takes one off', () => {
  const again = { opened: 'Northbound', chosen: 'Northbound', drafted: 'Northbound' };
  assert.deepEqual(savedAs(again), { bound: 'Northbound', linked: ['north'] });
  const off = { opened: null, chosen: null, drafted: null, approved: 'Northbound' };
  assert.deepEqual(savedAs(off), { bound: null, linked: BOTH });
});

test('None chosen takes a bound off, a published one and a draft’s; on a box with none it says nothing', () => {
  const none = { opened: 'Northbound', chosen: null };
  assert.deepEqual(savedAs({ ...none, approved: 'Northbound' }), { bound: null, linked: BOTH });
  assert.deepEqual(savedAs({ ...none, drafted: 'Northbound' }), {
    bound: 'left as it is',
    linked: BOTH,
  });
  assert.deepEqual(savedAs({ opened: null, chosen: null }), {
    bound: 'left as it is',
    linked: BOTH,
  });
});

test('a form whose first save stored a bound can still take it off, back at the one it opened with', () => {
  // A publish refused after its draft was stored leaves the form open.
  const back = { opened: null, chosen: null, drafted: 'Northbound', approved: 'Southbound' };
  assert.deepEqual(savedAs({ ...back, said: true }), { bound: null, linked: BOTH });
});

// ------------------------------------------------------------- entry points
/** What the draft says of a station's entry points, saved from a form that opened on `opened`. */
const entriesSaid = ({ opened, edit = (points) => points, said = false, drafted, approved }) => {
  const station = stationOf({ line: 'MRT-3', entryPoints: opened });
  const now = { ...station, points: edit(station.points), isSaid: said };
  const payload = hotspotPayloadOf(
    { ...input, line: 'MRT-3', entryPoints: entryPointsToSave(now) },
    {
      line: 'MRT-3',
      entryPoints: drafted,
      approved: { bound: null, entryPoints: approved ? [NORTH] : [] },
    },
  );
  return payload.entry_points?.map((e) => e.bound) ?? 'left as they are';
};
const NORTH = { bound: 'Northbound', at: [121.04, 14.7] };
const EITHER = { bound: 'Both', at: [121.0401, 14.7] };

test('a page from before another editor’s entry points were published leaves them alone', () => {
  assert.equal(entriesSaid({ opened: [], approved: true }), 'left as they are');
  assert.equal(entriesSaid({ opened: undefined, approved: true }), 'left as they are');
  // Added and taken off again: as it opened.
  const back = (points) => points.map((p) => ({ ...p, at: [...p.at] }));
  assert.equal(entriesSaid({ opened: [NORTH], edit: back, approved: true }), 'left as they are');
});

test('changed entry points are said, and all of them deleted is said as none', () => {
  const south = (points) => points.map((p) => ({ ...p, bound: 'Southbound' }));
  assert.deepEqual(entriesSaid({ opened: [NORTH], edit: south, approved: true }), ['Southbound']);
  const turned = (points) => [...points].reverse();
  const order = entriesSaid({ opened: [NORTH, EITHER], edit: turned, approved: true });
  assert.deepEqual(order, ['Both', 'Northbound'], 'their order is theirs too');
  assert.deepEqual(entriesSaid({ opened: [NORTH], edit: () => [], approved: true }), []);
});

test('a draft that says entry points goes on saying them, none at all included', () => {
  const again = { opened: [NORTH], drafted: [NORTH], approved: false };
  assert.deepEqual(entriesSaid(again), ['Northbound']);
  assert.deepEqual(entriesSaid({ opened: [], drafted: [], approved: true }), []);
  // The form still open on a draft it stored: back as they opened, and still said.
  const undone = { opened: [NORTH], drafted: [], said: true, approved: true };
  assert.deepEqual(entriesSaid(undone), ['Northbound']);
});

test('entry points are not saved over others published since the form opened', () => {
  const isOver = (openedEntryPoints, published, entryPoints = [EITHER]) =>
    isOverOthersEntryPoints(
      { ...input, entryPoints, openedEntryPoints },
      { line: 'MRT-3', approved: { bound: null, entryPoints: published } },
    );
  assert.equal(isOver([], [NORTH]), true, 'the page showed none');
  assert.equal(isOver(undefined, [NORTH]), true);
  assert.equal(isOver([NORTH], []), true, 'theirs were taken off');
  assert.equal(isOver([NORTH], [{ ...NORTH, bound: 'Both' }]), true);
  assert.equal(isOver([NORTH, EITHER], [EITHER, NORTH]), true);
  assert.equal(isOver([NORTH], [NORTH]), false);
  // The draft that was published rounded them.
  const drawn = { bound: 'Northbound', at: [121.04000000004, 14.7] };
  assert.equal(isOver([drawn], [NORTH]), false);
  assert.equal(isOver([], []), false);
  assert.equal(isOver([], [NORTH], [drawn]), false, 'published already, its answer lost');
  assert.equal(isOver([NORTH], [], []), false, 'taken off already');
  const untouched = { ...input, entryPoints: undefined, openedEntryPoints: [] };
  const theirs = { line: 'MRT-3', approved: { bound: null, entryPoints: [NORTH] } };
  assert.equal(isOverOthersEntryPoints(untouched, theirs), false, 'none sent, none overwritten');
});

test('only a train’s and a ferry’s station takes entry points, each its own line’s bounds', () => {
  for (const line of [null, undefined, 'EDSA Carousel', 'MRT-7'])
    assert.equal(stationOf({ line }), null, String(line));
  assert.deepEqual(boundsOffered('LRT-1'), ['Northbound', 'Southbound', 'Both']);
  assert.deepEqual(boundsOffered('MRT-3'), ['Northbound', 'Southbound', 'Both']);
  assert.deepEqual(boundsOffered('LRT-2'), ['Eastbound', 'Westbound', 'Both']);
  assert.deepEqual(boundsOffered('PRFS'), ['Both']);
  // A bound that is not its line's is still drawn, as both ways.
  assert.deepEqual(entranceFor('LRT-2', 'Northbound'), { line: 'LRT-2', way: 'Both' });
});
