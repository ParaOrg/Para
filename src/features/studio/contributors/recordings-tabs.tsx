import { cn } from '@/shared/utils/cn';

import { CONTRIBUTION_TABS, type ContributionTab } from './contribution-tabs';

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
    <div
      role="group"
      aria-label="Show"
      className="flex w-full rounded-full border border-stroke-tertiary p-px"
    >
      {CONTRIBUTION_TABS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === tab}
          onClick={() => onChange(option)}
          className={cn(
            'flex-1 rounded-full px-2 py-1.5 text-center text-sm/5',
            option === tab
              ? 'bg-parabrand-3 font-semibold text-parabrand-11'
              : 'font-medium text-text-secondary',
          )}
        >
          {LABEL[option]}
          {counts && ` ${counts[option]}`}
        </button>
      ))}
    </div>
  );
}
