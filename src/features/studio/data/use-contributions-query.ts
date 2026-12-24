import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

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

type ListRead = Awaited<ReturnType<typeof fetchContributions>>;

/** Offline, a change is refused at once: by default it waits for the signal, saying nothing. */
export const FAILS_OFFLINE = 'always';

const NO_IDS: readonly string[] = [];

/**
 * The recordings the database has said are no longer available. A list read before that still holds
 * where they went, and reading it again may fail, so a no is kept here. It is for good: a consent
 * withdrawn from a ride is never given back.
 */
export function useRefusedIds(): readonly string[] {
  const { data } = useQuery<readonly string[]>({
    queryKey: contributionKeys.refused(),
    queryFn: skipToken,
    enabled: false,
    gcTime: Infinity,
  });
  return data ?? NO_IDS;
}

const refuse = (client: QueryClient, id: string) =>
  client.setQueryData<readonly string[]>(contributionKeys.refused(), (ids = NO_IDS) =>
    ids.includes(id) ? ids : [...ids, id],
  );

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
      if (!detail.isAvailable && id !== null) {
        refuse(client, id);
        void client.invalidateQueries({ queryKey: contributionKeys.lists() });
      }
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
    networkMode: FAILS_OFFLINE,
    onSuccess: (isAvailable, id) => {
      if (isAvailable) return;
      refuse(client, id);
      void client.invalidateQueries({ queryKey: contributionKeys.all });
    },
  });
}

/**
 * Deletes an upload, then forgets it: its trail is dropped, and it leaves every list at once, each
 * read again behind that.
 */
export function useDeleteContributionMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteContribution,
    networkMode: FAILS_OFFLINE,
    onSuccess: (_, id) => {
      client.setQueriesData<ListRead>(
        { queryKey: contributionKeys.lists() },
        (read) => read && { ...read, contributions: read.contributions.filter((c) => c.id !== id) },
      );
      client.removeQueries({ queryKey: contributionKeys.detail(id) });
      // The phone's count of uploads drops with it.
      void client.invalidateQueries({ queryKey: contributionKeys.phones() });
      void client.invalidateQueries({ queryKey: contributionKeys.lists() });
    },
  });
}

/** Hides an upload with a note, or shows it again; every list is read again, the trail kept. */
export function useHideContributionMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isHiding, note }: { id: string; isHiding: boolean; note: string }) =>
      isHiding ? hideContribution(id, note) : showContribution(id),
    networkMode: FAILS_OFFLINE,
    onSuccess: () => client.invalidateQueries({ queryKey: contributionKeys.lists() }),
  });
}
