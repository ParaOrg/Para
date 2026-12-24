import { vehicleName } from './contribution-format';
import type { ContributionTab, RideFilter } from './contribution-tabs';
import type { RecordingsFilters } from './use-recordings-filters';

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

interface EmptyWords {
  title: string;
  detail: string;
  action?: { label: string; onAction: () => void };
}

/**
 * What an empty list says, and the way out of it: a longer period where there is nothing at all,
 * or the filter that hides what there is.
 */
export function emptyWords(filters: RecordingsFilters, countRead: number): EmptyWords {
  const { days, ride, tab } = filters;
  if (countRead === 0) {
    return {
      title: `No recordings in the last ${days} days`,
      detail: 'Only editors see them, and only after the phone has sent them.',
      ...(days < LONGEST_PERIOD && {
        action: {
          label: `Show the last ${LONGEST_PERIOD} days`,
          onAction: () => filters.setDays(LONGEST_PERIOD),
        },
      }),
    };
  }
  if (ride !== 'any') {
    return {
      title: noneOf(ride, tab),
      detail: 'The ride filter hides the rest.',
      action: { label: 'Show any ride', onAction: () => filters.setRide('any') },
    };
  }
  return {
    title: NONE_IN[tab],
    detail:
      tab === 'used'
        ? `No recording of the last ${days} days is in a route or hintuan.`
        : `Every recording of the last ${days} days has been used.`,
    action: { label: 'Show all', onAction: () => filters.setTab('all') },
  };
}
