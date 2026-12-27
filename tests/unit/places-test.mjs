// The save panel's places (src/features/studio/panels/places.ts): the hotspots a route
// can end at, grouped by the name people say, the one box a picked place
// stands on, and the panel's first guess at a new route's ends (end-guess.ts). And its pickers' lines
// (end-choices.ts): a place with several terminals lists each one. And the places Go here offers when
// no single ride goes to one (src/features/routes/model/nearest-para-places.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/places-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  boxFor,
  groupPlaces,
  nearestHotspot,
  placeAlreadyNamed,
  placeOfBox,
} from '../../src/features/studio/panels/places.ts';
import {
  boxOfChoice,
  choiceOfBox,
  endChoices,
} from '../../src/features/studio/panels/end-choices.ts';
import { nearestParaPlaces } from '../../src/features/routes/model/nearest-para-places.ts';
import { endOffers, offersNamed } from '../../src/features/studio/panels/end-offers.ts';
import { guessBox, guessEnds } from '../../src/features/studio/panels/end-guess.ts';

let n = 0;
/** A box at [lng, 14.7]: sample data, shaped like the stop rows. */
const box = (name, lng, kind = 'hintuan', informal = null) => ({
  id: `s${n++}`,
  kind,
  name,
  informal,
  aliases: [],
  point: { type: 'Point', coordinates: [lng, 14.7] },
});

test('boxes that share the name people say are one place; a terminal names it and comes first', () => {
  const a = box('SM Fairview Ilalim', 121.0, 'hintuan', 'SM Fairview');
  const b = box('SM Fairview Terminal B', 121.001, 'terminal', 'SM Fairview');
  const c = box('Bestlink', 121.01);
  const places = groupPlaces([c, a, b]);
  assert.deepEqual(
    places.map((p) => [p.label, p.boxes.length, p.terminals.map((t) => t.id)]),
    [
      ['SM Fairview', 2, [b.id]],
      ['Bestlink', 1, []],
    ],
  );
});

test('a spelling typed in another case is the same place', () => {
  const places = groupPlaces([
    box('Tala', 121.0, 'hintuan', 'Tala'),
    box('tala', 121.002, 'hintuan', 'tala'),
  ]);
  assert.equal(places.length, 1);
});

test('a place stands on its terminal; with none, on the box nearest that end of the line', () => {
  const near = box('Bestlink', 121.0);
  const far = box('Bestlink', 121.05);
  const [place] = groupPlaces([far, near]);
  assert.equal(boxFor(place, [121.001, 14.7]), near.id);
  assert.equal(boxFor(place, [121.049, 14.7]), far.id);
  const term = box('Tala Terminal', 121.05, 'terminal', 'Bestlink');
  const [withTerminal] = groupPlaces([near, term]);
  assert.equal(boxFor(withTerminal, [121.0, 14.7]), term.id);
});

test('the nearest box to a point, and nothing without a point or boxes', () => {
  const a = box('A', 121.0),
    b = box('B', 121.1);
  assert.equal(nearestHotspot([a, b], [121.09, 14.7]), b.id);
  assert.equal(nearestHotspot([a, b], undefined), '');
  assert.equal(nearestHotspot([], [121.0, 14.7]), '');
});

test('a box belongs to its place; an unknown or empty id to none', () => {
  const a = box('Bestlink', 121.0);
  const b = box('Tala', 121.1);
  const places = groupPlaces([a, b]);
  assert.equal(placeOfBox(places, b.id)?.label, 'Tala');
  assert.equal(placeOfBox(places, 'nowhere'), undefined);
  assert.equal(placeOfBox(places, ''), undefined);
});

test("a line end's box: the nearest box's place, standing on its terminal", () => {
  const ilalim = box('SM Fairview Ilalim', 121.0, 'hintuan', 'SM Fairview');
  const terminal = box('SM Fairview Terminal B', 121.01, 'terminal', 'SM Fairview');
  const stops = [ilalim, terminal];
  const places = groupPlaces(stops);
  assert.equal(guessBox(places, stops, [121.0, 14.7]), terminal.id);
  assert.equal(guessBox(places, stops, undefined), '');
  assert.equal(guessBox([], [], [121.0, 14.7]), '');
});

