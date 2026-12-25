import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { HotspotDisc } from './hotspot-disc';

interface ChosenHotspotMarkProps {
  map: MapLibreMap;
  hotspot: Pick<Hotspot, 'kind' | 'point'>;
}

/** A hotspot chosen for a signboard, ringed on the map (Figma 5485:10417). Takes no press. */
export function ChosenHotspotMark({ map, hotspot }: ChosenHotspotMarkProps) {
  const el = useMarkerElement('chosen-hotspot', 'pointer-events-none');
  useMapMarker(map, el, hotspot.point.coordinates);
  return createPortal(
    <span
      aria-hidden
      className="flex size-11 items-center justify-center rounded-full border-2 border-parabrand-11 bg-parabrand-11/16"
    >
      <HotspotDisc kind={hotspot.kind} />
    </span>,
    el,
  );
}
