import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import { createPortal } from 'react-dom';

import { roomBeside } from '@/features/routes/map/sheet-room';
import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Snap } from '@/shared/ui/sheet-gesture';
import type { LngLat } from '@/shared/utils/geo';

import type { WaitingPlace } from './waiting-place';
import { fitToLine } from '../common/fit-to-line';
import { HotspotIcon } from '../common/hotspot-icon';
import { useLinesOnMap } from '../maps/use-lines-on-map';

const NO_LINES: LngLat[][] = [];

interface WaitingOnMapProps {
  map: MapLibreMap;
  /** Keeps its identity while it is the same place. */
  place: WaitingPlace;
  /** The panel the camera keeps clear of, at the height it stands. */
  panelRef: RefObject<HTMLElement | null>;
  snap: Snap;
  /** Whether the studio's own map is out to be looked at. */
  onLook: (isLooking: boolean) => void;
}

/**
 * One waiting route or hotspot on the studio's own map (Figma 73:1447), out from under the
 * commuters' page while it is looked at. The Playground finds its camera where it left it.
 */
export function WaitingOnMap({ map, place, panelRef, snap, onLook }: WaitingOnMapProps) {
  useEffect(() => {
    const kept = {
      center: map.getCenter(),
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
    };
    onLook(true);
    return () => {
      onLook(false);
      map.jumpTo(kept);
    };
  }, [map, onLook]);

  useEffect(() => {
    const points = place.kind === 'route' ? place.lines.flat() : [place.hotspot.point.coordinates];
    fitToLine(map, points, { padding: roomBeside(map.getContainer(), panelRef.current, snap) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the camera goes to a place as it is chosen; a sheet moved after leaves it alone
  }, [map, place]);

  useLinesOnMap(map, place.kind === 'route' ? place.lines : NO_LINES);
  return place.kind === 'hotspot' && <WaitingHotspot map={map} hotspot={place.hotspot} />;
}

function WaitingHotspot({ map, hotspot }: { map: MapLibreMap; hotspot: Hotspot }) {
  const el = useMarkerElement(
    'waiting-hotspot',
    'pointer-events-none size-8 rounded-full bg-para-surface-default p-0.5 text-para-icon-success shadow-md *:size-full',
  );
  useMapMarker(map, el, hotspot.point.coordinates, { anchor: 'center' });
  // The panel beside the map names it in words.
  return createPortal(<HotspotIcon kind={hotspot.kind} />, el);
}
