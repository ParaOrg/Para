import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import { haversine, metresPerPixel, type LngLat } from '@/shared/utils/geo';
import { prefersReducedMotion } from '@/shared/utils/motion';

import {
  INSET_PX,
  SPEED_PX_PER_S,
  chevronsAt,
  markCovered,
  measure,
  spacingPx,
  type Chevron,
  type Measured,
  type View,
} from './chevrons';
import { TILE_BUFFER, useLayerReady } from './layers';
import { litWidthAt } from './line-style';
import type { LineLook } from './livery-line';
import { REST_LAYER, restDrawn } from './ride-rest';
import { isMapOutOfSight } from './sheet-room';
import { ROUTES_HIT_LAYER } from './tap';
import { endDrawnAt } from '../model/end-labels';

/**
 * Which way the jeep goes, drawn on the lit directions only; each end of each is circled and named
 * by end-titles.tsx.
 *
 * The marks sit *inside* the line, never as a second offset line, and only on what is lit — on
 * every resting line they would be clutter once a road carries three routes — and **flow smoothly**
 * along it from the start of the ride to its end, for as long as it is lit (STEP_MS); no glow.
 * These are the owner's calls. What is lit is the chosen direction; or the Selected RouteCard's
 * directions (a route list's card or a hotspot's); or else every route a list shows, the way round
 * it shows them, or a hotspot's cards do. Where two of those share a road they flow as one stream,
 * not two.
 *
 * The mark is a chevron, white (Map/RouteLine/Arrow/Rest) or near-black on MRT-3's yellow
 * (…/Arrow/Inverse), as useRideColours sets it; one to a place and all alike, with no trail: the
 * owner's call over white arrows and a train of four fading chevrons. Jeepneys are parked for a
 * Simulate button (PLAN.md). It is a chevron bigger than the line and cut off by it: its arms run
 * out to the line's edges and stop there, so none of it shows outside the line.
 *
 * MapLibre can neither slide a mark along a line nor clip one to a line's width, so each chevron is
 * a small polygon we draw ourselves: every frame, each one moves a little further along the line,
 * is turned to its bearing there, and is shaped in screen pixels to the lit line's width at that
 * zoom — crisp at every size, where a picture scaled from 5 px to 13 px would blur or shimmer. The
 * line handed in is already in travel order (`travelLine`), so chevron number one leaves the
 * terminal the title names, whichever end it was drawn from; a ride picked backwards turns it round
 * (flowLines).
 */

const SRC = 'direction-arrows';
const CHEVRONS = 'direction-arrow-chevrons';
/** Two ends of one name closer than this are one place, and named once: Tala, where two rides start. */
const SAME_END_M = 150;

/**
 * One lit ride: its direction, its line in travel order, and the places it runs from and to; and
 * `pale`, the way not ridden when an end is picked on its trip, after a start or not (useRideTo's
 * ridden): the line on either side of the ride. useRideRest draws it in the card's pale, and an end
 * circle on it wears the pale too and loses its S or E (EndTitles), the picks' pins carrying them.
 * The chevrons flow on along the pale, in the colour they wear on the line (the owner's call).
 * `isBackwards`: an end picked above the start, ridden back along the line, and the chevrons along
 * the whole of it flow from the S to the E, the line itself still in travel order for its ends.
 * `isUnmarked`: a start picked on its trip with no ride drawn, alone or with an end the line can't
 * take it to: both its ends lose their S and E, the start's pin carrying the S; its `pale` is then
 * the whole line, the ends on it (useLitRides).
 */
export interface Ride {
  id?: string;
  line: readonly LngLat[];
  pale?: readonly (readonly LngLat[])[];
  isBackwards?: boolean;
  isUnmarked?: boolean;
  from: string;
  to: string;
  fromHotspot?: string | null;
  toHotspot?: string | null;
  /** Where its Start and End labels sit: on its route's own boxes (endLabelsAt), else its line's ends. */
  labelsAt?: { from: LngLat; to: LngLat };
  /** Its route's code: a train's names its line, LRT-1, so its ends are named with their stations' codes (EndTitles). */
  routeCode?: string | null;
  /**
   * A loop has no ends. With its trip open, its line leaves from its tip and comes back to it, and
   * the tip gets one circle named for it (`from`, `fromHotspot`), wearing what it is to the ride:
   * `'start'` (the S, at rest and on a ride from the tip), `'end'` (the E, where a ride with a
   * start ends) or `'bare'` (a ride passes through it or stops short of it: a plain circle, no
   * name). Lit in a list or on a card, `'none'`: no circle at all. Absent on every other ride.
   */
  loopEnd?: 'none' | 'start' | 'end' | 'bare';
}