/** What guessEnds gives a new route. */
const newRoute = (start, end) => ({ start, end, isWayBack: false });

test("a new route's ends follow its line, and are the way back when that pair is a route already", () => {
  const tala = box('Tala', 121.0, 'terminal');
  const fairview = box('SM Fairview', 121.1, 'terminal');
  const stops = [tala, fairview];
  const places = groupPlaces(stops);
  const line = [
    [121.001, 14.7],
    [121.099, 14.7],
  ];
  assert.deepEqual(guessEnds(places, stops, line, []), newRoute(tala.id, fairview.id));
  const fairviewTala = { route: { headHotspotId: fairview.id, tailHotspotId: tala.id } };
  assert.deepEqual(guessEnds(places, stops, line, [fairviewTala]), {
    start: tala.id,
    end: fairview.id,
    isWayBack: true,
  });
  // The pair the same way round is that route again, not its way back.
  const talaFairview = { route: { headHotspotId: tala.id, tailHotspotId: fairview.id } };
  assert.deepEqual(guessEnds(places, stops, line, [talaFairview]), newRoute(tala.id, fairview.id));
  // No places: nothing guessed.
  assert.deepEqual(guessEnds([], [], line, []), newRoute('', ''));
});

test('one point is where a new route starts, and no guess at where it ends', () => {
  const tala = box('Tala', 121.0, 'terminal');
  const fairview = box('SM Fairview', 121.1, 'terminal');
  const stops = [tala, fairview];
  const places = groupPlaces(stops);
  const point = [[121.099, 14.7]];
  assert.deepEqual(guessEnds(places, stops, point, []), newRoute(fairview.id, ''));
  // An end picked by hand stands, wherever the line is.
  const picked = { start: null, end: tala.id };
  assert.deepEqual(guessEnds(places, stops, point, [], picked), newRoute(fairview.id, tala.id));
});

test('a name that is already a place is found, as the pickers group it: case and spacing do not matter', () => {
  const tala = box('Tala Jeepney Terminal', 121.1, 'terminal', 'Tala');
  const fairview = box('SM Fairview Ilalim', 121.2, 'hintuan', 'SM Fairview');
  const stops = [tala, fairview];
  assert.equal(placeAlreadyNamed(stops, { name: 'Tala', informal: '' }), tala);
  assert.equal(placeAlreadyNamed(stops, { name: 'tala', informal: '' }), tala);
  assert.equal(
    placeAlreadyNamed(stops, { name: 'Tala Bay', informal: '  SM   fairview ' }),
    fairview,
  );
  assert.equal(placeAlreadyNamed(stops, { name: ' SM Fairview ', informal: '' }), fairview);
});

test("a new name, a blank one, and the caller's own row are no match", () => {
  const tala = box('Tala Jeepney Terminal', 121.1, 'terminal', 'Tala');
  assert.equal(placeAlreadyNamed([tala], { name: 'Novaliches', informal: '' }), null);
  assert.equal(placeAlreadyNamed([tala], { name: '  ', informal: '' }), null);
  assert.equal(placeAlreadyNamed([tala], { name: 'Tala', informal: '' }, tala.id), null);
});

/**
 * Cubao, with two terminals drawn far apart (the studio refuses the second
 * one today; the database will not), the one drawn first the eastern.
 */
const cubao = () => {
  const mercury = box('Cubao Mercury', 121.1, 'terminal', 'Cubao');
  const ejeep = box('EJeep Cubao Terminal', 121.0, 'terminal', 'Cubao');
  const ilalim = box('Cubao Ilalim', 121.05, 'hintuan', 'Cubao');
  const tala = box('Tala', 121.3, 'terminal');
  const stops = [mercury, ilalim, ejeep, tala];
  return { mercury, ejeep, ilalim, tala, stops, places: groupPlaces(stops) };
};

