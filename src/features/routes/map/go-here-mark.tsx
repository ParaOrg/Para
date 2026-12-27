import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { useMapMarker, useMarkerElement } from './use-map-marker';

/** Which side of its disc a tag stands on. */
export type TagSide = 'left' | 'right';

const TAG_SIDE = {
  left: 'right-full mr-1',
  right: 'left-full ml-1',
} satisfies Record<TagSide, string>;

interface GoHereMarkProps {
  map: MapLibreMap;
  at: LngLat;
  /** The disc: S, H or E. */
  icon: ReactNode;
  /** Its words, beside the disc; none on the trip's two ends. */
  tag?: { words: string; side: TagSide };
}

/**
 * One place of a Go here trip on the map (Figma frame 11, 5392:3705): its disc, centred on it, and
 * what is done there. Drawn only: the trip's steps say the same in words. It takes no taps.
 */
export function GoHereMark({ map, at, icon, tag }: GoHereMarkProps) {
  const el = useMarkerElement('go-here-mark', 'pointer-events-none');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <span aria-hidden className="relative flex size-6 items-center text-text-primary">
      <span className="size-full *:size-full">{icon}</span>
      {tag && (
        <span
          className={cn(
            'absolute w-max max-w-44 truncate rounded-full bg-bg-surface px-2 py-1 font-sn-pro text-xs/4 shadow-sm',
            TAG_SIDE[tag.side],
          )}
        >
          {tag.words}
        </span>
      )}
    </span>,
    el,
  );
}
