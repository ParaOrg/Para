import type { Ref } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { endChoices } from './end-choices';
import type { Place } from './places';

/** The last option's value: not a place, the way to make one here. */
export const NEW_PLACE_KEY = '+new-place';

interface PlacePickerProps {
  ref?: Ref<HTMLSelectElement>;
  /** The studio's word for the end: Origin for the route's head, Destination for its tail. */
  label: string;
  /** What it reads while no place is picked. */
  placeholder: string;
  places: Place[];
  /** The picked line's value (`choiceOfBox`), '' for none. */
  value: string;
  /** The place is the end's for certain, not a guess from far off: it reads as the rows do. */
  isSettled: boolean;
  /** The ends belong to the route, so a return trip and a retried new route keep them. */
  isDisabled: boolean;
  onChange: (choice: string) => void;
  testId: 'save-head' | 'save-tail';
}

/**
 * The place at one end of the line, on its row of the points list: a place, not a box — the panel
 * turns the picked place into the box the route references. A place with several terminals is
 * followed by each of them, "Cubao · Cubao Mercury", to end at that one. Its last option,
 * NEW_PLACE_KEY, asks the panel for a form to make a place at that end of the line. A native
 * select, so the phone's own picker opens it; its arrow waits for the row to be pointed at.
 */
export function PlacePicker({
  ref,
  label,
  placeholder,
  places,
  value,
  isSettled,
  isDisabled,
  onChange,
  testId,
}: PlacePickerProps) {
  return (
    <span className="relative flex min-w-0 flex-1 items-center">
      <select
        ref={ref}
        aria-label={label}
        aria-required
        disabled={isDisabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        className={cn(
          'field-sizing-content h-8 max-w-full appearance-none truncate rounded-md bg-transparent text-base font-medium',
          isDisabled ? 'cursor-not-allowed' : 'cursor-pointer pr-5',
          isSettled ? 'text-para-text-primary' : 'text-para-text-secondary',
        )}
      >
        <option value="">{placeholder}</option>
        {endChoices(places).map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
        {!isDisabled && <option value={NEW_PLACE_KEY}>+ New place here…</option>}
      </select>
      {!isDisabled && (
        <span
          aria-hidden
          className="pointer-events-none -ml-4.5 size-4 shrink-0 text-para-text-secondary *:size-full pointer-fine:opacity-0 pointer-fine:group-focus-within/row:opacity-100 pointer-fine:group-hover/row:opacity-100"
        >
          <ChevronDownIcon />
        </span>
      )}
    </span>
  );
}