/**
 * An end of a lit ride: where it is, its place, whether it is the one of its place that carries the
 * name, its hotspot, when the ride says which, and the directions of every lit ride that ends
 * there, this way round (`rides`, on the named one only: the rest are empty); `of`, the ride's own
 * direction, when it has an id; `paled`, where the ride picked on its trip starts after it or ends
 * before it, the line there drawn in the card's pale; and `isMarked`, whether it wears its S or E:
 * not on the pale, nor on a trip whose start is picked with no ride drawn (Ride's `isUnmarked`).
 * `mark`, which of the two it wears: the origin's S and the destination's E, turned round on a ride
 * picked backwards, whose E an origin picked from its row is.
 */
interface RideEnd {
  end: 'from' | 'to';
  name: string;
  named: boolean;
  at: LngLat;
  hotspotId: string | null;
  rides: string[];
  of: string | null;
  paled: boolean;
  isMarked: boolean;
  mark: 'start' | 'end';
}

/**
 * Where each lit ride starts and finishes, each place named once: two ends of one name closer than
 * SAME_END_M are one place (Tala, where two rides start). end-titles.tsx circles every end and
 * names the named ones; the end of a ride whose rest is drawn (`paled`) wears the rest's pale.
 */
export function rideEnds(rides: readonly Ride[]): RideEnd[] {
  const named: RideEnd[] = [];
  return rides
    .filter((r) => r.line.length > 1 && r.loopEnd !== 'none')
    .flatMap((r) =>
      (
        [
          ['from', r.from, r.line[0], r.labelsAt?.from, r.fromHotspot ?? null],
          ['to', r.to, r.line[r.line.length - 1], r.labelsAt?.to, r.toHotspot ?? null],
        ] as const
      )
        // A loop's line comes back to where it left: its one end is the tip, the E where the ride ends there.
        .filter(([end]) => !r.loopEnd || end === (r.loopEnd === 'end' ? 'to' : 'from'))
        .map(([end, name, tip, labelAt, hotspotId]) => {
          const at = endDrawnAt(r.line, end, labelAt, r.pale);
          const same = name
            ? named.find((n) => n.name === name && haversine(n.at, at) < SAME_END_M)
            : undefined;
          if (same && same.end === end && r.id) same.rides.push(r.id);
          const paled = (r.pale ?? []).some(
            (l) => restDrawn(l) && samePoint(end === 'from' ? l[0] : l[l.length - 1], tip),
          );
          const e: RideEnd = {
            end,
            name,
            named: !!name && !same && r.loopEnd !== 'bare',
            at,
            hotspotId,
            rides: !same && r.id ? [r.id] : [],
            of: r.id ?? null,
            paled,
            isMarked: !paled && !r.isUnmarked && r.loopEnd !== 'bare',
            mark: markOf(end, r.isBackwards ?? false),
          };
          if (e.named) named.push(e);
          return e;
        }),
    );
}

/** Which mark an end wears: the origin's S and the destination's E, the other way round on a ride picked backwards. */
function markOf(end: 'from' | 'to', isBackwards: boolean): 'start' | 'end' {
  if (isBackwards) return end === 'from' ? 'end' : 'start';
  return end === 'from' ? 'start' : 'end';
}

/**
 * The line each lit ride's chevrons flow along: the whole of it, on past a picked hintuan too, and
 * turned round for a ride picked backwards (Ride's `isBackwards`), so they flow from its S to its
 * E.
 */
export function flowLines(rides: readonly Ride[]): (readonly LngLat[])[] {
  return rides.map((r) => (r.isBackwards ? [...r.line].reverse() : r.line));
}

/** Whether two points are one: a pale stretch starting or ending where the line does. */
function samePoint(a: LngLat, b: LngLat): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * How often they move on: fifteen times a second, for ARROWS_FLOW_MS once a route lights up. A flow
 * at thirty frames kept a phone's main thread nine-tenths busy (a CPU slowed 4×: 17 fps flowing, 60
 * at rest). At 28 px a second a step of about 2 px still reads as a flow, for half that work; and
 * it holds while the map is dragged or zoomed, so moving the map keeps the whole frame to itself.
 */
const STEP_MS = 1000 / 15;

