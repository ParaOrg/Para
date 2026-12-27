import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { HotspotDisc } from './hotspot-disc';
import { SignboardPicture } from './signboard-picture';

type MarkLook = 'pointed' | 'library';

interface SignboardMarkProps {
  map: MapLibreMap;
  /** The hotspot the board stands over. */
  hotspot: Pick<Hotspot, 'kind' | 'point'>;
  src: string;
  /**
   * `pointed`: over the route that is open, whose own stops mark the place. `library`: one of many,
   * with the hotspot's H or T under it.
   */
  look: MarkLook;
  /** How many more signboards the place has. */
  more?: number;
}

/** How far over the hotspot's point the mark's foot is, in px: a stop's mark is left in sight. */
const RISE = { pointed: -22, library: 11 } satisfies Record<MarkLook, number>;

/**
 * A signboard over its hotspot on the studio's map (Figma 69:7, 69:765), with "+2" for the place's
 * others. A picture only: the lists say the same in words, and it takes no press, so the hotspot
 * under it can still be picked.
 */
export function SignboardMark({ map, hotspot, src, look, more = 0 }: SignboardMarkProps) {
  const el = useMarkerElement('signboard-mark', 'pointer-events-none');
  useMapMarker(map, el, hotspot.point.coordinates, { anchor: 'bottom', offset: [0, RISE[look]] });
  return createPortal(
    <span aria-hidden className="flex w-max flex-col items-center gap-2 font-sn-pro">
      <span className="flex items-center gap-1 rounded-lg bg-para-surface-default p-1 shadow-large">
        <SignboardPicture src={src} />
        {more > 0 && (
          <span className="pr-0.5 text-sm/5 font-semibold text-para-text-primary">+{more}</span>
        )}
      </span>
      {look === 'library' && <HotspotDisc kind={hotspot.kind} />}
    </span>,
    el,
  );
}
