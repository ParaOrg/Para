import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { contributionKeys } from './contribution-keys';
import { blockContributor, unblockContributor } from './contributions-write';
import { fetchContributor } from './contributor-read';
import { FAILS_OFFLINE } from './use-contributions-query';

/** The phone a recording came from; nothing is read for one no longer linked to its phone. */
export function useContributorQuery(contributorId: string | null) {
  return useQuery({
    queryKey: contributionKeys.phone(contributorId ?? ''),
    queryFn: () => fetchContributor(contributorId ?? ''),
    enabled: contributorId !== null,
  });
}

/** Blocks a phone with a note, or unblocks it; that phone is read again. */
export function useBlockContributorMutation(contributorId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ isBlocking, note }: { isBlocking: boolean; note: string }) =>
      isBlocking ? blockContributor(contributorId, note) : unblockContributor(contributorId),
    networkMode: FAILS_OFFLINE,
    onSuccess: () => client.invalidateQueries({ queryKey: contributionKeys.phone(contributorId) }),
  });
}
