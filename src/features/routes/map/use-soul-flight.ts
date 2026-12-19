import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, type RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { playSoulFlight, pointInBox, type Point } from './soul-flight';

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

interface SoulFlightInputs {
  /** The ghost is drawn. */
  isUsed: boolean;
  /** The routes near are listed from the middle: its turning true flies out, false flies home. */
  isAway: boolean;
  /** The commuter's place, its dot's point on the map. */
  commuterAt: LngLat | null;
  /** The ghost is home, or had no flight to make: the commuter's dot comes alive. */
  onHome: () => void;
}

/**
 * Flies the middle in sight's ghost (`ghost`, in `frame`) out of the commuter's dot as the routes
 * near leave them, and home into it as they come back, then tells `onHome`. The dot's point is
 * their place projected on the map, kept on the frame's edge when it is off it. Only those two
 * moments fly, never a pan; with nothing to fly (the ghost not drawn, no place, reduced motion)
 * the swap is plain and home is told at once. Played before the first paint, so no frame shows the
 * ghost where the flight does not.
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
  const wasAway = useRef(inputs.isAway);
  const { isAway } = inputs;

  useLayoutEffect(() => {
    if (wasAway.current === isAway) return;
    wasAway.current = isAway;
    const flight = isAway ? 'out' : 'home';
    const done = () => {
      if (flight === 'home') latest.current.onHome();
    };
    const box = frame.current;
    const el = ghost.current;
    const { isUsed, commuterAt } = latest.current;
    if (!map || !box || !el || !isUsed || !commuterAt || matchMedia(LESS_MOTION).matches) {
      done();
      return;
    }
    const dotOffset = (): Point | null => {
      const at = latest.current.commuterAt;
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
    let isDone = false;
    const stop = playSoulFlight(el, flight, dotOffset, () => {
      isDone = true;
      done();
    });
    return () => {
      stop();
      if (isDone) return;
      // Cut short by the next change: the ghost back at its place, and home told all the same.
      el.style.transform = '';
      done();
    };
  }, [map, isAway, frame, ghost]);
}
