import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

const LOOK = {
  published: {
    tag: 'gap-1 rounded-md border border-white bg-blue-10 px-1.5 text-xs/5.5 text-para-text-inverse',
    icon: 'size-3.5',
  },
  draft: {
    tag: 'gap-1.5 rounded-full bg-para-surface-default px-3 text-sm/8 shadow-md',
    icon: 'size-3.5 text-para-icon-warning',
  },
} satisfies Record<string, { tag: string; icon: string }>;

interface LineTagProps {
  map: MapLibreMap;
  /** The spot on its line. */
  at: LngLat;
  look: keyof typeof LOOK;
  icon: ReactNode;
  /** Which line it is: "Published now". */
  children: string;
}

/** Which of two lines on the map this one is, said on it (the studio's Figma, E7). It takes no press. */
export function LineTag({ map, at, look, icon, children }: LineTagProps) {
  const el = useMarkerElement(`line-tag-${look}`, 'pointer-events-none');
  useMapMarker(map, el, at);
  return createPortal(
    <span
      className={cn('flex items-center font-sn-pro font-bold whitespace-nowrap', LOOK[look].tag)}
    >
      <span aria-hidden className={cn('shrink-0 *:size-full', LOOK[look].icon)}>
        {icon}
      </span>
      {children}
    </span>,
    el,
  );
}
