import type { LngLat, Segment } from '@/shared/utils/geo';

/**
 * Why the router gave a stretch no road: it did not answer, an end is too far from any road
 * (SNAP_RADIUS_M in snap.ts), or it knows no way between the two ends.
 */
type RouterMiss = 'unanswered' | 'off-road' | 'no-way';

/** Kept beside the stretches, not in them: it is news while drawing, never saved with the line. */
const misses = new WeakMap<Segment, RouterMiss>();

/** The router answered, and said no. `coordinate` is the point it could not place, when it says. */
export class RouterRefusal extends Error {
  code: string;
  coordinate: number | null;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.code = code;
    const m = /coordinate (\d+)/.exec(message);
    this.coordinate = m ? Number(m[1]) : null;
  }
}

/** The stretch drawn straight because asking the router ended in `err`, which routerNote reads back. */
export function missedSegment(from: LngLat, to: LngLat, err: unknown): Segment {
  const segment: Segment = { snap: 'freehand', coordinates: [from, to] };
  if (!(err instanceof RouterRefusal)) misses.set(segment, 'unanswered');
  else misses.set(segment, err.code === 'NoSegment' ? 'off-road' : 'no-way');
  return segment;
}

/** Whether any stretch was drawn straight on purpose, not for want of a road from the router. */
export function hasHandDrawn(segments: readonly (Segment | undefined)[]): boolean {
  return segments.some((s) => s?.snap === 'freehand' && !misses.has(s));
}

const WORDS: Record<RouterMiss, string> = {
  unanswered: 'Drawn straight: no answer from the router.',
  'off-road': 'Drawn straight: too far from a road.',
  'no-way': 'Drawn straight: the router found no way there.',
};

export interface RouterNote {
  text: string;
  /** The stretches worth asking for again; none where the router's answer would be the same. */
  retry: number[];
}

/** What routerNote reads of a drawing. */
interface RoutedDrawing {
  segments: readonly Segment[];
  selected: readonly number[];
}

/**
 * Why a stretch is straight though Snap drew it, or null. Any stretch the router never answered
 * for is said until it is asked again. One it refused may be meant (a jeep takes roads a car
 * router refuses), so it is said of the line's last stretch and beside a selected point only.
 */
export function routerNote({ segments, selected }: RoutedDrawing): RouterNote | null {
  const retry = segments.flatMap((s, gap) => (misses.get(s) === 'unanswered' ? [gap] : []));
  if (retry.length > 0) return { text: WORDS.unanswered, retry };
  const near = new Set([segments.length - 1, ...selected.flatMap((point) => [point - 1, point])]);
  const refused = segments.findLast((s, gap) => near.has(gap) && misses.has(s));
  const why = refused && misses.get(refused);
  return why ? { text: WORDS[why], retry } : null;
}
