/*
 * The middle in sight's ghost leaving the commuter's dot and going back to it: the soul's
 * flights (MiddleInSight, use-soul-flight.ts): their rules, and their playing on the ghost.
 */

/** Out of the commuter's dot as the routes near leave them; home into it as they come back. */
export type SoulFlight = 'out' | 'home';

/** A point, or an offset from the ghost's place at the middle, in CSS pixels. */
export type Point = readonly [x: number, y: number];

/** How long a flight takes, its pop included. */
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

/**
 * Plays a flight on `ghost` (its transform, from the first frame on), the dot's offset read
 * afresh each frame (`dotOffset`; null keeps the last), as the camera may move it. Calls
 * `onDone` at the end: a ghost gone home is left shrunk to nothing, for the page to hide. Returns
 * what stops it.
 */
export function playSoulFlight(
  ghost: HTMLElement,
  flight: SoulFlight,
  dotOffset: () => Point | null,
  onDone: () => void,
): () => void {
  let dot: Point = dotOffset() ?? [0, 0];
  let frame = 0;
  const start = performance.now();
  const draw = (t: number) => {
    dot = dotOffset() ?? dot;
    const { x, y, scale } = soulPose(flight, t, dot);
    ghost.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / SOUL_FLIGHT_MS);
    draw(t);
    if (t < 1) {
      frame = requestAnimationFrame(step);
      return;
    }
    if (flight === 'out') ghost.style.transform = '';
    onDone();
  };
  draw(0);
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
