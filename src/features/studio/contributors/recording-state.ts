import type { StatusTone } from '../common/status-look';
import type { Contribution } from '../data/contributions-read';

export type RecordingState = 'waiting' | 'used' | 'withdrawn' | 'refused' | 'hidden';

export const STATE_LOOK = {
  waiting: { words: 'Waiting', tone: 'info' },
  used: { words: 'Used', tone: 'success' },
  withdrawn: { words: 'Withdrawn', tone: 'neutral' },
  refused: { words: 'No longer available', tone: 'neutral' },
  hidden: { words: 'Hidden', tone: 'neutral' },
} satisfies Record<RecordingState, { words: string; tone: StatusTone }>;

/**
 * Whether a recording has gone into a route or hintuan yet. A withdrawn one never used waits for
 * nothing, so it says that instead; one refused may as well be deleted, and says only that it is no
 * longer available.
 */
export const stateOf = (c: Contribution): Exclude<RecordingState, 'hidden'> => {
  if (c.isUsed) return 'used';
  if (c.isAvailable) return 'waiting';
  return c.isWithdrawn ? 'withdrawn' : 'refused';
};
