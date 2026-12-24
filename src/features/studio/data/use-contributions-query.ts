import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useCallback } from 'react';

import { contributionKeys } from './contribution-keys';
import {
  fetchContributionDetail,
  fetchContributions,
  type Contribution,
  type ContributionDetail,
  type ContributionList,
  type ContributionPeriod,
} from './contributions-read';
import { fetchListedFlags } from './listed-flags-read';
import { fetchListedHintos } from './listed-hintos-read';
import {
  hear,
  missingFrom,
  NOTHING_REMEMBERED,
  type Remembered,
  type Unavailable,
} from './unavailable-recordings';
import { isUploadAvailable } from './upload-available';

/*
 * The recordings as the studio may show them. What is read goes through `hear`, and what is given
 * goes through what that keeps (unavailable-recordings.ts), so nothing here gives a recording's
 * place once any read has said it is withdrawn or gone.
 */

/** Offline, a change is refused at once: by default it waits for the signal, saying nothing. */
export const FAILS_OFFLINE = 'always';

function useUnavailable(): Unavailable {
  const { data } = useQuery({
    queryKey: contributionKeys.unavailable(),
    queryFn: skipToken,
    select: ({ noes }: Remembered) => noes,
    enabled: false,
    gcTime: Infinity,
  });
  return data ?? NOTHING_REMEMBERED.noes;
}

/** The list as it stands now, whenever it was read. */
export const listNow = (
  list: ContributionList,
  unavailable: Unavailable,
  showHidden: boolean,
): ContributionList => ({
  ...list,
  contributions: list.contributions.flatMap((c): Contribution[] => {
    const kept = unavailable[c.id];
    if (kept?.how === 'gone' || (c.hiddenAt !== null && !showHidden)) return [];
    return [kept ? { ...c, isAvailable: false, line: null, box: null } : c];
  }),
});

const listedSoFar = (client: QueryClient): Contribution[] =>
  client
    .getQueriesData<ContributionList>({ queryKey: contributionKeys.lists() })
    .flatMap(([, list]) => list?.contributions ?? []);

/** Asked only when signed in: row security answers no one else, and an empty list would mislead. */
export function useContributionsQuery(
  days: ContributionPeriod,
  showHidden: boolean,
  isSignedIn: boolean,
) {
  const client = useQueryClient();
  const unavailable = useUnavailable();
  return useQuery({
    queryKey: contributionKeys.list(days, showHidden),
    queryFn: () => {
      const known = listedSoFar(client);
      return hear(client, async (tell) => {
        const list = await fetchContributions(days, showHidden, tell);
        tell({ missing: missingFrom(list, known, showHidden) });
        return list;
      });
    },
    enabled: isSignedIn,
    select: useCallback(
      (list: ContributionList) => listNow(list, unavailable, showHidden),
      [unavailable, showHidden],
    ),
  });
}

/** One recording read whole; null once its contributor withdrew their consent, or it is deleted. */
export function useContributionDetailQuery(id: string | null) {
  const client = useQueryClient();
  const isUnavailable = (id ?? '') in useUnavailable();
  return useQuery({
    queryKey: contributionKeys.detail(id ?? ''),
    queryFn: () => hear(client, (tell) => fetchContributionDetail(id ?? '', tell)),
    enabled: id !== null,
    select: useCallback(
      (detail: ContributionDetail | null) => (isUnavailable ? null : detail),
      [isUnavailable],
    ),
  });
}

const useStillAvailable = () => {
  const unavailable = useUnavailable();
  return useCallback(
    <T extends { contributionId: string }>(marks: T[]) =>
      marks.filter((mark) => !(mark.contributionId in unavailable)),
    [unavailable],
  );
};

/** The hintos of the recordings listed, read once they are asked for on the map. */
export function useListedHintosQuery(ids: readonly string[], isAsked: boolean) {
  const client = useQueryClient();
  return useQuery({
    queryKey: contributionKeys.marks('hintos', ids),
    queryFn: () => hear(client, (tell) => fetchListedHintos(ids, tell)),
    enabled: isAsked,
    select: useStillAvailable(),
  });
}

/** The stops flagged in the recordings listed, read once they are asked for on the map. */
export function useListedFlagsQuery(ids: readonly string[], isAsked: boolean) {
  const client = useQueryClient();
  return useQuery({
    queryKey: contributionKeys.marks('flags', ids),
    queryFn: () => hear(client, (tell) => fetchListedFlags(ids, tell)),
    enabled: isAsked,
    select: useStillAvailable(),
  });
}

/** Asks whether an upload may still be drawn from: each time, so no earlier yes is ever taken. */
export function useUploadCheck(): (id: string) => Promise<boolean> {
  const client = useQueryClient();
  return useCallback((id) => hear(client, (tell) => isUploadAvailable(id, tell)), [client]);
}

/** The same at a press, which waits for its answer. */
export function useUploadCheckMutation() {
  return useMutation({ mutationFn: useUploadCheck(), networkMode: FAILS_OFFLINE });
}
