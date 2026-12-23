import type { MapLibreMap } from 'maplibre-gl';

import { CrossIcon } from './cross-icon';
import type { Boundary } from './use-area-boundary';
import { useAreaOutline } from '../map/area-outline';

interface AreaBoundaryProps {
  map: MapLibreMap | null;
  boundary: Boundary | null;
  /** What a screen reader hears: "Showing Marikina’s boundary.", "Boundary hidden." */
  announcement: string;
  /** "Hide boundary". Left out on the public map: closing the place card takes the outline away. */
  onHide?: () => void;
  onRetry: () => void;
  /** A button pressed, gone with what it answered: the caller puts the focus back near it. */
  onReturnFocus: () => void;
}

/**
 * The outline of the city or municipality area search picked, and the chip that hides it (the
 * Studio search proposal's HideBoundaryChip, 5114:2772), in the studio map's corner
 * (StudioSearchView); on the public map the outline alone, while its place card is open. The live
 * region is always mounted, so a screen reader hears its text change.
 */
export function AreaBoundary({
  map,
  boundary,
  announcement,
  onHide,
  onRetry,
  onReturnFocus,
}: AreaBoundaryProps) {
  const outline = boundary && typeof boundary.outline === 'object' ? boundary.outline : null;
  useAreaOutline(map, outline);

  // Each button goes once pressed (with the outline, or with the failure it answers): focus goes
  // back to the search or its card, not to the page.
  const thenReturnFocus = (act: () => void) => () => {
    act();
    onReturnFocus();
  };

  return (
    <>
      {boundary?.outline === 'failed' && (
        <p className="flex items-baseline gap-2 rounded-xl bg-bg-surface px-4 py-3 text-sm text-content-secondary shadow-large">
          {boundary.area.name}’s boundary didn’t load.
          <button
            type="button"
            onClick={thenReturnFocus(onRetry)}
            className="font-semibold text-content-primary underline"
          >
            Try again
          </button>
        </p>
      )}
      {boundary && onHide && (
        <button
          type="button"
          onClick={thenReturnFocus(onHide)}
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
