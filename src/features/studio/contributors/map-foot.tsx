import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import type { StripPlace } from './use-panel-place';
import { FOOT_ROOM } from '../common/draw-room';

/** What the map's own corner controls stand on (map-frame.css, locator.tsx). */
const FEET = ['--map-safe-bottom', FOOT_ROOM] as const;

const PLACE: Record<NonNullable<StripPlace>, string> = {
  // Clear of the tab that folds the panel away.
  beside: 'right-4 bottom-4 left-[calc(2rem+var(--panel-room,0px))]',
  under: 'right-3 bottom-3 left-3',
};

interface MapFootProps {
  map: MapLibreMap | null;
  place: NonNullable<StripPlace>;
  /** As tall as an opened recording's strip, or as a taken part's, which names no places. */
  holds: 'places' | 'part';
  children: ReactNode;
}

/** The strip's card along the map's foot (the studio's Figma, J4): the map's controls stand above it. */
export function MapFoot({ map, place, holds, children }: MapFootProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const box = map?.getContainer().closest<HTMLElement>('[data-map-box]');
    if (!card || !box) return;
    const px = card.offsetHeight + parseFloat(getComputedStyle(card).bottom);
    for (const foot of FEET) box.style.setProperty(foot, `${px}px`);
    return () => {
      for (const foot of FEET) box.style.removeProperty(foot);
    };
  }, [map, place, holds]);
  return (
    <div
      ref={cardRef}
      data-testid="map-foot"
      className={cn(
        'absolute z-10 overflow-hidden rounded-2xl bg-para-surface-raised px-4 py-3 font-sn-pro shadow-large',
        holds === 'places' ? 'h-38' : 'h-32',
        PLACE[place],
      )}
    >
      {children}
    </div>
  );
}
