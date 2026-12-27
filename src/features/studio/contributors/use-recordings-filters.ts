import { useState } from 'react';

import type { ContributionTab, RideFilter } from './contribution-tabs';
import type { ContributionPeriod } from '../data/contributions-read';

/** How far back the list goes at first. */
export const FIRST_PERIOD: ContributionPeriod = 30;

/** What the list is narrowed to. It opens on what no route or hintuan has been drawn from yet. */
export function useRecordingsFilters() {
  const [tab, setTab] = useState<ContributionTab>('waiting');
  const [ride, setRide] = useState<RideFilter>('any');
  const [days, setDays] = useState<ContributionPeriod>(FIRST_PERIOD);
  const [showHidden, setShowHidden] = useState(false);
  return { tab, setTab, ride, setRide, days, setDays, showHidden, setShowHidden };
}

export type RecordingsFilters = ReturnType<typeof useRecordingsFilters>;
