import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { MiddleGhost } from './middle-ghost';

/** How long the map rests after a move before its middle in sight is read: one read per pause. */
const SETTLE_MS = 300;

interface MiddleInSightProps {
  map: MapLibreMap | null;
  /** The idle sheet lists round the middle in sight: its dot drawn, read as the map rests, told. */
  isUsed: boolean;
  /** The commuter moved the map: a finger, a mouse, a trackpad or the keys, never the app. */
  onMoved: () => void;
  /** The map at rest: the point under the middle of the map in sight. */
  onSettle: (at: LngLat) => void;
  /** The ghost's eyes while the map moves (MiddleGhost): the page hands it the commuter's dot's. */
  ghostEyes?: ReactNode;
}

/**
 * The middle of the map the commuter can see. On a phone, the part above the idle sheet: above the
 * explore cards' foot (`--dock-foot`, use-explore-sheet.ts), else above the routes near's top
 * (`--dock-y`, BottomSheet). From `@float:`, the part right of the 384-wide panel on the left,
 * where the routes near and the explore cards both float. A box CSS sizes to that part of the map,
 * with a 28 px dot at its middle while the routes near are listed from there: no ring, at any
 * zoom. The middle is read as a move starts and as the map comes to rest, never as the sheet
 * changes height, so the dot stays on the point the routes offered were found round. While the map
 * moves the dot is a ghost (MiddleGhost), the solid dot again once it rests and the routes are
 * read: a plain swap, so reduced motion changes nothing but the ghost's eyes, kept still.
 */
export function MiddleInSight({ map, isUsed, onMoved, onSettle, ghostEyes }: MiddleInSightProps) {
  const frame = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const latest = useRef({ isUsed, onMoved, onSettle });
  useEffect(() => {
    latest.current = { isUsed, onMoved, onSettle };
  });

  useEffect(() => {
    if (!map) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The box's middle, where the dot is put, outside React.
    const placeDot = (el: HTMLElement): [number, number] => {
      const here: [number, number] = [el.clientWidth / 2, el.clientHeight / 2];
      dot.current?.style.setProperty('left', `${here[0]}px`);
      dot.current?.style.setProperty('top', `${here[1]}px`);
      return here;
    };
    const ghost = (isMoving: boolean) => dot.current?.toggleAttribute('data-moving', isMoving);
    const settle = () => {
      ghost(false);
      const el = frame.current;
      if (!el || !latest.current.isUsed) return;
      const [x, y] = placeDot(el);
      // The same point, as the map's canvas measures it.
      const box = el.getBoundingClientRect();
      const canvas = map.getContainer().getBoundingClientRect();
      const at = map.unproject([box.left - canvas.left + x, box.top - canvas.top + y]);
      latest.current.onSettle([at.lng, at.lat]);
    };
    const start = (e: { originalEvent?: unknown }) => {
      clearTimeout(timer);
      ghost(true);
      if (!e.originalEvent) return;
      if (frame.current) placeDot(frame.current);
      latest.current.onMoved();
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
      data-shown={isUsed || undefined}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[var(--dock-foot,calc(100%-var(--dock-y,100%)))] overflow-clip @float:bottom-0 @float:left-96"
    >
      {/* The point listed from. */}
      <span
        ref={dot}
        data-testid="middle-in-sight-dot"
        className={cn(
          'group pointer-events-none absolute top-1/2 left-1/2 size-7 -translate-1/2',
          !isUsed && 'invisible',
        )}
      >
        <span className="absolute inset-0 rounded-full bg-brand-border group-data-moving:invisible" />
        {/* Out of the page at rest, not only unseen, so its eyes' animations stop. */}
        <span className={cn('hidden', isUsed && 'group-data-moving:block')}>
          <MiddleGhost eyes={ghostEyes} />
        </span>
      </span>
    </div>
  );
}
