import { duration, kilometres, vehicleName } from './contribution-format';
import type { ContributionTab } from './contribution-tabs';
import { counted } from '../common/small-words';
import type { Contribution } from '../data/contributions-read';

interface RecordingsNow {
  isSignedIn: boolean;
  tab: ContributionTab;
  /** Null until they are read. */
  counts: Record<ContributionTab, number> | null;
  hasFailed: boolean;
}

/** Under "Recordings" while its sheet is small: "5 waiting", or why there is no count. */
export function recordingsLine({ isSignedIn, tab, counts, hasFailed }: RecordingsNow): string {
  if (!isSignedIn) return 'Sign in as an editor to see them';
  if (counts) return tab === 'all' ? counted(counts.all, 'recording') : `${counts[tab]} ${tab}`;
  return hasFailed ? 'The recordings could not be read' : 'Reading the recordings…';
}

/** Under a recording's name: "Jeep · 3.1 km · 29 min". */
export const recordingLine = (
  c: Pick<Contribution, 'vehicle' | 'distanceM' | 'startedAt' | 'endedAt'>,
): string =>
  [vehicleName(c.vehicle), kilometres(c.distanceM), duration(c.endedAt - c.startedAt)].join(' · ');
