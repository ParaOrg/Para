import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { directionLine, isLoop, type DirectionRow } from '@/features/routes/model/routes';

import type { ConfirmQuestion } from './confirm-dialog';
import { boundOf } from './direction-tabs';
import { directionTitle } from '../common/direction-title';
import type { DraftRow } from '../data/review-schema';

const LEAVES_MAP = 'It leaves the public map at the next publish.';

/** What is asked before a direction is deleted, and what goes with it: a stored draft's changes. */
export function deleteQuestion(direction: DirectionRow, draft: DraftRow | null): ConfirmQuestion {
  const bound = isLoop(direction) ? null : boundOf(directionLine(direction));
  const way = bound ? `, ${bound.toLowerCase()}` : '';
  return {
    title: `Delete “${directionTitle(direction)}”${way}?`,
    detail: draft
      ? // A draft whose maker is gone is nobody's, so it is not called "your" changes.
        `${draft.editor_id === null ? 'Unapproved' : 'Your unapproved'} changes to this route will be discarded.`
      : LEAVES_MAP,
    confirmLabel: 'Delete',
    isDestructive: true,
  };
}

export const DELETED = `Deleted. ${LEAVES_MAP}`;

/** What is asked before a hotspot is taken down. */
export function takeDownQuestion(hotspot: HotspotRow): ConfirmQuestion {
  return {
    title: `Take down ${hotspot.kind} “${hotspotLabel(hotspot)}”?`,
    detail:
      'Its data is kept, and it leaves the public map at the next publish. You can put it back.',
    confirmLabel: 'Take down',
    isCautious: true,
  };
}

/** Why another editor's draft keeps it on the map. */
export function heldText(holder: string, thing: string, done: 'deleted' | 'taken down'): string {
  const name = holder.charAt(0).toUpperCase() + holder.slice(1);
  return `${name} is changing this ${thing}, so it can’t be ${done} now.`;
}

/** An error's reason, to stand in a sentence: the browser's own words for no connection put plainly. */
export function reasonOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/failed to fetch|networkerror|load failed/i.test(message)) return 'no connection';
  return message.replace(/\.$/, '');
}
