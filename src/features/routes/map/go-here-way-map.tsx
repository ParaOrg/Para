import type { MapLibreMap } from 'maplibre-gl';
import { useMemo } from 'react';

import { EndIcon, HintuanIcon, StartIcon } from '@/shared/ui/route-icons';

import { GoHereMark, type TagSide } from './go-here-mark';
import type { GoHereWalkEnds } from './go-here-walk-layers';
import { GoHereWalks } from './go-here-walks';
import type { GoHereWay } from '../cards/go-here-steps';
import { hotspotLabel } from '../model/hotspots';

interface GoHereWayMapProps {
  map: MapLibreMap;
  /** The way whose trip is open. */
  way: GoHereWay;
}

/**
 * What the map draws of a Go here trip beside its ride (Figma frame 11, 5392:3705): the two walks,
 * dashed, S and E at their far ends, and the two hintuans the ride is boarded and left at, each
 * tag towards the other so that neither leaves the map the camera fits them in.
 */
export function GoHereWayMap({ map, way }: GoHereWayMapProps) {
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
  const isBoardedInTheWest = walks.boardAt[0] <= walks.getOffAt[0];
  const [boardSide, getOffSide]: [TagSide, TagSide] = isBoardedInTheWest
    ? ['right', 'left']
    : ['left', 'right'];
  return (
    <>
      <GoHereWalks map={map} walks={walks} />
      <GoHereMark map={map} at={walks.start} icon={<StartIcon />} />
      <GoHereMark
        map={map}
        at={walks.boardAt}
        icon={<HintuanIcon />}
        tag={{ words: `Board: ${hotspotLabel(boardAt)}`, side: boardSide }}
      />
      <GoHereMark
        map={map}
        at={walks.getOffAt}
        icon={<HintuanIcon />}
        tag={{ words: `Get off: ${hotspotLabel(getOffAt)}`, side: getOffSide }}
      />
      <GoHereMark map={map} at={walks.place} icon={<EndIcon />} />
    </>
  );
}
