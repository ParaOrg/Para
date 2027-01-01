// The cards that stand in for one another over the map, and what each does
// to the others (src/features/routes/cards/card-stack.ts): the list asking, a trip's ‹,
// the shared height and where a line's tap takes it, a trip behind a place's card, a row let go, what
// the card on show frames for its Overview button, and what the browser's Back does. Then the public
// map's own cards, in its hooks: a place's card opened over a trip gives the trip back.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/card-stack-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { act, createElement } from 'react';
import {
  TRIP_OPENS_AT,
  backMove,
  framedBy,
  heightAfterLineTap,
  isChoosing,
  letGoHolds,
  sharedSnap,
  tripBack,
  tripBehindHolds,
} from '../../src/features/routes/cards/card-stack.ts';

/** A direction of a route from `head` to `tail`, drawn unless `drawn` is false: sample data, not the map. */
const dir = (id, route, head, tail, reversed = false, drawn = true) => ({
  id,
  routeId: route,
  name: id,
  reversed,
  confidence: 'drawn',
  shape: drawn
    ? {
        type: 'LineString',
        coordinates: [
          [121.0, 14.7],
          [121.0, 14.71],
        ],
      }
    : null,
  route: { signboard: null, headHotspotId: head, tailHotspotId: tail, via: null },
});

// Tala → Novaliches and Tala → SM Fairview share their head (the owner's example).
const talaNova = dir('tn', 'r-nova', 'tala', 'nova');
const novaTala = dir('nt', 'r-nova', 'tala', 'nova', true);
const talaFv = dir('tf', 'r-fv', 'tala', 'fv');
const fvTalaSlot = dir('ft', 'r-fv', 'tala', 'fv', true, false);
const lagroBistek = dir('lb', 'r-lagro', 'lagro', 'bistek');

test('the list asks only when a tap lands on more than one thing', () => {
  assert.equal(isChoosing([], []), false);
  assert.equal(isChoosing([talaNova], []), false);
  assert.equal(isChoosing([], [{ id: 'h1' }]), false);
  assert.equal(isChoosing([talaNova], [{ id: 'h1' }]), true);
  assert.equal(isChoosing([talaNova, talaFv], []), true);
});

test("a trip's ‹ goes back to the card behind it first", () => {
  assert.equal(tripBack(talaNova, [talaNova, talaFv], true), 'behind');
  // Even with no route to fan out to.
  assert.equal(tripBack(lagroBistek, [lagroBistek], true), 'behind');
});

test("opened on its own, a trip's ‹ lists the routes sharing an end, its way round", () => {
  assert.equal(tripBack(talaNova, [talaNova, novaTala, talaFv, lagroBistek], false), 'fan');
});

test('no ‹ when no other route sharing an end is drawn that way round', () => {
  // The way back: Tala → SM Fairview's way back is only a slot, not drawn.
  assert.equal(tripBack(novaTala, [talaNova, novaTala, talaFv, fvTalaSlot], false), null);
  // A route sharing no end.
  assert.equal(tripBack(lagroBistek, [talaNova, lagroBistek], false), null);
  // No trip at all.
  assert.equal(tripBack(null, [talaNova, talaFv], false), null);
});

test('the shared height stays as left while a card is open, Low once none is', () => {
  for (const snap of ['low', 'full', 0.7]) assert.equal(sharedSnap(snap, true), snap);
  for (const snap of ['low', 'full', 0.7]) assert.equal(sharedSnap(snap, false), 'low');
});

test("with none open, the shared height rests at the first card's, where the next card opens", () => {
  for (const idle of ['low', 0.33]) {
    for (const snap of ['low', 'full', 0.7]) assert.equal(sharedSnap(snap, false, idle), idle);
    // A card open keeps its own height, whatever the first card's.
    assert.equal(sharedSnap(0.7, true, idle), 0.7);
  }
});

test('a route line tapped takes the card it brings up to the middle, the trip or the list', () => {
  assert.equal(TRIP_OPENS_AT, 0.45);
  assert.equal(heightAfterLineTap(true, false), TRIP_OPENS_AT);
  assert.equal(heightAfterLineTap(false, true), TRIP_OPENS_AT);
  // The tap let everything go (an empty stretch of a line's box): nothing comes up, nothing moves.
  assert.equal(heightAfterLineTap(false, false), null);
});

