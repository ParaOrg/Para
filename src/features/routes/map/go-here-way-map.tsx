import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';

import { EndIcon, HintuanIcon, StartIcon, TerminalIcon } from '@/shared/ui/route-icons';
import type { LngLat } from '@/shared/utils/geo';

import { GoHereMark, type TagSide } from './go-here-mark';
import { watchForStreets } from './go-here-street-watch';
import type { GoHereWalk, GoHereWalkEnds, StreetWalks } from './go-here-walk-layers';
import { GoHereWalks } from './go-here-walks';
import type { GoHereWay } from '../cards/go-here-steps';
import type { StreetWalk } from '../geo/street-walk';
import { hotspotLabel, type Hotspot } from '../model/hotspots';

interface GoHereWayMapProps {
  map: MapLibreMap;
  /** The way whose trip is open. */
  way: GoHereWay;
  /** Its marks are on the map: the place's own pin can go. */
  onMarked: (way: GoHereWay) => void;
  /** Its walks found along the streets so far, which the page holds for the trip's card too. */
  streetWalks: StreetWalks;
  /** One of its walks is found along the streets. The same function each render. */
  onStreetWalk: (way: GoHereWay, walk: GoHereWalk, found: StreetWalk) => void;
}

/** The disc a HintuanCard gives the box: T for a terminal, H for a hintuan. */
const discOf = ({ kind }: Hotspot) => (kind === 'terminal' ? <TerminalIcon /> : <HintuanIcon />);

/**
 * What the map draws of a Go here trip beside its ride (Figma frame 11, 5392:3705): the two walks,
 * dashed and along the streets once they are found (watchForStreets), S and E at their far ends,
 * and the two hintuans the ride is boarded and left at, each tag towards the middle of the four,
 * where the map the camera fits them in has room for it.
 */
export function GoHereWayMap({ map, way, onMarked, streetWalks, onStreetWalk }: GoHereWayMapProps) {
  // After its marks' own effects, which run first as its children's.
  useEffect(() => {
    onMarked(way);
  }, [way, onMarked]);
  const { boardAt, getOffAt } = way.option;
  const walks = useMemo<GoHereWalkEnds>(
    () => ({
      start: way.start,
      boardAt: boardAt.point.coordinates,
      getOffAt: getOffAt.point.coordinates,
      place: way.end,
    }),
    [way, boardAt, getOffAt],
  );
  useEffect(
    () => watchForStreets(map, walks, (walk, found) => onStreetWalk(way, walk, found)),
    [map, walks, way, onStreetWalk],
  );
  const lngs = [walks.start, walks.boardAt, walks.getOffAt, walks.place].map(([lng]) => lng);
  const middleLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const sideOf = ([lng]: LngLat): TagSide => (lng <= middleLng ? 'right' : 'left');
  return (
    <>
      <GoHereWalks map={map} walks={walks} streetWalks={streetWalks} />
      <GoHereMark map={map} at={walks.start} icon={<StartIcon />} />
      <GoHereMark
        map={map}
        at={walks.boardAt}
        icon={discOf(boardAt)}
        tag={{ words: `Board: ${hotspotLabel(boardAt)}`, side: sideOf(walks.boardAt) }}
      />
      <GoHereMark
        map={map}
        at={walks.getOffAt}
        icon={discOf(getOffAt)}
        tag={{ words: `Get off: ${hotspotLabel(getOffAt)}`, side: sideOf(walks.getOffAt) }}
      />
      <GoHereMark map={map} at={walks.place} icon={<EndIcon />} />
    </>
  );
}
