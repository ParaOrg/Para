import type { MapLibreMap } from 'maplibre-gl';

import type { Room } from './sheet-room';

/*
 * The camera's padding, which the map that follows the sheet keeps at the sheet's height
 * (sheet-follow.ts). MapLibre measures every later move from the middle it leaves, not the map's
 * own, so what aims from the map's own middle is turned here. With no padding, nothing changes.
 */

/** The camera's padding, a side at a time. */
export function paddingOf(map: MapLibreMap): Room {
  const { top = 0, bottom = 0, left = 0, right = 0 } = map.getPadding();
  return { top, bottom, left, right };
}

/** How far the middle the camera aims at stands from the map's own, in px. */
export function paddedMiddle(map: MapLibreMap): [number, number] {
  const { top, bottom, left, right } = paddingOf(map);
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  // As MapLibre holds it: never off the map, however tall the padding.
  const within = (px: number, side: number) => Math.max(-side / 2, Math.min(side / 2, px));
  return [within((left - right) / 2, width), within((top - bottom) / 2, height)];
}

/** An offset from the map's own middle, as MapLibre's moves take it: from the middle it aims at. */
export function offsetInPadding(map: MapLibreMap, [x, y]: [number, number]): [number, number] {
  const [right, down] = paddedMiddle(map);
  return [x - right, y - down];
}

/**
 * The room a fit leaves, measured from the map's edges, as MapLibre's fits take it: on top of the
 * padding. A side may come out below zero, which its arithmetic takes.
 */
export function roomInPadding(map: MapLibreMap, room: Room): Room {
  const padding = paddingOf(map);
  return {
    top: room.top - padding.top,
    bottom: room.bottom - padding.bottom,
    left: room.left - padding.left,
    right: room.right - padding.right,
  };
}
