import { announce, type AnnouncementFacts } from '@/features/routes/search/search-announcement';
import type { CommuterResultsState } from '@/features/routes/search/use-commuter-results';
import { useSaidOnce } from '@/features/routes/search/use-said-once';

interface SearchNoticeInputs {
  /** With nothing typed: whether the chips and Recents show, and what they have to say. */
  typing: { isShown: boolean; notice: string };
  /** "Location is off" stands under the field (useLocationOffPill). */
  isLocationOffShown: boolean;
  /** The typed results, and whether they are up: put away for a pick's card, they say nothing. */
  isListUp: boolean;
  results: Omit<AnnouncementFacts, 'isOpen' | 'isFailureSaid'> &
    Pick<CommuterResultsState, 'hasFailed' | 'outcome'>;
}

/**
 * What the search's one live region says as it changes. A failure and "Location is off" are said
 * once each, beside whatever else it says then, not again with every new count or row.
 */
export function useSearchNotice(inputs: SearchNoticeInputs): string {
  const { typing, isLocationOffShown, isListUp: isOpen, results } = inputs;
  const isOffSaid = useSaidOnce(isLocationOffShown, typing.notice);
  const beside = announce({ ...results, isOpen, isFailureSaid: false });
  const isFailureSaid = useSaidOnce(
    isOpen && results.hasFailed,
    beside,
    results.outcome === 'failed',
  );
  if (!typing.isShown) return announce({ ...results, isOpen, isFailureSaid });
  const off = isOffSaid ? 'Location is off. Search still works.' : '';
  return [off, typing.notice].filter(Boolean).join(' ');
}