test("a trip behind a place's card holds only while that card is open and no trip is", () => {
  assert.equal(tripBehindHolds(false, true), true);
  // A trip opened (‹, or another route picked on the card): let go.
  assert.equal(tripBehindHolds(true, true), false);
  // The card closed.
  assert.equal(tripBehindHolds(false, false), false);
});

test('a row let go holds only while the card is still on that box', () => {
  assert.equal(letGoHolds('h1', 'h1'), true);
  assert.equal(letGoHolds('h1', 'h2'), false);
  assert.equal(letGoHolds('h1', null), false);
  assert.equal(letGoHolds(null, 'h1'), false);
  assert.equal(letGoHolds(null, null), false);
});

// What the card on show frames: each direction along its own line, so the
// lines tell them apart.
const along = (id, line) => ({
  ...dir(id, `r-${id}`, 'a', 'b'),
  shape: { type: 'LineString', coordinates: line },
});
const trip = along('trip', [
  [121.0, 14.7],
  [121.01, 14.7],
]);
const card = along('card', [
  [121.02, 14.7],
  [121.03, 14.7],
]);
const lit = along('lit', [
  [121.04, 14.7],
  [121.05, 14.7],
]);
const place = [121.06, 14.7];

test('an open trip frames its route, whatever stands behind it', () => {
  assert.deepEqual(framedBy(trip, null, place, true, [card], [lit]), {
    lines: [trip.shape.coordinates],
  });
});

// The owner's ask of 2026-10-16: an end picked after a start, "the overview
// of new start and end", and so the Overview button after.
test('an open trip with a ride from a start to an end frames that ride', () => {
  const ride = [
    [121.01, 14.7],
    [121.02, 14.7],
  ];
  assert.deepEqual(framedBy(trip, ride, place, true, [card], [lit]), { lines: [ride] });
});

// A place's card can stand in front of the list (an end name tapped on a trip
// opened from it keeps the list behind), and wins over it.
test("a place's card with a RouteCard picked frames that card's routes", () => {
  assert.deepEqual(framedBy(null, null, place, true, [card], [lit]), {
    lines: [card.shape.coordinates],
  });
});

test("a place's card with none picked frames the place, not the list behind it", () => {
  assert.deepEqual(framedBy(null, null, place, true, null, [lit]), { at: place });
});

test("the route list with a RouteCard picked frames that card's routes", () => {
  assert.deepEqual(framedBy(null, null, null, true, [card], [lit]), {
    lines: [card.shape.coordinates],
  });
});

test('the route list with none picked frames what it lights', () => {
  assert.deepEqual(framedBy(null, null, null, true, null, [lit, card]), {
    lines: [lit.shape.coordinates, card.shape.coordinates],
  });
});

test('nothing open frames nothing', () => {
  assert.equal(framedBy(null, null, null, false, null, [lit]), null);
});

/** The cards up, none unless named. */
const up = (cards) => ({ trip: false, place: false, list: false, tripBehind: false, ...cards });

test('Back on a trip: its ‹ where a card is kept behind it, else its ✕', () => {
  assert.equal(backMove(up({ trip: true, list: true })), 'trip-to-behind');
  assert.equal(backMove(up({ trip: true, place: true })), 'trip-to-behind');
  // Opened on its own: Back closes it, and never lists the routes sharing its ends.
  assert.equal(backMove(up({ trip: true })), 'close-all');
});

test("Back on a place's card: the trip it stood in front of, else it closes", () => {
  assert.equal(backMove(up({ place: true, tripBehind: true })), 'place-to-trip');
  assert.equal(backMove(up({ place: true, tripBehind: true, list: true })), 'place-to-trip');
  assert.equal(backMove(up({ place: true })), 'close-place');
});

test('Back on the route list closes it; with no card up, Back is not ours', () => {
  assert.equal(backMove(up({ list: true })), 'close-all');
  assert.equal(backMove(up({})), null);
});

