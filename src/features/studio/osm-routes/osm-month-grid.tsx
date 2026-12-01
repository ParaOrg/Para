import { cn } from '@/shared/utils/cn';

import { formatDay, formatMonth, monthWeeks } from './osm-dates';

interface OsmMonthGridProps {
  /** A day in the month shown. */
  month: string;
  /** The range so far, both ends kept; equal for one day. */
  from: string;
  to: string;
  onPick: (day: string) => void;
}

const WEEKDAYS = [
  ['S', 'Sunday'],
  ['M', 'Monday'],
  ['T', 'Tuesday'],
  ['W', 'Wednesday'],
  ['T', 'Thursday'],
  ['F', 'Friday'],
  ['S', 'Saturday'],
] as const;

/**
 * One month's days for the custom range (4999:3653): the range's days in the brand's pale fill,
 * its ends filled. Each day is a button named in full ("30 Nov 2026"), its ends pressed.
 * The weekday letters' grey is Figma's text-quarternary, which has no token: neutral-400 stands in.
 */
export function OsmMonthGrid({ month, from, to, onPick }: OsmMonthGridProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm/5 font-semibold text-content-primary">{formatMonth(month)}</p>
      <table className="border-separate border-spacing-0.5">
        <thead>
          <tr>
            {WEEKDAYS.map(([letter, name]) => (
              <th
                key={name}
                scope="col"
                abbr={name}
                className="h-7 w-9 text-xs/4 font-semibold text-neutral-400"
              >
                {letter}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week) => (
            <tr key={week.find((day) => day !== null) ?? 'blank'}>
              {week.map((day, slot) => (
                <td key={day ?? `blank-${slot}`} className="p-0">
                  {day && <DayButton day={day} from={from} to={to} onPick={onPick} />}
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
  from: string;
  to: string;
  onPick: (day: string) => void;
}

function DayButton({ day, from, to, onPick }: DayButtonProps) {
  const isEnd = day === from || day === to;
  const isInRange = day > from && day < to;
  return (
    <button
      type="button"
      aria-label={formatDay(day)}
      aria-pressed={isEnd}
      onClick={() => onPick(day)}
      className={cn(
        'h-7 w-9 rounded-md text-xs/4 font-medium focus-visible:outline-2 focus-visible:outline-content-primary',
        isEnd && 'bg-parabrand-800 text-content-inverse',
        isInRange && 'bg-parabrand-50 text-parabrand-800',
        !isEnd && !isInRange && 'text-content-primary hover:bg-surface-tertiary',
      )}
    >
      {Number(day.slice(8))}
    </button>
  );
}
