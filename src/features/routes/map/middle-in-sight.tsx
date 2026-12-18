import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import type { LngLat } from '@/shared/utils/geo';

/** How long the map rests after a move before its middle in sight is read: one read per pause. */
const SETTLE_MS = 300;

interface MiddleInSightProps {
  map: MapLibreMap | null;
  /** The idle sheet lists round the middle in sight: read as the map rests, and told (`onSettle`). */
  isUsed: boolean;
  /** The commuter moved the map: a finger, a mouse, a trackpad or the keys, never the app. */
  onMoved: () => void;
  /** The map at rest: the point under the middle of the map in sight. */
  onSettle: (at: LngLat) => void;
}

/**
 * The middle of the map the commuter can see. On a phone, the part above the idle sheet: above the
 * explore cards' foot (`--dock-foot`, use-explore-sheet.ts), else above the routes near's top
 * (`--dock-y`, BottomSheet). From `@float:`, the part right of the 384-wide panel on the left,
 * where the routes near and the explore cards both float. An empty, invisible box CSS sizes to
 * that part of the map: nothing is drawn. Its middle is read each time the map comes to
 * rest, at any zoom, never as the sheet changes height, so the routes offered stay put under a
 * finger moving the sheet.
 */
export function MiddleInSight({ map, isUsed, onMoved, onSettle }: MiddleInSightProps) {
  const frame = useRef<HTMLDivElement>(null);
  const latest = useRef({ isUsed, onMoved, onSettle });
  useEffect(() => {
    latest.current = { isUsed, onMoved, onSettle };
  });

  useEffect(() => {
    if (!map) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      const el = frame.current;
      if (!el || !latest.current.isUsed) return;
      // The box's middle, as the map's canvas measures it.
      const box = el.getBoundingClientRect();
      const canvas = map.getContainer().getBoundingClientRect();
      const at = map.unproject([
        box.left - canvas.left + box.width / 2,
        box.top - canvas.top + box.height / 2,
      ]);
      latest.current.onSettle([at.lng, at.lat]);
    };
    const start = (e: { originalEvent?: unknown }) => {
      clearTimeout(timer);
      if (e.originalEvent) latest.current.onMoved();
    };
    const end = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, SETTLE_MS);
    };
    // Used with the map at rest (a card closed): read its middle now.
    if (isUsed && !map.isMoving()) settle();
    map.on('movestart', start);
    map.on('moveend', end);
    return () => {
      clearTimeout(timer);
      map.off('movestart', start);
      map.off('moveend', end);
    };
  }, [map, isUsed]);

  return (
    <div
      ref={frame}
      aria-hidden
      data-testid="middle-in-sight"
      className="pointer-events-none invisible absolute inset-x-0 top-0 bottom-[var(--dock-foot,calc(100%-var(--dock-y,100%)))] @float:bottom-0 @float:left-96"
    />
  );
}
