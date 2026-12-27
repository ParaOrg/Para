import type { ComponentPropsWithoutRef, Ref } from 'react';

interface EndFieldProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style' | 'type' | 'children' | 'dangerouslySetInnerHTML'
> {
  ref?: Ref<HTMLInputElement>;
}

/**
 * An end of Go here's box typed in, its placeholder "Search a start" (Figma frame 9b, 5391:3620):
 * no box of its own, as it stands in FromToBox's. The caller names it and makes it the combobox
 * its results answer.
 */
export function EndField({ ref, ...input }: EndFieldProps) {
  return (
    <input
      {...input}
      ref={ref}
      type="text"
      // As tall as its row, all of which takes a tap.
      className="h-12 w-full min-w-0 bg-transparent text-base-lower text-ellipsis text-text-primary caret-brand-surface outline-none placeholder:text-text-tertiary"
    />
  );
}
