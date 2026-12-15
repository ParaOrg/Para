import { cn } from '@/shared/utils/cn';
import { kmLabel } from '@/shared/utils/geo';

import { SearchRowContent } from './search-row-content';
import { osmCreditWords, rowKey, type SearchRow } from './search-rows';
import type { SpotSource } from './spot-source';
import type { AreaSource } from './use-areas';
import type { LandmarksState } from './use-landmarks';

interface PlaceSearchResultsProps {
  /** The listbox's id: the field's aria-controls names it. */
  id: string;
  rows: SearchRow[];
  /** The row the arrow keys are on, or -1. */
  activeIndex: number;
  /** Whether the landmarks are in, on their way or failed: a line under the rows says so. */
  landmarks: LandmarksState;
  /** The caller's areas, as they load: a line under the rows says when they are not in. */
  areas?: AreaSource;
  /** The caller's spots, as they load, and the credit for those listed. */
  spots?: SpotSource;
  onPick: (row: SearchRow) => void;
  onRetry: () => void;
}

/** The id of one result row, so the field can say which is active (aria-activedescendant). */
export const resultId = (listId: string, index: number) => `${listId}-${index}`;

/**
 * Place search's results under the field (.scratch/place-search, decisions 4 and 9): Para's
 * places first, each with what rides from it, then the caller's areas and the OpenStreetMap
 * landmarks, marked so, and their credit while any is listed (the landmark file's and the area
 * index's are the same words). A look for now, from the tokens; the owner designs it.
 */
export function PlaceSearchResults({
  id,
  rows,
  activeIndex,
  landmarks,
  areas,
  spots,
  onPick,
  onRetry,
}: PlaceSearchResultsProps) {
  const osmCredit = osmCreditWords(
    landmarks.status === 'ready' && rows.some((row) => row.type === 'landmark'),
    rows.some((row) => row.type === 'area'),
  );
  const osmAttribution =
    landmarks.status === 'ready' ? landmarks.landmarks.attribution : areas?.attribution;
  const listedSpots = rows.flatMap((row) => (row.type === 'spot' ? [row.match.spot] : []));

  return (
    <div className="rounded-xl bg-surface shadow-large">
      {/*
        The scroll box clips its rows to its own rounded box. Without it, headless Chromium's
        full-page capture left a hole in the map below the list, as tall as the rows scrolled out
        of sight. The shadow stays on the box outside, which clip-path would cut away.
      */}
      <div className="flex max-h-80 flex-col overflow-y-auto rounded-xl py-1 [clip-path:inset(0_round_var(--radius-xl))]">
        {rows.length > 0 && (
          <ul id={id} role="listbox" aria-label="Places">
            {rows.map((row, index) => (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a combobox's keys stay on its field (PlaceSearch's arrows and Enter); the row only takes the pointer
              <li
                key={rowKey(row)}
                id={resultId(id, index)}
                role="option"
                aria-selected={index === activeIndex}
                // The field keeps focus: a press here must not blur it before the pick lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(row)}
                className={cn(
                  'flex cursor-pointer items-baseline gap-3 px-4 py-2 text-content-primary',
                  index === activeIndex && 'bg-surface-secondary',
                )}
              >
                <SearchRowContent row={row} />
                {row.match.distanceM !== null && (
                  <span className="shrink-0 text-sm text-content-tertiary">
                    {kmLabel(row.match.distanceM)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {landmarks.status === 'loading' && (
          <p className="px-4 py-2 text-sm text-content-secondary">Looking through landmarks…</p>
        )}
        {landmarks.status === 'failed' && (
          <p className="flex items-baseline gap-2 px-4 py-2 text-sm text-content-secondary">
            Landmarks didn’t load. Para’s own places still show.
            <button
              type="button"
              onClick={onRetry}
              className="font-semibold text-content-primary underline"
            >
              Try again
            </button>
          </p>
        )}
        {areas?.status === 'loading' && (
          <p className="px-4 py-2 text-sm text-content-secondary">Looking through areas…</p>
        )}
        {areas?.status === 'failed' && (
          <p className="flex items-baseline gap-2 px-4 py-2 text-sm text-content-secondary">
            Areas didn’t load.
            <button
              type="button"
              onClick={areas.retry}
              className="font-semibold text-content-primary underline"
            >
              Try again
            </button>
          </p>
        )}
        {spots?.status === 'loading' && (
          <p className="px-4 py-2 text-sm text-content-secondary">Looking through {spots.name}…</p>
        )}
        {spots?.status === 'failed' && (
          <p className="flex items-baseline gap-2 px-4 py-2 text-sm text-content-secondary">
            The {spots.name} didn’t load.
            <button
              type="button"
              onClick={spots.retry}
              className="font-semibold text-content-primary underline"
            >
              Try again
            </button>
          </p>
        )}
        {osmCredit && (
          <p className="px-4 pt-1 pb-2 text-xs text-content-tertiary">
            {osmCredit}{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {osmAttribution}
            </a>
          </p>
        )}
        {listedSpots.length > 0 && spots?.credit(listedSpots)}
      </div>
    </div>
  );
}
