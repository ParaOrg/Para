import type { DraftRow } from '../data/review-schema';
import { newRouteState, routePayloadOf } from '../data/route-draft-state';

const HOUR_MS = 3_600_000;

/** An ISO time some hours before now: a draft's age in a story is told from when it is shown. */
export const hoursAgo = (hours: number): string =>
  new Date(Date.now() - hours * HOUR_MS).toISOString();

const blank = {
  is_new: true,
  base_revision: null,
  revision: 1,
  status: 'draft' as const,
  note: null,
  editor_id: 'me',
  created_at: hoursAgo(2),
  updated_at: hoursAgo(2),
  submitted_at: null,
};

/** A new route from Aurora Boulevard to Tulay ng Kalayaan, one way drawn: the editor's own. */
export const ROUTE_DRAFT: DraftRow = {
  ...blank,
  id: 'route-draft',
  kind: 'route',
  subject_id: 'new-route',
  payload: routePayloadOf({
    ...newRouteState('new-route'),
    route: {
      ...newRouteState('new-route').route,
      head_stop_id: 'aurora',
      tail_stop_id: 'tulay',
    },
    directions: [
      {
        id: 'way-there',
        reversed: false,
        control_points: [
          [121.05, 14.61],
          [121.06, 14.61],
          [121.06, 14.62],
          [121.065, 14.62],
        ],
        segments: [],
        shape: {
          type: 'LineString',
          coordinates: [
            [121.05, 14.61],
            [121.06, 14.61],
            [121.06, 14.62],
            [121.065, 14.62],
          ],
        },
        overview: null,
        signboards: [],
        links: [],
      },
    ],
  }),
};

/** A new hintuan: the editor's own. */
export const HINTUAN_DRAFT: DraftRow = {
  ...blank,
  id: 'hintuan-draft',
  kind: 'hotspot',
  subject_id: 'new-place',
  payload: { version: 1, stop: { name: 'Sinai Street', kind: 'hintuan' }, links: [] },
};

/** The names of the route's places. */
export const DRAFT_PLACES: ReadonlyMap<string, string> = new Map([
  ['aurora', 'Aurora Boulevard'],
  ['tulay', 'Tulay ng Kalayaan'],
]);
