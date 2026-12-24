import type { MapLibreMap, MapStyleImageMissingEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { addRecordingTrail, setRecordingTrail, type RecordingTrail } from './recording-trail';
import { addTrailImage } from './trail-images';

interface TrailLook {
  /** The time of the flag whose sheet is open: it stands larger; null for none. */
  openFlag?: number | null;
  /** How large its pins and arrows stand: 1 on the page's map, less on a small one. */
  pinScale?: number;
}

/**
 * A contributor's recording drawn on `map` as it is made: one blue line, dots where it was walked
 * and solid where it was ridden, with where it began and ended and a flag at each flagged stop.
 */
export function useRecordingTrail(
  map: MapLibreMap | null,
  trail: RecordingTrail,
  { openFlag = null, pinScale = 1 }: TrailLook = {},
): void {
  useEffect(() => {
    if (!map) return;
    addRecordingTrail(map, pinScale);
    // A basemap switch brings a new style without the trail's images; the map asks again.
    const handleImageMissing = (event: MapStyleImageMissingEvent) => addTrailImage(map, event.id);
    map.on('styleimagemissing', handleImageMissing);
    return () => {
      map.off('styleimagemissing', handleImageMissing);
    };
  }, [map, pinScale]);

  useEffect(() => {
    if (map) setRecordingTrail(map, trail, openFlag);
  }, [map, trail, openFlag]);
}
