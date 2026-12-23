import type { MapLibreMap, MapStyleImageMissingEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { FOOT_IMAGE, addFootImage } from '@/features/routes/map/walk-foot';

import { addRecordingTrail, setRecordingTrail, type RecordingTrail } from './recording-trail';
import { FLAG_IMAGE, addFlagImage } from './trail-flag';

/**
 * A contributor's recording drawn on `map` as it is made: walked runs dashed
 * with a foot along them, ridden runs solid, a dot at each switch, and the
 * flagstop pin at each flagged stop.
 */
export function useRecordingTrail(map: MapLibreMap | null, trail: RecordingTrail): void {
  useEffect(() => {
    if (!map) return;
    addRecordingTrail(map);
    let isGone = false;
    void addFlagImage(map, () => isGone);
    // A basemap switch brings a new style without the foot and the flag; the map asks again.
    const handleImageMissing = (event: MapStyleImageMissingEvent) => {
      if (event.id === FOOT_IMAGE) addFootImage(map);
      if (event.id === FLAG_IMAGE) void addFlagImage(map, () => isGone);
    };
    map.on('styleimagemissing', handleImageMissing);
    return () => {
      isGone = true;
      map.off('styleimagemissing', handleImageMissing);
    };
  }, [map]);

  useEffect(() => {
    if (map) setRecordingTrail(map, trail);
  }, [map, trail]);
}
