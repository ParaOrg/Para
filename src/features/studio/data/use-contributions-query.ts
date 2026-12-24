import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { contributionKeys } from './contribution-keys';
import {
  fetchContributionDetail,
  fetchContributions,
  type ContributionPeriod,
} from './contributions-read';
import { deleteContribution, hideContribution, showContribution } from './contributions-write';
import { fetchListedFlags } from './listed-flags-read';
import { fetchListedHintos } from './listed-hintos-read';
import { isUploadAvailable } from './upload-available';

/** Asked only when signed in: row security answers no one else, and an empty list would mislead. */
export function useContributionsQuery(
  days: ContributionPeriod,
  showHidden: boolean,
  isSignedIn: boolean,
) {
  return useQuery({
    queryKey: contributionKeys.list(days, showHidden),
    queryFn: () => fetchContributions(days, showHidden),
    enabled: isSignedIn,
  });
}

export function useContributionDetailQuery(id: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: contributionKeys.detail(id ?? ''),
    queryFn: async () => {
      const detail = await fetchContributionDetail(id ?? '');
      // The list that offered it is older than this read, and still draws its line.
      if (!detail.isAvailable)
        void client.invalidateQueries({ queryKey: contributionKeys.lists() });
      return detail;
    },
    enabled: id !== null,
  });
}

/** The hintos of the recordings listed, read once they are asked for on the map. */
export function useListedHintosQuery(ids: readonly string[], isAsked: boolean) {
  return useQuery({
    queryKey: contributionKeys.marks('hintos', ids),
    queryFn: () => fetchListedHintos(ids),
    enabled: isAsked,
  });
}

/** The stops flagged in the recordings listed, read once they are asked for on the map. */
export function useListedFlagsQuery(ids: readonly string[], isAsked: boolean) {
  return useQuery({
    queryKey: contributionKeys.marks('flags', ids),
    queryFn: () => fetchListedFlags(ids),
    enabled: isAsked,
  });
}

/**
 * Asks whether an upload may still be drawn from, at the press that would draw from it. A mutation,
 * not a query, so no cached yes is ever taken; on a no, everything read of uploads is read again.
 */
export function useUploadCheckMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: isUploadAvailable,
    // Offline, the default waits for the signal and then begins a drawing no one is asking for.
    networkMode: 'always',
    onSuccess: (isAvailable) => {
      if (!isAvailable) void client.invalidateQueries({ queryKey: contributionKeys.all });
    },
  });
}

/** Deletes an upload, then forgets it: every list it was in is read again, and its trail dropped. */
export function useDeleteContributionMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteContribution,
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: contributionKeys.detail(id) });
      // The phone's count of uploads drops with it.
      void client.invalidateQueries({ queryKey: contributionKeys.phones() });
      return client.invalidateQueries({ queryKey: contributionKeys.lists() });
    },
  });
}

/** Hides an upload with a note, or shows it again; every list is read again, the trail kept. */
export function useHideContributionMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isHiding, note }: { id: string; isHiding: boolean; note: string }) =>
      isHiding ? hideContribution(id, note) : showContribution(id),
    onSuccess: () => client.invalidateQueries({ queryKey: contributionKeys.lists() }),
  });
}
