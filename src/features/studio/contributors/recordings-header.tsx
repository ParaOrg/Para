import { useId } from 'react';

import { Switch } from '@/design-system/primitives/switch';

import { CONTRIBUTION_VEHICLES, vehicleName } from './contribution-format';
import type { ContributionTab, RideFilter } from './contribution-tabs';
import { FilterPill, type FilterOption } from './filter-pill';
import { RecordingsTabs } from './recordings-tabs';
import type { RecordingsFilters } from './use-recordings-filters';
import { CONTRIBUTION_PERIODS } from '../data/contributions-read';

const PERIODS = CONTRIBUTION_PERIODS.map((days) => ({ value: days, label: `Last ${days} days` }));
const RIDES: readonly FilterOption<RideFilter>[] = [
  { value: 'any', label: 'Any ride' },
  ...CONTRIBUTION_VEHICLES.map((vehicle) => ({ value: vehicle, label: vehicleName(vehicle) })),
  { value: 'not-said', label: vehicleName(null) },
];

interface RecordingsHeaderProps {
  headingId: string;
  filters: RecordingsFilters;
  counts: Record<ContributionTab, number> | null;
}

/** The list's top (5455:8343): its name, its three views, and what they are narrowed to. */
export function RecordingsHeader({ headingId, filters, counts }: RecordingsHeaderProps) {
  const hiddenId = useId();
  return (
    <header className="flex shrink-0 flex-col gap-3 border-b border-border-primary px-4 pt-4 pb-3">
      <h2
        id={headingId}
        tabIndex={-1}
        className="text-xl/7 font-bold text-text-primary outline-none"
      >
        Recordings
      </h2>
      <RecordingsTabs tab={filters.tab} counts={counts} onChange={filters.setTab} />
      <div className="flex flex-wrap items-center gap-2">
        <FilterPill
          label="Received in"
          value={filters.days}
          options={PERIODS}
          onChange={filters.setDays}
        />
        <FilterPill label="Ride" value={filters.ride} options={RIDES} onChange={filters.setRide} />
        <div className="ml-auto flex items-center gap-2">
          <span id={hiddenId} className="text-sm/5 text-text-secondary">
            Hidden
          </span>
          <Switch
            state={filters.showHidden ? 'on' : 'rest'}
            labelledBy={hiddenId}
            onClick={() => filters.setShowHidden(!filters.showHidden)}
          />
        </div>
      </div>
    </header>
  );
}
