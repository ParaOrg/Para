import { haversine, type LngLat } from '@/shared/utils/geo';

import type { Direction } from './direction-schema';
import { entranceName, type Entrance } from './entrance';
import { entrancesShown } from './entrances-shown';
import { hotspotLabel, type Hotspot } from './hotspots';
import { placeKey } from './places';
import { roundedWalkM } from './walk-words';

/*
 * The stations' entrances in words, the same facts as the map's signs (Figma 5419:3280): for people
 * who can't see the map, or who want to read them.
 */

/** Clockwise from north, an eighth of a turn each. */
const COMPASS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;

/** Nearer the middle than this, in metres, an entrance has no way from it to say. */
const AT_THE_MIDDLE_M = 5;

/** Which way `to` lies from `from`. */
function compassWord(from: LngLat, to: LngLat): string {
  const east = (to[0] - from[0]) * Math.cos((from[1] * Math.PI) / 180);
  const eighths = Math.round(Math.atan2(east, to[1] - from[1]) / (Math.PI / 4));
  return COMPASS[(eighths + COMPASS.length) % COMPASS.length];
}

/** "Southbound entrance, about 60 m south-west of the middle of the station". */
export function entranceInWords(entrance: Entrance, at: LngLat, middle: LngLat): string {
  const name = entranceName(entrance);
  const metres = haversine(middle, at);
  if (metres < AT_THE_MIDDLE_M) return name;
  return `${name}, about ${roundedWalkM(metres)} m ${compassWord(middle, at)} of the middle of the station`;
}

/** One station's entrances, as a card lists them. */
export interface StationInWords {
  id: string;
  /** "Entrances at Cubao". */
  heading: string;
  entrances: { key: string; entrance: Entrance; words: string }[];
}

/**
 * The entrances of `stations` that the map shows with `trip` open, or none (entrancesShown), in
 * words. A station with none to show is left out. Two of one place, the LRT-2's Cubao and the
 * MRT-3's, are each called by their name with the line: colour alone would tell them apart.
 */
export function stationsInWords(
  stations: readonly Hotspot[],
  trip: Direction | null,
): StationInWords[] {
  return stations.flatMap((station) => {
    const shown = entrancesShown([station], trip);
    if (shown.length === 0) return [];
    const isShared = stations.some(
      (other) => other.id !== station.id && placeKey(other) === placeKey(station),
    );
    const entrances = shown.map(({ entrance, at }) => ({
      key: `${entrance.way} ${at.join()}`,
      entrance,
      words: entranceInWords(entrance, at, station.point.coordinates),
    }));
    const name = isShared ? station.name : hotspotLabel(station);
    return [{ id: station.id, heading: `Entrances at ${name}`, entrances }];
  });
}
