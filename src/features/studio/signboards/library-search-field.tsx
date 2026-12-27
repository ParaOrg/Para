import { useRef } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

import { FIELD_BOX } from '../common/field-look';

interface LibrarySearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

/** The collection's search (Figma 184:21), by a signboard's name, its areas' or its city's. */
export function LibrarySearchField({ value, onChange }: LibrarySearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      className={cn(
        FIELD_BOX,
        'flex h-12 w-full items-center gap-2 rounded-xl pr-1 pl-2.75 @wide:h-11',
      )}
    >
      <span aria-hidden className="size-5 shrink-0 text-para-icon-secondary *:size-full">
        <MagnifierIcon />
      </span>
      <input
        ref={input}
        type="search"
        aria-label="Search signboards"
        placeholder="Search a name, an area or a city"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
          className="grid size-10 shrink-0 place-items-center rounded-lg text-para-icon-secondary outline-none hover:bg-para-surface-hover focus-visible:ring-2 focus-visible:ring-para-border-focus @wide:size-8"
        >
          <span aria-hidden className="size-5 *:size-full">
            <CrossIcon />
          </span>
        </button>
      )}
    </div>
  );
}
