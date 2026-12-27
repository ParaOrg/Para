import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

import { useMapMarker, useMarkerElement } from './use-map-marker';
import { useStreetWalk, type WalkEnds } from './use-street-walk';
import { useBehindDrawn, useWalkDrawn, type Behind } from './walk-drawing';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import { walkMinutes, walkTimeWords } from '../model/walk-words';

interface WalkToBoardProps {
  map: MapLibreMap;
  /** Where the walk starts and ends (useFromYou's), or null: nothing drawn. */
  ends: WalkEnds | null;
  /** The place it is boarded at, named in the words read out; null: on the road. */
  place: Hotspot | null;
  /** The way behind where it is boarded, and the trip's look (useFromYou's `behind`); null: none. */
  behind: Behind | null;
}

/**
 * The walk to a route opened from Routes near: footprints from where the list was measured to
 * where the route is boarded, along the streets once they are found (useStreetWalk), else
 * straight and lighter, with a ring where it ends and its time in words at its middle; and the way
 * behind that place in a paler shade of the route's colour (useWalkDrawn, useBehindDrawn). Its own
 * chunk, fetched as a route near is first opened (lazy-parts.ts). A screen reader hears it all as
 * words (walkWords), the map's drawing being for the eye alone.
 */
export function WalkToBoard({ map, ends, place, behind }: WalkToBoardProps) {
  const walk = useStreetWalk(map, ends);
  useWalkDrawn(map, walk);
  useBehindDrawn(map, behind);
  const isDrawn = !!walk && walk.line.length >= 2;
  const words = walk ? walkTimeWords(walkMinutes(walk.metres)) : '';
  return (
    <>
      {/* Always there, so a walk coming in is announced; empty with none. Filled once the streets
      have been looked at, so it is read out once, with the time of the walk that stays. */}
      <p className="sr-only" role="status">
        {isDrawn && walk.hasLooked && walkWords(words, place)}
      </p>
      {walk && isDrawn && <WalkTime map={map} at={middleOf(walk.line)} words={words} />}
    </>
  );
}

/**
 * The walk read out: its time and where it ends, the place or, for a route flagged down anywhere,
 * the road. Placeholder words, until the owner writes them.
 */
function walkWords(time: string, place: Hotspot | null): string {
  return `${time} to board ${place ? `at ${hotspotLabel(place)}` : 'on the road'}`;
}

const middleOf = (line: readonly LngLat[]): LngLat =>
  sliceLine(line, 0, lineLength(line) / 2).at(-1) ?? line[0];

interface WalkTimeProps {
  map: MapLibreMap;
  at: LngLat;
  words: string;
}

/** The walk's time at its middle, in a plain pill: a look for now, until the owner designs it. */
function WalkTime({ map, at, words }: WalkTimeProps) {
  const el = useMarkerElement('walk-time', 'pointer-events-none');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <span className="flex rounded-full bg-surface px-2 py-1 font-sn-pro text-sm/5 font-medium whitespace-nowrap text-content-primary shadow-sm">
      {words}
    </span>,
    el,
  );
}
