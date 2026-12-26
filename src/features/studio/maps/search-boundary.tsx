import type { MapLibreMap } from 'maplibre-gl';

import { EyeClosedIcon } from '@/design-system/primitives/field-icons';
import { useAreaOutline } from '@/features/routes/map/area-outline';
import type { Boundary } from '@/features/routes/search/use-area-boundary';

import { boundaryWords } from './boundary-words';
import { useDrawableOutline } from './use-drawable-outline';

interface SearchBoundaryProps {
  map: MapLibreMap | null;
  boundary: Boundary | null;
  /** What a screen reader hears of a city's: "Boundary hidden.", or nothing for a barangay's. */
  announcement: string;
  onHide: () => void;
}

/**
 * The outline of the city or barangay the studio's search picked, and "Hide boundary" at the map's
 * top right (Figma 65:1704), clear of the map tools a phone has there. The live region is always
 * mounted, so a screen reader hears its text change. An outline that did not load is said on the
 * picked place's card.
 */
export function SearchBoundary({ map, boundary, announcement, onHide }: SearchBoundaryProps) {
  const outline = typeof boundary?.outline === 'object' ? boundary.outline : null;
  useAreaOutline(map, useDrawableOutline(map, outline));
  const isShown = boundary !== null && boundary.outline !== 'failed';

  return (
    <div
      data-testid="search-corner"
      className="pointer-events-none absolute top-3 right-[calc(4.75rem+env(safe-area-inset-right))] z-[4] lg:top-4 tools-foot:right-[calc(0.75rem+env(safe-area-inset-right))] tools-foot:lg:right-4"
    >
      {isShown && (
        <button
          type="button"
          onClick={onHide}
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-para-surface-raised px-3 py-1.5 text-sm/5 font-medium text-para-text-primary shadow-large outline-none hover:bg-para-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus active:bg-para-surface-pressed"
        >
          <span aria-hidden className="block size-4 *:size-full">
            <EyeClosedIcon />
          </span>
          Hide boundary
        </button>
      )}
      <p role="status" className="sr-only">
        {announcement || boundaryWords(boundary)}
      </p>
    </div>
  );
}
