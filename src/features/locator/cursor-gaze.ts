import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { gazeOffset } from './dot-gaze';

/**
 * The dot's eyes after a mouse over the map, on a computer: they turn toward
 * the cursor as it moves, GAZE_PX out as a gaze's, and are given back to their
 * own ways (a heading, or wandering) by a click, a mouse at rest STILL_MS, or
 * one off the map. A gaze at a pick wins while it lasts (locator.css).
 */

/** A mouse at rest this long: the eyes go back to their own ways. */
const STILL_MS = 3000;
/** Closer than this to the dot, in screen px, the cursor is on it: the eyes look straight out. */
const ON_DOT_PX = 12;
/** Only a mouse or a trackpad: a finger has no cursor to follow. */
const HOVERING = '(hover: hover) and (pointer: fine)';
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

interface ScreenPoint {
  x: number;
  y: number;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/**
 * Which way the eyes turn toward the cursor, in degrees clockwise from north,
 * as a gaze's: the way on the screen from the dot to the cursor, turned by the
 * map's bearing, as the dot turns with the map; and under a tilt, stretched up
 * the ground the dot lies on, foreshortened by its cosine, so the eyes still
 * point at the cursor on the screen. Null with the cursor on the dot.
 */
export function cursorDeg(
  dot: ScreenPoint,
  cursor: ScreenPoint,
  bearing: number,
  pitch: number,
): number | null {
  const right = cursor.x - dot.x;
  const down = cursor.y - dot.y;
  if (Math.hypot(right, down) < ON_DOT_PX) return null;
  const up = -down / Math.cos(toRad(pitch));
  return Math.round(((Math.atan2(right, up) * 180) / Math.PI + bearing + 720) % 360);
}

/**
 * Where the eyes go for the cursor, in px from the middle, as gazeOffset's;
 * the middle itself with the cursor on the dot.
 */
export function cursorOffset(deg: number | null): ScreenPoint {
  return deg === null ? { x: 0, y: 0 } : gazeOffset(deg);
}

/**
 * The cursor's side of the dot (LocatorOnMap). Written to the marker's own
 * element, `el` (`data-cursor`, `--cursor-x`, `--cursor-y`; locator.css), once
 * a frame at most, so a moving mouse redraws nothing in React. Phones, and
 * anyone asking for less motion, keep the eyes as they were.
 */
export function useCursorGaze(map: MapLibreMap, el: HTMLElement, at: LngLat): void {
  // Read at each frame: where the dot is now, and how the map lies.
  const lookAt = useEffectEvent((cursor: ScreenPoint) => {
    const box = map.getCanvasContainer().getBoundingClientRect();
    const onMap = { x: cursor.x - box.left, y: cursor.y - box.top };
    const deg = cursorDeg(map.project(at), onMap, map.getBearing(), map.getPitch());
    const { x, y } = cursorOffset(deg);
    el.style.setProperty('--cursor-x', `${x}px`);
    el.style.setProperty('--cursor-y', `${y}px`);
    el.toggleAttribute('data-cursor', true);
  });

  useEffect(() => {
    if (!window.matchMedia(HOVERING).matches || window.matchMedia(LESS_MOTION).matches) return;
    const area = map.getCanvasContainer();
    let frame = 0;
    let rest = 0;
    let cursor: ScreenPoint = { x: 0, y: 0 };
    const letGo = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(rest);
      el.toggleAttribute('data-cursor', false);
    };
    const moved = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      cursor = { x: e.clientX, y: e.clientY };
      window.clearTimeout(rest);
      rest = window.setTimeout(letGo, STILL_MS);
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        lookAt(cursor);
      });
    };
    // A click is a pick: its gaze takes over, and the next move brings the cursor back.
    area.addEventListener('pointermove', moved);
    area.addEventListener('pointerdown', letGo);
    area.addEventListener('pointerleave', letGo);
    return () => {
      area.removeEventListener('pointermove', moved);
      area.removeEventListener('pointerdown', letGo);
      area.removeEventListener('pointerleave', letGo);
      letGo();
    };
  }, [map, el]);
}
