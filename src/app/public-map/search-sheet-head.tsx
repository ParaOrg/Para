import type { MouseEvent } from 'react';

import { CommuterSearchField } from '@/features/routes/search/commuter-search-field';
import { SheetGrabber } from '@/shared/ui/sheet-grabber';

import type { SearchField } from './use-search-field';

interface SearchSheetHeadProps {
  /** The page's field and what hangs on it (useSearchField). */
  search: SearchField;
}

/**
 * The top of a phone's first card (Figma "Sheet head", 5388:2744 and 5388:2801): the grabber, the
 * search field under it and, while the field has raised the sheet, Cancel in brand purple. Drawn
 * by both first cards, the ways to explore and the routes near, joining the field to the card
 * below on one white head.
 */
export function SearchSheetHead({ search }: SearchSheetHeadProps) {
  // From the keyboard (no pointer: `detail` 0), focus goes back to the field; a tap lets it go.
  const handleCancel = (event: MouseEvent<HTMLButtonElement>) => search.cancel(event.detail === 0);
  return (
    <div className="flex flex-col rounded-t-2xl bg-bg-surface px-4 pb-3 shadow-bottom-sheet-top-shadow in-data-near-top:shadow-none">
      <SheetGrabber className="pb-2.5" />
      <div role="search" className="flex w-full items-center gap-3">
        <CommuterSearchField {...search.field} />
        {search.isRaised && (
          <button
            type="button"
            onClick={handleCancel}
            className="shrink-0 rounded-sm text-base-lower text-brand-surface outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The search a phone's first card carries (ExploreCards, NearbySheet): this head, the list's place
 * under it, shown while the search has something to show there. None on a wide map, where the
 * page's panel holds the field.
 */
export function firstCardSearch(search: SearchField) {
  if (search.isFloating) return undefined;
  const isSearching = search.combo.hasContent;
  return {
    head: <SearchSheetHead search={search} />,
    body: <div ref={search.setBodyAt} hidden={!isSearching} className="text-text-primary" />,
    isRaised: search.isRaised,
    isSearching,
  };
}
