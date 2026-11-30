import { cn } from '@/shared/utils/cn';

import { railOf, type TimelineRowState, type TimelineRowVariant } from './route-stops-timeline-row';
import { TimelineHintuan } from './timeline-hintuan';
import { rowRole, type RowRoleInput } from './timeline-row-role';
import type { Livery } from '../model/liveries';

/** The picks every hintuan row reads its part from (rowRole). */
export interface TimelinePicks extends Omit<RowRoleInput, 'isStart' | 'isEnd' | 'hasStart'> {
  start: string | null;
  picked: string | null;
  onPick?: (id: string) => void;
}

/** What a screen reader hears where the rows past an end begin, as the divider shows it. */
const BEYOND_WORDS = { start: 'Before the Start', end: 'Past the End' } as const;

interface TimelineHintuansProps {
  rows: readonly { id: string; label: string }[];
  /** Every row's state on the trip (timelineRowStates), and where among them these rows start. */
  states: readonly TimelineRowState[];
  at: number;
  /**
   * Rows past an end (the owner, 2026-11-30): `start`, listed above the Start, the divider under
   * them; `end`, under the End, the divider over them. Omitted, the hintuans between the ends.
   */
  beyond?: 'start' | 'end';
  rail: string;
  pressed: string;
  livery: Livery;
  picks: TimelinePicks;
}

/**
 * A run of a trip's hintuan rows (TimelineHintuan), each with its part in the ride (rowRole). Rows
 * past an end are the same rows, on the same rail, apart from the ends by a full-width divider, the
 * trip ends card's line (0.6, Stroke/tertiary), the rail running through it where it runs on; the
 * first row before the Start is the rail's Top and the last past the End its Bottom.
 */
export function TimelineHintuans({
  rows,
  states,
  at,
  beyond,
  rail,
  pressed,
  livery,
  picks,
}: TimelineHintuansProps) {
  if (rows.length === 0) return null;
  // The Start's row under the divider, or the End's over it: the rail runs on through it on a ride.
  const edge = states[beyond === 'start' ? at + rows.length : at - 1] ?? 'rest';
  const { above, below } = railOf('middle', edge);
  const isRailThrough = beyond === 'start' ? above : below;
  const divider = (
    <li aria-hidden className="relative">
      <hr className="border-t-0-6 border-stroke-tertiary" />
      {isRailThrough && <span className={cn('absolute inset-y-0 left-4 w-6', rail)} />}
    </li>
  );
  return (
    <>
      {beyond === 'end' && divider}
      {beyond && <li className="sr-only">{BEYOND_WORDS[beyond]}</li>}
      {rows.map((h, i) => {
        const isStart = h.id === picks.start;
        const isEnd = h.id === picks.picked;
        const { mark, pill, action } = rowRole({
          ...picks,
          isStart,
          isEnd,
          hasStart: picks.start !== null,
        });
        return (
          <TimelineHintuan
            key={i + ':' + h.id}
            id={h.id}
            rail={rail}
            pressed={pressed}
            label={h.label}
            selected={isStart || isEnd}
            mark={mark}
            pill={pill}
            livery={livery}
            state={states[at + i] ?? 'rest'}
            variant={variantOf(beyond, i, rows.length)}
            action={action}
            onPick={picks.onPick}
          />
        );
      })}
      {beyond === 'start' && divider}
    </>
  );
}

/** Where on the rail a row is: the first before the Start its Top, the last past the End its Bottom. */
function variantOf(
  beyond: TimelineHintuansProps['beyond'],
  index: number,
  count: number,
): TimelineRowVariant {
  if (beyond === 'start' && index === 0) return 'top';
  if (beyond === 'end' && index === count - 1) return 'bottom';
  return 'middle';
}
