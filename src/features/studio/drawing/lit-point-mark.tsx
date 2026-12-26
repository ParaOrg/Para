import type { MapLibreMap } from 'maplibre-gl';
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import type { LitPoint } from './lit-point';
import { PointMark, type PointLabel } from './point-mark';
import type { PointFacts } from './point-rows';

interface LitPointMarkProps {
  map: MapLibreMap;
  lit: LitPoint;
  /** Every point of the line, in the jeeps' order. */
  points: readonly PointFacts[];
  controlPoints: readonly LngLat[];
  /** A and B have their names under them already. */
  lettered: readonly number[];
}

/**
 * The point whose row is pointed at, or that the mouse is on, found among hundreds (the studio's
 * Figma, D6): its number in a violet ring, and its street beside it. It listens to the lit point
 * itself, so that a pointer crossing the list draws this again and nothing else.
 */
export function LitPointMark({ map, lit, points, controlPoints, lettered }: LitPointMarkProps) {
  const index = useSyncExternalStore(lit.subscribe, lit.get);
  const point = index === null ? undefined : points.find((p) => p.index === index);
  if (!point || point.index >= controlPoints.length) return null;
  const hasLetter = lettered.includes(point.index);
  return (
    <Mark
      map={map}
      at={controlPoints[point.index]}
      label={hasLetter ? point.label : point.number}
      name={hasLetter ? null : point.name}
    />
  );
}

interface MarkProps {
  map: MapLibreMap;
  at: LngLat;
  label: PointLabel;
  name: string | null;
}

function Mark({ map, at, label, name }: MarkProps) {
  const el = useMarkerElement('lit-point', 'pointer-events-none');
  useMapMarker(map, el, at);
  return createPortal(
    <div aria-hidden className="relative">
      <span className="flex rounded-full bg-para-surface-default outline-3 outline-para-action-primary">
        <PointMark label={label} size="map" />
      </span>
      {name && (
        <span className="absolute top-1/2 left-full ml-3 max-w-48 -translate-y-1/2 truncate rounded-md bg-para-surface-default px-2 py-1 font-sn-pro text-xs/4 font-semibold text-para-text-primary shadow-sm">
          {name}
        </span>
      )}
    </div>,
    el,
  );
}
