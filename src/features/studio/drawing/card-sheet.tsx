import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { LngLat } from '@/shared/utils/geo';

import { bringIntoRoom } from './bring-into-room';
import { useDrawRoom } from '../common/use-draw-room';

interface CardSheetProps {
  map: MapLibreMap;
  /** The point it is about, kept in sight over it; null for several. */
  at: LngLat | null;
  children: ReactNode;
}

/**
 * The card of the selected points on a phone (the studio's Figma, D3 and D4): a sheet along the
 * map's foot, over the drawing's own while anything is selected. The strip stands over it, and a
 * point that would be under them is brought into the room left. It goes on the page's own frame,
 * which holds that sheet, so that the two lie one over the other.
 */
export function CardSheet({ map, at, children }: CardSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const host = map.getContainer().closest('[data-draw-host]') ?? map.getContainer();
  const lng = at?.[0];
  const lat = at?.[1];
  useDrawRoom(sheetRef, 'foot');

  useEffect(() => {
    if (lng === undefined || lat === undefined || !roomRef.current) return;
    bringIntoRoom(map, [lng, lat], roomRef.current);
  }, [map, lng, lat]);

  return createPortal(
    <>
      <div
        ref={roomRef}
        aria-hidden
        className="pointer-events-none absolute inset-x-6 top-[calc(1.5rem+var(--draw-head-room,0px))] bottom-[calc(5.5rem+var(--dock-foot,0px))]"
      />
      <div
        ref={sheetRef}
        className="absolute inset-x-0 bottom-0 z-40 rounded-t-3xl bg-para-surface-raised pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-large"
      >
        <span
          aria-hidden
          className="mx-auto mt-2 -mb-1 block h-1 w-10 rounded-full bg-para-border-strong"
        />
        {children}
      </div>
    </>,
    host,
  );
}