test('Back after Back always ends with no card up: it can never hold a commuter on the page', () => {
  /** The cards after a move, as useCardStack leaves them. */
  const after = (cards, move) =>
    ({
      'trip-to-behind': { ...cards, trip: false },
      // The trip is back, over whatever stood behind it before the place's card.
      'place-to-trip': { ...cards, trip: true, place: false, tripBehind: false },
      'close-place': { ...cards, place: false },
      'close-all': up({}),
    })[move];
  for (const trip of [false, true])
    for (const place of [false, true])
      for (const list of [false, true])
        for (const tripBehind of [false, true]) {
          let cards = { trip, place, list, tripBehind };
          let presses = 0;
          for (let move = backMove(cards); move !== null; move = backMove(cards)) {
            cards = after(cards, move);
            presses += 1;
            assert.ok(
              presses <= 4,
              `still a card up after ${presses} Backs from ${JSON.stringify({ trip, place, list, tripBehind })}`,
            );
          }
        }
});

// ------------------------------------------------------------ the public map's cards themselves
// A trip stepped behind a place's card (src/app/public-map/trip-behind.ts), in the page's own hooks
// with no map: real React in Node, the browser's history a stand-in.

// Two files that draw, which Node cannot load: the cards take one mark of a move from the first, and
// fetch the trip's body ahead through the second.
const DRAWN = {
  './map-view': 'export const APP_MOVE = {};',
  '../cards/trip-detail': 'export const warmTripDetail = () => {};',
};
registerHooks({
  resolve: (specifier, context, next) =>
    DRAWN[specifier]
      ? { url: `data:text/javascript,${DRAWN[specifier]}`, shortCircuit: true }
      : next(specifier, context),
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
const container = {
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  addEventListener: noop,
  removeEventListener: noop,
};
const page = new EventTarget();
globalThis.document = {
  nodeType: 9,
  addEventListener: noop,
  removeEventListener: noop,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
  readyState: 'complete',
};
container.ownerDocument = globalThis.document;
/** The browser's history: the page's own entry, `before` it another page's. */
const history = {
  entries: ['page'],
  state: null,
  pushState(state) {
    this.entries.push(state);
    this.state = state;
  },
  /** Back: off the top entry, or, with only the page's own, off the page. */
  back() {
    if (this.entries.length === 1) {
      this.hasLeft = true;
      return;
    }
    this.entries.pop();
    this.state = null;
    const event = new Event('popstate');
    event.state = null;
    page.dispatchEvent(event);
  },
};
globalThis.window = Object.assign(globalThis, {
  history,
  // A host the usage counts count on, for what this file says of them.
  location: { hostname: 'staging-para.para-ph-info.workers.dev' },
  addEventListener: page.addEventListener.bind(page),
  removeEventListener: page.removeEventListener.bind(page),
});
const { createRoot } = await import('react-dom/client');
const { useSavedHotspots } = await import('../../src/features/routes/map/use-saved-hotspots.ts');
const { useSavedRoutes } = await import('../../src/features/routes/map/use-saved-routes.ts');
const { useRouteCards } = await import('../../src/features/routes/map/use-route-cards.ts');
const { usePublicRouteCards } = await import('../../src/app/public-map/use-public-route-cards.ts');

const box = (id, lng) => ({
  id,
  name: id,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [lng, 14.6] },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
});
const BOXES = [box('west', 121), box('middle', 121.01), box('east', 121.02)];
const drawn = (id, routeId, reversed) => ({
  id,
  routeId,
  name: reversed ? 'East → West' : 'West → East',
  reversed,
  shape: {
    type: 'LineString',
    coordinates: BOXES.map((b) => b.point.coordinates)[reversed ? 'toReversed' : 'slice'](),
  },
  route: {
    id: routeId,
    name: `West – East ${routeId}`,
    mode: 'jeepney',
    signboard: null,
    via: null,
    headHotspotId: 'west',
    tailHotspotId: 'east',
  },
});
const DIRECTIONS = [
  drawn('a-out', 'a', false),
  drawn('a-back', 'a', true),
  drawn('b-out', 'b', false),
];
const LINKS = DIRECTIONS.flatMap((v) =>
  BOXES.map((b, i) => ({ hotspotId: b.id, directionId: v.id, sequence: i + 1 })),
);
const loadRoutes = async () => DIRECTIONS;
const loadHotspots = async () => ({ hotspots: BOXES, links: LINKS });
const hush = (go) => go;

/** The public map's cards, from the plain map: `does` is one press, `up` the card on show. */
async function publicCards() {
  let now = null;
  const Page = () => {
    const saved = useSavedRoutes(null, loadRoutes);
    const hotspots = useSavedHotspots(null, loadHotspots);
    const routeCards = usePublicRouteCards(null, saved, hotspots, { hush, isRidePickingOn: true });
    now = { saved, hotspots, ...routeCards };
    return null;
  };
  const root = createRoot({ ...container });
  await act(async () => root.render(createElement(Page)));
  Object.assign(history, { entries: ['page'], state: null, hasLeft: false });
  const does = (press) => act(async () => press(now));
  return {
    does,
    now: () => now,
    back: () => does(() => history.back()),
    up: () => {
      if (now.saved.selected) return `trip ${now.saved.selected.id}`;
      if (now.hotspots.selected) return `place ${now.hotspots.selected.id}`;
      return now.cards.choosing ? 'list' : 'map';
    },
    trip: () => ({
      direction: now.saved.selected?.id,
      height: now.cards.snap,
      livery: now.cards.tripLivery,
      start: now.camera.ride.startId,
      end: now.camera.ride.pickedId,
      backsTo: now.backsTo,
    }),
    done: () => act(async () => root.unmount()),
  };
}

/** A trip opened from the list, turned round, its ride picked and its sheet raised. */
async function tripFromList(cards) {
  await cards.does(({ saved }) => saved.openList(DIRECTIONS, DIRECTIONS[0], 'every-line'));
  await cards.does(({ cards: c }) => c.height.onSnap(0.6));
  await cards.does(({ camera }) => camera.openTrip(DIRECTIONS[0], 'bus'));
  await cards.does(({ camera }) => camera.switchTrip(DIRECTIONS[1]));
  await cards.does(({ camera }) => camera.ride.pick('east'));
  await cards.does(({ camera }) => camera.ride.setStart());
  await cards.does(({ camera }) => camera.pickOnTrip('middle'));
  await cards.does(({ cards: c }) => c.height.onSnap('full'));
  const was = cards.trip();
  assert.deepEqual(was, {
    direction: 'a-back',
    height: 'full',
    livery: 'bus',
    start: 'east',
    end: 'middle',
    backsTo: 'list',
  });
  return was;
}

/** Every way a place's card is closed: its ✕, Escape and pull down are the one `close`. */
const CLOSES = {
  'its ✕, Escape or a pull down': (cards) => cards.does((now) => now.closePlace()),
  'its ‹': (cards) => cards.does((now) => now.backToTrip()),
  Back: (cards) => cards.back(),
};

for (const [name, close] of Object.entries(CLOSES))
  test(`a place's card over a trip closed by ${name} gives the trip back as it was`, async () => {
    const cards = await publicCards();
    const was = await tripFromList(cards);
    await cards.does(({ camera }) => camera.openPlace('west'));
    assert.equal(cards.up(), 'place west');
    assert.equal(cards.now().listUp, null, 'the list behind the trip stays hidden');
    assert.equal(cards.now().cards.tripBehind, true);
    await cards.does(({ cards: c }) => c.height.onSnap('low'));
    // Another place's name tapped from there: its card in this one's place, the trip still behind.
    await cards.does(({ camera }) => camera.openPlace('east'));
    assert.equal(cards.up(), 'place east');
    await close(cards);
    assert.deepEqual(cards.trip(), was);

    // And no Back is dead or counts twice: the trip, the list, then off the page.
    await cards.back();
    assert.equal(cards.up(), 'list');
    assert.equal(cards.now().cards.snap, 0.6, 'at the height it was left');
    await cards.back();
    assert.equal(cards.up(), 'map');
    assert.equal(history.hasLeft, false);
    await cards.back();
    assert.equal(history.hasLeft, true);
    await cards.done();
  });

test("a route opened on that card is one step more: its trip goes back to the card, the card to the first trip, that one's list still behind it", async () => {
  const cards = await publicCards();
  const was = await tripFromList(cards);
  await cards.does(({ camera }) => camera.openPlace('west'));
  await cards.does(({ camera }) => camera.openTrip(DIRECTIONS[2], 'ejeep'));
  assert.equal(cards.up(), 'trip b-out');
  assert.equal(cards.now().backsTo, 'place');
  // A name tapped on that trip too: every step back is the one it was opened over.
  await cards.does(({ camera }) => camera.openPlace('east'));
  const seen = [cards.up()];
  for (let i = 0; i < 5; i++) {
    await cards.back();
    seen.push(cards.up());
    if (cards.up() === 'trip a-back') assert.deepEqual(cards.trip(), was);
  }
  assert.deepEqual(seen, ['place east', 'trip b-out', 'place west', 'trip a-back', 'list', 'map']);
  assert.equal(cards.now().cards.snap, 'low');
  assert.equal(history.hasLeft, false);
  assert.equal(history.entries.length, 1, 'no entry of ours left behind');
  await cards.done();
});

test("everything closed at once, as a pick in search does, lets the trip behind a place's card go", async () => {
  const cards = await publicCards();
  await tripFromList(cards);
  await cards.does(({ camera }) => camera.openPlace('west'));
  await cards.does(({ cards: c }) => c.closeAll());
  assert.equal(cards.up(), 'map');
  await cards.does(({ camera }) => camera.openPlace('east'));
  await cards.does((now) => now.closePlace());
  assert.equal(cards.up(), 'map', 'a card opened after has no trip behind it');
  await cards.done();
});

test('a trip is counted as it is opened: not turned round, nor given back from behind a card', async () => {
  const { chooseUsageCounts, startUsageCounts } =
    await import('../../src/app/public-map/usage-counts/usage-counts.ts');
  const notes = [];
  startUsageCounts(() => Promise.resolve({ sendCounts: (counts) => notes.push(counts) }));
  chooseUsageCounts('on');
  const cards = await publicCards();
  // Each closed well within 2 seconds, so each opening is one short trip.
  const openings = async () => {
    await cards.does(() => page.dispatchEvent(new Event('pagehide')));
    return notes.at(-1).tripsShort;
  };
  await tripFromList(cards); // Opened, then turned round.
  await cards.does(({ camera }) => camera.openPlace('west'));
  assert.equal(await openings(), 1);
  await cards.back();
  assert.equal(cards.up(), 'trip a-back');
  assert.equal(await openings(), 0, 'the same trip, given back');
  await cards.does(({ camera }) => camera.openTrip(DIRECTIONS[2], 'ejeep'));
  assert.equal(await openings(), 1, 'another route, opened from the card');

  await cards.back();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1 });
  await cards.does(({ camera }) => camera.openTrip(DIRECTIONS[0], 'bus'));
  await cards.does(({ onTripDrawn }) => onTripDrawn());
  await cards.does(() => mock.timers.tick(2000));
  mock.timers.reset();
  await openings();
  assert.equal(notes.at(-1).trips, 1, 'drawn, and 2 seconds on the screen');
  await cards.done();
});

