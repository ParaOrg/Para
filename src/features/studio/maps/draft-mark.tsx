import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { StudioIcon } from '../common/studio-icon';
import { EditIcon } from '../panels/route-line-icons';

interface DraftMarkProps {
  map: MapLibreMap;
  at: LngLat;
  name: string;
  /** Another editor's: a padlock, where the editor's own has a pencil. */
  isAnothers: boolean;
  /** What is open is this draft. */
  isChosen: boolean;
  onOpen: () => void;
}

/**
 * A draft's name on the map (Figma I1), to open it; whose it is, its sign says beside it. A long
 * one is cut, sooner on a phone, where the map's tools stand beside it: the Drafts list has it whole.
 */
export function DraftMark({ map, at, name, isAnothers, isChosen, onOpen }: DraftMarkProps) {
  // The open one stands over the others.
  const el = useMarkerElement('draft-mark', 'has-aria-current:z-10');
  // A drag that starts on it still pans the map.
  useMapMarker(map, el, at, { onTap: onOpen, dragsPass: true });
  return createPortal(
    <button
      type="button"
      aria-label={`Draft: ${name}`}
      aria-current={isChosen || undefined}
      className={cn(
        'flex max-w-48 items-center gap-1.5 rounded-full px-3 py-2 font-sn-pro text-sm/4 font-semibold shadow-lg sm:max-w-64',
        isChosen
          ? 'bg-para-action-primary text-para-text-on-action'
          : isAnothers
            ? 'bg-para-surface-default text-para-text-secondary'
            : 'bg-para-surface-default text-para-text-primary',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-4 shrink-0 *:size-full',
          !isChosen && !isAnothers && 'text-para-icon-warning',
        )}
      >
        {isAnothers ? <StudioIcon sign="lock" /> : <EditIcon />}
      </span>
      <span className="truncate">{name}</span>
    </button>,
    el,
  );
}
