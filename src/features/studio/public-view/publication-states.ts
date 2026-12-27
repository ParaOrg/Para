import type { PublishedNowState } from './published-now';
import type { WaitingListState } from './waiting-list';
import { PublishedMapError } from '../data/published-index';
import type { usePublicationQuery } from '../data/use-review-query';

type PublicationQuery = ReturnType<typeof usePublicationQuery>;

/** What the first panel has to show, from the one read behind both. */
export function nowState({ data, isPending, error }: PublicationQuery): PublishedNowState {
  if (isPending) return { status: 'loading' };
  if (error instanceof PublishedMapError) return { status: 'failed' };
  return error || !data ? { status: 'unknown' } : { status: 'ready', publication: data };
}

/** And the waiting list. */
export function waitingState({
  data,
  isPending,
  isError,
  refetch,
}: PublicationQuery): WaitingListState {
  if (isPending) return { status: 'loading' };
  if (isError || !data) return { status: 'error', onRetry: () => void refetch() };
  return { status: 'ready', publishedAt: data.publishedAt, subjects: data.waiting };
}
