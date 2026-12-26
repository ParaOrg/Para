import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { SHAPE_ONLY } from '@/features/routes/map/round-pin';

import type { WayPoint } from '../along-the-way';
import { addRecordingImages, FLAG_IMAGE, HINTO_IMAGE } from '../recording-images';

/*
 * What was flagged and the hintos of the recording a line is drawn from, beside that line to look
 * at only: in a source of their own, which nothing the drawing snaps to, saves or publishes reads.
 */

export const MARKS = 'studio-drawn-from-marks';
/** Under the drawing's own points, which are what a press is for. */
const POINTS_FROM = ['draw-point-lit', 'draw-point-selected', 'draw-point-dots'] as const;

export const marksData = (marks: readonly WayPoint[]) => ({
  type: 'FeatureCollection' as const,
  features: marks.flatMap(({ kind, at }) =>
    at
      ? [
          {
            type: 'Feature' as const,
            properties: { kind },
            geometry: { type: 'Point' as const, coordinates: [...at] },
          },
        ]
      : [],
  ),
});

export function addMarks(map: MapLibreMap): void {
  addRecordingImages(map, [FLAG_IMAGE, HINTO_IMAGE]);
  map.addSource(MARKS, { type: 'geojson', data: marksData([]) });
  map.addLayer(
    {
      id: MARKS,
      type: 'symbol',
      source: MARKS,
      layout: {
        'icon-image': ['match', ['get', 'kind'], 'flag', FLAG_IMAGE, HINTO_IMAGE],
        'icon-allow-overlap': true,
        'icon-padding': SHAPE_ONLY,
      },
    },
    POINTS_FROM.find((id) => map.getLayer(id)),
  );
}

export const setMarks = (map: MapLibreMap, marks: readonly WayPoint[]): void =>
  void map.getSource<GeoJSONSource>(MARKS)?.setData(marksData(marks));

export function removeMarks(map: MapLibreMap): void {
  if (map.getLayer(MARKS)) map.removeLayer(MARKS);
  if (map.getSource(MARKS)) map.removeSource(MARKS);
}
