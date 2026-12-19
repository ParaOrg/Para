import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';

import { clearlyNearest } from './clearly-nearest';
import { areHotspotsTappable } from './hotspot-tappable';
import { hoverLayer } from './hover-query';
import { LAYERS } from './layers';
import { tappableRoute } from './route-tappable';

/**
 * How big a tap is, and what it lands on. A finger covers far more of the map than a mouse pointer
 * does, so on a phone we ask the map what is near the tap, not the single pixel it reported.
 */

/** Half-width in px of the box queried around a tap: a finger vs a mouse. */
const TAP_HALF_PX = { coarse: 20, fine: 5 } as const;

/** The hit layers the two hooks draw (layers.ts), under the names the hooks have used. */
export const ROUTES_HIT_LAYER = LAYERS.routesHit;
export const HOTSPOTS_FILL_LAYER = LAYERS.hotspotsFill;
/**
 * What a tap on a hotspot can land on, topmost first: its pin (zoomed in) or
 * its dot (zoomed out), each a box's own, then the box. A pin's head stands
 * above its box, so a tap there is the box's too.
 */
export const HOTSPOT_TAP_LAYERS = [LAYERS.hotspotsPin, LAYERS.hotspotsDot, HOTSPOTS_FILL_LAYER];

/**
 * Whether the tap that raised `event` came from a finger. The event itself
 * says so on every current browser (a click is a PointerEvent with a
 * `pointerType`), which is what tells a touched laptop screen from its
 * trackpad. Without an event, fall back to the device's primary pointer.
 */
