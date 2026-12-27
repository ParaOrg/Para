import { IconButton } from '@/design-system/primitives/icon-button';
import { ChevronLeftIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { addDays, formatDay, formatMonth, monthWeeks } from './osm-dates';

/** The days a range keeps, both ends; equal for one day. */
interface DayRange {
  from: string;
  to: string;
}

interface OsmMonthGridProps {
  /** A day in the month shown. */
  month: string;
  /** The range so far; null for none. */
  range: DayRange | null;
  /** The last day a route can have been edited. */
  today: string;
  /** Another month asked for, by a day in it. */
  onMonth: (day: string) => void;
  onPick: (day: string) => void;
}

const WEEKDAYS = [
  ['Su', 'Sunday'],
  ['Mo', 'Monday'],
  ['Tu', 'Tuesday'],
  ['We', 'Wednesday'],
  ['Th', 'Thursday'],
  ['Fr', 'Friday'],
  ['Sa', 'Saturday'],
] as const;

/** The days of the month before, or after, the one `day` is in: their nearest to it. */
const monthBefore = (day: string) => addDays(`${day.slice(0, 8)}01`, -1);
const monthAfter = (day: string) => addDays(`${day.slice(0, 8)}28`, 4);

/**
 * One month's days for a range (Figma 71:815): the range on the pale brand ground, its ends filled,
 * and the days still to come pale and off. Each day is a button named in full ("30 Nov 2026"), its
 * ends pressed.
 */
export function OsmMonthGrid({ month, range, today, onMonth, onPick }: OsmMonthGridProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <IconButton
          variant="plain"
          size="small"
          icon={<ChevronLeftIcon />}
          label="Previous month"
          onClick={() => onMonth(monthBefore(month))}
        />
        <p
          role="status"
          className="flex-1 text-center text-sm/5 font-semibold text-para-text-primary"
        >
          {formatMonth(month)}
        </p>
        <IconButton
          variant="plain"
          size="small"
          icon={
            <span className="block rotate-180 *:size-full">
              <ChevronLeftIcon />
            </span>
          }
          label="Next month"
          disabled={month.slice(0, 7) >= today.slice(0, 7)}
          onClick={() => onMonth(monthAfter(month))}
        />
      </div>
      <table className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-0.5">
        <thead>
          <tr>
            {WEEKDAYS.map(([letters, name]) => (
              <th
                key={name}
                scope="col"
                abbr={name}
                className="h-7 text-xs/4 font-medium text-para-text-secondary"
              >
                {letters}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week) => (
            <tr key={week.find((day) => day !== null) ?? 'blank'}>
              {week.map((day, slot) => (
                <td key={day ?? `blank-${slot}`} className="p-0">
                  {day && (
                    <DayButton day={day} range={range} isToCome={day > today} onPick={onPick} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface DayButtonProps {
  day: string;
  range: DayRange | null;
  isToCome: boolean;
  onPick: (day: string) => void;
}

function DayButton({ day, range, isToCome, onPick }: DayButtonProps) {
  const isEnd = day === range?.from || day === range?.to;
  const isInRange = !!range && day > range.from && day < range.to;
  return (
    // The range's ground runs under its ends too, so it reads as one band.
    <span className={cn('block', (isInRange || isEnd) && 'bg-para-surface-selected')}>
      <button
        type="button"
        aria-label={formatDay(day)}
        aria-pressed={isEnd}
        disabled={isToCome}
        onClick={() => onPick(day)}
        className={cn(
          'block h-7.5 w-full rounded-lg text-sm/5 font-medium',
          isEnd
            ? 'bg-para-action-primary text-para-text-on-action'
            : 'text-para-text-primary enabled:hover:bg-para-surface-selected-hover disabled:text-para-text-disabled',
        )}
      >
        {Number(day.slice(8))}
      </button>
    </span>
  );
}
