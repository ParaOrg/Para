import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { isDay } from './osm-dates';
import { PRESET_LABELS } from './osm-filter-labels';
import { OsmMonthGrid } from './osm-month-grid';
import { MENU_ROW, MENU_ROW_CHOSEN } from './osm-page-look';
import { OsmRangeField } from './osm-range-field';
import { editedBounds } from './osm-table-filter';
import { CheckIcon } from './osm-table-icons';
import { EDITED_PRESETS, type EditedFilter } from './osm-table-query';

interface OsmEditedPickerProps {
  value: EditedFilter;
  /** Today in Manila: the presets count back from it. */
  today: string;
  onApply: (edited: EditedFilter) => void;
}

/**
 * The Last edited popover's body (4999:3653): Stripe's presets on the left, a custom range on
 * the right (From, To and the month's days), applied only with Apply. Clear is Any time. Days
 * are Manila's, as the index keeps them.
 */
export function OsmEditedPicker({ value, today, onApply }: OsmEditedPickerProps) {
  const [draft, setDraft] = useState<EditedFilter>(value);
  // Which end a press on a day sets: the range starts again at From after To.
  const [isPickingTo, setIsPickingTo] = useState(false);
  const range = editedBounds(draft, today) ?? { from: today, to: today };

  const setRange = (from: string, to: string) =>
    setDraft(from <= to ? { kind: 'range', from, to } : { kind: 'range', from: to, to: from });
  const handlePick = (day: string) => {
    if (isPickingTo) setRange(range.from, day);
    else setRange(day, day);
    setIsPickingTo(!isPickingTo);
  };
  const rows: { key: string; label: string; choice: EditedFilter }[] = [
    ...EDITED_PRESETS.map((preset) => ({
      key: preset,
      label: PRESET_LABELS[preset],
      choice: { kind: 'preset', preset } as const,
    })),
    { key: 'any', label: 'Any time', choice: { kind: 'any' } },
    { key: 'range', label: 'Custom range', choice: { kind: 'range', ...range } },
  ];
  const isChosen = (choice: EditedFilter) =>
    choice.kind === draft.kind &&
    (choice.kind !== 'preset' || draft.kind !== 'preset' || choice.preset === draft.preset);

  return (
    <div className="flex flex-col">
      <div className="flex">
        <div
          role="group"
          aria-label="Last edited"
          className="flex w-45 flex-col gap-0.5 border-r border-stroke-default px-2 py-2.5"
        >
          {rows.map(({ key, label, choice }, index) => (
            <button
              key={key}
              type="button"
              aria-pressed={isChosen(choice)}
              data-autofocus={index === 0 ? true : undefined}
              className={cn(MENU_ROW, isChosen(choice) && MENU_ROW_CHOSEN)}
              onClick={() => setDraft(choice)}
            >
              <span className="flex-1">{label}</span>
              {isChosen(choice) && (
                <span aria-hidden className="size-4 *:size-full">
                  <CheckIcon />
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 px-4 py-3.5">
          <div className="flex gap-2">
            <OsmRangeField
              label="From"
              day={range.from}
              onChange={(day) => isDay(day) && setRange(day, range.to)}
            />
            <OsmRangeField
              label="To"
              day={range.to}
              onChange={(day) => isDay(day) && setRange(range.from, day)}
            />
          </div>
          <OsmMonthGrid month={range.to} from={range.from} to={range.to} onPick={handlePick} />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-stroke-default py-2.5 pr-3 pl-4">
        <p className="flex-1 text-xs/4 text-text-tertiary">
          Last edited on OpenStreetMap, in Manila time
        </p>
        <Button
          variant="plain"
          size="small"
          label="Clear"
          onClick={() => onApply({ kind: 'any' })}
        />
        <Button variant="primary" size="small" label="Apply" onClick={() => onApply(draft)} />
      </div>
    </div>
  );
}