/**
 * How long a lit route's chevrons flow, in ms of flowing, before they rest where they are, still
 * pointing the way; a finger or a mouse on the map flows them again for as long. The owner's
 * (2026-11-23): a flow that never stops costs a phone its frames and battery.
 */
export const ARROWS_FLOW_MS = 3000;

/**
 * Steps that came this late, one after another for this long, and they rest where they are, as when
 * asked to keep still: on a phone that cannot draw the map four times a second, each step took the
 * whole frame and a tap waited seconds for its turn (on a GitHub runner the trip card's buttons
 * answered five seconds late, 13 frames in 8 s; 51 ms with the flow still). Counted in time, not
 * steps: counted in steps, three slow steps came under a second, and a runner's short stall as
 * tiles came in rested a flow that keeps up (commuter-test); a phone that cannot keep up stays
 * slow.
 *
 * For WARM_MS after they start, after the map zooms and after a hidden page comes back, no step
 * counts: a new view's first frames are its dearest — its tiles read and laid out — and say little
 * of what the next ones will cost (on a GitHub runner a jump to street zoom drew a few slow frames,
 * and the flow rested where it keeps up easily). A gap past AWAY_MS is the page having been away,
 * not a slow step. Rested, they try again only once the map has zoomed a level or more — another
 * view, another cost; a pan, as the locator's camera makes each second, is the same view's.
 */
const SLOW_STEP_MS = 4 * STEP_MS;
const SLOW_FOR_MS = 2000;
const WARM_MS = 1500;
const AWAY_MS = 2000;

/**
 * The chevrons' colour and the rest of the line past a picked hintuan: the selected blue's white
 * chevrons unless the public map says otherwise — a picked card's or an open trip's
 * (livery-line.ts) — and the rest in the card's pale (surface-pale of the selected colour). The end
 * circles wear the line's colour by their own classes (EndTitles), so there is nothing to paint on
 * the map for them.
 */
export function useRideColours(map: MapLibreMap | null, look: LineLook) {
  // The chevrons' hook adds their layer; wait for it.
  const ready = useLayerReady(map, CHEVRONS);
  useEffect(() => {
    if (!map || !ready) return;
    map.setPaintProperty(CHEVRONS, 'fill-color', look.arrow);
  }, [map, look.arrow, ready]);
  // The rest is another hook's layer (ride-rest.ts), added once the lit line is there: waited for
  // the same way, and painted as it arrives.
  const restReady = useLayerReady(map, REST_LAYER);
  useEffect(() => {
    if (!map || !restReady) return;
    map.setPaintProperty(REST_LAYER, 'line-color', look.pale);
  }, [map, look.pale, restReady]);
}

/**
 * The chevrons' source and layer, added to `map` under the routes' hit area, which must be there:
 * what useDirectionArrows adds, apart so a unit check can read it (map-sources-test).
 */
export function addDirectionArrows(map: Pick<MapLibreMap, 'addSource' | 'addLayer'>): void {
  map.addSource(SRC, {
    type: 'geojson',
    buffer: TILE_BUFFER,
    data: { type: 'FeatureCollection', features: [] },
  });
  map.addLayer(
    {
      id: CHEVRONS,
      type: 'fill',
      source: SRC,
      // No fade between colours: they change with what is lit, in its frame.
      paint: {
        'fill-color': MAP_COLOURS['Map/RouteLine/Arrow/Rest'],
        'fill-color-transition': { duration: 0, delay: 0 },
      },
    },
    ROUTES_HIT_LAYER,
  );
}

/** What of the map is on screen now, and at what zoom. */
function viewOf(map: MapLibreMap): View {
  const b = map.getBounds();
  return {
    west: b.getWest(),
    east: b.getEast(),
    south: b.getSouth(),
    north: b.getNorth(),
    zoom: map.getZoom(),
  };
}

/** `view` a screen wider each way: three of its widths across and three of its heights up. */
export function widened(view: View): View {
  const w = view.east - view.west;
  const h = view.north - view.south;
  return {
    west: view.west - w,
    east: view.east + w,
    south: view.south - h,
    north: view.north + h,
    zoom: view.zoom,
  };
}

/**
 * What a move of the map does to the chevrons, which do not flow while it
 * moves:
 * - 'hold': nothing, while the view stays inside the window they were last
 *   drawn for (`held`) at its zoom: every chevron it can show is there, the
 *   same polygon a draw for the view would make;
 * - 'wide': drawn again a screen wider each way, as the map pans at the zoom
 *   they were last drawn at (`drawnAt`) and leaves the window;
 * - 'view': drawn for the view, while the zoom changes, each frame changing
 *   their size and spacing.
 * Drawing them for the view at every move would make each frame of a pan a
 * new source for MapLibre's worker to cut into tiles.
 */
