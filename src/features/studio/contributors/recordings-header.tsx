import type { ReactNode } from 'react';

import type { ContributionTab } from './contribution-tabs';
import { RecordingsFiltersRow } from './recordings-filters-row';
import { RecordingsTabs } from './recordings-tabs';
import type { RecordingsFilters } from './use-recordings-filters';

interface RecordingsHeaderProps {
  headingId: string;
  filters: RecordingsFilters;
  counts: Record<ContributionTab, number> | null;
  countListed: number | null;
  isPhone: boolean;
  /** Under the name, when the list could not be read again. */
  notice: ReactNode;
}

/** The list's top (the studio's Figma, J1): its name, its three views, and what they are narrowed to. */
export function RecordingsHeader({
  headingId,
  filters,
  counts,
  countListed,
  isPhone,
  notice,
}: RecordingsHeaderProps) {
  return (
    <header className="flex shrink-0 flex-col gap-4 px-4 pb-3 sm:pt-4 lg:gap-6 lg:px-5 lg:pt-5">
      <h2
        id={headingId}
        tabIndex={-1}
        className="text-xl/7 font-bold text-para-text-primary outline-none max-sm:-mt-0.5"
      >
        Recordings
      </h2>
      {notice}
      <RecordingsTabs tab={filters.tab} counts={counts} onChange={filters.setTab} />
      <RecordingsFiltersRow filters={filters} countListed={countListed} isPhone={isPhone} />
    </header>
  );
}
