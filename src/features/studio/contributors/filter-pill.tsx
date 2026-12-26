import { useId } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';

export interface FilterOption<TValue extends string | number> {
  value: TValue;
  label: string;
}

interface FilterPillProps<TValue extends string | number> {
  /** What it narrows by, to a screen reader: the pill shows its choice alone. */
  label: string;
  value: TValue;
  options: readonly FilterOption<TValue>[];
  onChange: (value: TValue) => void;
}

/** A filter over the list: a pill as wide as its choice, opening the browser's own list of them. */
export function FilterPill<TValue extends string | number>({
  label,
  value,
  options,
  onChange,
}: FilterPillProps<TValue>) {
  const id = useId();
  return (
    <div className="relative flex shrink-0 items-center">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const chosen = options.find((option) => String(option.value) === event.target.value);
          if (chosen) onChange(chosen.value);
        }}
        className="field-sizing-content h-8 cursor-pointer appearance-none rounded-full border border-para-border-default bg-para-surface-default pr-7 pl-3 text-sm/5 font-medium text-para-text-primary hover:bg-para-surface-hover"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-2 size-4 *:size-full">
        <ChevronDownIcon />
      </span>
    </div>
  );
}
