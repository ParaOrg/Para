// The hintuan card: the boxes of a place, the routes that stop there, and the way round they show.
import { compassWay } from '../../../src/features/routes/model/compass-way.ts';
import { directionsAtHotspots } from '../../../src/features/routes/model/directions-at.ts';
import { routeCards } from '../../../src/features/routes/model/departures.ts';
import { hintuanCardShows } from '../../../src/features/routes/model/hintuan-card-shows.ts';
import { hotspotLabel, nameOnMap } from '../../../src/features/routes/model/hotspots.ts';
import { placeKey } from '../../../src/features/routes/model/places.ts';
import { stationCode } from '../../../src/features/routes/model/rail-codes.ts';
import { isRailLine } from '../../../src/features/routes/model/routes.ts';

/** A route card as the cases say it. */
export const cardOf = ({ card, from, railway, livery, vehicle, bound, directions }) => ({
  card,
  from,
  railway,
  livery,
  vehicle,
  bound,
  rows: directions.map(({ v, to, via }) => ({ direction: v.id, to, via })),
});

function caseOf(map, hotspot, { isWholePlace, isFlipped }) {
  const stopsAt = directionsAtHotspots(map.directions, map.links);
  // The public page's rule, with no place for the commuter: the compass decides.
  const way = compassWay(null);
  const shows = hintuanCardShows({
    hotspot,
    hotspots: map.hotspots,
    linkedDirectionIds: (id) => stopsAt(id).map((v) => v.id),
    directions: map.directions,
    deselected: isWholePlace,
    flipped: isFlipped,
    way,
  });
  // Each route's way read from all its directions, as hintuanCardShows reads it, so the cards and
  // `isTheWayBack` always agree.
  const cards = routeCards(shows.routes, shows.back, 'way-round', (v) => way(v, map.directions));
  return {
    input: { map: map.name, hotspot: hotspot.id, isWholePlace, isFlipped },
    expected: {
      label: hotspotLabel(hotspot),
      nameOnMap: nameOnMap(hotspot),
      stationCode: isRailLine(hotspot.line)
        ? stationCode(hotspot.line, hotspotLabel(hotspot))
        : null,
      boxes: shows.rows.map(({ box, label }) => ({ id: box.id, label })),
      isTheWayBack: shows.back,
      cards: cards.map(cardOf),
      switchTo: shows.switchTo?.id ?? null,
    },
  };
}

export const hotspotCases = (maps) => ({
  about:
    "The hintuan card for every box: `isWholePlace` when no box is selected, so its routes are the whole place's, and `isFlipped` when the other way round was asked for. `cards` are the route cards under it, in order.",
  functions: [
    'src/features/routes/model/hintuan-card-shows.ts hintuanCardShows',
    'src/features/routes/model/departures.ts routeCards',
    'src/features/routes/model/directions-at.ts directionsAtHotspots',
    'src/features/routes/model/compass-way.ts compassWay',
    'src/features/routes/model/hotspots.ts hotspotLabel, nameOnMap',
    'src/features/routes/model/rail-codes.ts stationCode',
  ],
  cases: maps.flatMap((map) => {
    const seen = new Set();
    return map.hotspots.flatMap((hotspot) => {
      const isFirstOfPlace = !seen.has(placeKey(hotspot));
      seen.add(placeKey(hotspot));
      return [
        { isWholePlace: false, isFlipped: false },
        { isWholePlace: false, isFlipped: true },
        ...(isFirstOfPlace ? [{ isWholePlace: true, isFlipped: false }] : []),
      ].map((asked) => caseOf(map, hotspot, asked));
    });
  }),
});
