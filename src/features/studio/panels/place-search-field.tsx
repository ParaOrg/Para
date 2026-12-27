import { useId, useRef, type Ref } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

import { FIELD_BOX } from '../common/field-look';

interface PlaceSearchFieldProps {
  value: string;
  onChange: (typed: string) => void;
  ref?: Ref<HTMLInputElement>;
}

/** Finds a place by its name among those an end can be (the studio's Figma, E2). */
export function PlaceSearchField({ value, onChange, ref }: PlaceSearchFieldProps) {
  const id = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const handleClear = () => {
    onChange('');
    boxRef.current?.querySelector('input')?.focus();
  };
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm/5 font-medium text-para-text-primary">
        Place
      </label>
      <div
        ref={boxRef}
        className={cn('flex h-12 items-center gap-2 rounded-xl pr-1 pl-3 lg:h-11', FIELD_BOX)}
      >
        <span aria-hidden className="size-5 shrink-0 text-para-icon-secondary *:size-full">
          <MagnifierIcon />
        </span>
        <input
          ref={ref}
          id={id}
          type="text"
          value={value}
          autoComplete="off"
          placeholder="Find a place"
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary"
        />
        {value !== '' && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={handleClear}
            className="grid size-10 shrink-0 place-items-center rounded-lg text-para-icon-secondary hover:bg-para-surface-hover lg:size-8"
          >
            <span aria-hidden className="size-5 *:size-full">
              <CrossIcon />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
