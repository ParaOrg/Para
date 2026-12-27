import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import { PinIcon } from '@/features/routes/search/search-icons';
import type { LngLat } from '@/shared/utils/geo';

interface SearchMarkProps {
  map: MapLibreMap;
  /** The point a search took the camera to: a landmark, or a hotspot found while drawing. */
  at: LngLat;
  /** What is there: the picked result's name. */
  label: string;
}

/**
 * A pin where a studio search took the camera (Figma 65:1514), its name beside it, so the editor
 * sees what was found. It marks nothing and catches no tap; the picked place's card says the same
 * in words, so it is hidden from a screen reader. StudioSearch takes it away when the search starts
 * over or another result is picked.
 */
export function SearchMark({ map, at, label }: SearchMarkProps) {
  const el = useMarkerElement('search-mark', 'pointer-events-none');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <div aria-hidden className="relative">
      <span className="grid size-7 place-items-center rounded-full bg-para-action-primary text-para-icon-on-action shadow-sm ring-2 ring-para-surface-default">
        <span className="block size-4 *:size-full">
          <PinIcon />
        </span>
      </span>
      <span className="absolute top-1/2 left-full ml-1.5 max-w-60 -translate-y-1/2 truncate rounded-md border border-para-border-default bg-para-surface-default px-2 py-0.75 text-xs/4 font-bold whitespace-nowrap text-para-text-primary shadow-sm">
        {label}
      </span>
    </div>,
    el,
  );
}
