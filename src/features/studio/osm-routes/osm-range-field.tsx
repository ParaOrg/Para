import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { CalendarIcon } from './osm-table-icons';
import { FIELD_BOX } from '../common/field-look';

interface OsmRangeFieldProps {
  label: string;
  /** YYYY-MM-DD, or '' for none yet. */
  day: string;
  onChange: (day: string) => void;
}

/**
 * The range's From or To (Figma 71:815): a calendar and the day, holding the browser's own date
 * field, so any day can be typed or picked, beyond the month shown under it.
 */
export function OsmRangeField({ label, day, onChange }: OsmRangeFieldProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm/5 font-medium text-para-text-primary">
        {label}
      </label>
      <div className={cn(FIELD_BOX, 'flex h-11 items-center gap-2 rounded-xl px-3')}>
        <span aria-hidden className="size-5 shrink-0 text-para-icon-primary *:size-full">
          <CalendarIcon />
        </span>
        <input
          id={id}
          type="date"
          value={day}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-para-text-primary outline-none [&::-webkit-calendar-picker-indicator]:hidden"
        />
      </div>
    </div>
  );
}
