import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import type { LngLat } from '@/shared/utils/geo';

import { useMapMarker, useMarkerElement } from './use-map-marker';

import './hintuan-pin.css';

interface LandmarkPinProps {
  map: MapLibreMap;
  /** The place's point, where its search took the camera. */
  at: LngLat;
  name: string;
}

/**
 * A place picked in search on the map (Figma frame 6, 5390:3253): the search's dot on its point,
 * popped as a picked hintuan's circle is, and its name in a pill 4 over it. It takes no taps, so
 * a tap on it reaches the line or the box beneath. Drawn only: the name is the place card's
 * heading, open for as long as the pin is. The caller keys it on the place, so another pick pops a
 * fresh dot.
 */
export function LandmarkPin({ map, at, name }: LandmarkPinProps) {
  const el = useMarkerElement('landmark-pin', 'hintuan-pin');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <>
      {/* In the flow and first, so the marker is as big as the dot and centred on the point. */}
      <span className="block size-4 rounded-full bg-brand-surface shadow-large ring-2 ring-surface" />
      <span
        aria-hidden
        className="absolute bottom-full left-1/2 mb-1.5 max-w-64 -translate-x-1/2 truncate rounded-full bg-surface px-2 py-1 font-sn-pro text-sm/5 font-semibold text-text-primary shadow-sm"
      >
        {name}
      </span>
    </>,
    el,
  );
}
