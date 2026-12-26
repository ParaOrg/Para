import { cn } from '@/shared/utils/cn';

import { CONTRIBUTION_TABS, type ContributionTab } from './contribution-tabs';
import { TAB, TAB_WORDS } from '../panels/tab-look';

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
    <div role="group" aria-label="Show" className="flex gap-1 border-b border-para-border-subtle">
      {CONTRIBUTION_TABS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === tab}
          onClick={() => onChange(option)}
          className={cn('-mb-px', TAB_WORDS, TAB[option === tab ? 'selected' : 'rest'])}
        >
          {LABEL[option]}
          {counts && (
            <span className="ml-1.5 text-sm/5 font-medium text-para-text-secondary">
              {' '}
              {counts[option]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
