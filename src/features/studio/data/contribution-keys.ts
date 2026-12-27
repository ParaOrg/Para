import type { ContributionPeriod } from './contributions-read';

export const contributionKeys = {
  all: ['studio-contributions'] as const,
  /** Every list, whatever its period: what a change to one upload makes stale. */
  lists: () => [...contributionKeys.all, 'list'] as const,
  list: (days: ContributionPeriod, showHidden: boolean) =>
    [...contributionKeys.all, 'list', days, showHidden] as const,
  /** Of no list, for what watches one only at times. */
  noList: () => [...contributionKeys.all, 'no-list'] as const,
  /** Every phone read: an upload deleted changes its phone's count. */
  phones: () => [...contributionKeys.all, 'phone'] as const,
  phone: (contributorId: string) => [...contributionKeys.all, 'phone', contributorId] as const,
  /** The hintos, or the flagged stops, of the recordings listed. */
  marks: (kind: 'hintos' | 'flags', ids: readonly string[]) =>
    [...contributionKeys.all, 'marks', kind, ids] as const,
  /** The recordings the database has said are withdrawn or gone. */
  unavailable: () => [...contributionKeys.all, 'unavailable'] as const,
  detail: (id: string) => [...contributionKeys.all, 'detail', id] as const,
};
