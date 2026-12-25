import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { Hotspot } from '@/features/routes/model/hotspots';
import { cn } from '@/shared/utils/cn';

import { HotspotDisc } from './hotspot-disc';

type MarkLook = 'pointed' | 'library';

interface SignboardMarkProps {
  map: MapLibreMap;
  /** The hotspot the board stands over. */
  hotspot: Pick<Hotspot, 'kind' | 'point'>;
  src: string;
  /** `pointed`: the one pointed at on the route card, larger. `library`: one of many. */
  look: MarkLook;
  /** How many more signboards the place has. */
  more?: number;
}

const PICTURE = {
  pointed: 'h-10 w-auto',
  library: 'h-8 w-19.5 object-contain',
} satisfies Record<MarkLook, string>;

const GAP = { pointed: 'gap-5', library: 'gap-2.5' } satisfies Record<MarkLook, string>;

/** Half the disc, in px: it stands on the hotspot by its middle. */
const DISC_FOOT = 11;

/**
 * A signboard over its hotspot on the studio's map (Figma 5485:10213, 5485:10315), with "+2" for
 * the place's others. A picture only: the lists say the same in words, and it takes no press, so
 * the hotspot under it can still be picked.
 */
export function SignboardMark({ map, hotspot, src, look, more = 0 }: SignboardMarkProps) {
  const el = useMarkerElement('signboard-mark', 'pointer-events-none');
  useMapMarker(map, el, hotspot.point.coordinates, { anchor: 'bottom', offset: [0, DISC_FOOT] });
  return createPortal(
    <span aria-hidden className={cn('flex w-max flex-col items-center font-sn-pro', GAP[look])}>
      <span className="flex items-center gap-1.5 rounded-lg bg-bg-surface p-1 shadow-large">
        <img src={src} alt="" className={PICTURE[look]} />
        {more > 0 && (
          <span className="pr-1 text-xs/4 font-semibold text-text-secondary">+{more}</span>
        )}
      </span>
      <HotspotDisc kind={hotspot.kind} />
    </span>,
    el,
  );
}
