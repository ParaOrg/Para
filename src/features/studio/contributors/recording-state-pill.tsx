import { cn } from '@/shared/utils/cn';

import type { Contribution } from '../data/contributions-read';

type RecordingState = 'waiting' | 'used' | 'withdrawn';

const LOOK = {
  waiting: { words: 'Waiting', classes: 'bg-parabrand-3 text-parabrand-11' },
  used: { words: 'Used', classes: 'bg-bg-surface-secondary text-text-secondary' },
  withdrawn: { words: 'Withdrawn', classes: 'bg-bg-surface-secondary text-text-secondary' },
} satisfies Record<RecordingState, { words: string; classes: string }>;

const stateOf = (c: Contribution): RecordingState => {
  if (c.isUsed) return 'used';
  return c.consentWithdrawnAt === null ? 'waiting' : 'withdrawn';
};

interface RecordingStatePillProps {
  contribution: Contribution;
}

/**
 * Whether a recording has gone into a route or hintuan yet. A withdrawn one never used waits for
 * nothing, so it says that instead.
 */
export function RecordingStatePill({ contribution }: RecordingStatePillProps) {
  const { words, classes } = LOOK[stateOf(contribution)];
  return (
    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs/4 font-semibold', classes)}>
      {words}
    </span>
  );
}
