import { announce, type AnnouncementFacts } from '@/features/routes/search/search-announcement';
import { useSaidOnce } from '@/features/routes/search/use-said-once';

interface SearchNoticeInputs {
  /** With nothing typed: whether the chips and Recents show, and what they have to say. */
  typing: { isShown: boolean; notice: string };
  /** "Location is off" stands under the field (useLocationOffPill). */
  isLocationOffShown: boolean;
  /** The typed results have a file that failed, on show (searchOutcome). */
  hasFailed: boolean;
  /** The typed results, or the routes near a landmark picked. */
  results: Omit<AnnouncementFacts, 'isFailureSaid'>;
}

/**
 * What the search's one live region says as it changes. A failure and "Location is off" are said
 * once each, beside whatever else it says then, not again with every new count or row.
 */
export function useSearchNotice(inputs: SearchNoticeInputs): string {
  const { typing, isLocationOffShown, hasFailed, results } = inputs;
  const isOffSaid = useSaidOnce(isLocationOffShown, typing.notice);
  const isFailureSaid = useSaidOnce(hasFailed, announce({ ...results, isFailureSaid: false }));
  if (!typing.isShown) return announce({ ...results, isFailureSaid });
  const off = isOffSaid ? 'Location is off. Search still works.' : '';
  return [off, typing.notice].filter(Boolean).join(' ');
}
