import { useQuery } from '@tanstack/react-query';

import { lineOf } from './live';
import { reviewKeys } from './review-keys';

/**
 * A direction's line as it is published now, for the map to show beside a draft that began before
 * it. Never kept: what was published is asked about because it changed.
 */
export function usePublishedLineQuery(directionId: string) {
  return useQuery({
    queryKey: reviewKeys.publishedLineOf(directionId),
    queryFn: () => lineOf(directionId),
    staleTime: 0,
    gcTime: 0,
  });
}