export function onAMove(held: View | null, drawnAt: number, now: View): 'hold' | 'wide' | 'view' {
  if (
    held &&
    now.zoom === held.zoom &&
    now.west >= held.west &&
    now.east <= held.east &&
    now.south >= held.south &&
    now.north <= held.north
  )
    return 'hold';
  return now.zoom === drawnAt ? 'wide' : 'view';
}

/**
 * Draw chevrons along each ride's line, flowing for ARROWS_FLOW_MS once it is lit, then at rest
 * until the map is touched; nothing when there are none. Each ride's ends are EndTitles' to circle
 * and name. Pass the same array while what is lit is unchanged (a memo), or the flow restarts.
 */
export function useDirectionArrows(map: MapLibreMap | null, rides: readonly Ride[]): void {
  const lines = useMemo(() => flowLines(rides), [rides]);
  const hitReady = useLayerReady(map, ROUTES_HIT_LAYER);
  useEffect(() => {
    // Over the lit line and its green stretches, under the hit area and the basemap's labels: the
    // line hook's layers must be there first, and are, since it is called before this one on both
    // surfaces. The ends' circles and names are DOM markers (EndTitles), on top of everything, so a
    // street name gives way to them rather than the other way round.
    if (!map || map.getSource(SRC) || !hitReady) return;
    addDirectionArrows(map);
  }, [map, hitReady]);

  useEffect(() => {
    const src = map?.getSource<GeoJSONSource>(SRC);
    if (!map || !src) return;
    const isOutOfSight = () => isMapOutOfSight(map.getContainer());
    return flowChevrons(map, src, lines, litAcross, undefined, isOutOfSight, ARROWS_FLOW_MS);
  }, [map, lines, hitReady]);
}

/** The lit line's width at `zoom`, less INSET_PX a side: what a public chevron is cut to. */
const litAcross = (zoom: number) => Math.max(0, litWidthAt(zoom) - 2 * INSET_PX);

/** How far the chevrons have flowed, in ms of flowing: held by a caller whose flow must survive a change of lines. */
export interface FlowClock {
  flowed: number;
}

/**
 * Chevrons flowing along `lines` in `src`, for as long as they are there, each cut to
 * `across(zoom)` pixels: the flow, the rest when steps come too slow, and the drawing again as the
 * map moves (useDirectionArrows, and the studio's drawing). A `clock` passed in carries the flow on
 * from where it was; without one, it starts afresh. While `isPaused` says so, they wait where they
 * are and flow on from there after. Flowed `flowForMs`, they rest until a finger or a mouse is on
 * the map, then flow as long again. Returns the clean-up.
 */
