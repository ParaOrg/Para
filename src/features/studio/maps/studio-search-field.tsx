import type { ComponentPropsWithoutRef, Ref } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

type StudioSearchFieldProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style' | 'type' | 'value' | 'children'
> & {
  value: string;
  /** Opened from the magnifier, across the bar: larger, its placeholder in full. */
  isSpread: boolean;
  /** ✕, shown once something is typed: the caller clears the search; the caret stays. */
  onClear: () => void;
  ref?: Ref<HTMLInputElement>;
};

/**
 * The studio search's field, inset in the Studio bar (Figma 66:4930 and, spread, 66:6709): a
 * magnifier, the text, and ✕ once something is typed. Grey at rest; white with the violet border
 * while it has focus, which is how focus shows. Named "Search places" for a screen reader; "/"
 * puts the caret in it.
 */
export function StudioSearchField({
  value,
  isSpread,
  onClear,
  ref,
  ...input
}: StudioSearchFieldProps) {
  return (
    <div
      className={cn(
        'flex w-full items-center gap-2 rounded-xl border border-transparent bg-para-surface-sunken pr-1 pl-2.75 focus-within:border-para-border-focus focus-within:bg-para-surface-default focus-within:inset-ring focus-within:inset-ring-para-border-focus',
        isSpread ? 'h-10' : 'h-9',
      )}
    >
      <span aria-hidden className="block size-4.5 shrink-0 text-para-icon-secondary *:size-full">
        <MagnifierIcon />
      </span>
      <input
        {...input}
        ref={ref}
        type="text"
        value={value}
        aria-label="Search places"
        placeholder={isSpread ? 'Search transit, areas, places, streets' : 'Search a place'}
        className={cn(
          'min-w-0 flex-1 bg-transparent text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary',
          // Under 16 a phone zooms the page as the caret comes.
          isSpread ? 'text-base/6' : 'text-sm/5',
        )}
      />
      {value !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClear}
          className="block size-7 shrink-0 rounded-lg p-1 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-para-border-focus"
        >
          <CrossIcon />
        </button>
      )}
    </div>
  );
}
