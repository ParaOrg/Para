import { cn } from '@/shared/utils/cn';

import { statusClasses, type StatusTone } from '../common/status-look';
import type { Contribution } from '../data/contributions-read';

type RecordingState = 'waiting' | 'used' | 'withdrawn' | 'refused';

const LOOK = {
  waiting: { words: 'Waiting', tone: 'info' },
  used: { words: 'Used', tone: 'neutral' },
  withdrawn: { words: 'Withdrawn', tone: 'neutral' },
  refused: { words: 'No longer available', tone: 'neutral' },
} satisfies Record<RecordingState, { words: string; tone: StatusTone }>;

const stateOf = (c: Contribution): RecordingState => {
  if (c.isUsed) return 'used';
  if (c.isAvailable) return 'waiting';
  return c.isWithdrawn ? 'withdrawn' : 'refused';
};

interface RecordingStatePillProps {
  contribution: Contribution;
}

/**
 * Whether a recording has gone into a route or hintuan yet. A withdrawn one never used waits for
 * nothing, so it says that instead; one refused may as well be deleted, and says only that it is no
 * longer available.
 */
export function RecordingStatePill({ contribution }: RecordingStatePillProps) {
  const { words, tone } = LOOK[stateOf(contribution)];
  return <span className={cn('shrink-0', statusClasses(tone))}>{words}</span>;
}
