import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { addRecordingTrail, trailData, type RecordingTrail } from './recording-trail';
import { addLabelImages, type PlaceOf } from './trail-marks';
import { TRAIL_SRC } from './trail-pins';

export { addTrailImage } from './trail-pin-images';

/**
 * Lays the trail out on the map, each flagged stop with its place where `placeOf` knows one. A map
 * with no style to draw on, its WebGL context lost, is left alone: nothing drawn on it would last.
 */
export function drawRecordingTrail(
  map: MapLibreMap,
  trail: RecordingTrail,
  placeOf: PlaceOf | null,
): void {
  if (!map.getSource(TRAIL_SRC) && map.getStyle()) addRecordingTrail(map);
  const source = map.getSource<GeoJSONSource>(TRAIL_SRC);
  if (!source) return;
  addLabelImages(map, trail.marks, placeOf);
  source.setData(trailData(trail, placeOf));
}
