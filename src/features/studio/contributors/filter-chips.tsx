import { useId } from 'react';

import type { FilterOption } from './filter-options';
import { ChipRadio } from '../common/chip-radio';

interface FilterChipsProps<TValue extends string | number> {
  title: string;
  options: readonly FilterOption<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
}

/** One filter's choices under its name, one of them on. */
export function FilterChips<TValue extends string | number>({
  title,
  options,
  value,
  onChange,
}: FilterChipsProps<TValue>) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm/5 font-semibold text-para-text-primary">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <ChipRadio
            key={option.value}
            name={name}
            label={option.label}
            isChosen={option.value === value}
            onChoose={() => onChange(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
