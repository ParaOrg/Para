import type { MapLibreMap } from 'maplibre-gl';
import type { MouseEvent } from 'react';

import { useAreaOutline } from '@/features/routes/map/area-outline';

import { CrossIcon } from './search-icons';
import type { Boundary } from './use-area-boundary';

interface AreaBoundaryProps {
  map: MapLibreMap | null;
  boundary: Boundary | null;
  /** What a screen reader hears: "Showing Marikina’s boundary.", "Boundary hidden." */
  announcement: string;
  onHide: () => void;
  onRetry: () => void;
}

/**
 * The outline of the city or municipality area search picked, and under the search field the
 * chip that hides it (the Studio search proposal's HideBoundaryChip, 5114:2772). The live region
 * is always mounted, so a screen reader hears its text change.
 */
export function AreaBoundary({ map, boundary, announcement, onHide, onRetry }: AreaBoundaryProps) {
  const outline = boundary && typeof boundary.outline === 'object' ? boundary.outline : null;
  useAreaOutline(map, outline);

  // Each button goes once pressed (with the outline, or with the failure it answers): focus goes
  // back to the search field, not to the page.
  const thenFocusField = (act: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
    const search = event.currentTarget.closest('[role="search"]');
    act();
    search?.querySelector<HTMLInputElement>('[role="combobox"]')?.focus();
  };

  return (
    <>
      {boundary?.outline === 'failed' && (
        <p className="flex items-baseline gap-2 rounded-xl bg-bg-surface px-4 py-3 text-sm text-content-secondary shadow-large">
          {boundary.area.name}’s boundary didn’t load.
          <button
            type="button"
            onClick={thenFocusField(onRetry)}
            className="font-semibold text-content-primary underline"
          >
            Try again
          </button>
        </p>
      )}
      {boundary && (
        <button
          type="button"
          onClick={thenFocusField(onHide)}
          className="flex items-center gap-1 rounded-full bg-bg-surface py-1.5 pr-2 pl-3 text-sm/5 font-semibold text-text-primary shadow-large outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          Hide boundary
          <span aria-hidden className="block size-4 *:size-full">
            <CrossIcon />
          </span>
        </button>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
