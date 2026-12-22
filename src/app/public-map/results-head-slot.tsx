import type { SearchField } from './use-search-field';

interface ResultsHeadSlotProps {
  /** The page's field and what hangs on it (useSearchField). */
  search: SearchField;
}

/**
 * Where "‹ Results" goes, over the cards of a route picked in search: drawn there by the search
 * itself (ResultsSheetHead), so the opening page carries only this place for it.
 */
export function ResultsHeadSlot({ search }: ResultsHeadSlotProps) {
  const { setHeadAt } = search;
  return <div ref={setHeadAt} />;
}