test('a place keeps all its terminals, by ground name, whichever was drawn first', () => {
  const { mercury, ejeep, places } = cubao();
  const [place] = places;
  assert.equal(place.label, 'Cubao');
  assert.deepEqual(
    place.terminals.map((t) => t.id),
    [mercury.id, ejeep.id],
  );
  const again = groupPlaces([ejeep, mercury]);
  assert.deepEqual(
    again[0].terminals.map((t) => t.id),
    [mercury.id, ejeep.id],
  );
});

test('a place with several terminals is followed in the pickers by each, by its ground name', () => {
  const { mercury, ejeep, places } = cubao();
  assert.deepEqual(endChoices(places), [
    { value: 'cubao', label: 'Cubao' },
    { value: mercury.id, label: 'Cubao · Cubao Mercury' },
    { value: ejeep.id, label: 'Cubao · EJeep Cubao Terminal' },
    { value: 'tala', label: 'Tala' },
  ]);
  // A terminal picked stands on itself, wherever the line ends.
  assert.equal(boxOfChoice(places, ejeep.id, [121.1, 14.7]), ejeep.id);
  assert.equal(boxOfChoice(places, mercury.id, undefined), mercury.id);
  // The place picked stands on its terminal nearest that end of the line.
  assert.equal(boxOfChoice(places, 'cubao', [121.01, 14.7]), ejeep.id);
  assert.equal(boxOfChoice(places, 'cubao', [121.09, 14.7]), mercury.id);
  assert.equal(boxOfChoice(places, 'nowhere', [121.0, 14.7]), '');
});

test("a terminal made at the line's end of a place that has one is the end the route takes", () => {
  // As the save panel's new-place form lands: the place read again, then its box nearest that end.
  const mercury = box('Cubao Mercury', 121.09, 'terminal', 'Cubao');
  const lineEnd = [121.0, 14.7];
  const made = box('EJeep Cubao Terminal', 121.0, 'terminal', 'Cubao');
  const places = groupPlaces([mercury, made]);
  const place = placeOfBox(places, made.id);
  assert.equal(place?.label, 'Cubao');
  assert.equal(boxFor(place, lineEnd), made.id);
});

test("a picked box shows as its own terminal's line, else as its place's", () => {
  const { mercury, ilalim, tala, places } = cubao();
  const [cubaoPlace, talaPlace] = places;
  assert.equal(choiceOfBox(cubaoPlace, mercury.id), mercury.id);
  // A saved route's end on a box that is no terminal keeps it, shown as the place.
  assert.equal(choiceOfBox(cubaoPlace, ilalim.id), 'cubao');
  assert.equal(choiceOfBox(talaPlace, tala.id), 'tala');
  assert.equal(choiceOfBox(undefined, ''), '');
});

test("a new route's ends stand on the terminal nearest each end of its line", () => {
  const { mercury, ejeep, tala, stops, places } = cubao();
  assert.equal(boxFor(places[0], [121.001, 14.7]), ejeep.id);
  assert.equal(boxFor(places[0], [121.099, 14.7]), mercury.id);
  assert.equal(boxFor(places[0], undefined), mercury.id);
  // Head at the western end of Cubao, tail at Tala; then the eastern end as tail.
  const fromWest = [
    [121.001, 14.7],
    [121.299, 14.7],
  ];
  assert.deepEqual(guessEnds(places, stops, fromWest, []), newRoute(ejeep.id, tala.id));
  const toEast = [
    [121.299, 14.7],
    [121.099, 14.7],
  ];
  assert.deepEqual(guessEnds(places, stops, toEast, []), newRoute(tala.id, mercury.id));
  // The ilalim is the nearest box, yet the end stands on its place's nearest terminal.
  assert.equal(guessBox(places, stops, [121.045, 14.7]), ejeep.id);
  assert.equal(guessBox(places, stops, [121.055, 14.7]), mercury.id);
});

