import type { KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

import { chipClasses } from './chip-look';

interface ChipRadioProps {
  /** The group's, shared by its chips. */
  name: string;
  label: string;
  isChosen: boolean;
  onChoose: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
}

/**
 * One choice of a few, a chip (the studio's Figma, G3): a native radio under its own label, so Tab
 * reaches the choice once and the arrows move along it.
 */
export function ChipRadio({ name, label, isChosen, onChoose, onKeyDown }: ChipRadioProps) {
  return (
    <label
      className={cn(
        'relative cursor-pointer px-3 py-1 has-focus-visible:ring-2 has-focus-visible:ring-para-border-focus has-focus-visible:ring-offset-2 forced-colors:has-checked:outline-2',
        chipClasses(isChosen),
      )}
    >
      <input
        type="radio"
        name={name}
        checked={isChosen}
        onChange={onChoose}
        onKeyDown={onKeyDown}
        className="sr-only"
      />
      {label}
    </label>
  );
}
