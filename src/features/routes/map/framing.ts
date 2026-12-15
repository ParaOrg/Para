import type { LngLat } from '@/shared/utils/geo';

import { directionLine, type Direction } from '../model/routes';

/** [[west, south], [east, north]]. */
export type Bounds = [[number, number], [number, number]];

/**
 * How the studio's map frames the routes as they come: every route in, 100 px
 * clear of the edges, no closer than zoom 13 (useSavedRoutes' fit).
 */
export const ROUTES_FRAMING = { padding: 100, maxZoom: 13 } as const;

/**
 * The box round every point of `directions`' lines (directionLine: the
 * overviews the map draws first): the studio's fit, and where the public map
 * opens with no hotspot linked (opening-view.ts). Null with fewer than two points.
 */
export function routesBounds(directions: readonly Direction[]): Bounds | null {
  const coords = directions.flatMap(directionLine);
  if (coords.length < 2) return null;
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of coords) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return [
    [w, s],
    [e, n],
  ];
}

/**
 * How long MapView waits for the view to open on before it makes the map
 * without one. The view is in at once when the map file is; otherwise it is
 * a read of the copy kept from an earlier visit, tens of milliseconds, or
 * with none kept the file on its way: a round trip on a second visit, which
 * asks it again (a 304). Past this, the map is made at the centre, and the
 * page goes to the view as it comes (useOpeningCamera), unless the map has moved: a file
 * held up, a store that never answers. The map's own 12 s timer says what
 * fails after.
 */
export const OPENING_WAIT_MS = 1000;

/** What `p` brings, or `none` if it fails or has not come within `ms`. */
export function within<T>(p: Promise<T>, ms: number, none: T): Promise<T> {
  return new Promise((done) => {
    const timer = setTimeout(() => done(none), ms);
    p.then(
      (value) => {
        clearTimeout(timer);
        done(value);
      },
      () => {
        clearTimeout(timer);
        done(none);
      },
    );
  });
}

/** Where the public map opens (MapView's `openOn`): a centre and a zoom. */
export interface OpeningView {
  center: LngLat;
  zoom: number;
}

/** The maps made with MapView's `openOn`: the public map's, which opens on a view of its own. */
const opened = new WeakSet<object>();

/** Notes that `map` opened on a view of its own (MapView's `openOn`), never on the routes' fit. */
export function openedOn(map: object): void {
  opened.add(map);
}

/**
 * Whether useSavedRoutes frames the routes on `map` once they are in: the studio's, always; the
 * public map's never, as it opens on its own view (openedOn, the commuter or the busiest spot) and
 * keeps it.
 */
export const framesRoutes = (map: object): boolean => !opened.has(map);

interface Styled {
  once(type: string, listener: () => void): unknown;
}

/**
 * MapView's "did not finish loading" clock (LOAD_TIMEOUT_MS): `timedOut`
 * runs `ms` after the map is made, unless the function returned stops it
 * first. It was made for a style that never comes, and it waits for the
 * map's 'load', which MapLibre fires only once every source on the map is
 * in.
 *
 * The public map's (`fromStyle`) starts again as its style comes in, if it
 * has not run by then. Its routes go onto the map at the style's load, so its
 * 'load' waits for them too, and for the view framed on them (zoom 9 on a
 * phone, ~397 kB of basemap) rather than the zoom-11 one (~189 kB): 1.4 s
 * later in the cheap-phone timer's first visit (8.16 -> 9.52 s), and on a map
 * of thousands of directions later by the time MapLibre's worker takes to cut
 * them. One 12 s from the map's making could run out over a map already
 * drawn, its routes on it, with "The map failed to load". So the style still
 * has 12 s from the map's making, and what comes after it 12 s of its own. A
 * basemap whose tiles never come is said so later, by the time its style
 * took. The studio's map (no `fromStyle`; its routes go on at 'load') keeps
 * the one clock from its making.
 */
export function loadClock(
  map: Styled,
  fromStyle: boolean,
  ms: number,
  timedOut: () => void,
): () => void {
  let ran = false;
  const run = () => {
    ran = true;
    timedOut();
  };
  let timer = setTimeout(run, ms);
  if (fromStyle)
    map.once('style.load', () => {
      if (ran) return;
      clearTimeout(timer);
      timer = setTimeout(run, ms);
    });
  return () => clearTimeout(timer);
}

interface Rendered {
  on(type: string, listener: () => void): unknown;
  off(type: string, listener: () => void): unknown;
}

/**
 * When MapView's "Loading map…" goes: `lift` runs once, and the function
 * returned stops it from running at all (the map gone).
 *
 * The studio's map (no `drawn`): at its 'load'.
 *
 * The public map's (`drawn`, saved-routes-layers.ts's routesDrawn): at
 * the first frame it renders with the routes drawn, or at its 'load' if
 * that comes first, never later. Its routes go on as its style
 * comes in, well before its 'load', which waits for every basemap tile in
 * view as well: in the cheap-phone timer's first visit the routes were
 * drawn at 5.36 s and 'load' came at 9.83 s, the text over routes a
 * commuter could already tap. A map file that is empty, has failed or is
 * still on its way draws no route, and the text goes at 'load'.
 * Only the text: the clock (loadClock), the failure banner (shown for an
 * 'error' before 'load', cleared at it) and the design button still go by
 * 'load' (map-view.tsx). Once gone it never comes back: a style made afresh
 * later (a basemap switch, a lost GL context given back) is not the map's
 * opening. `drawn` is asked inside MapLibre's frame, before it fires
 * 'load' and asks for the next: should it throw, the frame counts as one
 * without the routes, and the text waits for 'load'.
 */
export function loadingLifts<M extends Rendered>(
  map: M,
  drawn: ((map: M) => boolean) | null,
  lift: () => void,
): () => void {
  const hotspot = () => {
    map.off('render', look);
    map.off('load', go);
  };
  const go = () => {
    hotspot();
    lift();
  };
  const look = () => {
    let yes = false;
    try {
      yes = !!drawn?.(map);
    } catch {
      // A frame without the routes, then: 'load' still lifts it.
    }
    if (yes) go();
  };
  map.on('load', go);
  if (drawn) map.on('render', look);
  return hotspot;
}
