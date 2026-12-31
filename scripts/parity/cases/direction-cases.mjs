// What a list or a card says of each direction: its ends, its row's words, its vehicle and colours,
// its bound, and which way round its route shows by default.
import { compassWay } from '../../../src/features/routes/model/compass-way.ts';
import { otherDirection, sharingAnEnd } from '../../../src/features/routes/model/departures.ts';
import { liveryOf } from '../../../src/features/routes/model/liveries.ts';
import { MODES, passesModePicks } from '../../../src/features/routes/model/mode-filter.ts';
import { railBound } from '../../../src/features/routes/model/rail-codes.ts';
import {
  directionEndHotspots,
  directionEnds,
  isDrawn,
  isLoop,
} from '../../../src/features/routes/model/routes.ts';
import { directionRowParts } from '../../../src/features/routes/model/row-name.ts';
import { stopsAnywhere } from '../../../src/features/routes/model/stops-anywhere.ts';
import { vehicleOf } from '../../../src/features/routes/model/vehicles.ts';

const caseOf = (map, near) => (v) => ({
  input: { map: map.name, direction: v.id, near },
  expected: {
    ...directionEnds(v),
    ...directionEndHotspots(v),
    row: directionRowParts(v),
    vehicle: vehicleOf(v),
    livery: liveryOf(v),
    bound: railBound(v),
    modes: MODES.filter((mode) => passesModePicks(v, [mode])),
    isLoop: isLoop(v),
    isDrawn: isDrawn(v),
    stopsAnywhere: stopsAnywhere(v),
    isTheWayBack: compassWay(near)(v, map.directions),
    otherDirection: otherDirection(map.directions, v)?.id ?? null,
    sharingAnEnd: sharingAnEnd(map.directions, v).map((other) => other.id),
  },
});

export const directionCases = (maps) => ({
  about:
    "Each direction as a list or a card says it. `near` is where the commuter is, or null. `row` is its row's words on a card, where it goes and its via; `near` decides only `isTheWayBack`: true when the route's other direction is the one shown by default. `modes` are the filter's options that keep it.",
  functions: [
    'src/features/routes/model/routes.ts directionEnds, directionEndHotspots, isLoop, isDrawn',
    'src/features/routes/model/row-name.ts directionRowParts',
    'src/features/routes/model/vehicles.ts vehicleOf',
    'src/features/routes/model/liveries.ts liveryOf',
    'src/features/routes/model/rail-codes.ts railBound',
    'src/features/routes/model/mode-filter.ts passesModePicks',
    'src/features/routes/model/stops-anywhere.ts stopsAnywhere',
    'src/features/routes/model/compass-way.ts compassWay',
    'src/features/routes/model/departures.ts otherDirection, sharingAnEnd',
  ],
  cases: maps.flatMap((map) => {
    // Beside one of the map's own places, so that for some routes one end is the nearer.
    const beside = map.hotspots[0].point.coordinates;
    return [null, beside].flatMap((near) => map.directions.map(caseOf(map, near)));
  }),
});
