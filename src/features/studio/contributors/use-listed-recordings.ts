import { useMemo } from 'react';

import { rowsOf } from './contribution-tabs';
import type { RecordingsFilters } from './use-recordings-filters';
import type { Contribution } from '../data/contributions-read';
import { useContributionsQuery } from '../data/use-contributions-query';

const NONE: readonly Contribution[] = [];

/** The recordings the filters ask for: all that were read, and the rows its view and ride leave. */
export function useListedRecordings(
  { days, showHidden, tab, ride }: RecordingsFilters,
  isSignedIn: boolean,
) {
  const list = useContributionsQuery(days, showHidden, isSignedIn);
  const { standIn } = list;
  // What was read before stands while reading it again fails. Signed out, nothing of it does, nor
  // does a stand-in with nothing in it, which would say there is none of what was not read.
  const held = isSignedIn && !(standIn && list.data?.contributions.length === 0) ? list.data : null;
  const all = held?.contributions ?? NONE;
  // Memoized: the map draws the list again whenever its rows are not the same ones.
  const rows = useMemo(() => rowsOf(all, tab, ride), [all, tab, ride]);
  return { list, standIn, hasList: !!held, isCut: held?.isCut ?? false, all, rows };
}
