import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import type { LngLat } from '@/shared/utils/geo';

import { HintuanLabel } from './hintuan-label';
import { useMapMarker, useMarkerElement } from './use-map-marker';
import type { Livery } from '../model/liveries';

interface StationLabelProps {
  map: MapLibreMap;
  /** The trip's row it is, handed to `onPick` when tapped. */
  rowId: string;
  at: LngLat;
  label: string;
  livery: Livery;
  /** Whether its name shows beside its dot (StationLabels' namesShow). */
  named: boolean;
  /** Outside the ride: its dot rings in the card's pale, the line's colour there, and its name is at 60%. */
  paled: boolean;
  /** Its row tapped; omitted, the dot and name are no control. */
  onPick?: (rowId: string) => void;
}

/** One stop of the open trip on the map, its dot and its name (StationLabels). */
export function StationLabel({
  map,
  rowId,
  at,
  label,
  livery,
  named,
  paled,
  onPick,
}: StationLabelProps) {
  const el = useMarkerElement('station-label', 'hintuan-pin station-label');
  // The row's spot moves as the trip's full line lands over its overview
  // (rowStops runs again on the new line): moved there, not made anew (useMapMarker).
  useMapMarker(map, el, at, { anchor: 'center', onTap: () => onPick?.(rowId) });
  // Further out, a smaller dot (hintuan-pin.css), so the stations read as
  // beads, not a wall; and along the rest, said for the suites, the ring's
  // colour being the dot's own class.
  useEffect(() => {
    el.toggleAttribute('data-far', !named);
    el.toggleAttribute('data-paled', paled);
  }, [el, named, paled]);
  // The dot and its name are one tap (the owner's call): one button around both.
  const Tap = onPick ? 'button' : 'div';
  return createPortal(
    <Tap
      {...(onPick ? { type: 'button' as const, 'aria-label': label } : {})}
      className="station-label-tap relative flex rounded-full"
    >
      <HintuanLabel variant="hintuan" name={named ? label : null} livery={livery} isPaled={paled} />
    </Tap>,
    el,
  );
}
