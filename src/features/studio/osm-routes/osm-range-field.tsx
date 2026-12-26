import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { CalendarIcon } from './osm-table-icons';
import { FIELD_BOX } from '../common/field-look';

interface OsmRangeFieldProps {
  label: string;
  /** YYYY-MM-DD. */
  day: string;
  onChange: (day: string) => void;
}

/**
 * The custom range's From or To (4999:3653): the drawn field, a calendar and the day, holding the
 * browser's own date field so any day can be typed or picked, beyond the month shown beside it.
 */
export function OsmRangeField({ label, day, onChange }: OsmRangeFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs/4 font-medium text-text-tertiary">
        {label}
      </label>
      <div
        className={cn(
          FIELD_BOX,
          'flex h-8 w-32 items-center gap-1.5 rounded-lg px-2.5 text-text-primary',
        )}
      >
        <span aria-hidden className="size-3.5 shrink-0 *:size-full">
          <CalendarIcon />
        </span>
        <input
          id={id}
          type="date"
          value={day}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm/5 font-medium outline-none [&::-webkit-calendar-picker-indicator]:hidden"
        />
      </div>
    </div>
  );
}
