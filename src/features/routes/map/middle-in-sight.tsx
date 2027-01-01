import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { ghostInView, lookAtGhost } from './camera-subject';
import { MiddleGhost } from './middle-ghost';
import { isSheetMove } from './sheet-move';
import { useSoulFlight } from './use-soul-flight';

/** How long the map rests after a move before its middle in sight is read: one read per pause. */
const SETTLE_MS = 300;

interface MiddleInSightProps {
  map: MapLibreMap | null;
  /** The ghost is out of the commuter's dot: drawn, the middle read as the map rests, told. */
  isUsed: boolean;
  /** The routes near follow the middle: turning true, the ghost flies out; false, home. */
  isAway: boolean;
  /** Where the commuter's dot stands now, which the ghost flies from and home to (useSoulFlight). */
  dotAt: () => LngLat | null;
  /** The ghost is home: the commuter's dot comes alive. */
  onHome: () => void;
  /** The commuter moved the map: a finger, a mouse, a trackpad or the keys, never the app. */
  onMoved: () => void;
  /** The map at rest: the point under the middle of the map in sight. */
  onSettle: (at: LngLat) => void;
  /** The ghost's eyes (MiddleGhost): the page hands it the commuter's dot's. */
  ghostEyes?: ReactNode;
}

/**
 * The middle of the map the commuter can see. On a phone, the part above the idle sheet: above the
 * explore cards' foot (`--dock-foot`, use-explore-sheet.ts), else above the routes near's top
 * (`--dock-y`, BottomSheet), so the sheet never hides it. From `@float:`, where the routes near and
 * the explore cards float in a panel on the left, the middle of the whole map, the screen's own
 * middle, the panel drawn over it. A box CSS sizes to that part of the map, with a 28 px ghost at
 * its middle while the routes near are listed from there (MiddleGhost): no ring, at any zoom; solid
 * at rest, see-through while the map moves. The commuter's camera keeps them under it
 * too (useCardCamera's clearOfOpen). The middle is read as a move starts and as the map comes to
 * rest. A sheet moved takes the map's middle and the ghost together (sheet-follow.ts), solid, so it
 * stays on the point the routes offered were found round, read again there as it rests. The box does
 * not clip: it takes a let-go sheet's rest at once, the ghost still gliding there. It flies out of
 * the commuter's dot and home into it (useSoulFlight); reduced motion keeps it and its eyes still.
 */
export function MiddleInSight(props: MiddleInSightProps) {
  const { map, isUsed, isAway, dotAt, onHome, onMoved, onSettle, ghostEyes } = props;
  const frame = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  useSoulFlight(map, frame, dot, { isUsed, isAway, dotAt, onHome });
  const latest = useRef({ isUsed, isAway, onMoved, onSettle });
  useEffect(() => {
    latest.current = { isUsed, isAway, onMoved, onSettle };
  });

  useEffect(() => {
    if (!map) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const placeDot = (x: number, y: number) => {
      dot.current?.style.setProperty('left', `${x}px`);
      dot.current?.style.setProperty('top', `${y}px`);
    };
    /** The dot put on the point it marks, wherever that is on the map now; false with none. */
    const placeOnPoint = (): boolean => {
      const marked = ghostInView(map);
      if (!marked) return false;
      const { x, y } = map.project(marked);
      placeDot(x, y);
      return true;
    };
    const ghost = (isMoving: boolean) => dot.current?.toggleAttribute('data-moving', isMoving);
    const settle = (sheetMiddleY?: number) => {
      ghost(false);
      const el = frame.current;
      // Not while the ghost flies home: the routes near are the commuter's again.
      if (!el || !latest.current.isUsed || !latest.current.isAway) return;
      // Still on its point, a sheet alone having moved: nothing new to read.
      if (placeOnPoint()) return;
      // The box lies on the map's canvas, corner on corner.
      const [x, y] = [el.clientWidth / 2, sheetMiddleY ?? el.clientHeight / 2];
      placeDot(x, y);
      const { lng, lat } = map.unproject([x, y]);
      lookAtGhost(map, [lng, lat]);
      latest.current.onSettle([lng, lat]);
    };
    const start = (e: { originalEvent?: unknown }) => {
      const isSheets = isSheetMove(e);
      if (isSheets && e.sheetMiddleY === null) return;
      // A sheet takes a pan's point not read yet along, solid: read once the sheet rests.
      clearTimeout(timer);
      ghost(!isSheets);
      if (isSheets) return;
      if (!e.originalEvent) return;
      const el = frame.current;
      if (el) placeDot(el.clientWidth / 2, el.clientHeight / 2);
      latest.current.onMoved();
    };
    const move = (e: object) => {
      if (!isSheetMove(e) || e.sheetMiddleY === null) return;
      if (!placeOnPoint()) dot.current?.style.setProperty('top', `${e.sheetMiddleY}px`);
    };
    const end = (e: object) => {
      if (isSheetMove(e) && e.sheetMiddleY === null) return;
      clearTimeout(timer);
      // As the sheet left it: the explore cards raised for a search keep their low foot in CSS.
      const middleY = isSheetMove(e) ? (e.sheetMiddleY ?? undefined) : undefined;
      timer = setTimeout(() => settle(middleY), SETTLE_MS);
    };
    // Used with the map at rest (a card closed): read its middle now.
    if (isUsed && !map.isMoving()) settle();
    map.on('movestart', start);
    map.on('move', move);
    map.on('moveend', end);
    return () => {
      clearTimeout(timer);
      map.off('movestart', start);
      map.off('move', move);
      map.off('moveend', end);
    };
  }, [map, isUsed]);

  return (
    <div
      ref={frame}
      aria-hidden
      // Its height follows a held sheet, so a rest mid-drag reads the middle above it.
      data-dock-follower
      data-testid="middle-in-sight"
      data-shown={isUsed || undefined}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[var(--dock-foot,calc(100%-var(--dock-y,100%)))] @float:bottom-0"
    >
      {/* The point listed from. */}
      <span
        ref={dot}
        data-testid="middle-in-sight-dot"
        className={cn(
          'group pointer-events-none absolute top-1/2 left-1/2 size-7 -translate-1/2',
          // Out of the page, not only unseen, so its eyes' animations stop.
          !isUsed && 'hidden',
        )}
      >
        <MiddleGhost eyes={ghostEyes} />
      </span>
    </div>
  );
}