test('a trip from Routes near goes back to them, by name, and after a place opened over it', async () => {
  const cards = await publicCards();
  const from = { start: [121.001, 14.601], isFromCommuter: true, board: BOXES[0] };
  await cards.does(({ camera }) => {
    camera.openTrip(DIRECTIONS[0]);
    camera.fromYou.open(DIRECTIONS[0], from);
  });
  assert.equal(cards.now().backsTo, 'near');
  await cards.does(({ camera }) => camera.openPlace('east'));
  await cards.does((now) => now.closePlace());
  assert.equal(cards.up(), 'trip a-out');
  assert.equal(cards.now().backsTo, 'near');
  assert.deepEqual(cards.now().camera.fromYou.held?.start, from.start, 'its walk too');
  await cards.does((now) => now.leaveTrip());
  assert.equal(cards.up(), 'map');
  // The same trip opened from its line: the map.
  await cards.does(({ saved }) => saved.select('a-out'));
  assert.equal(cards.now().backsTo, 'map');
  await cards.done();
});

test('another of its "Other routes" picked, and a place opened over that one: still back to Routes near', async () => {
  const cards = await publicCards();
  const from = { start: [121.001, 14.601], isFromCommuter: true, board: BOXES[0] };
  await cards.does(({ camera }) => {
    camera.openTrip(DIRECTIONS[0]);
    camera.fromYou.open(DIRECTIONS[0], from);
  });
  await cards.does(({ camera }) => camera.otherRoute(DIRECTIONS[2]));
  assert.equal(cards.up(), 'trip b-out');
  assert.equal(cards.now().camera.fromYou.held, null, 'the walk is the first route’s alone');
  assert.equal(cards.now().backsTo, 'near');
  await cards.does(({ camera }) => camera.openPlace('east'));
  await cards.does((now) => now.closePlace());
  assert.equal(cards.up(), 'trip b-out');
  assert.equal(cards.now().backsTo, 'near');
  // Left, and with it what it went back to.
  await cards.does((now) => now.leaveTrip());
  assert.equal(cards.up(), 'map');
  await cards.does(({ saved }) => saved.select('b-out'));
  assert.equal(cards.now().backsTo, 'map');
  await cards.done();
});

