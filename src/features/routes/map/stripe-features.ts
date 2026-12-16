import type { LngLat } from '@/shared/utils/geo';

import { STRIPE_STOPS, offsetKey } from './stripe-paint';
import { stripeLiveryOf, stripePieces, type StripePiece } from './stripe-pieces';
import { directionLine, railLineOf, type Direction } from '../model/routes';
import { stripeBreaksOf } from '../model/stripe-breaks';

/*
 * A road direction's stripe as the stripes' source holds it (stripe-source.ts): its line cut at
 * its breaks into pieces, and the pieces as features, each carrying its offset at the stops.
 */

/** What a map's source holds of a direction: from which line and side, its pieces and their ids. */
export interface Sent {
  line: readonly LngLat[];
  side: number;
  pieces: StripePiece[];
  keys: string[];
}

/**
 * A road direction's stripe as it is now: its pieces from its line, breaks and side. A train has
 * none, whatever its mode.
 */
export function stripeOf(v: Direction): Sent | null {
  const livery = railLineOf(v) ? null : stripeLiveryOf(v.route?.mode);
  const line = directionLine(v);
  if (!livery || line.length < 2) return null;
  const side = v.laneSide ?? 1;
  const pieces = stripePieces(line, livery, v.shape ? stripeBreaksOf(v.shape) : undefined, side);
  return { line, side, pieces, keys: pieces.map((_, k) => `${v.id}/${k}`) };
}

/** The pieces of `v`'s stripe as the source's features, keyed `<direction id>/<piece>`. */
export function featuresOf(v: Direction, { pieces, keys }: Sent) {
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
