import { cn } from '@/shared/utils/cn';

import { CONTRIBUTION_TABS, type ContributionTab } from './contribution-tabs';
import { SEGMENTS, segmentClasses } from '../panels/segment-look';

const LABEL: Record<ContributionTab, string> = { waiting: 'Waiting', used: 'Used', all: 'All' };

interface RecordingsTabsProps {
  tab: ContributionTab;
  /** How many each holds; null while they are read, or could not be. */
  counts: Record<ContributionTab, number> | null;
  onChange: (tab: ContributionTab) => void;
}

/** Waiting, Used and All, each with how many it holds under the filters below it. */
export function RecordingsTabs({ tab, counts, onChange }: RecordingsTabsProps) {
  return (
    <div role="group" aria-label="Show" className={cn(SEGMENTS, 'w-full')}>
      {CONTRIBUTION_TABS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === tab}
          onClick={() => onChange(option)}
          className={cn('flex-1 px-2', segmentClasses(option === tab))}
        >
          {LABEL[option]}
          {counts && ` ${counts[option]}`}
        </button>
      ))}
    </div>
  );
}
