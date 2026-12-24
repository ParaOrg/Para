import type { MapLibreMap, MapStyleImageMissingEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { FOOT_IMAGE, addFootImage } from '@/features/routes/map/walk-foot';

import { addRecordingTrail, setRecordingTrail, type RecordingTrail } from './recording-trail';
import { addTrailPin } from './trail-pins';
import { useTrailPlaces } from './use-trail-places';

/**
 * A contributor's recording drawn on `map` as it is made: walked runs dashed
 * with a foot along them, ridden runs solid, a dot at each switch, a round pin
 * at each flagged stop with its place beside it, and S and E where it began
 * and ended.
 */
export function useRecordingTrail(map: MapLibreMap | null, trail: RecordingTrail): void {
  const placeOf = useTrailPlaces(trail.marks.length);
  useEffect(() => {
    if (!map) return;
    addRecordingTrail(map);
    // A basemap switch brings a new style without the foot and the pins; the map asks again.
    const handleImageMissing = (event: MapStyleImageMissingEvent) => {
      if (event.id === FOOT_IMAGE) addFootImage(map);
      addTrailPin(map, event.id);
    };
    map.on('styleimagemissing', handleImageMissing);
    return () => {
      map.off('styleimagemissing', handleImageMissing);
    };
  }, [map]);

  useEffect(() => {
    if (map) setRecordingTrail(map, trail, placeOf);
  }, [map, trail, placeOf]);
}
