import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { isBackNearStart } from './close-ikot';
import { CloseIkotButton } from './close-ikot-button';
import type { OutboundLine } from './loop-closing';
import { ReturnGaps } from './return-gaps';
import type { Drawing } from './use-drawing';

/** What a line may join. */
export interface LineJoins {
  /** The route's other way, when the line is drawn for its empty slot. */
  outbound: OutboundLine | null;
  /** Where the line may close on its own first point now; null while it can't. */
  ikotCloseAt: LngLat | null;
}

interface LineJoinsOnMapProps {
  map: MapLibreMap;
  draw: Drawing;
  joins: LineJoins;
  /** The line has reached where it ends. */
  hasEnd: boolean;
}

/** Where a line joins something, on the map: its own start, for an ikot, or the route's other way. */
export function LineJoinsOnMap({ map, draw, joins, hasEnd }: LineJoinsOnMapProps) {
  const { controlPoints, addPoint } = draw;
  const { outbound, ikotCloseAt } = joins;
  const isNearlyRound = !draw.moving && isBackNearStart(controlPoints, draw.metres);
  const canClose = !draw.isHolding && (isNearlyRound || draw.pickedLoop === true);
  return (
    <>
      {outbound && (
        <ReturnGaps map={map} outbound={outbound} line={controlPoints} hasEnd={hasEnd} />
      )}
      {ikotCloseAt && canClose && (
        <CloseIkotButton
          map={map}
          at={controlPoints[0]}
          onClose={() => void addPoint([ikotCloseAt[0], ikotCloseAt[1]])}
        />
      )}
    </>
  );
}
