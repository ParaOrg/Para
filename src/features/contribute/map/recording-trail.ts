import type { FilterSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { CASING_EXTRA, litWidth } from '@/features/routes/map/line-style';
import type { Mode } from '@/features/routes/model/ride-recording';
import type { LngLat } from '@/shared/utils/geo';

import { ARROW_IMAGE, END_IMAGE, FLAG_IMAGE, START_IMAGE, addTrailImages } from './trail-images';

/** A run of the trail on one mode: walk is Lakad, ride is Sakay. */
export interface TrailLine {
  mode: Mode;
  path: readonly LngLat[];
}

/** A flagged stop: where the contributor was at the tap, known by its time. */
export interface TrailMark {
  at: LngLat;
  time: number;
}

/** What the contributor's recording has drawn so far. */
export interface RecordingTrail {
  lines: readonly TrailLine[];
  marks: readonly TrailMark[];
  /** Where it began; null before the first fix that counts. */
  startAt: LngLat | null;
  /** Where it ended; null while it goes on, the rider's own dot being there. */
  endAt: LngLat | null;
}

/** A trail with nothing on it yet. */
export const NO_TRAIL: RecordingTrail = { lines: [], marks: [], startAt: null, endAt: null };

export const TRAIL_SRC = 'recording-trail';
/** The flags' layer: a tap on one opens its sheet (use-flag-taps.ts). */
export const TRAIL_MARKS = 'recording-trail-marks';
const CASING = 'recording-trail-casing';
const RIDE = 'recording-trail-line';
const WALK = 'recording-trail-walk';
const ARROWS = 'recording-trail-arrows';
const ENDS = 'recording-trail-ends';

/**
 * A walked line's dots, in line widths: dashes of no length, each drawn round by its caps, one and
 * a half widths from the middle of one to the next.
 */
const WALK_DOTS = [0, 1.6];

/** How much larger the flag whose sheet is open stands (2d, 36 to 2e's 30). */
const OPEN_FLAG_SCALE = 1.2;

const pointAt = (at: LngLat, properties: Record<string, unknown>) => ({
  type: 'Feature' as const,
  properties,
  geometry: { type: 'Point' as const, coordinates: [...at] },
});

/** The trail as its source takes it: a line per run, then a point per end and per flag. */
export function trailData(trail: RecordingTrail, openFlag: number | null = null) {
  const { startAt, endAt } = trail;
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
      ...(startAt ? [pointAt(startAt, { kind: 'end', image: START_IMAGE })] : []),
      ...(endAt ? [pointAt(endAt, { kind: 'end', image: END_IMAGE })] : []),
      ...trail.marks.map(({ at, time }) =>
        pointAt(at, { kind: 'mark', time, isOpen: time === openFlag }),
      ),
    ],
  };
}

/**
 * Adds the trail's source and layers, empty. A basemap switch carries them across (basemap.ts).
 * One blue for the whole ride: dots where it was walked, solid where it was ridden.
 *
 * @param pinScale - How large its pins and arrows stand: 1 on the page's map, less on a small one.
 */
export function addRecordingTrail(map: MapLibreMap, pinScale = 1): void {
  if (map.getSource(TRAIL_SRC)) return;
  addTrailImages(map);
  map.addSource(TRAIL_SRC, { type: 'geojson', data: trailData(NO_TRAIL) });
  const isLine: FilterSpecification = ['==', ['geometry-type'], 'LineString'];
  const isWalk: FilterSpecification = ['all', isLine, ['==', ['get', 'mode'], 'walk']];
  const isRide: FilterSpecification = ['all', isLine, ['==', ['get', 'mode'], 'ride']];
  const line = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const colour = MAP_COLOURS['Map/Trail/recording'];
  map.addLayer({
    id: CASING,
    type: 'line',
    source: TRAIL_SRC,
    filter: isLine,
    layout: line,
    paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': litWidth(CASING_EXTRA) },
  });
  map.addLayer({
    id: RIDE,
    type: 'line',
    source: TRAIL_SRC,
    filter: isRide,
    layout: line,
    paint: { 'line-color': colour, 'line-width': litWidth() },
  });
  map.addLayer({
    id: WALK,
    type: 'line',
    source: TRAIL_SRC,
    filter: isWalk,
    layout: line,
    paint: { 'line-color': colour, 'line-width': litWidth(), 'line-dasharray': WALK_DOTS },
  });
  // The way a ridden stretch goes, every so often along it.
  map.addLayer({
    id: ARROWS,
    type: 'symbol',
    source: TRAIL_SRC,
    filter: isRide,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 90,
      'icon-image': ARROW_IMAGE,
      'icon-size': pinScale,
      // Drawn pointing up; a line's icons lie along it, their right the way it runs.
      'icon-rotate': 90,
      'icon-rotation-alignment': 'map',
      'icon-keep-upright': false,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
  const pin = { 'icon-allow-overlap': true, 'icon-ignore-placement': true } as const;
  map.addLayer({
    id: ENDS,
    type: 'symbol',
    source: TRAIL_SRC,
    filter: ['==', ['get', 'kind'], 'end'],
    layout: { ...pin, 'icon-image': ['get', 'image'], 'icon-size': pinScale },
  });
  // The flags, always drawn, over the rest.
  map.addLayer({
    id: TRAIL_MARKS,
    type: 'symbol',
    source: TRAIL_SRC,
    filter: ['==', ['get', 'kind'], 'mark'],
    layout: {
      ...pin,
      'icon-image': FLAG_IMAGE,
      'icon-size': ['case', ['get', 'isOpen'], OPEN_FLAG_SCALE * pinScale, pinScale],
    },
  });
}

/** Lays the trail out in its source, the flag at `openFlag` standing larger. */
export function setRecordingTrail(
  map: MapLibreMap,
  trail: RecordingTrail,
  openFlag: number | null = null,
): void {
  map.getSource<GeoJSONSource>(TRAIL_SRC)?.setData(trailData(trail, openFlag));
}
