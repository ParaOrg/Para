import type { ComponentPropsWithoutRef, Ref } from 'react';

import { CrossIcon, MagnifierIcon } from './search-icons';
import { SearchKeycap } from './search-keycap';

type StudioSearchFieldProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style' | 'type' | 'value' | 'children'
> & {
  value: string;
  /** ✕, shown once something is typed: the caller clears the search; the caret stays. */
  onClear: () => void;
  ref?: Ref<HTMLInputElement>;
};

/**
 * The studio search's field (the proposal's StudioSearchField, 5114:2816): a magnifier, the text,
 * and "/" at rest (the key that focuses it) or ✕ once something is typed. Its border takes the
 * brand colour while it has focus, which is how focus shows. Named "Search places" for a screen
 * reader; the placeholder says what it looks through.
 */
export function StudioSearchField({ value, onClear, ref, ...input }: StudioSearchFieldProps) {
  return (
    <div className="flex h-12 w-full items-center gap-2 rounded-xl border border-transparent bg-bg-surface pr-2 pl-3 shadow-large focus-within:border-brand-surface">
      <span aria-hidden className="block size-5 shrink-0 text-text-primary *:size-full">
        <MagnifierIcon />
      </span>
      <input
        {...input}
        ref={ref}
        type="text"
        value={value}
        aria-label="Search places"
        placeholder="Search transit, areas, places, streets"
        className="min-w-0 flex-1 bg-transparent text-base/6 text-text-primary outline-none placeholder:text-text-tertiary"
      />
      {value === '' ? (
        <span className="flex pr-1">
          <SearchKeycap label="/" />
        </span>
      ) : (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClear}
          className="block size-8 shrink-0 rounded-full p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          <CrossIcon />
        </button>
      )}
    </div>
  );
}
