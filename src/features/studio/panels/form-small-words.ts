import type { HotspotKind } from '@/features/routes/model/hotspots';

import type { LineStatus } from './line-detail';
import { KIND_WORD } from './place-summary';
import { counted, type SmallWords } from '../common/small-words';
import type { ExtendEnds } from '../drawing/extend-words';
import { distanceAlong } from '../drawing/point-places';

interface DrawnSoFar {
  points: number;
  /** Where the line runs, by its places' names; null while it says nothing. */
  between: string | null;
  /** What there is to check in a line that came from another map; null for any other. */
  source: SmallWords | null;
}

/** "4 points" over "Aurora Boulevard to Tulay ng Kalayaan". */
export function drawnWords({ points, between, source }: DrawnSoFar): SmallWords {
  if (source) return source;
  if (points === 0) return { title: 'Nothing drawn yet', line: 'Tap the map to start the line.' };
  return { title: counted(points, 'point'), line: between ?? 'No place at its start yet' };
}

/** "3 places to check" over "Cubao – Divisoria, from OSM"; null with none to check. */
export const sourceWords = (places: number, name: string, from: string): SmallWords | null =>
  places === 0
    ? null
    : { title: `${counted(places, 'place')} to check`, line: `${name}, from ${from}` };

const STATUS = {
  published: 'Published',
  draft: 'Draft',
  unsaved: 'Not saved',
} satisfies Record<LineStatus, string>;

/** "4 corners" over "Not saved". */
export const boxWords = (corners: number, status: LineStatus): SmallWords => ({
  title: counted(corners, 'corner'),
  line: STATUS[status],
});

interface HotspotSoFar {
  name: string;
  kind: HotspotKind;
  /** "4 corners", or the station it is. */
  size: string;
  /** Waiting for a tap on the map to place an entry point. */
  isPlacing: boolean;
}

/** A hotspot's name, or what it will be, over what kind of place it is. */
export const hotspotFormWords = ({ name, kind, size, isPlacing }: HotspotSoFar): SmallWords => ({
  title: name.trim() || `New ${kind}`,
  line: isPlacing ? 'Tap the map to place the entry point.' : `${KIND_WORD[kind]} · ${size}`,
});

interface RouteSoFar {
  /** Its two ends, its Origin first; null where one is not picked. */
  origin: string | null;
  destination: string | null;
  /** An ikot's name; null for a route with ends. */
  ikotName: string | null;
  vehicle: string | null;
}

/** A route's ends, or an ikot's name, over its vehicle. */
export function routeFormWords({ origin, destination, ikotName, vehicle }: RouteSoFar): SmallWords {
  const ends = [origin ?? 'No origin yet', destination ?? 'no destination yet'].join(' to ');
  const named = origin || destination ? ends : 'Route details';
  return {
    title: ikotName === null ? named : ikotName.trim() || 'Ikot details',
    line: vehicle ?? 'No vehicle yet',
  };
}

/** What Extend is at: the line to pick a spot on, or the part of it to keep. */
export function extendWords(ends: ExtendEnds | null, hasSpot: boolean): SmallWords {
  const line = ends && `${ends.from} to ${ends.to} · ${distanceAlong(ends.metres)}`;
  return hasSpot
    ? { title: 'Which part to keep', line: line ?? 'Open to choose one' }
    : { title: 'Extend a route', line: line ?? 'Tap the line where the new route leaves it.' };
}
