import type { ComponentPropsWithoutRef, Ref } from 'react';

import { CrossIcon } from './cross-icon';
import { MagnifierIcon } from './magnifier-icon';

interface CommuterSearchFieldProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style' | 'type' | 'value' | 'children' | 'placeholder'
> {
  value: string;
  /** ✕, shown once something is typed: the caller empties the field; the caret stays in it. */
  onClear: () => void;
  ref?: Ref<HTMLInputElement>;
}

/**
 * The commuter's search field (Figma CommuterSearchField, 5385:2732): grey, 40 tall, a magnifier,
 * the text, and ✕ once something is typed. Rest, Focused and Typing differ only in what the field
 * itself shows: the brand-coloured caret while it has focus, and the ✕. Named "Search" for a
 * screen reader; the caller makes it the combobox its results answer. It holds no search: the
 * resting map draws it before any search code is fetched.
 */
export function CommuterSearchField({ value, onClear, ref, ...input }: CommuterSearchFieldProps) {
  return (
    // Focus shows as the ring other fields draw (FieldFrame), round the grey box: the caret alone is
    // not seen enough.
    <div className="flex h-10 w-full min-w-0 items-center gap-2 rounded-xl bg-bg-fill-secondary px-3 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-brand-surface has-[input:focus-visible]:ring-inset">
      <span aria-hidden className="block size-5 shrink-0 text-text-primary *:size-full">
        <MagnifierIcon />
      </span>
      <input
        aria-label="Search"
        {...input}
        ref={ref}
        type="text"
        value={value}
        placeholder="Search a place, hintuan or route"
        // The whole 40 tall: the field's box is the grey one drawn, and all of it takes a tap.
        className="min-w-0 flex-1 self-stretch bg-transparent text-base-lower text-ellipsis text-text-primary caret-brand-surface outline-none placeholder:text-text-tertiary"
      />
      {value !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          // The field keeps focus: a press here must not blur it before the text is cleared.
          onMouseDown={(event) => event.preventDefault()}
          // From the keys too: the ✕ goes with the text, so focus goes back to the field, not the page.
          onClick={(event) => {
            event.currentTarget.parentElement?.querySelector('input')?.focus();
            onClear();
          }}
          className="-mr-1 block size-7 shrink-0 rounded-full p-1 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          <CrossIcon />
        </button>
      )}
    </div>
  );
}
