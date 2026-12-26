import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import { RouteSign } from '../common/map-signs';

interface CloseIkotButtonProps {
  map: MapLibreMap;
  /** Where the line began. */
  at: LngLat;
  onClose: () => void;
}

/**
 * Closes an ikot, over the point it began at, once its line has come back near there (the studio's
 * Figma, D7): the same as a click on that point.
 */
export function CloseIkotButton({ map, at, onClose }: CloseIkotButtonProps) {
  const el = useMarkerElement('close-ikot');
  useMapMarker(map, el, at, { anchor: 'bottom', offset: [0, -28], onTap: onClose });
  return createPortal(
    <button
      type="button"
      className="flex h-9 items-center gap-2 rounded-full bg-para-action-primary px-4 font-sn-pro text-sm/5 font-semibold whitespace-nowrap text-para-text-on-action shadow-large hover:bg-para-action-primary-hover"
    >
      <span aria-hidden className="size-4 *:size-full">
        <RouteSign />
      </span>
      Close the ikot
    </button>,
    el,
  );
}