export function coarsePointer(event?: Event): boolean {
  const type: unknown = event && 'pointerType' in event ? event.pointerType : undefined;
  if (type === 'touch' || type === 'pen') return true;
  if (type === 'mouse') return false;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

/** The box around a screen point to query hit layers with, sized for the pointer. */
export function tapBox(
  p: { x: number; y: number },
  event?: Event,
): [[number, number], [number, number]] {
  const half = coarsePointer(event) ? TAP_HALF_PX.coarse : TAP_HALF_PX.fine;
  return [
    [p.x - half, p.y - half],
    [p.x + half, p.y + half],
  ];
}

/**
 * Binds a layer's mouseenter and mouseleave (hoverLayer), the hand the cursor
 * turns into over a line or a box (use-route-taps.ts, use-hotspot-taps.ts),
 * only where a pointer can hover. Such a pair reads what is under the mouse on
 * every mousemove, and a finger's tap raises one before its click, so on a
 * phone each tap would cost a query for a cursor it never shows. Where
 * `(any-hover: hover)` holds as the hook binds (a mouse, a trackpad, a laptop's
 * touch screen with its trackpad), the pair is bound at once. Where it does
 * not, the pair waits for it to hold (a mouse paired with a phone or a tablet,
 * a keyboard with a trackpad attached), so such a pointer gets its hand without
 * a reload. Once bound, the pair stays until the returned undo, the pointer
 * gone again or not: unbound while the hand showed, the hand would come back
 * with the next pointer over nothing. Without matchMedia it is bound at once.
 */
export function bindHover(
  map: MapLibreMap,
  layer: string,
  enter: (e: MapMouseEvent) => void,
  leave: (e: MapMouseEvent) => void,
): () => void {
  const query =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(any-hover: hover)')
      : null;
  let unbind: (() => void) | null = null;
  const bind = () => {
    if (unbind || (query && !query.matches)) return;
    query?.removeEventListener('change', bind);
    unbind = hoverLayer(map, layer, enter, leave);
  };
  bind();
  if (!unbind) query?.addEventListener('change', bind);
  return () => {
    query?.removeEventListener('change', bind);
    unbind?.();
    unbind = null;
  };
}

interface IdFeature {
  properties?: { id?: unknown; routeId?: unknown };
}

/**
 * The ids a query hit, topmost first and each one once. A line crosses its
 * own tiles and a polygon is split across them, so the same feature comes
 * back several times.
 */
function idsInOrder(features: IdFeature[], key: 'id' | 'routeId' = 'id'): string[] {
  const seen = new Set<string>();
  for (const f of features) {
    const id = f.properties?.[key];
    if (typeof id === 'string') seen.add(id);
  }
  return [...seen];
}

/** What one tap landed on: every direction, every route those belong to, and every hotspot in its box. */
interface TapTargets {
  routeIds: string[];
  routeKeys: string[];
  hotspotIds: string[];
}

/**
 * Each tap's answer, kept for the other hook. Both hooks hear the map's one
 * `click` (routeTaps, hotspotTaps) and each asks what it landed on: the same
 * question, in the same task, of a map nothing has changed in between (their
 * setters render later), so the second takes the first's answer instead of
 * querying the rendered features again — up to three queries a tap. Keyed on
 * the browser's event, which MapLibre hands every listener of a click, or,
 * without one, on the point it made for them; weakly, so an answer goes with
 * its event. The same map and the same point too, or it is asked afresh. The
 * answer is shared: read it, never change it.
 */
const answered = new WeakMap<
  object,
  { map: MapLibreMap; x: number; y: number; targets: TapTargets }
>();

/**
 * One tap, one kind of thing. A tap inside a hotspot's box is the hotspot's,
 * even where a route runs through it; anywhere else it is the routes' under
 * the finger; and near nothing but a box — a finger's width off its edge —
 * the box's still. `routeKeys` counts routes, not directions, because a
 * route's two directions share most of their road and are one thing to choose
 * between.
 */
export function tapTargets(
  map: MapLibreMap,
  point: { x: number; y: number },
  event?: Event,
): TapTargets {
  const key: object = event ?? point;
  const kept = answered.get(key);
  if (kept && kept.map === map && kept.x === point.x && kept.y === point.y) return kept.targets;
  const targets = queryTargets(map, point, event);
  answered.set(key, { map, x: point.x, y: point.y, targets });
  return targets;
}

/** What a tap landed on, asked of the map: tapTargets, unkept. */
function queryTargets(
  map: MapLibreMap,
  point: { x: number; y: number },
  event?: Event,
): TapTargets {
  const box = tapBox(point, event);
  const features = (layers: string[], where: typeof box | [number, number] = box) => {
    const drawn = layers.filter((layer) => map.getLayer(layer));
    return drawn.length > 0 ? map.queryRenderedFeatures(where, { layers: drawn }) : [];
  };
  // A pin, a dot or a box under the tap, topmost first, one query for all three (phone-test).
  const hotspots = (where: typeof box | [number, number] = box) =>
    areHotspotsTappable(map) ? idsInOrder(features(HOTSPOT_TAP_LAYERS, where)) : [];
  const inside = hotspots([point.x, point.y]);
  if (inside.length > 0) return { routeIds: [], routeKeys: [], hotspotIds: inside };
  const only = tappableRoute(map); // While a trip hides the other routes, its line alone.
  const lines = features([ROUTES_HIT_LAYER]).filter((f) => !only || f.properties?.id === only);
  const routes = clearlyNearest(map, point, lines);
  if (routes.length > 0)
    return {
      routeIds: idsInOrder(routes),
      routeKeys: idsInOrder(routes, 'routeId'),
      hotspotIds: [],
    };
  return { routeIds: [], routeKeys: [], hotspotIds: hotspots() };
}

/**
 * What a tap means, the same in both hooks and both apps: nothing; one
 * route (its directions, to open the drawn outbound); one hotspot; or
 * several of one kind — routes sharing a road, or hotspots side by side —
 * which light up and go to the sheet.
 */
type TapOutcome =
  | { kind: 'none' }
  | { kind: 'route'; routeIds: string[] }
  | { kind: 'hotspot'; hotspotId: string }
  | { kind: 'several'; routeIds: string[]; routeKeys: string[]; hotspotIds: string[] };

export function resolveTap(t: TapTargets): TapOutcome {
  const routes = t.routeKeys.length;
  const hotspots = t.hotspotIds.length;
  if (routes + hotspots === 0) return { kind: 'none' };
  if (routes === 1 && hotspots === 0) return { kind: 'route', routeIds: t.routeIds };
  const [onlyHotspotId] = t.hotspotIds;
  if (hotspots === 1 && routes === 0 && onlyHotspotId !== undefined)
    return { kind: 'hotspot', hotspotId: onlyHotspotId };
  return {
    kind: 'several',
    routeIds: t.routeIds,
    routeKeys: t.routeKeys,
    hotspotIds: t.hotspotIds,
  };
}
