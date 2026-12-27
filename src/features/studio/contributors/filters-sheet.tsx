import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { Switch } from '@/design-system/primitives/switch';

import { FilterChips } from './filter-chips';
import { PERIODS, RIDES } from './filter-options';
import type { RecordingsFilters } from './use-recordings-filters';
import { CardTitle } from '../common/card-title';
import { StudioDialog } from '../common/studio-dialog';

interface FiltersSheetProps {
  filters: RecordingsFilters;
  /** How many recordings the filters leave; null while they are read, or could not be. */
  countListed: number | null;
  onClose: () => void;
}

const showWords = (count: number | null): string => {
  if (count === null) return 'Show the recordings';
  return `Show ${count} ${count === 1 ? 'recording' : 'recordings'}`;
};

/** Every filter of the list at once, on a phone (the studio's Figma, J2). The list follows each choice. */
export function FiltersSheet({ filters, countListed, onClose }: FiltersSheetProps) {
  const titleId = useId();
  const hiddenId = useId();
  return (
    <StudioDialog labelledBy={titleId} onDismiss={onClose}>
      <div className="flex flex-col gap-4">
        <CardTitle id={titleId} title="Filters" onClose={onClose} />
        <FilterChips
          title="Period"
          options={PERIODS}
          value={filters.days}
          onChange={filters.setDays}
        />
        <FilterChips title="Ride" options={RIDES} value={filters.ride} onChange={filters.setRide} />
        <div className="flex items-center gap-3">
          <span id={hiddenId} className="flex-1 text-base/6 font-medium">
            Show hidden ones
          </span>
          <Switch
            state={filters.showHidden ? 'on' : 'rest'}
            labelledBy={hiddenId}
            onClick={() => filters.setShowHidden(!filters.showHidden)}
          />
        </div>
        <Button variant="primary" label={showWords(countListed)} onClick={onClose} />
      </div>
    </StudioDialog>
  );
}
