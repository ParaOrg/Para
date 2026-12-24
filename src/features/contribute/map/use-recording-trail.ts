import type { MapLibreMap, MapStyleImageMissingEvent } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

import type * as Drawing from './recording-trail';
import type { RecordingTrail } from './recording-trail';
import { useTrailPlaces } from './use-trail-places';

/** The trail's drawing, off the page's opening path: fetched ahead with the recording screens. */
export const loadTrailDrawing = retryingImport(() => import('./recording-trail'));

/** How long until a drawing that could not be fetched, the signal gone, is asked for again. */
const RETRY_MS = 10_000;

/**
 * A contributor's recording drawn on `map` as it is made: walked runs dashed
 * with a foot along them, ridden runs solid, a dot at each switch, a round pin
 * at each flagged stop with its place beside it, and S and E where it began
 * and ended.
 */
export function useRecordingTrail(map: MapLibreMap | null, trail: RecordingTrail): void {
  const [drawing, setDrawing] = useState<typeof Drawing | null>(null);
  const [attempt, setAttempt] = useState(0);
  const placeOf = useTrailPlaces(trail.marks.length);
  // A flag tapped before any fix good enough for the line is still drawn.
  const isDrawn = trail.startAt !== null || trail.marks.length > 0;

  useEffect(() => {
    if (drawing || !isDrawn) return;
    let isLeft = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    loadTrailDrawing()
      .then((loaded) => {
        if (!isLeft) setDrawing(loaded);
      })
      .catch((error: unknown) => {
        console.warn("The recording's trail could not be drawn on the map yet.", error);
        if (!isLeft) retry = setTimeout(() => setAttempt(attempt + 1), RETRY_MS);
      });
    return () => {
      isLeft = true;
      clearTimeout(retry);
    };
  }, [drawing, isDrawn, attempt]);

  useEffect(() => {
    if (!map || !drawing) return;
    drawing.addRecordingTrail(map);
    // A basemap switch brings a new style without the foot and the pins; the map asks again.
    const handleImageMissing = (event: MapStyleImageMissingEvent) =>
      drawing.addTrailImage(map, event.id);
    map.on('styleimagemissing', handleImageMissing);
    return () => {
      map.off('styleimagemissing', handleImageMissing);
    };
  }, [map, drawing]);

  useEffect(() => {
    if (map && drawing) drawing.setRecordingTrail(map, trail, placeOf);
  }, [map, drawing, trail, placeOf]);
}
