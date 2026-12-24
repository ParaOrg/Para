import type { ExpressionSpecification } from 'maplibre-gl';

import { WARM_PAINT } from '@/design-system/foundation/warm-colours';

/*
 * The light rail's tracks, the one drawing Warm changes. A train line at rest is a pale on the map
 * (rail-rest-layers.ts), and MRT-3's pale yellow runs along EDSA, a yellow main road here. So its
 * tracks are a plain dark band, from the zoom the tiles first carry them, wider than the resting
 * line at every zoom: it shows either side of the line, as a rim. The railways, where no train
 * line of ours runs, keep Monochrome's width and dashes.
 */

/** The tiles carry the light rail's tracks from here. */
export const TRACKS_MIN_ZOOM = 11;
/**
 * The light rail's tracks: a pixel either side of a train line at rest far out (line-style.ts, roadWidth), about
 * 9 m of track bed close in, as our line is drawn a few metres beside the tiles' tracks. Lighter
 * close in, where a station's box lies on them.
 */
export const TRACKS: Readonly<Record<string, ExpressionSpecification>> = {
  'line-color': [
    'interpolate',
    ['linear'],
    ['zoom'],
    14,
    WARM_PAINT['Paint/warm-rail-far'],
    15,
    WARM_PAINT['Paint/warm-rail'],
  ],
  'line-width': [
    'interpolate',
    ['linear'],
    ['zoom'],
    10,
    3.2,
    12,
    3.8,
    14,
    5.8,
    16,
    12,
    18,
    24,
    20,
    44,
  ],
};
/** Positron's pale dashes along those tracks, which would read as pieces of a train line at rest. */
export const TRACK_DASHES_ID = 'railway_transit_dashline';
