import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { offsetAt } from './packing';
import { featuresOf, stripeOf, type Sent } from './stripe-features';
import { FADE_FROM } from './stripe-paint';
import { directionLine, type Direction } from '../model/routes';

/*
 * The stripes' own source (mode-stripes.ts): each road direction's pieces (stripe-features.ts).
 * Patched as lines arrive, a direction at a time, so a line's arrival lays out only the tiles it
 * crosses. Loaded only by the stripes' chunk.
 */

export const STRIPES_SRC = 'mode-stripes';

/**
 * A map's stripes: its directions, what its source holds of them, which are drawn (facing) and
 * which the lit layers draw over them on their own lines (lit).
 */
interface Kept {
  directions: readonly Direction[];
  sent: Map<string, Sent>;
  facing: ReadonlySet<string>;
  lit: ReadonlySet<string>;
  isLaidOut: boolean;
}

const keptByMap = new WeakMap<object, Kept>();

function keptOn(map: object): Kept {
  const kept = keptByMap.get(map) ?? {
    directions: [],
    sent: new Map<string, Sent>(),
    facing: new Set<string>(),
    lit: new Set<string>(),
    isLaidOut: false,
  };
  keptByMap.set(map, kept);
  return kept;
}

/** The directions `map`'s stripe layers keep (showModeStripes): the only stripes a tap meets. */
export function setFacing(map: object, ids: readonly string[]): void {
  keptOn(map).facing = new Set(ids);
}

/** The directions lit on `map`: a tap measures to their lines as well as to their stripes. */
export function setLitStripes(map: object, ids: readonly string[]): void {
  keptOn(map).lit = new Set(ids);
}

/** Every road direction's pieces on `map`'s stripes source, laid out afresh. */
function layOut(map: Pick<MapLibreMap, 'getSource'>, kept: Kept): void {
  [kept.sent, kept.isLaidOut] = [new Map(), true];
  const features = kept.directions.flatMap((v) => {
    const stripe = stripeOf(v);
    if (!stripe) return [];
    kept.sent.set(v.id, stripe);
    return featuresOf(v, stripe);
  });
  map.getSource<GeoJSONSource>(STRIPES_SRC)?.setData({ type: 'FeatureCollection', features });
}

/**
 * The stripes' source on `map`, added empty the first time. Laid out afresh whenever the map makes
 * its style afresh, as the routes' source is (use-saved-routes-layers.ts): a patch still on its way
 * then is not in the copy the new style is made from.
 */
export function addStripeSource(map: Pick<MapLibreMap, 'getSource' | 'addSource' | 'on'>): void {
  if (map.getSource(STRIPES_SRC)) return;
  map.addSource(STRIPES_SRC, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    promoteId: 'key',
  });
  map.on('style.load', () => {
    const kept = keptByMap.get(map);
    if (kept?.isLaidOut) layOut(map, kept);
  });
}

/**
 * The stripes' source on `map` brought to `directions`: a direction whose line or side changed has
 * its pieces taken out and put in again, one gone has them taken out, the rest are left be.
 */
export function syncStripes(
  map: Pick<MapLibreMap, 'getSource'>,
  directions: readonly Direction[],
): void {
  const src = map.getSource<GeoJSONSource>(STRIPES_SRC);
  if (!src) return;
  const kept = keptOn(map);
  const isFirst = !kept.isLaidOut;
  kept.directions = directions;
  if (isFirst) return layOut(map, kept);
  const [remove, add] = [new Array<string>(), new Array<ReturnType<typeof featuresOf>[number]>()];
  const now = new Set<string>();
  for (const v of directions) {
    now.add(v.id);
    const was = kept.sent.get(v.id);
    if (was && was.line === directionLine(v) && was.side === (v.laneSide ?? 1)) continue;
    if (was) remove.push(...was.keys);
    kept.sent.delete(v.id);
    const stripe = stripeOf(v);
    if (!stripe) continue;
    kept.sent.set(v.id, stripe);
    add.push(...featuresOf(v, stripe));
  }
  for (const [id, was] of kept.sent) {
    if (now.has(id)) continue;
    remove.push(...was.keys);
    kept.sent.delete(id);
  }
  if (remove.length > 0 || add.length > 0) void src.updateData({ remove, add });
}

/**
 * The pieces of a direction's stripe on `map`, as drawn at `zoom`: each its line and its offset in
 * px, and a lit one's own line too, which the lit layers draw over its stripe. Null below the
 * stripes, or for a feature with none drawn (a train, the ferry, a direction lit but not facing,
 * drawn by the lit layers on its own line alone): what a tap measures to (clearly-nearest.ts).
 */
export function drawnPiecesOn(map: object) {
  return (properties: Record<string, unknown>, zoom: number) => {
    const [id, kept] = [properties.id, keptByMap.get(map)];
    if (typeof id !== 'string' || !kept?.facing.has(id) || zoom < FADE_FROM) return null;
    const stripe = kept.sent.get(id);
    if (!stripe) return null;
    const pieces = stripe.pieces.map((piece) => ({
      line: piece.line,
      px: offsetAt(piece.offsets, zoom),
    }));
    return kept.lit.has(id) ? [...pieces, { line: stripe.line, px: 0 }] : pieces;
  };
}
