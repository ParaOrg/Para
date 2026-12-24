import type { ContributionVehicle } from './contribution-format';
import type { Contribution } from '../data/contributions-read';

/** The list's three views, in order; it opens on the first. */
export const CONTRIBUTION_TABS = ['waiting', 'used', 'all'] as const;
export type ContributionTab = (typeof CONTRIBUTION_TABS)[number];

/** The rides the list may be narrowed to: every one, one kind, or those with none said. */
export type RideFilter = 'any' | 'not-said' | ContributionVehicle;

const isOfRide = (c: Contribution, ride: RideFilter): boolean => {
  if (ride === 'any') return true;
  if (ride === 'not-said') return c.vehicle === null || c.vehicle === '';
  return c.vehicle === ride;
};

/** A withdrawn recording never used waits for nothing, so only All has it. */
const IS_IN: Record<ContributionTab, (c: Contribution) => boolean> = {
  waiting: (c) => !c.isUsed && c.consentWithdrawnAt === null,
  used: (c) => c.isUsed,
  all: () => true,
};

/**
 * The recordings read, with no line or place on the map for those the database has since said are no
 * longer available: the list still holding them may be older than that, or fail to be read again.
 */
export const withoutPlacesOf = (
  contributions: readonly Contribution[],
  refused: readonly string[],
): readonly Contribution[] =>
  refused.length === 0
    ? contributions
    : contributions.map((c) => (refused.includes(c.id) ? { ...c, line: null, box: null } : c));

/** The rows of a view, in the list's order. */
export const rowsOf = (
  contributions: readonly Contribution[],
  tab: ContributionTab,
  ride: RideFilter,
): Contribution[] => contributions.filter((c) => isOfRide(c, ride) && IS_IN[tab](c));

/** How many rows each view holds, of the period read and the ride chosen: never of more. */
export const tabCounts = (
  contributions: readonly Contribution[],
  ride: RideFilter,
): Record<ContributionTab, number> => ({
  waiting: rowsOf(contributions, 'waiting', ride).length,
  used: rowsOf(contributions, 'used', ride).length,
  all: rowsOf(contributions, 'all', ride).length,
});
