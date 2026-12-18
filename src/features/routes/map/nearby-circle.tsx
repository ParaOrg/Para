import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { cn } from '@/shared/utils/cn';
import { M_PER_DEG, type LngLat } from '@/shared/utils/geo';

import { groundEllipse } from './ground-ellipse';
import { NEARBY_MIN_ZOOM, NEARBY_RADIUS_M } from '../model/routes-nearby';

/** How long the map rests after a move before the circle's centre is read: one read per pause. */
const SETTLE_MS = 300;

interface NearbyCircleProps {
  map: MapLibreMap | null;
  /** Drawn, and its centre told (`onSettle`): the public map's idle sheet lists around it. */
  isShown: boolean;
  /** The commuter moved the map: a finger, a mouse, a trackpad or the keys, never the app. */
  onMoved: () => void;
  /** The map at rest with the circle shown: the point under its centre, and the zoom. */
  onSettle: (at: LngLat, zoom: number) => void;
}

/**
 * The circle at the centre of the map the commuter can see, above the idle sheet: the explore
 * cards' foot (`--dock-foot`, use-explore-sheet.ts), else the routes near's top (`--dock-y`,
 * BottomSheet). NEARBY_RADIUS_M in radius on the ground: whose routes the sheet offers. A DOM
 * overlay, not a map layer: it stays put on the screen as the map moves under it, so a pan moves
 * nothing but the map, and a zoom, tilt or turn writes one shape a frame, outside React: the
 * ground circle as the tilted map squashes it (groundEllipse). Once it no longer fits the map in
 * view, only its centre dot shows: the places offered then reach past the screen's edge anyway,
 * and a ring cut off by the edge reads as a wall. Where it stands is read as a move starts and as
 * the map comes to rest, never as the sheet changes height, so the routes offered and the circle
 * drawn always agree. Further out than NEARBY_MIN_ZOOM it hides, and nothing is offered.
 */
export function NearbyCircle({ map, isShown, onMoved, onSettle }: NearbyCircleProps) {
  const frame = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  // Where the ring stands in the frame, as last read; written to its style, outside React.
  const anchor = useRef<[number, number] | null>(null);
  const latest = useRef({ isShown, onMoved, onSettle });
  useEffect(() => {
    latest.current = { isShown, onMoved, onSettle };
  });

  useEffect(() => {
    if (!map) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const centreOf = (el: HTMLElement): [number, number] => [
      el.clientWidth / 2,
      el.clientHeight / 2,
    ];
    // A point in the frame as the map's canvas measures it.
    const onCanvas = (el: HTMLElement, [x, y]: [number, number]): [number, number] => {
      const box = el.getBoundingClientRect();
      const canvas = map.getContainer().getBoundingClientRect();
      return [box.left - canvas.left + x, box.top - canvas.top + y];
    };
    // The ground circle round the ring's centre, as the map draws it now.
    const shape = () => {
      const el = frame.current;
      const ringEl = ring.current;
      if (!el || !ringEl) return;
      ringEl.toggleAttribute('data-far', map.getZoom() < NEARBY_MIN_ZOOM);
      const [cx, cy] = onCanvas(el, anchor.current ?? centreOf(el));
      const at = map.unproject([cx, cy]);
      const dLat = NEARBY_RADIUS_M / M_PER_DEG;
      const north = map.project([at.lng, at.lat + dLat]);
      const east = map.project([at.lng + dLat / Math.cos((at.lat * Math.PI) / 180), at.lat]);
      const ellipse = groundEllipse([east.x - cx, east.y - cy], [north.x - cx, north.y - cy]);
      ringEl.style.setProperty('--nearby-rx', `${Math.round(ellipse.rx)}px`);
      ringEl.style.setProperty('--nearby-ry', `${Math.round(ellipse.ry)}px`);
      ringEl.style.setProperty('--nearby-turn', `${Math.round(ellipse.turnDeg)}deg`);
      ringEl.toggleAttribute(
        'data-big',
        ellipse.rx * 2 > el.clientWidth || ellipse.ry * 2 > el.clientHeight,
      );
    };
    const place = (here: [number, number]) => {
      anchor.current = here;
      ring.current?.style.setProperty('left', `${here[0]}px`);
      ring.current?.style.setProperty('top', `${here[1]}px`);
      shape();
    };
    const settle = () => {
      const el = frame.current;
      if (!el || !latest.current.isShown) return;
      const here = centreOf(el);
      place(here);
      const at = map.unproject(onCanvas(el, here));
      latest.current.onSettle([at.lng, at.lat], map.getZoom());
    };
    const start = (e: { originalEvent?: unknown }) => {
      clearTimeout(timer);
      if (!e.originalEvent) return;
      if (frame.current) place(centreOf(frame.current));
      latest.current.onMoved();
    };
    const end = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, SETTLE_MS);
    };
    shape();
    // Shown with the map at rest (a card closed): read where it now stands.
    if (isShown && !map.isMoving()) settle();
    map.on('movestart', start);
    map.on('moveend', end);
    map.on('zoom', shape);
    map.on('pitch', shape);
    map.on('rotate', shape);
    return () => {
      clearTimeout(timer);
      map.off('movestart', start);
      map.off('moveend', end);
      map.off('zoom', shape);
      map.off('pitch', shape);
      map.off('rotate', shape);
    };
  }, [map, isShown]);

  return (
    <div
      ref={frame}
      aria-hidden
      data-testid="nearby-circle"
      data-shown={isShown || undefined}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[var(--dock-foot,calc(100%-var(--dock-y,100%)))] overflow-clip"
    >
      <div
        ref={ring}
        className={cn(
          'absolute top-1/2 left-1/2 h-[calc(var(--nearby-ry,0px)*2)] w-[calc(var(--nearby-rx,0px)*2)]',
          '-translate-1/2 rotate-[var(--nearby-turn,0deg)] rounded-full',
          'border-2 border-brand-border bg-brand-surface-pale/30 data-far:invisible',
          'data-big:border-transparent data-big:bg-transparent',
          !isShown && 'invisible',
        )}
      >
        {/* The point listed from, which the ring is drawn round. */}
        <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-brand-border" />
      </div>
    </div>
  );
}
