import { CONTRIBUTION_VEHICLES, vehicleName } from './contribution-format';
import type { RideFilter } from './contribution-tabs';
import { CONTRIBUTION_PERIODS, type ContributionPeriod } from '../data/contributions-read';

export interface FilterOption<TValue extends string | number> {
  value: TValue;
  label: string;
}

/** How far back the list goes. */
export const PERIODS: readonly FilterOption<ContributionPeriod>[] = CONTRIBUTION_PERIODS.map(
  (days) => ({ value: days, label: `Last ${days} days` }),
);

/** What the recordings listed were ridden in. */
export const RIDES: readonly FilterOption<RideFilter>[] = [
  { value: 'any', label: 'Any ride' },
  ...CONTRIBUTION_VEHICLES.map((vehicle) => ({ value: vehicle, label: vehicleName(vehicle) })),
  { value: 'not-said', label: vehicleName(null) },
];
