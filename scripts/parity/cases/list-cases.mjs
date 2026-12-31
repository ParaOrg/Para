// The lists of routes: every route's cards, as the map's own list and a tap on a road show them, and
// the direction of each route the idle map draws.
import { cardOf } from './hotspot-cases.mjs';
import { compassWay, restingDirections } from '../../../src/features/routes/model/compass-way.ts';
import { routeCards } from '../../../src/features/routes/model/departures.ts';
import { directionsAtHotspots } from '../../../src/features/routes/model/directions-at.ts';

/** Where the commuter is, or null: beside two of the map's places far apart in its list. */
const nearsOf = ({ hotspots }) => [
  null,
  hotspots[0].point.coordinates,
  hotspots.at(-1).point.coordinates,
];

/** Every direction of the routes that stop at a hotspot, in the index's order, as a tap lists a road's. */
function routesAt(map, hotspot) {
  const stopping = directionsAtHotspots(map.directions, map.links)(hotspot.id);
  const routeIds = new Set(stopping.map((v) => v.routeId));
  return map.directions.filter((v) => routeIds.has(v.routeId));
}

const cardsCase = (map, near, isBack, hotspot) => {
  const directions = hotspot ? routesAt(map, hotspot) : map.directions;
  return {
    rule: 'routeCards',
    input: { map: map.name, near, isBack, hotspot: hotspot?.id ?? null },
    expected: routeCards(directions, isBack, 'every-line', compassWay(near)).map(cardOf),
  };
};

const restingCase = (map, near) => ({
  rule: 'restingDirections',
  input: { map: map.name, near },
  expected: restingDirections(map.directions, compassWay(near)).map((v) => v.id),
});

export const listCases = (maps) => ({
  about:
    "Lists of routes with every line in them: a route with nothing drawn the way round shown is listed by its other direction. `near` is where the commuter is, or null; `isBack` is the way control turned. The routes listed are the whole map's, or with a `hotspot` those that stop there, both directions of each, in the order of the index. `restingDirections` are the directions the idle map draws, one a route.",
  functions: [
    'src/features/routes/model/departures.ts routeCards ("every-line")',
    'src/features/routes/model/compass-way.ts compassWay, restingDirections',
    'src/features/routes/model/directions-at.ts directionsAtHotspots',
  ],
  cases: maps.flatMap((map) =>
    nearsOf(map).flatMap((near) => [
      restingCase(map, near),
      ...[false, true].flatMap((isBack) => [
        cardsCase(map, near, isBack, null),
        ...map.hotspots
          .filter((_, i) => i % 30 === 0)
          .map((hotspot) => cardsCase(map, near, isBack, hotspot)),
      ]),
    ]),
  ),
});
