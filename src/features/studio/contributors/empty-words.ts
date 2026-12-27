import { vehicleName } from './contribution-format';
import type { ContributionTab, RideFilter } from './contribution-tabs';
import type { RecordingsFilters } from './use-recordings-filters';
import {
  CONTRIBUTION_LIMIT,
  CONTRIBUTION_PERIODS,
  type ContributionPeriod,
} from '../data/contributions-read';

const SHORTEST_PERIOD = Math.min(...CONTRIBUTION_PERIODS);
const LONGEST_PERIOD = 90;

const NONE_IN: Record<ContributionTab, string> = {
  waiting: 'Nothing waiting',
  used: 'Nothing used yet',
  all: 'No recordings',
};

/** "No Bus recordings", and which view was looked in. */
const noneOf = (ride: RideFilter, tab: ContributionTab): string => {
  const kind =
    ride === 'not-said' ? 'No recordings with no ride said' : `No ${vehicleName(ride)} recordings`;
  return tab === 'all' ? kind : `${kind} ${tab === 'used' ? 'used' : 'waiting'}`;
};

const seeTheRest = (days: ContributionPeriod): string =>
  days > SHORTEST_PERIOD ? ' Choose a shorter period to see the rest.' : '';

/** What the list says over its rows where the period held more than are read of it. */
export const cutWords = (days: ContributionPeriod): string =>
  `The newest ${CONTRIBUTION_LIMIT} recordings of the last ${days} days.${seeTheRest(days)}`;

/** The same where there is no row under it. */
const onlyNewest = (days: ContributionPeriod): string =>
  `Only the newest ${CONTRIBUTION_LIMIT} recordings of the last ${days} days are read.${seeTheRest(days)}`;

interface EmptyWords {
  title: string;
  detail: string;
  action?: { label: string; onPress: () => void };
}

/**
 * What an empty list says, and the way out of it: a longer period where there is nothing at all,
 * or the filter that hides what there is. Of a period cut at the newest, it speaks for those alone.
 */
export function emptyWords(
  filters: RecordingsFilters,
  countRead: number,
  isCut: boolean,
): EmptyWords {
  const { days, ride, tab } = filters;
  if (countRead === 0) {
    return {
      title: `No recordings in the last ${days} days`,
      detail: 'Only editors see them, and only after the phone has sent them.',
      ...(days < LONGEST_PERIOD && {
        action: {
          label: `Show the last ${LONGEST_PERIOD} days`,
          onPress: () => filters.setDays(LONGEST_PERIOD),
        },
      }),
    };
  }
  const ofWhich = isCut ? ` in the newest ${CONTRIBUTION_LIMIT}` : '';
  if (ride !== 'any') {
    const why = 'The ride filter hides the rest.';
    return {
      title: noneOf(ride, tab) + ofWhich,
      detail: isCut ? `${why} ${onlyNewest(days)}` : why,
      action: { label: 'Show any ride', onPress: () => filters.setRide('any') },
    };
  }
  const why =
    tab === 'used'
      ? `No recording of the last ${days} days is in a route or hintuan.`
      : `Every recording of the last ${days} days has been used or withdrawn.`;
  return {
    title: NONE_IN[tab] + ofWhich,
    detail: isCut ? onlyNewest(days) : why,
    // Nothing used says what is still to come: there is nothing to do about it here.
    ...(tab !== 'used' && {
      action: { label: 'Show all', onPress: () => filters.setTab('all') },
    }),
  };
}
