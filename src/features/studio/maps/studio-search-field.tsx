import type { ComponentPropsWithoutRef, Ref } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { SearchKeycap } from '@/features/routes/search/search-keycap';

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
 * The studio search's field, inset in the Studio bar (StudioBarSearchField, Figma 5300:3116): a
 * magnifier, the text, and "/" at rest (the key that focuses it) or ✕ once something is typed. A
 * grey pill at rest; white with the brand-coloured border while it has focus, which is how focus
 * shows. The placeholder ends in "…" as the field narrows. Named "Search places" for a screen
 * reader; the placeholder says what it looks through.
 */
export function StudioSearchField({ value, onClear, ref, ...input }: StudioSearchFieldProps) {
  return (
    <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-transparent bg-para-surface-sunken pr-2 pl-3.5 focus-within:border-para-border-focus focus-within:bg-para-surface-default focus-within:inset-ring focus-within:inset-ring-para-border-focus">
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
        className="min-w-0 flex-1 bg-transparent text-base/6 text-ellipsis text-text-primary outline-none placeholder:text-text-tertiary"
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
          className="block size-8 shrink-0 rounded-lg p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-para-border-focus"
        >
          <CrossIcon />
        </button>
      )}
    </div>
  );
}
