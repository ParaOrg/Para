import type { MapLibreMap } from 'maplibre-gl';
import { useMemo } from 'react';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import { useLinesOnMap } from './use-lines-on-map';
import { PointMark } from '../drawing/point-mark';

interface LinePreviewProps {
  map: MapLibreMap;
  /** Null for a route whose line nobody has: its ends alone. */
  line: readonly LngLat[] | null;
  /** Where A and B stand; null for an end nobody knows. */
  start: LngLat | null;
  end: LngLat | null;
}

/** A route on the map before a drawing starts from it (Figma 72:531): its line, and A and B on its ends. */
export function LinePreview({ map, line, start, end }: LinePreviewProps) {
  const lines = useMemo(() => (line ? [line] : []), [line]);
  useLinesOnMap(map, lines);
  return (
    <>
      {start && <PreviewEnd map={map} at={start} label="A" />}
      {end && <PreviewEnd map={map} at={end} label="B" />}
    </>
  );
}

interface PreviewEndProps {
  map: MapLibreMap;
  at: LngLat;
  label: 'A' | 'B';
}

function PreviewEnd({ map, at, label }: PreviewEndProps) {
  const el = useMarkerElement(
    'preview-end',
    'pointer-events-none rounded-full border-2 border-para-surface-default shadow-sm',
  );
  useMapMarker(map, el, at, { anchor: 'center' });
  // The panel beside the map names the route in words.
  return createPortal(<PointMark label={label} />, el);
}
