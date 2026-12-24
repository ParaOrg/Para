import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, type ReactNode } from 'react';

import { STRIP_PX } from './fit-room';

interface MapFootProps {
  map: MapLibreMap | null;
  children: ReactNode;
}

/** What the map's own corner controls stand on (map-frame.css, locator.tsx). */
const FEET = ['--map-safe-bottom', '--dock-foot'] as const;

/** The strip's place along the map's foot (5457:8892): the map's controls stand above it. */
export function MapFoot({ map, children }: MapFootProps) {
  useLayoutEffect(() => {
    const box = map?.getContainer().closest<HTMLElement>('[data-map-box]');
    if (!box) return;
    for (const foot of FEET) box.style.setProperty(foot, `${STRIP_PX}px`);
    return () => {
      for (const foot of FEET) box.style.removeProperty(foot);
    };
  }, [map]);
  return (
    <div
      data-testid="map-foot"
      className="absolute inset-x-0 bottom-0 z-10 h-54 overflow-hidden bg-bg-surface px-6 pt-3.5 shadow-bottom-shadow"
    >
      {children}
    </div>
  );
}
