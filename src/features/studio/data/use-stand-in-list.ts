import { skipToken, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { contributionKeys } from './contribution-keys';
import { CONTRIBUTION_PERIODS, type ContributionList } from './contributions-read';
import { narrowedTo, standInFor, type HeldList, type ListAsked } from './held-list';

/** Every list held now, with what each was asked for. */
const listsHeld = (client: QueryClient): HeldList[] =>
  CONTRIBUTION_PERIODS.flatMap((days) =>
    [true, false].flatMap((showHidden) => {
      const list = client.getQueryData<ContributionList>(contributionKeys.list(days, showHidden));
      return list ? [{ asked: { days, showHidden }, list }] : [];
    }),
  );

/** A list that stands in for another, and what it was itself asked for. */
export interface StandIn {
  list: ContributionList;
  asked: ListAsked;
}

/**
 * The list that stands in for `asked` while that was never read; null when none is held, or none is
 * needed. Watched like any other, so that a change reaches it and it is not let go of, and never
 * read from here.
 */
export function useStandInList(asked: ListAsked, isNeeded: boolean): StandIn | null {
  const client = useQueryClient();
  const { days } = asked;
  const from = isNeeded ? standInFor(listsHeld(client), asked) : null;
  const heldDays = from?.days ?? days;
  const { data } = useQuery({
    queryKey: from ? contributionKeys.list(from.days, from.showHidden) : contributionKeys.noList(),
    queryFn: skipToken,
    enabled: false,
    select: useCallback(
      (list: ContributionList) => narrowedTo(list, heldDays, days),
      [heldDays, days],
    ),
  });
  if (!from || !data) return null;
  return { list: data, asked: { ...from, days: heldDays < days ? heldDays : days } };
}