/** A trip open between two picked boxes, as Go here opens a way's (`walks`) or as a trip card is. */
async function rideBetween(boxes, { startId, pickedId, endPicked = null, walks }) {
  let now = null;
  const loadBoxes = async () => ({ hotspots: boxes, links: LINKS });
  const Page = () => {
    const saved = useSavedRoutes(null, loadRoutes);
    const hotspots = useSavedHotspots(null, loadBoxes);
    now = useRouteCards(null, saved, hotspots, { hush, isRidePickingOn: true, walks });
    return null;
  };
  const root = createRoot({ ...container });
  await act(async () => root.render(createElement(Page)));
  await act(async () => now.camera.openTrip(DIRECTIONS[0]));
  await act(async () => now.camera.ride.resume('a-out', { startId, pickedId, endPicked }));
  const [trip] = now.rides;
  const { ridden } = now.camera.ride;
  await act(async () => root.unmount());
  return { trip, startsAt: ridden?.line[0][0], endsAt: ridden?.line.at(-1)[0] };
}
const WALKS = [[[121, 14.6]], [[121.02, 14.6]]];

test('a way of Go here’s whose ride the overview line cannot cut yet stays lit, never all pale', async () => {
  // No box has an area here, so the line stops at none.
  const picks = { startId: 'west', pickedId: 'middle' };
  const way = await rideBetween(BOXES, { ...picks, walks: WALKS });
  assert.equal(way.endsAt, undefined, 'no ride cut');
  assert.equal(way.trip.pale, undefined);
  // A trip card's start with no ride waits for its end on the pale.
  const card = await rideBetween(BOXES, { ...picks, walks: null });
  assert.equal(card.trip.pale.length, 1);
});

