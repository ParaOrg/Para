import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { isDay } from './osm-dates';
import { PRESET_LABELS } from './osm-filter-labels';
import { OsmMonthGrid } from './osm-month-grid';
import { OsmRangeField } from './osm-range-field';
import { editedBounds } from './osm-table-filter';
import { EDITED_PRESETS, type EditedFilter } from './osm-table-query';
import { chipClasses } from '../common/chip-look';

interface OsmEditedPickerProps {
  value: EditedFilter;
  /** Today in Manila: the presets count back from it. */
  today: string;
  onApply: (edited: EditedFilter) => void;
}

/**
 * When a route was last edited (Figma 71:815): the presets, then a range of the editor's own (From,
 * To and a month's days), applied only with Apply. Clear is any time. Days are Manila's, as the
 * index keeps them.
 */
export function OsmEditedPicker({ value, today, onApply }: OsmEditedPickerProps) {
  const [draft, setDraft] = useState<EditedFilter>(value);
  // Which end a press on a day sets: the range starts again at From after To.
  const [isPickingTo, setIsPickingTo] = useState(false);
  const range = editedBounds(draft, today);
  const [month, setMonth] = useState(range?.to ?? today);

  const setRange = (from: string, to: string) =>
    setDraft(from <= to ? { kind: 'range', from, to } : { kind: 'range', from: to, to: from });
  const handlePick = (day: string) => {
    if (isPickingTo && range) setRange(range.from, day);
    else setRange(day, day);
    setIsPickingTo(!isPickingTo);
  };
  const handleTyped = (end: 'from' | 'to', day: string) => {
    if (!isDay(day)) return;
    if (end === 'from') setRange(day, range?.to ?? day);
    else setRange(range?.from ?? day, day);
    setMonth(day);
  };

  return (
    <div role="group" aria-label="Last edited" className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1">
        {EDITED_PRESETS.map((preset, index) => {
          const isChosen = draft.kind === 'preset' && draft.preset === preset;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={isChosen}
              data-autofocus={index === 0 ? true : undefined}
              className={cn('px-3 py-0.75', chipClasses(isChosen))}
              onClick={() => {
                setDraft({ kind: 'preset', preset });
                setMonth(today);
              }}
            >
              {PRESET_LABELS[preset]}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <OsmRangeField
          label="From"
          day={range?.from ?? ''}
          onChange={(day) => handleTyped('from', day)}
        />
        <OsmRangeField
          label="To"
          day={range?.to ?? ''}
          onChange={(day) => handleTyped('to', day)}
        />
      </div>
      <OsmMonthGrid
        month={month}
        range={range}
        today={today}
        onMonth={setMonth}
        onPick={handlePick}
      />
      <div className="flex items-center gap-2">
        <Button variant="primary" size="small" label="Apply" onClick={() => onApply(draft)} />
        <Button
          variant="plain"
          size="small"
          label="Clear"
          onClick={() => onApply({ kind: 'any' })}
        />
      </div>
    </div>
  );
}
