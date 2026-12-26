import type { ContributionList, ContributionPeriod } from './contributions-read';

const DAY_MS = 86_400_000;

/** What a list was asked for. */
export interface ListAsked {
  days: ContributionPeriod;
  showHidden: boolean;
}

export interface HeldList {
  asked: ListAsked;
  list: ContributionList;
}

/**
 * The list that stands in for one never read: of those held, the one that covers the most of the
 * period asked for, then one with the hidden ones in it if they were asked for too.
 */
export function standInFor(held: readonly HeldList[], { days, showHidden }: ListAsked) {
  const covered = (one: HeldList) => Math.min(one.asked.days, days);
  const isAlike = (one: HeldList) => Number(one.asked.showHidden === showHidden);
  return (
    [...held].sort((a, b) => covered(b) - covered(a) || isAlike(b) - isAlike(a)).at(0)?.asked ??
    null
  );
}

/** What a list held for a longer period says of a shorter one. */
export function narrowedTo(
  list: ContributionList,
  heldDays: ContributionPeriod,
  days: ContributionPeriod,
): ContributionList {
  if (heldDays <= days) return list;
  const since = list.since + (heldDays - days) * DAY_MS;
  const contributions = list.contributions.filter((c) => c.receivedAt >= since);
  // Cut at the newest, it holds the shorter period whole once it reaches back beyond it.
  const isCut = list.isCut && contributions.length === list.contributions.length;
  return { contributions, since, isCut };
}
