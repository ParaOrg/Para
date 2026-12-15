import type { MapLibreMap } from 'maplibre-gl';
import type { MouseEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ClearIcon } from '@/design-system/primitives/field-icons';
import { useAreaOutline } from '@/features/routes/map/area-outline';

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
 * control that hides it (the Studio search proposal's "Hide boundary ✕", 5114:2772). A look for
 * now: the proposal's chip is a local part with no component yet, so this is the design system's
 * small Secondary button; the owner designs it. The live region is always mounted, so a screen
 * reader hears its text change.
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
        <p className="flex items-baseline gap-2 text-sm text-content-secondary">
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
        <div>
          <Button
            variant="secondary"
            size="small"
            label="Hide boundary"
            lastIcon={<ClearIcon />}
            onClick={thenFocusField(onHide)}
          />
        </div>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
