import { useId } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { SettingsRow } from './settings-row';
import { FIELD_BOX } from '../common/field-look';

interface SettingsSelectProps<TValue extends string> {
  title: string;
  value: TValue;
  options: readonly { value: TValue; label: string }[];
  /** A small picture of the choice made, at the box's left. */
  picture?: string;
  isDisabled?: boolean;
  onChange: (value: TValue) => void;
}

/** A setting picked from a list, in the phone's or the computer's own picker. */
export function SettingsSelect<TValue extends string>({
  title,
  value,
  options,
  picture,
  isDisabled = false,
  onChange,
}: SettingsSelectProps<TValue>) {
  const titleId = useId();
  const handleChange = (next: string) => {
    const picked = options.find((option) => option.value === next);
    if (picked) onChange(picked.value);
  };
  return (
    <SettingsRow titleId={titleId} title={title}>
      <div
        className={cn(
          'relative flex h-11 w-42 shrink-0 items-center rounded-xl sm:h-10',
          FIELD_BOX,
        )}
      >
        {picture && (
          <img
            src={picture}
            alt=""
            className="pointer-events-none absolute left-3 size-6 rounded-md object-cover"
          />
        )}
        <select
          aria-labelledby={titleId}
          value={value}
          disabled={isDisabled}
          onChange={(event) => handleChange(event.target.value)}
          className={cn(
            'size-full cursor-pointer appearance-none truncate rounded-xl bg-transparent pr-10 text-base/6 font-medium text-para-text-primary outline-none disabled:cursor-not-allowed disabled:text-para-text-disabled',
            picture ? 'pl-11' : 'pl-3',
          )}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span
          aria-hidden
          className="pointer-events-none absolute right-3 size-5 text-para-icon-secondary *:size-full"
        >
          <ChevronDownIcon />
        </span>
      </div>
    </SettingsRow>
  );
}
