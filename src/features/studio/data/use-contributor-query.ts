import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { NoAnswerError } from './answer-limit';
import { contributionKeys } from './contribution-keys';
import { blockContributor, noteAsKept, unblockContributor } from './contributions-write';
import { fetchContributor, type ContributorInfo } from './contributor-read';
import { FAILS_OFFLINE } from './use-contributions-query';

/** The phone a recording came from; nothing is read for one no longer linked to its phone. */
export function useContributorQuery(contributorId: string | null) {
  return useQuery({
    queryKey: contributionKeys.phone(contributorId ?? ''),
    queryFn: () => fetchContributor(contributorId ?? ''),
    enabled: contributorId !== null,
  });
}

/** Blocks a phone with a note, or unblocks it: shown at once, the phone read again behind that. */
export function useBlockContributorMutation(contributorId: string) {
  const client = useQueryClient();
  const queryKey = contributionKeys.phone(contributorId);
  const readAgain = () => void client.invalidateQueries({ queryKey });
  return useMutation({
    mutationFn: ({ isBlocking, note }: { isBlocking: boolean; note: string }) =>
      isBlocking ? blockContributor(contributorId, note) : unblockContributor(contributorId),
    networkMode: FAILS_OFFLINE,
    onSuccess: (_, { isBlocking, note }) => {
      const change = isBlocking
        ? { blockedAt: Date.now(), blockNote: noteAsKept(note) }
        : { blockedAt: null, blockNote: '' };
      client.setQueryData<ContributorInfo>(queryKey, (info) => info && { ...info, ...change });
      readAgain();
    },
    onError: (error) => {
      if (error instanceof NoAnswerError) readAgain();
    },
  });
}
