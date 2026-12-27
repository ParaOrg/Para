import { useId, useState } from 'react';

import { Switch } from '@/design-system/primitives/switch';

import { FilterMenu } from './filter-menu';
import { PERIODS, RIDES } from './filter-options';
import { FilterPillButton } from './filter-pill-button';
import { FiltersSheet } from './filters-sheet';
import { FIRST_PERIOD, type RecordingsFilters } from './use-recordings-filters';

interface RecordingsFiltersRowProps {
  filters: RecordingsFilters;
  /** How many recordings the filters leave; null while they are read, or could not be. */
  countListed: number | null;
  /** The filters open together in a sheet, not each in a menu of its own. */
  isPhone: boolean;
}

/** What the list is narrowed to (the studio's Figma, J1 and J2): its period, its ride, and Hidden. */
export function RecordingsFiltersRow({ filters, countListed, isPhone }: RecordingsFiltersRowProps) {
  const hiddenId = useId();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const { days, ride, showHidden } = filters;
  const pills = [
    { label: 'Received in', value: days, options: PERIODS, isNarrowed: days !== FIRST_PERIOD },
    { label: 'Ride', value: ride, options: RIDES, isNarrowed: ride !== 'any' },
  ] as const;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {isPhone ? (
        pills.map(({ label, value, options, isNarrowed }) => (
          <FilterPillButton
            key={label}
            label={label}
            choice={options.find((option) => option.value === value)?.label ?? ''}
            isNarrowed={isNarrowed}
            onClick={() => setIsSheetOpen(true)}
          />
        ))
      ) : (
        <>
          <FilterMenu {...pills[0]} onChange={filters.setDays} />
          <FilterMenu {...pills[1]} onChange={filters.setRide} />
        </>
      )}
      <div className="ml-auto flex items-center gap-2">
        <span id={hiddenId} className="text-sm/5 text-para-text-secondary">
          Hidden
        </span>
        <Switch
          state={showHidden ? 'on' : 'rest'}
          labelledBy={hiddenId}
          onClick={() => filters.setShowHidden(!showHidden)}
        />
      </div>
      {isPhone && isSheetOpen && (
        <FiltersSheet
          filters={filters}
          countListed={countListed}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
    </div>
  );
}
