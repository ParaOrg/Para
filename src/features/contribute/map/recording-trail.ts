import type { FilterSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { CASING_EXTRA, litRadius, litWidth } from '@/features/routes/map/line-style';
import { FEET_LAYOUT, WALK_DASH, addFootImage } from '@/features/routes/map/walk-foot';
import type { Mode } from '@/features/routes/model/ride-recording';
import type { LngLat } from '@/shared/utils/geo';

import { addTrailEnds, endPoints, type TrailEnds } from './trail-ends';
import { FLAG_IMAGE, FLAG_POINT_X, addTrailPins } from './trail-pins';

/** A run of the trail on one mode: walk is Lakad, ride is Sakay. */
export interface TrailLine {
  mode: Mode;
  path: readonly LngLat[];
}

/** A dot where the mode switched. */
export interface TrailMarker {
  at: LngLat;
  mode: Mode;
}

/** A flagged stop: a pin where the contributor marked the place they were. */
export interface TrailMark {
  at: LngLat;
}

/** What the recording has drawn so far. No `endAt` while it goes on: the rider's own dot is there. */
export interface RecordingTrail extends TrailEnds {
  lines: readonly TrailLine[];
  markers: readonly TrailMarker[];
  marks: readonly TrailMark[];
}

/** A trail with nothing on it yet. */
export const NO_TRAIL: RecordingTrail = {
  lines: [],
  markers: [],
  marks: [],
  startAt: null,
  endAt: null,
};

export const TRAIL_SRC = 'recording-trail';
const CASING = 'recording-trail-casing';
const RIDE = 'recording-trail-line';
const WALK = 'recording-trail-walk';
const FEET = 'recording-trail-feet';
const MARKERS = 'recording-trail-markers';
const MARKS = 'recording-trail-marks';

const pointAt = (at: LngLat, properties: Record<string, string>) => ({
  type: 'Feature' as const,
  properties,
  geometry: { type: 'Point' as const, coordinates: [...at] },
});

/** The trail as its source takes it: a line per run, then a point per switch, end and mark. */
export function trailData(trail: RecordingTrail) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      ...trail.lines
        .filter((line) => line.path.length >= 2)
        .map((line) => ({
          type: 'Feature' as const,
          properties: { mode: line.mode },
          geometry: { type: 'LineString' as const, coordinates: line.path.map((p) => [...p]) },
        })),
      ...trail.markers.map(({ at, mode }) => pointAt(at, { kind: 'switch', mode })),
      ...endPoints(trail).map(({ at, image }) => pointAt(at, { kind: 'end', image })),
      ...trail.marks.map(({ at }) => pointAt(at, { kind: 'mark' })),
    ],
  };
}

/** Adds the trail's source and layers, empty. A basemap switch carries them across (basemap.ts). */
export function addRecordingTrail(map: MapLibreMap): void {
  if (map.getSource(TRAIL_SRC)) return;
  addFootImage(map);
  addTrailPins(map);
  map.addSource(TRAIL_SRC, { type: 'geojson', data: trailData(NO_TRAIL) });
  const isLine: FilterSpecification = ['==', ['geometry-type'], 'LineString'];
  const isWalk: FilterSpecification = ['all', isLine, ['==', ['get', 'mode'], 'walk']];
  const isRide: FilterSpecification = ['all', isLine, ['==', ['get', 'mode'], 'ride']];
  map.addLayer({
    id: CASING,
    type: 'line',
    source: TRAIL_SRC,
    filter: isLine,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': litWidth(CASING_EXTRA) },
  });
  map.addLayer({
    id: RIDE,
    type: 'line',
    source: TRAIL_SRC,
    filter: isRide,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': MAP_COLOURS['Map/Trail/sakay'], 'line-width': litWidth() },
  });
  // Walking is dashed with round ends, so it is easy to follow. In line widths: each cap adds half
  // a width to both ends of its dash, so a dash of WALK_DASH[0] shows one width longer and a gap of
  // WALK_DASH[1] one width shorter.
  map.addLayer({
    id: WALK,
    type: 'line',
    source: TRAIL_SRC,
    filter: isWalk,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': MAP_COLOURS['Map/Trail/lakad'],
      'line-width': litWidth(),
      'line-dasharray': WALK_DASH,
    },
  });
  // A foot every so often along a walked line, its toes turned the way the line runs.
  map.addLayer({
    id: FEET,
    type: 'symbol',
    source: TRAIL_SRC,
    filter: isWalk,
    layout: FEET_LAYOUT,
  });
  map.addLayer({
    id: MARKERS,
    type: 'circle',
    source: TRAIL_SRC,
    filter: ['==', ['get', 'kind'], 'switch'],
    paint: {
      'circle-radius': litRadius(CASING_EXTRA),
      'circle-color': MAP_PAINT['Paint/casing'],
      // In the colour of the mode the recording switched to.
      'circle-stroke-color': [
        'match',
        ['get', 'mode'],
        'walk',
        MAP_COLOURS['Map/Trail/lakad'],
        MAP_COLOURS['Map/Trail/sakay'],
      ],
      'circle-stroke-width': 3,
    },
  });
  addTrailEnds(map, TRAIL_SRC);
  // Figma's flagstop pin, its point (the stem's foot) on the place: always drawn, over the rest.
  map.addLayer({
    id: MARKS,
    type: 'symbol',
    source: TRAIL_SRC,
    filter: ['==', ['get', 'kind'], 'mark'],
    layout: {
      'icon-image': FLAG_IMAGE,
      'icon-anchor': 'bottom-left',
      'icon-offset': [-FLAG_POINT_X, 0],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
}

/** Lays the trail out in its source. */
export function setRecordingTrail(map: MapLibreMap, trail: RecordingTrail): void {
  map.getSource<GeoJSONSource>(TRAIL_SRC)?.setData(trailData(trail));
}
