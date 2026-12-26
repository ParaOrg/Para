import { useRef, type ComponentProps } from 'react';

import { ClearIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { SearchIcon } from './osm-table-icons';
import { FIELD_BOX } from '../common/field-look';

interface SearchBoxProps extends Pick<
  ComponentProps<'input'>,
  'id' | 'aria-label' | 'placeholder' | 'ref'
> {
  value: string;
  onChange: (query: string) => void;
}

/** A search in the studio's field (Figma 72:788): what it finds follows each letter; ✕ empties it. */
export function SearchBox({ value, onChange, ref, ...input }: SearchBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const handleClear = () => {
    onChange('');
    boxRef.current?.querySelector('input')?.focus();
  };
  return (
    <div
      ref={boxRef}
      className={cn(FIELD_BOX, 'flex h-(--studio-field-height) items-center gap-2 rounded-xl px-3')}
    >
      <span aria-hidden className="size-5 shrink-0 text-para-icon-secondary *:size-full">
        <SearchIcon />
      </span>
      <input
        {...input}
        ref={ref}
        type="search"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== '' && (
        <button
          type="button"
          aria-label="Clear the search"
          onClick={handleClear}
          className="grid size-6 shrink-0 place-items-center rounded-sm text-para-icon-secondary *:size-5 hover:text-para-icon-primary"
        >
          <ClearIcon />
        </button>
      )}
    </div>
  );
}
