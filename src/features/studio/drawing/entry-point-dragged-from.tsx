import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { EntranceSign } from '@/features/routes/cards/entrance-sign';
import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { Entrance } from '@/features/routes/model/entrance';
import type { LngLat } from '@/shared/utils/geo';

interface DraggedFromProps {
  map: MapLibreMap;
  entrance: Entrance;
  from: LngLat;
  to: LngLat;
}

/** Where a dragged entry point was: its sign, faint, and a dashed line to where it is now. */
export function DraggedFrom({ map, entrance, from, to }: DraggedFromProps) {
  const el = useMarkerElement('entry-point-dragged-from', 'pointer-events-none');
  useMapMarker(map, el, from);
  const start = map.project(from);
  const end = map.project(to);
  return createPortal(
    <div aria-hidden className="relative">
      <div className="opacity-40">
        <EntranceSign entrance={entrance} isDecorative />
      </div>
      <svg className="absolute top-1/2 left-1/2 size-px overflow-visible">
        <line
          x2={end.x - start.x}
          y2={end.y - start.y}
          strokeWidth={2}
          strokeDasharray="4 4"
          className="stroke-para-action-primary"
        />
      </svg>
    </div>,
    el,
  );
}