export function flowChevrons(
  map: MapLibreMap,
  src: GeoJSONSource,
  lines: readonly (readonly LngLat[])[],
  across: (zoom: number) => number,
  clock: FlowClock = { flowed: 0 },
  isPaused: () => boolean = () => false,
  flowForMs = Infinity,
): () => void {
  const drawn = lines.filter((l) => l.length > 1);
  if (drawn.length === 0) {
    src.setData({ type: 'FeatureCollection', features: [] });
    return () => undefined;
  }
  const measured: Measured[] = [];
  for (const l of drawn) {
    const m = measure(l);
    markCovered(m, measured);
    measured.push(m);
  }
  const still = prefersReducedMotion();
  let frame = 0;
  let last = performance.now();
  let moving = false;
  /** How long the steps have come late, one after another. */
  let slow = 0;
  let warmUntil = last + WARM_MS;
  /** The zoom they rested at, or null while they flow; and the zoom the map last came to rest at. */
  let restedAt: number | null = null;
  /** The clock as this while of flowing began, and whether it has flowed it (flowForMs). */
  let flowedFrom = clock.flowed;
  let hasFlowedItsWhile = false;
  let zoomAt = map.getZoom();
  /** What they were last drawn for while the map moves, a screen wider each way (held), or null: the view itself. And at what zoom. */
  let held: View | null = null;
  let drawnAt = zoomAt;
  /** Drawn for the view on screen, or for it `wide`ned a screen each way. */
  const draw = (wide = false) => {
    const now = viewOf(map);
    const view = wide ? widened(now) : now;
    const zoom = view.zoom;
    held = wide ? view : null;
    drawnAt = zoom;
    const width = across(zoom);
    const features: Chevron[] = [];
    for (const m of measured) {
      const mpp = metresPerPixel(m.lat, zoom);
      const spacing = spacingPx(zoom) * mpp;
      const offset = still ? spacing / 2 : ((clock.flowed / 1000) * SPEED_PX_PER_S * mpp) % spacing;
      chevronsAt(m, offset, spacing, width, view, features);
    }
    src.setData({ type: 'FeatureCollection', features });
  };
  // Moved, the map draws them again where they are: a zoom changes their size and spacing, a pan
  // brings new line on screen. A pan at one zoom finds them drawn a screen wider each way as it
  // began, and draws them again only once it leaves that (onAMove); they do not flow while the map
  // moves, so what is on screen is the same.
  const onMove = () => {
    const how = onAMove(held, drawnAt, viewOf(map));
    if (how !== 'hold') draw(how === 'wide');
  };
  // A camera call made while another moves the map stops that one, which says 'moveend', and says
  // 'movestart' at once for its own (MapLibre's easeTo: _stop, then _prepareEase): the compass
  // camera eases at every turn of the phone of 3° or more (use-compass.ts), thirty times for a
  // quarter turn made in a second. So the draw back to the view waits for the next frame, and is
  // dropped if a move starts first; and a move that starts inside what is held, at its zoom, draws
  // nothing. Back to back, such eases cost no draw, where each would cost two, one of them nine
  // screens' worth. What is on screen is the same: what is held has every chevron a draw for the
  // view makes.
  let settle = 0;
  const onStart = () => {
    moving = true;
    cancelAnimationFrame(settle);
    settle = 0;
    if (onAMove(held, drawnAt, viewOf(map)) !== 'hold') draw(true);
  };
  const onEnd = () => {
    // Back to the view itself once it stops, as the steps draw them: a frame on, and only if
    // nothing has drawn them since.
    if (held)
      settle = requestAnimationFrame(() => {
        settle = 0;
        if (held) draw();
      });
    moving = false;
    last = performance.now();
    const zoom = map.getZoom();
    if (restedAt === null) {
      // Zoomed: the new view's first frames are warm-up, its count afresh.
      if (Math.abs(zoom - zoomAt) >= 1) {
        slow = 0;
        warmUntil = last + WARM_MS;
      }
    } else if (Math.abs(zoom - restedAt) >= 1) {
      // Rested for being slow, and another view now: they try again.
      restedAt = null;
      slow = 0;
      warmUntil = last + WARM_MS;
      frame = requestAnimationFrame(tick);
    }
    zoomAt = zoom;
  };
  const tick = (now: number) => {
    if (moving || now - last < STEP_MS) {
      frame = requestAnimationFrame(tick);
      return;
    }
    // Out of sight or under a finger (isPaused): they wait where they are, their clock with them,
    // and flow on from there once the map shows again. Waiting is not being slow.
    if (isPaused()) {
      last = now;
      slow = 0;
      frame = requestAnimationFrame(tick);
      return;
    }
    const gap = now - last;
    if (gap > AWAY_MS) warmUntil = now + WARM_MS;
    slow = now < warmUntil ? 0 : gap > SLOW_STEP_MS ? slow + gap : 0;
    // Too slow to flow: they rest where they are.
    if (slow >= SLOW_FOR_MS) {
      restedAt = map.getZoom();
      return;
    }
    // Back from a hidden page, or a long frame: one step on, not a leap.
    clock.flowed += Math.min(gap, 2 * STEP_MS);
    last = now;
    draw();
    // Flowed its while: they rest where they are, drawn again only as the map moves.
    hasFlowedItsWhile = clock.flowed - flowedFrom >= flowForMs;
    if (!hasFlowedItsWhile) frame = requestAnimationFrame(tick);
  };
  const onTouch = () => {
    if (!hasFlowedItsWhile) return;
    hasFlowedItsWhile = false;
    flowedFrom = clock.flowed;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  draw();
  map.on('move', onMove);
  map.on('movestart', onStart);
  map.on('moveend', onEnd);
  map.on('mousedown', onTouch);
  map.on('touchstart', onTouch);
  // Still, when the browser is asked to keep still; and a hidden page runs no frames at all.
  if (!still) frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(settle);
    map.off('move', onMove);
    map.off('movestart', onStart);
    map.off('moveend', onEnd);
    map.off('mousedown', onTouch);
    map.off('touchstart', onTouch);
  };
}
