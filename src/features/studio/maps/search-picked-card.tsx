import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import { SearchTypeIcon } from '@/features/routes/search/search-type-icon';

interface SearchPickedCardProps {
  facts: SearchRowFacts;
}

/**
 * Under the field once a result with no card of its own is picked (the proposal's
 * SearchResultCard, 5114:2876): what the camera went to, its kind and where. A status, as it
 * says where the camera went rather than offering anything to do.
 */
export function SearchPickedCard({ facts }: SearchPickedCardProps) {
  return (
    <div
      role="status"
      className="flex w-full items-center gap-3 rounded-xl bg-bg-surface px-4 py-3 shadow-large"
    >
      <SearchTypeIcon kind={facts.icon} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base/6 font-semibold text-text-primary">{facts.label}</span>
        <span className="truncate text-sm/5 text-text-secondary">{facts.detail}</span>
      </span>
    </div>
  );
}
