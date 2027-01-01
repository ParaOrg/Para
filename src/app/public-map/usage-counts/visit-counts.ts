import type { MapLoad } from './map-load-size';

/** A visit's numbers: all of them, or what is new since the last note. */
export interface UsageCounts {
  trips: number;
  tripsShort: number;
  searches: number;
  searchesNone: number;
  nearEmpty: number;
  mapLoad: MapLoad | null;
}

/** Nothing counted yet. */
export const nothing = (): UsageCounts => ({
  trips: 0,
  tripsShort: 0,
  searches: 0,
  searchesNone: 0,
  nearEmpty: 0,
  mapLoad: null,
});
