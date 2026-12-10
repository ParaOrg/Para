import type { GetOffStatus } from './get-off-countdown';
import { GET_OFF_NEXT_M } from './get-off-countdown';

export type Reminder = 'two' | 'next' | 'here';

const ORDER: readonly Reminder[] = ['two', 'next', 'here'];

/** What a status calls for, with no memory of what was said. */
function reminderFor(status: GetOffStatus): Reminder | null {
  if (status.kind === 'here') return 'here';
  if (status.kind === 'hintuans') {
    if (status.left === 2) return 'two';
    return status.left === 1 ? 'next' : null;
  }
  if (status.kind === 'distance' && status.metres <= GET_OFF_NEXT_M) return 'next';
  return null;
}

/** The next reminder, never repeating or going back to an earlier one. */
export function nextReminder(status: GetOffStatus, last: Reminder | null): Reminder | null {
  const now = reminderFor(status);
  if (now === null) return null;
  return last === null || ORDER.indexOf(now) > ORDER.indexOf(last) ? now : null;
}
