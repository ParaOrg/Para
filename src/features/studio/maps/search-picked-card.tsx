import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import { cn } from '@/shared/utils/cn';

import { CrossButton } from './cross-button';
import { SearchNotice } from './search-notice';
import { SearchTile, tileOf } from './search-tile';
import { SheetHandle } from '../common/card-title';

/** Where the card stands on a phone: a sheet at the map's foot, or clear of what stands there. */
export type PickedCardPlace = 'foot' | 'top';

const PHONE_PLACE: Record<PickedCardPlace, string> = {
  foot: 'max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:rounded-t-3xl max-sm:px-4 max-sm:pt-2 max-sm:pb-[max(1.5rem,var(--map-safe-bottom,env(safe-area-inset-bottom)))] max-sm:transition-[translate] max-sm:duration-gentle max-sm:ease-enter max-sm:motion-reduce:transition-none max-sm:starting:translate-y-full',
  top: 'max-sm:top-3 max-sm:right-19 max-sm:left-3 max-sm:rounded-2xl max-sm:p-2',
};

interface SearchPickedCardProps {
  facts: SearchRowFacts;
  phonePlace: PickedCardPlace;
  /** What did not load of it: a city's boundary. */
  problem?: { text: string; onRetry: () => void };
  /** ✕, and Escape on it: the search is over. */
  onClose: () => void;
}

/**
 * What a picked result with no card of its own is (Figma 65:1514, 65:1614): its tile, its name and
 * its kind, with a ✕ that ends the search. Under New and Drafts; where they step aside, for a
 * drawing or a panel, right of what stands at the map's left. On a phone a sheet at the foot. The
 * name and kind are a status, as they say where the camera went.
 */
export function SearchPickedCard({ facts, phonePlace, problem, onClose }: SearchPickedCardProps) {
  const isAtFoot = phonePlace === 'foot';
  return (
    <div
      data-testid="search-picked"
      // New and Drafts give the phone's foot to it (StartHere).
      data-map-foot-card={isAtFoot || undefined}
      className={cn(
        'pointer-events-auto absolute z-[4] flex flex-col bg-para-surface-raised font-sn-pro shadow-large',
        PHONE_PLACE[phonePlace],
        'sm:top-4 sm:left-104 sm:w-90 sm:max-w-[calc(100%-30.75rem)] sm:rounded-2xl sm:p-2',
        'sm:group-has-data-start-here/map:not-group-has-data-start-picker/map:top-16 sm:group-has-data-start-here/map:not-group-has-data-start-picker/map:left-3 lg:group-has-data-start-here/map:not-group-has-data-start-picker/map:top-18 lg:group-has-data-start-here/map:not-group-has-data-start-picker/map:left-4',
      )}
    >
      {isAtFoot && (
        <div className="mb-4 sm:hidden">
          <SheetHandle />
        </div>
      )}
      <div className={cn('flex items-center gap-1', !isAtFoot && 'max-sm:gap-0')}>
        <div
          className={cn(
            'flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2 py-1.5',
            isAtFoot && 'max-sm:px-0',
          )}
        >
          <SearchTile kind={tileOf(facts)} />
          <p role="status" className="flex min-w-0 flex-1 flex-col">
            <span className="text-base/6 font-medium wrap-anywhere text-para-text-primary">
              {facts.label}
            </span>{' '}
            <span className="text-sm/5 wrap-anywhere text-para-text-secondary">{facts.detail}</span>
          </p>
        </div>
        <CrossButton label="Close search result" isLargeOnTouch onClick={onClose} />
      </div>
      {problem && (
        <div className="pt-1">
          <SearchNotice text={problem.text} onRetry={problem.onRetry} />
        </div>
      )}
    </div>
  );
}