test('a place with one terminal lists once and stands on it, as before', () => {
  const term = box('Tala Jeepney Terminal', 121.0, 'terminal', 'Tala');
  const ilalim = box('Tala Ilalim', 121.05, 'hintuan', 'Tala');
  const places = groupPlaces([ilalim, term]);
  assert.deepEqual(endChoices(places), [{ value: 'tala', label: 'Tala' }]);
  assert.equal(boxOfChoice(places, 'tala', [121.05, 14.7]), term.id);
  assert.equal(choiceOfBox(places[0], term.id), 'tala');
  // Its terminal's id is no line of its own.
  assert.equal(boxOfChoice(places, term.id, [121.05, 14.7]), '');
});

test('a way back that starts at another terminal of the place is still the route the other way round', () => {
  const { mercury, ejeep, tala, stops, places } = cubao();
  // Tala → Cubao is saved ending at Cubao Mercury; the way back is drawn from beside EJeep.
  const talaCubao = { route: { headHotspotId: tala.id, tailHotspotId: mercury.id } };
  const wayBack = [
    [121.001, 14.7],
    [121.299, 14.7],
  ];
  assert.deepEqual(guessEnds(places, stops, wayBack, [talaCubao]), {
    start: mercury.id,
    end: tala.id,
    isWayBack: true,
  });
  // Without that route, the line is a new one from EJeep.
  assert.deepEqual(guessEnds(places, stops, wayBack, []), newRoute(ejeep.id, tala.id));
});

test('Go here offers the nearest places one ride goes to: one row a place, never the place itself', () => {
  const start = box('Lacson', 120.9);
  const here = box('UST', 121.0);
  // Nearest of all, but only on a ride that never comes from the start.
  const dapitan = box('Dapitan', 121.001);
  const curb = box('Morayta Ilalim', 121.013, 'hintuan', 'Morayta');
  const terminal = box('Morayta Terminal', 121.014, 'terminal', 'Morayta');
  const unserved = box('Mendiola', 121.015);
  const legarda = box('Legarda', 121.016);
  const quiapo = box('Quiapo', 121.018);
  const recto = box('Recto', 121.03);
  const running = (id, stops) => ({
    direction: {
      id,
      name: id,
      route: { isLoop: false },
      shape: { type: 'LineString', coordinates: stops.map((stop) => stop.point.coordinates) },
    },
    links: stops.map((stop, sequence) => ({ directionId: id, hotspotId: stop.id, sequence })),
  });
  const there = running('there', [start, curb, terminal, legarda, quiapo, recto]);
  const elsewhere = running('elsewhere', [here, dapitan]);
  const index = {
    hotspots: [recto, quiapo, legarda, unserved, terminal, curb, dapitan, here, start],
    directions: [there.direction, elsewhere.direction],
    links: [...there.links, ...elsewhere.links],
  };
  const place = { name: 'UST', at: [121.0, 14.7], hotspotId: here.id };
  const from = start.point.coordinates;
  const plan = { place, from, isFromPlace: false };
  const near = nearestParaPlaces(plan, index);
  assert.deepEqual(
    near.map(({ name, hotspot }) => [name, hotspot.id]),
    [
      ['Morayta', curb.id],
      ['Legarda', legarda.id],
      ['Quiapo', quiapo.id],
    ],
  );
  assert.ok(Math.abs(near[0].distanceM - 1398) < 5);
  // Swapped, a ride has to come back to the start: this one only leaves it.
  assert.deepEqual(nearestParaPlaces({ ...plan, isFromPlace: true }, index), []);
  assert.deepEqual(nearestParaPlaces({ ...plan, from: [120.8, 14.7] }, index), []);
  // The place itself is left out; a landmark that only shares its name is another place.
  const named = (extra) => ({ ...plan, place: { name: 'Morayta', at: [121.0, 14.7], ...extra } });
  assert.equal(nearestParaPlaces(named({ hotspotId: terminal.id }), index)[0].name, 'Legarda');
  assert.equal(nearestParaPlaces(named({}), index)[0].name, 'Morayta');
});

