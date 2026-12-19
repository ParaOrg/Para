/*
 * The middle in sight's ghost leaving the commuter's dot and going back to it: the soul's
 * flights (MiddleInSight, use-soul-flight.ts): their poses. soul-flight-player.ts plays them.
 */

/** Out of the commuter's dot as the routes near leave them; home into it as they come back. */
export type SoulFlight = 'out' | 'home';

/** A point, or an offset from the ghost's place at the middle, in CSS pixels. */
export type Point = readonly [x: number, y: number];

/**
 * How long a flight takes, its pop included: a beat longer than the tokens' slow transition (450
 * ms), as it crosses the map. Not a token: script plays it, frame by frame, where a token is a CSS
 * value.
 */
export const SOUL_FLIGHT_MS = 650;

/** The share of a flight out that is its pop; the rest is the flight. */
const POP_OUT_SHARE = 0.3;
/** The share of a flight home that is the flight; the rest is its pop into the dot. */
const FLY_HOME_SHARE = 0.7;
/** How far past full size the pop into the dot swells before it shrinks away. */
const POP_IN_SWELL = 0.2;

/** Where the ghost is drawn, as an offset from its place at the middle, and how big. */
export interface SoulPose {
  x: number;
  y: number;
  scale: number;
}

/** At its place, full size: no flight. */
export const REST_POSE: SoulPose = { x: 0, y: 0, scale: 1 };

/** The CSS transform that draws a pose. */
export const transformOf = ({ x, y, scale }: SoulPose): string =>
  `translate(${x}px, ${y}px) scale(${scale})`;

/** `k` (0 to 1) of the way from one pose to another. */
export const blendPose = (from: SoulPose, to: SoulPose, k: number): SoulPose => ({
  x: from.x + (to.x - from.x) * k,
  y: from.y + (to.y - from.y) * k,
  scale: from.scale + (to.scale - from.scale) * k,
});

const easeInOut = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

/** Up from nothing, a little past full size and back: a pop. */
const easeOutBack = (u: number): number => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * (u - 1) ** 3 + c1 * (u - 1) ** 2;
};

/**
 * The ghost at `t` (0 to 1) of a flight, `dot` the commuter's dot's offset from the ghost's place
 * at the middle. Out: it pops from nothing at the dot, then flies to the middle. Home: it flies to
 * the dot, swells a little and shrinks into it.
 */
export function soulPose(flight: SoulFlight, t: number, dot: Point): SoulPose {
  const at = (share: number): SoulPose => ({ x: dot[0] * share, y: dot[1] * share, scale: 1 });
  if (flight === 'out') {
    if (t < POP_OUT_SHARE) return { ...at(1), scale: Math.max(0, easeOutBack(t / POP_OUT_SHARE)) };
    return at(1 - easeInOut((t - POP_OUT_SHARE) / (1 - POP_OUT_SHARE)));
  }
  if (t < FLY_HOME_SHARE) return at(easeInOut(t / FLY_HOME_SHARE));
  const u = Math.min(1, (t - FLY_HOME_SHARE) / (1 - FLY_HOME_SHARE));
  const swell = 1 + POP_IN_SWELL;
  const scale = u < 0.4 ? 1 + POP_IN_SWELL * (u / 0.4) : swell * (1 - (u - 0.4) / 0.6);
  // Never below nothing, where the sums round past it.
  return { ...at(1), scale: Math.max(0, scale) };
}

/**
 * The commuter's dot's point in a box `size` big, kept on the box's edge on the way to it when it
 * is off it, so a flight to or from a dot off screen starts or ends at that edge.
 */
export function pointInBox(point: Point, size: Point): Point {
  return [Math.min(Math.max(point[0], 0), size[0]), Math.min(Math.max(point[1], 0), size[1])];
}
