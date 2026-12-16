import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { offsetAt } from './packing';
import { FADE_FROM, STRIPE_STOPS, offsetKey } from './stripe-paint';
import { stripeLiveryOf, stripePieces, type StripePiece } from './stripe-pieces';
import { directionLine, railLineOf, type Direction } from '../model/routes';
import { stripeBreaksOf } from '../model/stripe-breaks';

/*
 * The stripes' own source (mode-stripes.ts): each road direction's line cut at its breaks into
 * pieces, each carrying its offset at the stops. Patched as lines arrive, a direction at a time,
 * so a line's arrival lays out only the tiles it crosses. Loaded only by the stripes' chunk.
 */

export const STRIPES_SRC = 'mode-stripes';

/** What a map's source holds of a direction: from which line and side, its pieces and their ids. */
interface Sent {
  line: readonly LngLat[];
  side: number;
  pieces: StripePiece[];
  keys: string[];
}

interface Kept {
  directions: readonly Direction[];
  sent: Map<string, Sent>;
}

const keptByMap = new WeakMap<object, Kept>();

/**
 * A road direction's stripe as it is now: its pieces from its line, breaks and side. A train has
 * none, whatever its mode.
 */
function stripeOf(v: Direction): Sent | null {
  const livery = railLineOf(v) ? null : stripeLiveryOf(v.route?.mode);
  const line = directionLine(v);
  if (!livery || line.length < 2) return null;
  const side = v.laneSide ?? 1;
  const pieces = stripePieces(line, livery, v.shape ? stripeBreaksOf(v.shape) : undefined, side);
  return { line, side, pieces, keys: pieces.map((_, k) => `${v.id}/${k}`) };
}

function featuresOf(v: Direction, { pieces, keys }: Sent) {
  return pieces.map((piece, k) => ({
    type: 'Feature' as const,
    properties: {
      key: keys[k] ?? '',
      id: v.id,
      routeId: v.routeId,
      mode: v.route?.mode ?? '',
      place: piece.place,
      ...Object.fromEntries(STRIPE_STOPS.map(([z], i) => [offsetKey(z), piece.offsets[i] ?? 0])),
    },
    geometry: { type: 'LineString' as const, coordinates: piece.line },
  }));
}

/** Every road direction's pieces on `map`'s stripes source, laid out afresh. */
function layOut(map: Pick<MapLibreMap, 'getSource'>, kept: Kept): void {
  kept.sent = new Map();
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
    if (kept) layOut(map, kept);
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
  const kept = keptByMap.get(map);
  if (!kept) {
    const fresh = { directions, sent: new Map<string, Sent>() };
    keptByMap.set(map, fresh);
    layOut(map, fresh);
    return;
  }
  kept.directions = directions;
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
 * px. Null below the stripes, or for a feature with none (a train, the ferry): what a tap measures
 * to (clearly-nearest.ts).
 */
export function drawnPiecesOn(map: object) {
  return (properties: Record<string, unknown>, zoom: number) => {
    const id = properties.id;
    const stripe = typeof id === 'string' ? keptByMap.get(map)?.sent.get(id) : undefined;
    if (!stripe || zoom < FADE_FROM) return null;
    return stripe.pieces.map((piece) => ({ line: piece.line, px: offsetAt(piece.offsets, zoom) }));
  };
}
