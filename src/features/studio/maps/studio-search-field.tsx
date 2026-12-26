import type { ComponentPropsWithoutRef, Ref } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

type StudioSearchFieldProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style' | 'type' | 'value' | 'children'
> & {
  value: string;
  /** The search is open: larger, white with an edge, its placeholder in full. */
  isOpen: boolean;
  /** ✕, once something is typed and the search is in use: the caller clears the search; the caret stays. */
  onClear: () => void;
  ref?: Ref<HTMLInputElement>;
};

/**
 * The studio search's field: in the Studio bar at rest, grey (Figma 66:4930); at the head of its
 * card once open, white with the violet border while it has focus (65:6), which is how focus
 * shows. Named "Search places" for a screen reader; "/" puts the caret in it, and pointing at it
 * says so.
 */
export function StudioSearchField({
  value,
  isOpen,
  onClear,
  ref,
  ...input
}: StudioSearchFieldProps) {
  return (
    <div className="group/field relative min-w-0 flex-1">
      <div
        className={cn(
          'flex w-full items-center gap-2 rounded-xl border pr-1 pl-2.75 focus-within:border-para-border-focus focus-within:bg-para-surface-default focus-within:inset-ring focus-within:inset-ring-para-border-focus',
          isOpen
            ? 'h-12 border-para-border-control bg-para-surface-default @bar-wide/bar:h-11'
            : 'h-9 border-transparent bg-para-surface-sunken',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'block shrink-0 text-para-icon-secondary *:size-full',
            isOpen ? 'size-5' : 'size-4.5',
          )}
        >
          <MagnifierIcon />
        </span>
        <input
          {...input}
          ref={ref}
          type="text"
          value={value}
          aria-label="Search places"
          aria-keyshortcuts="/"
          placeholder={isOpen ? 'Search transit, areas, places, streets' : 'Search a place'}
          className={cn(
            'min-w-0 flex-1 bg-transparent text-ellipsis text-para-text-primary outline-none placeholder:text-para-text-secondary',
            // Under 16 a phone zooms the page as the caret comes.
            isOpen ? 'text-base/6 font-medium' : 'text-sm/5',
          )}
        />
        {value !== '' && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClear}
            className={cn(
              'shrink-0 place-items-center rounded-lg text-para-icon-secondary outline-none hover:bg-para-surface-hover focus-visible:ring-2 focus-visible:ring-para-border-focus',
              isOpen
                ? 'grid size-10 @bar-wide/bar:size-8'
                : 'hidden size-7 group-focus-within/field:grid',
            )}
          >
            <span className="size-5 *:size-full">
              <CrossIcon />
            </span>
          </button>
        )}
      </div>
      {!isOpen && (
        <span
          role="tooltip"
          aria-hidden
          className="pointer-events-none absolute top-full left-0 mt-2 flex w-max gap-2 rounded-md bg-para-surface-inverse font-sn-pro text-sm/5 text-para-text-inverse opacity-0 transition-opacity duration-quick ease-exit group-focus-within/field:hidden group-hover/field:opacity-100 group-hover/field:delay-tooltip group-hover/field:duration-base group-hover/field:ease-enter"
        >
          Search <span className="opacity-60">/</span>
        </span>
      )}
    </div>
  );
}
