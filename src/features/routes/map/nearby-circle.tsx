import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/shared/utils/cn';
import { metresPerPixel, type LngLat } from '@/shared/utils/geo';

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
 * The circle at the centre of the map the commuter can see, above the idle sheet (`--dock-foot`,
 * use-explore-sheet.ts), NEARBY_RADIUS_M in radius on the ground: what "Around here" lists. A
 * DOM overlay, not a map layer: it stays put on the screen as the map moves under it, so a pan moves
 * nothing but the map, and a zoom writes one size a frame. Where it stands is read as a move starts
 * and as the map comes to rest, never as the sheet changes height, so the routes listed and the
 * circle drawn always agree. Further out than NEARBY_MIN_ZOOM it hides: the sheet asks to zoom in.
 */
export function NearbyCircle({ map, isShown, onMoved, onSettle }: NearbyCircleProps) {
  const frame = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  // Where the ring stands in the frame: its centre as last read.
  const [anchor, setAnchor] = useState<[number, number] | null>(null);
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
    const resize = () => {
      const zoom = map.getZoom();
      const px = NEARBY_RADIUS_M / metresPerPixel(map.getCenter().lat, zoom);
      ring.current?.style.setProperty('--nearby-r', `${Math.round(px)}px`);
      ring.current?.toggleAttribute('data-far', zoom < NEARBY_MIN_ZOOM);
    };
    const settle = () => {
      const el = frame.current;
      if (!el || !latest.current.isShown) return;
      const here = centreOf(el);
      setAnchor(here);
      const box = el.getBoundingClientRect();
      const canvas = map.getContainer().getBoundingClientRect();
      const at = map.unproject([box.left - canvas.left + here[0], box.top - canvas.top + here[1]]);
      latest.current.onSettle([at.lng, at.lat], map.getZoom());
    };
    const start = (e: { originalEvent?: unknown }) => {
      clearTimeout(timer);
      if (!e.originalEvent) return;
      if (frame.current) setAnchor(centreOf(frame.current));
      latest.current.onMoved();
    };
    const end = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, SETTLE_MS);
    };
    resize();
    // Shown with the map at rest (a card closed): read where it now stands.
    if (isShown && !map.isMoving()) settle();
    map.on('movestart', start);
    map.on('moveend', end);
    map.on('zoom', resize);
    return () => {
      clearTimeout(timer);
      map.off('movestart', start);
      map.off('moveend', end);
      map.off('zoom', resize);
    };
  }, [map, isShown]);

  return (
    <div
      ref={frame}
      aria-hidden
      data-testid="nearby-circle"
      data-shown={isShown || undefined}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[var(--dock-foot,0px)] overflow-clip"
    >
      <div
        ref={ring}
        style={anchor ? { left: anchor[0], top: anchor[1] } : undefined}
        className={cn(
          'absolute top-1/2 left-1/2 size-[calc(var(--nearby-r,0px)*2)] -translate-1/2 rounded-full',
          'border-2 border-brand-border bg-brand-surface-pale/30 data-far:invisible',
          !isShown && 'invisible',
        )}
      >
        {/* The point listed from, which the ring is drawn round. */}
        <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-brand-border" />
      </div>
    </div>
  );
}
