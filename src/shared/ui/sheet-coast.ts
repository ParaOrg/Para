import { FLICK, shownAt, snapFor, type SheetHeights, type Snap } from './sheet-gesture';

/**
 * How far a let-go sheet coasts, as time at the finger's speed: a finger leaving it at 1 px/ms
 * coasts 250 px, at 2 px/ms 500 px. Linear in the speed, as a phone's own list is, so a flick
 * twice as fast goes twice as far, and every free coast takes the same time (FREE_GLIDE_MS).
 */
export const COAST_REACH_MS = 250;

/** How long a coast that stops on its own takes: its ease's start is three times its average. */
export const FREE_GLIDE_MS = 3 * COAST_REACH_MS;

/**
 * Below this speed, in px/ms, a release is a placement, not a throw: no coast, and the sheet
 * settles in its usual glide.
 */
const MIN_THROW = 0.1;

/**
 * The least speed, in px/ms, that carries between the sheet and its list, the two one surface: a
 * flick up at least this fast takes the sheet all the way to full and on into the list, and a list
 * that reaches its top at least this fast brings the sheet down. Slower, a throw up goes only as
 * far as it coasts, and the list stops at its top.
 */
export const CARRY_SPEED = 0.5;

/**
 * A coast's curve, x(t) = 1 − (1 − t)³ exactly: it leaves at three times its average speed (the
 * finger's) and slows to rest with no bounce, quick to start and gentle to stop.
 */
export const COAST_EASE = 'cubic-bezier(0.3333, 1, 0.6667, 1)';

/** How far a sheet let go at `velocity` (px/ms, upwards positive) coasts before it stops. */
export function coast(velocity: number): number {
  return Math.abs(velocity) < MIN_THROW ? 0 : velocity * COAST_REACH_MS;
}

/** A glide on its own curve: how long it takes, and the CSS timing function it follows. */
export interface Glide {
  ms: number;
  ease: string;
}

/** The list's own coast at full, carried on from the sheet's: px down the list, and how long. */
export interface ListCoast {
  /** When it starts, in ms after the release: as the sheet arrives at full. */
  afterMs: number;
  px: number;
  ms: number;
}

/** Where a let-go sheet rests, its glide there (null: the usual glide), and the list's coast after. */
export interface Landing {
  to: Snap | 'close';
  glide: Glide | null;
  list: ListCoast | null;
}

/**
 * The list's coast at `velocity` (px/ms, upwards positive: down the list) with `room` px more
 * below: as far as COAST_REACH_MS takes it, a soft stop at its end. Up the list it is not cut at
 * the top: what is left there is the sheet's (speedAtTop).
 */
export function listCoast(velocity: number, room: number): Omit<ListCoast, 'afterMs'> | null {
  const px = Math.min(room, coast(velocity));
  if (Math.abs(px) < 1) return null;
  return { px, ms: (3 * Math.abs(px)) / Math.abs(velocity) };
}

/**
 * The speed left (px/ms) as a coast up the list reaches its top, `scrolled` px away, or 0 where it
 * stops short of it. On COAST_EASE the part still to go is the cube of the time still to go.
 */
export function speedAtTop({ px, ms }: Omit<ListCoast, 'afterMs'>, scrolled: number): number {
  const left = px < 0 ? 1 + scrolled / px : 0;
  return left > 0 ? ((3 * -px) / ms) * left ** (2 / 3) : 0;
}

/**
 * A curve over `px` in `ms` that leaves at speed `from` and arrives at speed `to` (px/ms), even
 * between: COAST_EASE itself where it stops, a straight line where the speed never changes.
 */
function easeBetween(from: number, to: number, px: number, ms: number): string {
  const share = ms / (3 * px);
  return `cubic-bezier(0.3333, ${(from * share).toFixed(4)}, 0.6667, ${(1 - to * share).toFixed(4)})`;
}

/**
 * Where a sheet let go rests, with its momentum. Flicked up (CARRY_SPEED), or thrown past full, it
 * goes on to full as the top of one long surface: at the finger's speed all the way where the list
 * has room below (`listRoom` px) for the whole of its coast, which goes on from there at that
 * speed; the less room, the slower both arrive, to a soft stop at full where there is none.
 * Slower, or down, it coasts on from where the finger lifted (`shown`, px on screen), slowing on
 * COAST_EASE, and rests where it stops, never below Low, with no bounce; Low's magnet catches it
 * there. A fast flick down begun at Low closes it (`from`, px on screen as the drag began), and a
 * sheet let go below half of Low still closes, as snapFor rules.
 */
export function glideTo(
  shown: number,
  velocity: number,
  heights: SheetHeights,
  h: number,
  from = shown,
  listRoom = 0,
): Landing {
  // Taken hold of at full, the finger's first move can count it as begun past there.
  const began = Math.min(from, heights.full);
  const isClosing = velocity <= -FLICK && began <= heights.low + 1;
  if (isClosing || shown < heights.low / 2) {
    return { to: snapFor(shown, velocity, heights, h, began), glide: null, list: null };
  }
  const reach = coast(velocity);
  const speed = Math.abs(velocity);
  const toFull = heights.full - shown;
  if (reach > 0 && (velocity >= CARRY_SPEED || reach >= toFull)) {
    // The share of its coast the list has room for, and of its speed the sheet arrives with.
    const share = Math.min(1, listRoom / reach);
    const px = share * reach;
    const ms = Math.min(FREE_GLIDE_MS, ((3 - 2 * share) * toFull) / speed);
    const isGliding = toFull >= 1;
    return {
      to: 'full',
      glide: isGliding ? { ms, ease: easeBetween(speed, share * speed, toFull, ms) } : null,
      list: px >= 1 ? { afterMs: isGliding ? ms : 0, px, ms: FREE_GLIDE_MS } : null,
    };
  }
  const to = snapFor(Math.max(heights.low, shown + reach), 0, heights, h);
  const travel = (to === 'close' ? 0 : shownAt(to, h, heights)) - shown;
  // The glide starts at the finger's speed only where it goes the finger's way, and a placement
  // (below MIN_THROW) has no speed to start at.
  if (reach === 0 || Math.abs(travel) < 1 || Math.sign(travel) !== Math.sign(velocity)) {
    return { to, glide: null, list: null };
  }
  // Pulled on past its coast by Low's magnet, a slow throw still arrives in a free coast's time.
  const ms = Math.min(FREE_GLIDE_MS, (3 * Math.abs(travel)) / speed);
  return { to, glide: { ms, ease: COAST_EASE }, list: null };
}