test('nor a place they can walk to, nor one no nearer to where they are going', () => {
  const legarda = box('Legarda', 121.012);
  // Across the road from the start, on the side the place is.
  const across = box('Jenny Ilalim', 121.018, 'hintuan', 'Jenny');
  const start = box('Jenny Kanto', 121.02, 'hintuan', 'Jenny');
  // Another place, on the way and near enough to walk to.
  const palengke = box('Palengke', 121.016);
  // A third box of Jenny's, too far to walk to: the same place still.
  const dulo = box('Jenny Dulo', 121.013, 'hintuan', 'Jenny');
  const recto = box('Recto', 121.03);
  const running = (id, stops) => ({
    direction: {
      id,
      name: id,
      route: { isLoop: false },
      shape: { type: 'LineString', coordinates: stops.map((stop) => stop.point.coordinates) },
    },
    links: stops.map((stop, sequence) => ({ directionId: id, hotspotId: stop.id, sequence })),
  });
  const ways = [
    running('there', [recto, start, across, palengke, dulo, legarda]),
    running('back', [legarda, dulo, palengke, across, start, recto]),
  ];
  const index = {
    hotspots: [legarda, dulo, palengke, across, start, recto],
    directions: ways.map(({ direction }) => direction),
    links: ways.flatMap(({ links }) => links),
  };
  const place = { name: 'UST', at: [121.0, 14.7] };
  // From the phone's own location, 30 m from the box: nothing says it is that place's.
  const from = [121.0203, 14.7];
  // Swapped, the ride is from one of these to the start: still the ones nearer to the place.
  for (const isFromPlace of [false, true])
    assert.deepEqual(
      nearestParaPlaces({ place, from, isFromPlace }, index).map(({ name }) => name),
      ['Legarda'],
    );
});

test('the places an end is chosen from: the closest to it first, five of them, then the rest', () => {
  const near = [2, 5, 1, 4, 3, 6].map((n) => box(`Near ${n}`, 121 + n / 1000));
  const far = box('Cubao', 121.5, 'terminal');
  const places = groupPlaces([far, ...near]);
  const offers = endOffers({ places, at: [121, 14.7], directions: [], linkedTo: () => [] });
  assert.deepEqual(
    offers.near.map((offer) => offer.label),
    ['Near 1', 'Near 2', 'Near 3', 'Near 4', 'Near 5'],
  );
  assert.ok(Math.abs(offers.near[0].metres - 108) < 2, 'how far it is, from the line’s end');
  assert.deepEqual(
    offers.others.map((offer) => offer.label),
    ['Cubao', 'Near 6'],
  );
  // With no line yet, none is near.
  const unplaced = endOffers({ places, at: undefined, directions: [], linkedTo: () => [] });
  assert.deepEqual([unplaced.near.length, unplaced.others.length], [0, 7]);
});

test('a place counts each route that ends or stops there once, whichever way it runs', () => {
  const [a, b, c] = [box('Tala', 121, 'terminal'), box('Lagro', 121.1), box('Cubao', 121.2)];
  const way = (id, routeId, head, tail) => ({
    ...{ id, routeId },
    route: { headHotspotId: head.id, tailHotspotId: tail.id },
  });
  const directions = [way('out', 'r1', a, c), way('back', 'r1', a, c), way('other', 'r2', c, b)];
  const linkedTo = (id) => (id === a.id ? ['out', 'back', 'other'] : []);
  const { others } = endOffers({
    places: groupPlaces([a, b, c]),
    at: undefined,
    directions,
    linkedTo,
  });
  const routes = Object.fromEntries(others.map((offer) => [offer.label, offer.routes]));
  assert.deepEqual(routes, { Tala: 2, Lagro: 1, Cubao: 2 });
});

test('an end’s search looks for every word typed, accents and case aside', () => {
  const places = groupPlaces([box('Parañaque City Hall', 121), box('Pasay', 121.1)]);
  const { others } = endOffers({ places, at: undefined, directions: [], linkedTo: () => [] });
  const found = (typed) => offersNamed(others, typed).map((offer) => offer.label);
  assert.deepEqual(found('hall PARANAQUE'), ['Parañaque City Hall']);
  assert.deepEqual(found(' '), ['Parañaque City Hall', 'Pasay']);
  assert.deepEqual(found('Quiapo'), []);
});
