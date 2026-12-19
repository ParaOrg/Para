import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, type RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { pointInBox, type Point } from './soul-flight';
import { soulFlightPlayer, type SoulFlightPlayer } from './soul-flight-player';

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

interface SoulFlightInputs {
  /** The ghost is drawn. */
  isUsed: boolean;
  /** The routes near are listed from the middle: its turning true flies out, false flies home. */
  isAway: boolean;
  /** Where the commuter's dot stands now, the fix it is drawn on; null with none. */
  dotAt: () => LngLat | null;
  /** The ghost is home, or had no flight to make: the commuter's dot comes alive. */
  onHome: () => void;
}

/** The ghost's player, made the first time it is needed. */
const playerFor = (player: RefObject<SoulFlightPlayer | null>, ghost: HTMLElement) => {
  player.current ??= soulFlightPlayer({
    style: ghost.style,
    requestFrame: (step) => requestAnimationFrame(step),
    cancelFrame: (frame) => cancelAnimationFrame(frame),
    now: () => performance.now(),
  });
  return player.current;
};

/**
 * Flies the middle in sight's ghost (`ghost`, in `frame`) out of the commuter's dot as the routes
 * near leave them, and home into it as they come back, then tells `onHome`. The dot's point is
 * the fix it is drawn on, projected on the map, kept on the frame's edge when it is off it. Only
 * those two moments fly, never a pan; with nothing to fly (the ghost not drawn, no fix, reduced
 * motion) the swap is plain and home is told at once. The ghost hidden or shown cuts a flight
 * short, so none goes on unseen and leaves it out of place. Played before the first paint, so no
 * frame shows the ghost where the flight does not.
 */
export function useSoulFlight(
  map: MapLibreMap | null,
  frame: RefObject<HTMLElement | null>,
  ghost: RefObject<HTMLElement | null>,
  inputs: SoulFlightInputs,
) {
  const latest = useRef(inputs);
  useLayoutEffect(() => {
    latest.current = inputs;
  });
  const player = useRef<SoulFlightPlayer | null>(null);
  const wasAway = useRef(inputs.isAway);
  const { isUsed, isAway } = inputs;

  // Before the flight's: shown and away in one change, the cut comes first, then the flight.
  useLayoutEffect(() => {
    if (ghost.current) playerFor(player, ghost.current).cut();
  }, [isUsed, ghost]);

  useLayoutEffect(() => {
    if (wasAway.current === isAway) return;
    wasAway.current = isAway;
    const flight = isAway ? 'out' : 'home';
    const done = () => {
      if (flight === 'home') latest.current.onHome();
    };
    const box = frame.current;
    const el = ghost.current;
    const canFly =
      latest.current.isUsed && latest.current.dotAt() !== null && !matchMedia(LESS_MOTION).matches;
    if (!map || !box || !el || !canFly) {
      if (el) playerFor(player, el).cut();
      done();
      return;
    }
    const dotOffset = (): Point | null => {
      const at = latest.current.dotAt();
      if (!at) return null;
      const dot = map.project(at);
      const canvas = map.getContainer().getBoundingClientRect();
      const sight = box.getBoundingClientRect();
      const [x, y] = pointInBox(
        [canvas.left + dot.x - sight.left, canvas.top + dot.y - sight.top],
        [sight.width, sight.height],
      );
      // The ghost's place is its box's left and top: it is centred on them.
      return [x - el.offsetLeft, y - el.offsetTop];
    };
    playerFor(player, el).fly(flight, dotOffset, done);
  }, [map, isAway, frame, ghost]);

  // Gone, no flight is left playing.
  useLayoutEffect(() => () => player.current?.cut(), []);
}
