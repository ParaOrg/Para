import { useMutation, useQueryClient } from '@tanstack/react-query';

import { NoAnswerError } from './answer-limit';
import { contributionKeys } from './contribution-keys';
import type { ContributionList } from './contributions-read';
import {
  deleteContribution,
  hideContribution,
  noteAsKept,
  showContribution,
} from './contributions-write';
import { forgetRecording } from './unavailable-recordings';
import { FAILS_OFFLINE } from './use-contributions-query';

/*
 * Each change shows at once in what was read before it, and the lists are read again behind that:
 * nobody waits for the reading, which may be slow or fail. One never answered may have been made,
 * so then too they are read again.
 */

/** Reads every list again, waiting for none. */
const useListsAgain = () => {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: contributionKeys.lists() });
};

/** Deletes an upload: it leaves every list at once. */
export function useDeleteContributionMutation() {
  const client = useQueryClient();
  const readListsAgain = useListsAgain();
  return useMutation({
    mutationFn: deleteContribution,
    networkMode: FAILS_OFFLINE,
    onSuccess: (_, id) => {
      forgetRecording(client, id);
      client.removeQueries({ queryKey: contributionKeys.detail(id) });
      // The phone's count of uploads drops with it.
      void client.invalidateQueries({ queryKey: contributionKeys.phones() });
      readListsAgain();
    },
    onError: (error) => {
      if (error instanceof NoAnswerError) readListsAgain();
    },
  });
}

interface HideChange {
  id: string;
  isHiding: boolean;
  note: string;
}

/** Hides an upload with a note, or shows it again. */
export function useHideContributionMutation() {
  const client = useQueryClient();
  const readListsAgain = useListsAgain();
  return useMutation({
    mutationFn: ({ id, isHiding, note }: HideChange) =>
      isHiding ? hideContribution(id, note) : showContribution(id),
    networkMode: FAILS_OFFLINE,
    onSuccess: (_, { id, isHiding, note }) => {
      const change = isHiding
        ? { hiddenAt: Date.now(), hiddenNote: noteAsKept(note) }
        : { hiddenAt: null, hiddenNote: '' };
      client.setQueriesData<ContributionList>(
        { queryKey: contributionKeys.lists() },
        (list) =>
          list && {
            ...list,
            contributions: list.contributions.map((c) => (c.id === id ? { ...c, ...change } : c)),
          },
      );
      readListsAgain();
    },
    onError: (error) => {
      if (error instanceof NoAnswerError) readListsAgain();
    },
  });
}