/** The boxes, with a second one of the middle's place further on. */
function boxesWithArea() {
  const withArea = (one) => {
    const [lng, lat] = one.point.coordinates;
    const d = 0.0002;
    const ring = [
      [lng - d, lat - d],
      [lng + d, lat - d],
      [lng + d, lat + d],
      [lng - d, lat + d],
      [lng - d, lat - d],
    ];
    return { ...one, area: { type: 'Polygon', coordinates: [ring] } };
  };
  const further = { ...box('middle-2', 121.015), name: 'middle' };
  return [...BOXES, further].map(withArea);
}

test('a way of Go here’s is lit as far as the very box it is marked at, a trip card’s to the last box of the row', async () => {
  const boxes = boxesWithArea();
  const picks = { startId: 'west', pickedId: 'middle' };
  const endOf = async (walks) => (await rideBetween(boxes, { ...picks, walks })).endsAt.toFixed(3);
  assert.equal(await endOf(WALKS), '121.010');
  assert.equal(await endOf(null), '121.015');
});

test('and from the very box it is boarded at to the route’s End, a trip card’s from the last box of the row', async () => {
  const boxes = boxesWithArea();
  const picks = { startId: 'middle', pickedId: null, endPicked: 'to' };
  const startOf = async (walks) => {
    const { startsAt, endsAt } = await rideBetween(boxes, { ...picks, walks });
    assert.equal(endsAt.toFixed(3), '121.020');
    return startsAt.toFixed(3);
  };
  assert.equal(await startOf(WALKS), '121.010');
  assert.equal(await startOf(null), '121.015');
});
